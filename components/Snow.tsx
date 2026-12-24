import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { THEMES } from '../constants';
import { useStore } from '../store';
import { TreeMorphState } from '../types';
import './TreeSystem/Shaders';

const CRYSTAL_COUNT = 72;
const SNOW_REVEAL_SECONDS = 1.0;

const Snow: React.FC = () => {
  const count = 2000;
  const mesh = useRef<THREE.Points>(null);
  const crystalMesh = useRef<THREE.Points>(null);
  const groupRef = useRef<THREE.Group>(null);
  const dotsMatRef = useRef<THREE.PointsMaterial>(null);
  // @ts-ignore
  const crystalMatRef = useRef<THREE.ShaderMaterial>(null);
  const simulatedTime = useRef(0);
  const hasStartedRef = useRef(false);
  const revealRef = useRef(0);
  const theme = useStore((state) => state.theme);
  const snowColor = THEMES[theme].snow;

  // Dot snowflakes
  const { positions, speeds, randomOffsets } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const spd = new Float32Array(count);
    const rnd = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 100;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 80;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 60;

      spd[i] = 1.5 + Math.random() * 3.0;
      rnd[i] = Math.random() * 100;
    }
    return { positions: pos, speeds: spd, randomOffsets: rnd };
  }, []);

  // 6-pointed Ice Crystal snowflakes (sparse, delicate accent)
  const crystalData = useMemo(() => {
    const pos = new Float32Array(CRYSTAL_COUNT * 3);
    const spd = new Float32Array(CRYSTAL_COUNT);
    const rnd = new Float32Array(CRYSTAL_COUNT);
    const sizes = new Float32Array(CRYSTAL_COUNT);
    const angles = new Float32Array(CRYSTAL_COUNT);
    const rotSpeeds = new Float32Array(CRYSTAL_COUNT);
    const opacities = new Float32Array(CRYSTAL_COUNT);

    for (let i = 0; i < CRYSTAL_COUNT; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 76;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 70;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 48;

      spd[i] = 1.2 + Math.random() * 2.0;
      rnd[i] = Math.random() * 100;
      sizes[i] = 11.0 + Math.random() * 13.0;
      angles[i] = Math.random() * Math.PI * 2;
      rotSpeeds[i] = (Math.random() > 0.5 ? 1 : -1) * (0.35 + Math.random() * 0.65);
      opacities[i] = 0.45 + Math.random() * 0.4;
    }

    return {
      positions: pos,
      speeds: spd,
      randomOffsets: rnd,
      sizes,
      angles,
      rotSpeeds,
      opacities,
    };
  }, []);

  useFrame((state, delta) => {
    const store = useStore.getState();
    const morphProgress = store.morphProgress;
    const isFlyingWish = store.isFlyingWish;

    // Keep the ambient snowfall out of the tree-assembly intro. It fades in
    // only once the ribbon particles begin wrapping around the finished tree.
    if (!hasStartedRef.current) {
      if (store.treeState === TreeMorphState.INTRO_MORPH) return;
      hasStartedRef.current = true;
      revealRef.current = 0;
      if (groupRef.current) groupRef.current.visible = true;
    }
    if (groupRef.current && !groupRef.current.visible) {
      groupRef.current.visible = true;
    }
    revealRef.current = Math.min(
      1,
      revealRef.current + delta / SNOW_REVEAL_SECONDS
    );
    const reveal = revealRef.current;
    if (dotsMatRef.current) dotsMatRef.current.opacity = 0.8 * reveal;

    const targetSpeed = isFlyingWish ? 0.05 : 1.0;
    const currentSpeed = mesh.current?.userData.speed ?? 1.0;
    const speedFactor = THREE.MathUtils.damp(currentSpeed, targetSpeed, 2.0, delta);
    if (mesh.current) mesh.current.userData.speed = speedFactor;

    simulatedTime.current += delta * speedFactor;
    const t = simulatedTime.current;

    if (mesh.current) {
      const currentPositions = mesh.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < count; i++) {
        let y = currentPositions[i * 3 + 1];
        y -= speeds[i] * delta * speedFactor * (0.2 + 0.8 * morphProgress);
        const drift = Math.sin(t * 0.5 + randomOffsets[i]) * 0.05 * morphProgress;
        currentPositions[i * 3] += drift * speedFactor;

        if (y < -40) {
          y = 40 + Math.random() * 15;
          currentPositions[i * 3] = (Math.random() - 0.5) * 100;
          currentPositions[i * 3 + 2] = (Math.random() - 0.5) * 60;
        }
        currentPositions[i * 3 + 1] = y;
      }
      mesh.current.geometry.attributes.position.needsUpdate = true;
    }

    if (crystalMesh.current) {
      const arr = crystalMesh.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < CRYSTAL_COUNT; i++) {
        let y = arr[i * 3 + 1];
        y -= crystalData.speeds[i] * delta * speedFactor * (0.35 + 0.65 * morphProgress);
        const drift = Math.sin(t * 0.65 + crystalData.randomOffsets[i]) * 0.04;
        arr[i * 3] += drift * speedFactor;

        if (y < -35) {
          y = 35 + Math.random() * 10;
          arr[i * 3] = (Math.random() - 0.5) * 76;
          arr[i * 3 + 2] = (Math.random() - 0.5) * 48;
        }
        arr[i * 3 + 1] = y;
      }
      crystalMesh.current.geometry.attributes.position.needsUpdate = true;
    }

    if (crystalMatRef.current) {
      crystalMatRef.current.uniforms.uTime.value = t;
      crystalMatRef.current.uniforms.uPixelRatio.value = state.viewport.dpr;
      crystalMatRef.current.uniforms.uOpacityMultiplier.value = reveal;
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      <points ref={mesh}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={count}
            array={positions}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          ref={dotsMatRef}
          color={snowColor}
          size={0.2}
          transparent
          opacity={0}
          sizeAttenuation={true}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      <points ref={crystalMesh}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={CRYSTAL_COUNT}
            array={crystalData.positions}
            itemSize={3}
          />
          <bufferAttribute
            attach="attributes-aSize"
            count={CRYSTAL_COUNT}
            array={crystalData.sizes}
            itemSize={1}
          />
          <bufferAttribute
            attach="attributes-aAngle"
            count={CRYSTAL_COUNT}
            array={crystalData.angles}
            itemSize={1}
          />
          <bufferAttribute
            attach="attributes-aRotSpeed"
            count={CRYSTAL_COUNT}
            array={crystalData.rotSpeeds}
            itemSize={1}
          />
          <bufferAttribute
            attach="attributes-aOpacity"
            count={CRYSTAL_COUNT}
            array={crystalData.opacities}
            itemSize={1}
          />
        </bufferGeometry>
        {/* @ts-ignore */}
        <crystalSnowMaterial
          ref={crystalMatRef}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
};

export default Snow;
