import { descent } from "./descent-state";
import { ZONES, depthToProgress } from "./descent";

/**
 * Sound of the descent, built on the Web Audio API.
 * Off by default: browsers only allow audio after a user gesture, and a site
 * that starts making noise uninvited is a site people close.
 *
 * - A low drone, looped with a crossfade so the seam is never heard; it darkens
 *   (low-pass) as the depth grows.
 * - Bubbles and hull creaks that follow the speed of the scroll.
 * - A sonar ping each time the descent crosses into a new zone.
 */

const FILES = {
  drone: "/media/audio/drone.mp3",
  bubbles: "/media/audio/bolle.mp3",
  ping: "/media/audio/ping.mp3",
} as const;

type Buffers = Record<keyof typeof FILES, AudioBuffer>;

const FADE_IN = 1.4;
const FADE_OUT = 0.7;

/** Equal-power curves, so two overlapping loops keep a steady level. */
function curve(rising: boolean) {
  const steps = 64;
  const values = new Float32Array(steps);
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    values[i] = rising ? Math.sin((t * Math.PI) / 2) : Math.cos((t * Math.PI) / 2);
  }
  return values;
}
const RISE = curve(true);
const FALL = curve(false);

/**
 * Plays a buffer from `offset` to its end over and over, overlapping each pass
 * with the next by `overlap` seconds. Scheduling is done a little ahead of time.
 */
class CrossfadeLoop {
  private next = 0;

  constructor(
    private ctx: AudioContext,
    private buffer: AudioBuffer,
    private out: AudioNode,
    private offset: number,
    private overlap: number,
  ) {}

  start() {
    this.next = this.ctx.currentTime + 0.05;
    this.pump();
  }

  /** Call regularly; schedules passes until a few seconds ahead are covered. */
  pump() {
    const length = this.buffer.duration - this.offset;
    while (this.next < this.ctx.currentTime + 4) {
      const at = this.next;
      const source = this.ctx.createBufferSource();
      source.buffer = this.buffer;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      gain.gain.setValueCurveAtTime(RISE, at, this.overlap);
      gain.gain.setValueAtTime(1, at + length - this.overlap);
      gain.gain.setValueCurveAtTime(FALL, at + length - this.overlap, this.overlap);
      source.connect(gain).connect(this.out);
      source.start(at, this.offset);
      source.stop(at + length);
      source.onended = () => gain.disconnect();
      this.next = at + length - this.overlap;
    }
  }
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private bubblesGain: GainNode | null = null;
  private loops: CrossfadeLoop[] = [];
  private buffers: Buffers | null = null;
  private loading: Promise<Buffers> | null = null;
  private timer = 0;
  private frame = 0;
  private lastDepth = -1;
  private motion = 0;
  private wanted = false;
  private listeners = new Set<(on: boolean) => void>();

  get enabled() {
    return this.wanted;
  }

  subscribe(listener: (on: boolean) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Must be called from a user gesture (click), so the context may start. */
  async enable() {
    this.wanted = true;
    this.emit();
    const ctx = this.ensureContext();
    // Resume inside the gesture, before any await.
    const resumed = ctx.resume();
    try {
      const buffers = await this.load(ctx);
      await resumed;
      if (!this.wanted) return;
      if (this.loops.length === 0) this.build(ctx, buffers);
      this.lastDepth = this.currentDepth();
      const master = this.master;
      if (master) {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
        master.gain.linearRampToValueAtTime(1, ctx.currentTime + FADE_IN);
      }
      this.run();
    } catch (error) {
      console.error("ABISSO: audio non disponibile", error);
      this.wanted = false;
      this.emit();
    }
  }

  disable() {
    this.wanted = false;
    this.emit();
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0, ctx.currentTime + FADE_OUT);
    window.setTimeout(() => {
      // Freeze the clock while silent: scheduled loops pick up where they were.
      if (!this.wanted) {
        this.stop();
        void ctx.suspend();
      }
    }, FADE_OUT * 1000 + 60);
  }

