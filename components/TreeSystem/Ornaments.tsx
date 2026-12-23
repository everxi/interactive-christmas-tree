import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { generateTreeAttributes } from '../../utils/geometry';
import { THEMES, TREE_CONFIG } from '../../constants';
import { useStore } from '../../store';

const dummy = new THREE.Object3D();

const Ornaments: React.FC = () => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const morphProgress = useStore((state) => state.morphProgress);
  const theme = useStore((state) => state.theme);
  const themeConfig = THEMES[theme];

  const { chaosPositions, targetPositions, scales } = useMemo(
    () => generateTreeAttributes(TREE_CONFIG.ornamentCount, 'ornament'),
    []
  );

  // Easing function for JS
  const ease = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  useFrame(({ clock }) => {
    if (!meshRef.current) return;

    const t = ease(morphProgress);
    const time = clock.elapsedTime;

    for (let i = 0; i < TREE_CONFIG.ornamentCount; i++) {
      const ix = i * 3;
      
      // Interpolate position
      const cx = chaosPositions[ix];
      const cy = chaosPositions[ix+1];
      const cz = chaosPositions[ix+2];

      const tx = targetPositions[ix];
      const ty = targetPositions[ix+1];
      const tz = targetPositions[ix+2];

      dummy.position.set(
        THREE.MathUtils.lerp(cx, tx, t),
        THREE.MathUtils.lerp(cy, ty, t),
        THREE.MathUtils.lerp(cz, tz, t)
      );

      // Add gentle floating when scattered
      if (morphProgress < 0.5) {
        dummy.position.y += Math.sin(time + i) * 0.02;
      }

      // Scale up when formed
      const s = scales[i] * (0.5 + 0.5 * t);
      dummy.scale.set(s, s, s);

      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, TREE_CONFIG.ornamentCount]} castShadow receiveShadow>
      <sphereGeometry args={[0.3, 16, 16]} />
      <meshStandardMaterial 
        color={themeConfig.ornamentColor}
        roughness={0.1} 
        metalness={0.9} 
        emissive={themeConfig.ornamentEmissive}
        emissiveIntensity={0.2}
      />
    </instancedMesh>
  );
};

export default Ornaments;
