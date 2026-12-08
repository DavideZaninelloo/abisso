"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { descent } from "@/lib/descent-state";
import { smoothstep } from "@/lib/descent";

/** The torch switches on as sunlight runs out. */
export const torchPower = (depth: number) => smoothstep(650, 1250, depth);

/** Wide floodlights aimed down, switched on as the bottom comes into range. */
const floodPower = (depth: number) => smoothstep(4300, 5000, depth);

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// Light scattered by the water around the beam: a soft halo where the torch points
// and a faint shaft rising from the bottom of the frame, where the submarine is.
const fragmentShader = /* glsl */ `
uniform vec2 uTorch;
uniform float uAspect;
uniform float uPower;
varying vec2 vUv;

float segmentDistance(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  vec2 scale = vec2(uAspect, 1.0);
  float d = length((ndc - uTorch) * scale);
  float halo = exp(-d * d * 5.0) * 0.1 + exp(-d * d * 38.0) * 0.08;

  vec2 origin = vec2(0.0, -1.25);
  float along = clamp(dot(ndc - origin, normalize(uTorch - origin)) / length(uTorch - origin), 0.0, 1.0);
  float shaftDist = segmentDistance(ndc * scale, origin * scale, uTorch * scale);
  float width = mix(0.05, 0.4, along);
  float shaft = smoothstep(width, 0.0, shaftDist) * along * 0.07;

  vec3 col = vec3(0.72, 0.93, 1.0) * (halo + shaft) * uPower;
  gl_FragColor = vec4(col, 1.0);
}
`;

/**
 * The submarine's torch: a real spot light (it lights the seafloor) plus the
 * scattering it causes in the water. Everything here rides along with the camera.
 */
export function Torch() {
  const { camera } = useThree();
  const rig = useRef<THREE.Group>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const lamp = useRef<THREE.PointLight>(null);
  const flood = useRef<THREE.SpotLight>(null);
  const halo = useRef<THREE.Mesh>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  // Down and ahead of the vehicle, in the rig's own space.
  const floodTarget = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0, -6, -7);
    return o;
  }, []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uTorch: { value: new THREE.Vector2() },
          uAspect: { value: 1 },
          uPower: { value: 0 },
        },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );

  useEffect(() => {
    if (spot.current) spot.current.target = target;
    if (flood.current) flood.current.target = floodTarget;
  }, [target, floodTarget]);

  useFrame((state) => {
    const power = torchPower(descent.smoothDepth);
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = state.size.width / Math.max(1, state.size.height);
    const halfH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));

    if (rig.current) {
      rig.current.position.copy(camera.position);
      rig.current.quaternion.copy(camera.quaternion);
    }
    // The lights stay in the scene at zero intensity: adding or removing a light
    // makes three.js recompile every lit material, a visible hitch mid-scroll.
    if (halo.current) halo.current.visible = power > 0.001;

    // Aim the spot through the pointer, 12 units ahead.
    const reach = 12;
    target.position.set(
      descent.torch.x * halfH * aspect * reach,
      descent.torch.y * halfH * reach,
      -reach,
    );
    if (spot.current) spot.current.intensity = 320 * power;
    if (lamp.current) lamp.current.intensity = 9 * power;
    if (flood.current) flood.current.intensity = 90 * floodPower(descent.smoothDepth);

    if (halo.current) {
      // Cover the whole frame, one unit in front of the camera.
      halo.current.scale.set(2 * halfH * aspect, 2 * halfH, 1);
    }
    material.uniforms.uTorch.value.set(descent.torch.x, descent.torch.y);
    material.uniforms.uAspect.value = aspect;
    material.uniforms.uPower.value = power;
  });

  return (
    <group ref={rig}>
      <primitive object={target} />
      <primitive object={floodTarget} />
      <spotLight
        ref={flood}
        position={[0, -0.5, 0]}
        color="#cfe9ff"
        angle={0.95}
        penumbra={1}
        distance={28}
        decay={2}
        intensity={0}
      />
      <spotLight
        ref={spot}
        position={[0, -0.4, 0]}
        color="#d8f3ff"
        angle={0.34}
        penumbra={0.75}
        distance={48}
        decay={2}
        intensity={0}
      />
      <pointLight ref={lamp} position={[0, -0.6, -1]} color="#bfe6ff" distance={16} decay={1.4} intensity={0} />
      <mesh ref={halo} position={[0, 0, -1]} material={material} renderOrder={999} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
      </mesh>
    </group>
  );
}
