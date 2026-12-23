import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { generateSpiralPath } from '../../utils/geometry';
import { THEMES, TREE_CONFIG } from '../../constants';
import { useStore } from '../../store';
import { TreeMorphState } from '../../types';
import './Shaders';

const Ribbon: React.FC = () => {
  // @ts-ignore
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const { ribbonProgress, treeState, theme } = useStore((state) => state);
  
  // Use slightly larger radius than tree to wrap around it
  const path = useMemo(
    () => generateSpiralPath(TREE_CONFIG.treeHeight, TREE_CONFIG.treeRadius + 0.2, 5.5),
    []
  );

  const { positions, progressAttr, scales } = useMemo(() => {
    const count = 5000;
    const pos = new Float32Array(count * 3);
    const prog = new Float32Array(count);
    const sc = new Float32Array(count);
    
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const point = path.getPointAt(t);
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * 0.4;
      
      pos[i * 3] = point.x + Math.cos(angle) * radius;
      pos[i * 3 + 1] = point.y + (Math.random() - 0.5) * 0.3;
      pos[i * 3 + 2] = point.z + Math.sin(angle) * radius;
      
      prog[i] = t;
      sc[i] = Math.random();
    }
    
    return { positions: pos, progressAttr: prog, scales: sc };
  }, [path]);

  const color = useMemo(() => new THREE.Color(THEMES[theme].ribbon), [theme]);

  useEffect(() => {
    if (materialRef.current) {
      materialRef.current.uniforms.uColor.value.set(THEMES[theme].ribbon);
    }
  }, [theme]);

  useFrame(({ clock }, delta) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = clock.elapsedTime;
      
      let targetOpacity = 0.0;
      const isRibbonPhase =
        treeState === TreeMorphState.RIDE_RIBBON ||
        treeState === TreeMorphState.INTRO_RIBBON;

      if (isRibbonPhase) {
        targetOpacity = ribbonProgress < 0.99 ? 1.0 : 0.0;
      }
      
      const currentOpacity = materialRef.current.uniforms.uOpacityMultiplier.value;
      materialRef.current.uniforms.uOpacityMultiplier.value = THREE.MathUtils.lerp(
        currentOpacity,
        targetOpacity,
        delta * 3.0
      );
      
      materialRef.current.uniforms.uVisibleProgress.value = ribbonProgress;
    }
  });

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={positions.length / 3} array={positions} itemSize={3} />
        <bufferAttribute attach="attributes-aProgress" count={progressAttr.length} array={progressAttr} itemSize={1} />
        <bufferAttribute attach="attributes-aScale" count={scales.length} array={scales} itemSize={1} />
      </bufferGeometry>
      {/* @ts-ignore */}
      <ribbonParticleMaterial 
        ref={materialRef} 
        uColor={color}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};

export default Ribbon;
