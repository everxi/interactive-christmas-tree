import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../store';

const MAX_METEORS = 10;
const TRAIL_POINTS = 28;
const TOTAL_POINTS = MAX_METEORS * TRAIL_POINTS;

interface MeteorInstance {
  active: boolean;
  startTime: number;
  delay: number;
  duration: number;
  origin: THREE.Vector3;
  velocity: THREE.Vector3;
  tailLength: number;
  headColor: THREE.Color;
  tailColor: THREE.Color;
}

const ShootingStars: React.FC = () => {
  const pointsRef = useRef<THREE.Points>(null);
  const hourlyCelebrationCount = useStore((state) => state.hourlyCelebrationCount);
  const prevHourlyCount = useRef(hourlyCelebrationCount);
  const { camera } = useThree();

  const nextAmbientSpawn = useRef(2.5 + Math.random() * 4.5);
  const elapsedRef = useRef(0);

  const meteors = useMemo<MeteorInstance[]>(() => {
    return Array.from({ length: MAX_METEORS }).map(() => ({
      active: false,
      startTime: 0,
      delay: 0,
      duration: 1.2,
      origin: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      tailLength: 18,
      headColor: new THREE.Color('#ffffff'),
      tailColor: new THREE.Color('#93c5fd'),
    }));
  }, []);

  const { positions, colors } = useMemo(() => {
    const pos = new Float32Array(TOTAL_POINTS * 3);
    const col = new Float32Array(TOTAL_POINTS * 3);
    for (let i = 0; i < TOTAL_POINTS; i++) {
      pos[i * 3 + 1] = -999;
    }
    return { positions: pos, colors: col };
  }, []);

  const spawnMeteor = (delay: number = 0, isCelebration: boolean = false) => {
    const slot = meteors.find((m) => !m.active);
    if (!slot) return;

    // Position meteor along the distant sky in front of the current camera heading
    const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    camDir.y = 0;
    if (camDir.lengthSq() < 0.001) camDir.set(0, 0, -1);
    camDir.normalize();

    const right = new THREE.Vector3().crossVectors(camDir, new THREE.Vector3(0, 1, 0)).normalize();

    const dist = 55 + Math.random() * 25;
    const lateralSign = Math.random() > 0.5 ? 1 : -1;
    const lateralStart = lateralSign * (18 + Math.random() * 26);
    const startY = 18 + Math.random() * 18;

    const centerAnchor = camDir.clone().multiplyScalar(dist);
    slot.origin
      .copy(centerAnchor)
      .addScaledVector(right, lateralStart)
      .add(new THREE.Vector3(0, startY, 0));

    // Diagonal downward streak across the horizon
    const speed = isCelebration ? 38 + Math.random() * 14 : 30 + Math.random() * 14;
    const dir = right
      .clone()
      .multiplyScalar(-lateralSign * (0.85 + Math.random() * 0.35))
      .add(new THREE.Vector3(0, -(0.38 + Math.random() * 0.25), (Math.random() - 0.5) * 0.2))
      .normalize();

    slot.velocity.copy(dir).multiplyScalar(speed);
    slot.duration = isCelebration ? 1.1 + Math.random() * 0.5 : 0.9 + Math.random() * 0.5;
    slot.tailLength = isCelebration ? 16 + Math.random() * 8 : 11 + Math.random() * 6;
    slot.startTime = elapsedRef.current;
    slot.delay = delay;
    slot.active = true;

    slot.headColor.set('#ffffff');
    slot.tailColor.set(Math.random() > 0.45 ? '#bae6fd' : '#fde68a');
  };

  // Trigger a meteor shower on top-of-the-hour celebration
  useEffect(() => {
    if (hourlyCelebrationCount > prevHourlyCount.current) {
      const showerCount = 5;
      for (let i = 0; i < showerCount; i++) {
        spawnMeteor(i * 0.32, true);
      }
    }
    prevHourlyCount.current = hourlyCelebrationCount;
  }, [hourlyCelebrationCount]);

  useFrame((_, delta) => {
    elapsedRef.current += delta;
    const now = elapsedRef.current;

    // Random ambient shooting stars
    if (now >= nextAmbientSpawn.current) {
      spawnMeteor(0, false);
      if (Math.random() < 0.25) {
        spawnMeteor(0.45, false);
      }
      nextAmbientSpawn.current = now + 5.0 + Math.random() * 6.0;
    }

    if (!pointsRef.current) return;
    const posAttr = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const colAttr = pointsRef.current.geometry.attributes.color as THREE.BufferAttribute;
    const posArr = posAttr.array as Float32Array;
    const colArr = colAttr.array as Float32Array;

    let anyUpdated = false;
    const dirVec = new THREE.Vector3();
    const headPos = new THREE.Vector3();
    const tempCol = new THREE.Color();

    for (let mIdx = 0; mIdx < MAX_METEORS; mIdx++) {
      const m = meteors[mIdx];
      const baseOffset = mIdx * TRAIL_POINTS;

      if (!m.active) continue;

      const t = now - m.startTime - m.delay;
      if (t < 0) {
        // Keep hidden while waiting for staggered delay
        for (let p = 0; p < TRAIL_POINTS; p++) {
          posArr[(baseOffset + p) * 3 + 1] = -999;
        }
        anyUpdated = true;
        continue;
      }

      const progress = t / m.duration;
      if (progress >= 1.0) {
        m.active = false;
        for (let p = 0; p < TRAIL_POINTS; p++) {
          posArr[(baseOffset + p) * 3 + 1] = -999;
        }
        anyUpdated = true;
        continue;
      }

      anyUpdated = true;
      // Smooth fade in & fade out envelope
      const fadeEnvelope =
        Math.min(1, progress / 0.15) * Math.min(1, (1.0 - progress) / 0.3);

      headPos.copy(m.origin).addScaledVector(m.velocity, t);
      dirVec.copy(m.velocity).normalize();

      for (let p = 0; p < TRAIL_POINTS; p++) {
        const frac = p / (TRAIL_POINTS - 1); // 0 = head, 1 = tail tip
        const distBack = frac * m.tailLength * Math.min(1, progress * 2.5);
        const idx3 = (baseOffset + p) * 3;

        posArr[idx3] = headPos.x - dirVec.x * distBack;
        posArr[idx3 + 1] = headPos.y - dirVec.y * distBack;
        posArr[idx3 + 2] = headPos.z - dirVec.z * distBack;

        const intensity = Math.pow(1.0 - frac, 2.2) * fadeEnvelope * (p === 0 ? 1.5 : 1.0);
        tempCol.lerpColors(m.headColor, m.tailColor, frac);

        colArr[idx3] = tempCol.r * intensity;
        colArr[idx3 + 1] = tempCol.g * intensity;
        colArr[idx3 + 2] = tempCol.b * intensity;
      }
    }

    if (anyUpdated) {
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }
  });

  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={TOTAL_POINTS}
          array={positions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-color"
          count={TOTAL_POINTS}
          array={colors}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        vertexColors
        size={0.55}
        transparent
        opacity={0.95}
        sizeAttenuation
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};

export default ShootingStars;