  /** Falls silent while the tab is in the background, and picks up on return. */
  setPageHidden(hidden: boolean) {
    const ctx = this.ctx;
    if (!ctx || !this.wanted) return;
    if (hidden) void ctx.suspend();
    else void ctx.resume();
  }

  toggle() {
    if (this.wanted) this.disable();
    else void this.enable();
  }

  private emit() {
    this.listeners.forEach((listener) => listener(this.wanted));
  }

  private ensureContext() {
    if (!this.ctx) {
      const ctx = new AudioContext();
      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
    }
    return this.ctx;
  }

  private load(ctx: AudioContext) {
    if (this.buffers) return Promise.resolve(this.buffers);
    this.loading ??= Promise.all(
      (Object.keys(FILES) as (keyof typeof FILES)[]).map(async (key) => {
        const response = await fetch(FILES[key]);
        if (!response.ok) throw new Error(`${FILES[key]}: ${response.status}`);
        return [key, await ctx.decodeAudioData(await response.arrayBuffer())] as const;
      }),
    ).then((entries) => {
      this.buffers = Object.fromEntries(entries) as Buffers;
      return this.buffers;
    });
    this.loading.catch(() => {
      this.loading = null;
    });
    return this.loading;
  }

  private build(ctx: AudioContext, buffers: Buffers) {
    const master = this.master;
    if (!master) return;

    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.Q.value = 0.4;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.6;
    droneFilter.connect(droneGain).connect(master);

    const bubblesGain = ctx.createGain();
    bubblesGain.gain.value = 0;
    bubblesGain.connect(master);

    this.droneFilter = droneFilter;
    this.bubblesGain = bubblesGain;
    this.buffers = buffers;
    // The drone file opens with a fade-in: loop from after it.
    this.loops = [
      new CrossfadeLoop(ctx, buffers.drone, droneFilter, 3.5, 4),
      new CrossfadeLoop(ctx, buffers.bubbles, bubblesGain, 0, 1.5),
    ];
    this.loops.forEach((loop) => loop.start());
  }

  private run() {
    this.stop();
    this.timer = window.setInterval(() => this.loops.forEach((loop) => loop.pump()), 1000);
    const tick = () => {
      this.update();
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  private stop() {
    window.clearInterval(this.timer);
    cancelAnimationFrame(this.frame);
  }

  private currentDepth() {
    return descent.sceneReady ? descent.smoothDepth : descent.depth;
  }

  private update() {
    const ctx = this.ctx;
    if (!ctx || !this.droneFilter || !this.bubblesGain) return;
    const now = ctx.currentTime;
    const depth = this.currentDepth();

    // Bright near the surface, a dull rumble at the bottom.
    const cutoff = 2600 * Math.pow(0.13, Math.pow(depthToProgress(depth), 0.8));
    this.droneFilter.frequency.setTargetAtTime(cutoff, now, 0.3);

    // Water rushing past while the scroll moves, almost silent at rest.
    const speed = Math.min(Math.abs(descent.velocity) / 30, 1);
    this.motion += (speed - this.motion) * 0.08;
    this.bubblesGain.gain.setTargetAtTime(0.05 + this.motion * 0.55, now, 0.15);

    // A ping on the way down into each new zone.
    if (this.lastDepth >= 0) {
      for (const zone of ZONES) {
        if (zone.from > 0 && this.lastDepth < zone.from && depth >= zone.from) this.ping();
      }
    }
    this.lastDepth = depth;
  }

  private ping() {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.buffers) return;
    const source = ctx.createBufferSource();
    source.buffer = this.buffers.ping;
    const gain = ctx.createGain();
    gain.gain.value = 0.42;
    const pan = ctx.createStereoPanner();
    pan.pan.value = (Math.random() - 0.5) * 0.6;
    source.connect(gain).connect(pan).connect(master);
    source.onended = () => pan.disconnect();
    source.start();
  }
}

export const sound = new SoundEngine();
