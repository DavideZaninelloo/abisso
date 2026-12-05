"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { worldY } from "@/lib/descent";

const LURE_DEPTH = 1650;

/**
 * The anglerfish's lure: the first warm light in the dark, and one of only two
 * places the amber accent appears on the page. The fish itself stays unseen.
 */
export function Lure() {
  const group = useRef<THREE.Group>(null);
  const bulb = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.PointLight>(null);

  const stalk = useMemo(() => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0.9, -0.9, 0.2),
      new THREE.Vector3(0.7, 0.35, 0),
      new THREE.Vector3(0, 0, 0),
    );
    const geometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(24));
    const material = new THREE.LineBasicMaterial({ color: "#3a2a18", transparent: true, opacity: 0.5 });
    return new THREE.Line(geometry, material);
  }, []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (group.current) {
      group.current.position.set(
        3.4 + Math.sin(t * 0.35) * 0.25,
        worldY(LURE_DEPTH) + Math.sin(t * 0.6) * 0.15,
        -9,
      );
    }
    // A slow, uneven flicker, like something breathing.
    const flicker = 0.75 + 0.25 * Math.sin(t * 2.1) * Math.sin(t * 0.7 + 1.3);
    if (bulb.current) bulb.current.scale.setScalar(0.11 * (0.9 + flicker * 0.2));
    if (light.current) light.current.intensity = 3 * flicker;
  });

  return (
    <group ref={group}>
      <mesh ref={bulb}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshBasicMaterial color={new THREE.Color("#ffb547").multiplyScalar(4)} toneMapped={false} />
      </mesh>
      <primitive object={stalk} />
      <pointLight ref={light} color="#ffb547" distance={6} decay={1.6} />
    </group>
  );
}
