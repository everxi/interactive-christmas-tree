import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TREE_CONFIG } from '../../constants';
import { snowDynamics } from '../../store';

const SHED_COUNT = 900;

interface ShedParticleMeta {
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  active: boolean;
}

const SheddingSnow: React.FC = () => {
  const pointsRef = useRef<THREE.Points>(null);
  const materialRef = useRef<THREE.PointsMaterial>(null);

  const { positions, meta } = useMemo(() => {
    const pos = new Float32Array(SHED_COUNT * 3);
    const items: ShedParticleMeta[] = [];
    for (let i = 0; i < SHED_COUNT; i++) {
      pos[i * 3] = 0;
      pos[i * 3 + 1] = -999;
      pos[i * 3 + 2] = 0;
      items.push({ vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1.5, active: false });
    }
    return { positions: pos, meta: items };
  }, []);

  const spawnIdx = useRef(0);

  useFrame((_, delta) => {
    if (!pointsRef.current || !materialRef.current) return;

    const posAttr = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const baseY = -TREE_CONFIG.treeHeight / 2 - 0.5;

    // Emit shed flakes from the cone surface while shedding pulse / rapid decay occurs
    const shedStrength = snowDynamics.shedPulse;
    if (shedStrength > 0.05) {
      const emitCount = Math.min(45, Math.ceil(shedStrength * 36));
      for (let e = 0; e < emitCount; e++) {
        const idx = spawnIdx.current;
        spawnIdx.current = (spawnIdx.current + 1) % SHED_COUNT;

        const yNorm = Math.pow(Math.random(), 1.2);
        const y = yNorm * TREE_CONFIG.treeHeight - TREE_CONFIG.treeHeight / 2;
        const r = (1 - yNorm) * TREE_CONFIG.treeRadius * (0.75 + Math.random() * 0.3);
        const theta = Math.random() * Math.PI * 2;

        const px = Math.cos(theta) * r;
        const pz = Math.sin(theta) * r;

        arr[idx * 3] = px;
        arr[idx * 3 + 1] = y;
        arr[idx * 3 + 2] = pz;

        const outward = 1.0 + Math.random() * 2.4;
        meta[idx].vx = Math.cos(theta) * outward + (Math.random() - 0.5) * 0.8;
        meta[idx].vy = -(0.8 + Math.random() * 2.2);
        meta[idx].vz = Math.sin(theta) * outward + (Math.random() - 0.5) * 0.8;
        meta[idx].life = 0;
        meta[idx].maxLife = 1.0 + Math.random() * 0.9;
        meta[idx].active = true;
      }
      snowDynamics.shedPulse = Math.max(0, snowDynamics.shedPulse - delta * 1.4);
    }

    let anyActive = false;
    for (let i = 0; i < SHED_COUNT; i++) {
      const m = meta[i];
      if (!m.active) continue;

      m.life += delta;
      if (m.life >= m.maxLife || arr[i * 3 + 1] < baseY) {
        m.active = false;
        arr[i * 3 + 1] = -999;
        continue;
      }

      anyActive = true;
      m.vy -= 5.8 * delta; // Gravity
      m.vx *= 1 - delta * 0.6;
      m.vz *= 1 - delta * 0.6;

      arr[i * 3] += m.vx * delta;
      arr[i * 3 + 1] += m.vy * delta;
      arr[i * 3 + 2] += m.vz * delta;
    }

    if (anyActive || shedStrength > 0.05) {
      posAttr.needsUpdate = true;
    }
    materialRef.current.opacity = anyActive ? 0.85 : 0;
  });

  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={SHED_COUNT}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        ref={materialRef}
        color="#eef7ff"
        size={0.22}
        transparent
        opacity={0}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};

export default SheddingSnow;
