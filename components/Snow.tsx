import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { THEMES } from '../constants';
import { useStore } from '../store';
import { TreeMorphState } from '../types';
import './TreeSystem/Shaders';

const CRYSTAL_COUNT = 72;
// Continuous time over which the opening flakes launch from above the view.
const SNOW_STREAM_SECONDS = 2.5;

// Place every flake on a random ray just above the current camera view, with
// a launch delay expressed as extra height (speed * delay). The result is a
// smooth stream entering from the top edge instead of a full-screen fade-in.
const spawnSnowAboveView = (
  camera: THREE.PerspectiveCamera,
  positions: Float32Array,
  speeds: Float32Array,
  count: number
) => {
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  const origin = camera.getWorldPosition(new THREE.Vector3());
  const ray = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const ndcX = (Math.random() * 2 - 1) * 1.05;
    const distance = 15 + Math.random() * 60;
    ray.set(ndcX, 1.0, 0.5).unproject(camera).sub(origin).normalize();

    const topX = origin.x + ray.x * distance;
    const topY = origin.y + ray.y * distance;
    const topZ = origin.z + ray.z * distance;
    const delay = Math.random() * SNOW_STREAM_SECONDS;

    positions[i * 3] = topX;
    positions[i * 3 + 1] = topY + speeds[i] * delay;
    positions[i * 3 + 2] = topZ;
  }
};

const Snow: React.FC = () => {
  const count = 2000;
  const mesh = useRef<THREE.Points>(null);
  const crystalMesh = useRef<THREE.Points>(null);
  const groupRef = useRef<THREE.Group>(null);
  // @ts-ignore
  const crystalMatRef = useRef<THREE.ShaderMaterial>(null);
  const simulatedTime = useRef(0);
  const hasStartedRef = useRef(false);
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

    // Keep the ambient snowfall out of the tree-assembly intro. Once the
    // ribbon particles begin wrapping, launch a stream of flakes from above
    // the current camera view so the snow falls in from the top edge.
    if (!hasStartedRef.current) {
      if (store.treeState === TreeMorphState.INTRO_MORPH) return;
      hasStartedRef.current = true;
      if (groupRef.current) groupRef.current.visible = true;
      spawnSnowAboveView(
        state.camera as THREE.PerspectiveCamera,
        positions,
        speeds,
        count
      );
      spawnSnowAboveView(
        state.camera as THREE.PerspectiveCamera,
        crystalData.positions,
        crystalData.speeds,
        CRYSTAL_COUNT
      );
    }
    if (groupRef.current && !groupRef.current.visible) {
      groupRef.current.visible = true;
    }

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
          color={snowColor}
          size={0.2}
          transparent
          opacity={0.8}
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
