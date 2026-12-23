import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { fillTreeColors, generateTreeAttributes } from '../../utils/geometry';
import { THEMES, TREE_CONFIG } from '../../constants';
import { snowDynamics, useStore } from '../../store';
import './Shaders';

const Foliage: React.FC = () => {
  const pointsRef = useRef<THREE.Points>(null);
  const colorAttrRef = useRef<THREE.BufferAttribute>(null);
  // @ts-ignore
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const morphProgress = useStore((state) => state.morphProgress);
  const lastAbsorptionTime = useStore((state) => state.lastAbsorptionTime);
  const theme = useStore((state) => state.theme);

  const { chaosPositions, targetPositions, scales, colors } = useMemo(
    () => generateTreeAttributes(TREE_CONFIG.foliageCount, 'foliage'),
    []
  );

  useEffect(() => {
    fillTreeColors(colors, TREE_CONFIG.foliageCount, 'foliage', THEMES[theme]);
    if (colorAttrRef.current) {
      colorAttrRef.current.needsUpdate = true;
    }
  }, [theme, colors]);

  useFrame((state) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = state.clock.elapsedTime;
      materialRef.current.uniforms.uProgress.value = morphProgress;
      materialRef.current.uniforms.uPixelRatio.value = state.viewport.dpr;
      materialRef.current.uniforms.uSnow.value = snowDynamics.accumulation;

      const diff = (Date.now() / 1000) - lastAbsorptionTime;
      let boost = 0;
      if (diff >= 0 && diff < 1.5) {
        boost = Math.max(0, 1.0 - (diff / 1.5));
        boost = Math.pow(boost, 2);
      }
      materialRef.current.uniforms.uBoost.value = boost;
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={chaosPositions.length / 3}
          array={chaosPositions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-aTargetPosition"
          count={targetPositions.length / 3}
          array={targetPositions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-aScale"
          count={scales.length}
          array={scales}
          itemSize={1}
        />
        <bufferAttribute
          ref={colorAttrRef}
          attach="attributes-aColor"
          count={colors.length / 3}
          array={colors}
          itemSize={3}
        />
      </bufferGeometry>
      {/* @ts-ignore */}
      <foliageMaterial 
        ref={materialRef} 
        transparent 
        depthWrite={false} 
        blending={THREE.AdditiveBlending} 
        uSize={6.0}
      />
    </points>
  );
};

export default Foliage;
