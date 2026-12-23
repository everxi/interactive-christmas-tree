import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TREE_CONFIG } from '../../constants';
import { snowDynamics } from '../../store';
import './Shaders';

const GROUND_SNOW_COUNT = 5500;

const GroundSnow: React.FC = () => {
  // @ts-ignore
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const discMaterialRef = useRef<THREE.MeshBasicMaterial>(null);

  const { positions, seeds, sizes } = useMemo(() => {
    const pos = new Float32Array(GROUND_SNOW_COUNT * 3);
    const sd = new Float32Array(GROUND_SNOW_COUNT);
    const sz = new Float32Array(GROUND_SNOW_COUNT);
    const maxRadius = TREE_CONFIG.treeRadius * 1.85;
    const baseY = -TREE_CONFIG.treeHeight / 2 - 0.52;

    for (let i = 0; i < GROUND_SNOW_COUNT; i++) {
      // Concentric soft distribution weighted slightly denser near the tree base
      const r = Math.pow(Math.random(), 0.72) * maxRadius;
      const theta = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(theta) * r;
      pos[i * 3 + 1] = baseY + (Math.random() - 0.5) * 0.08;
      pos[i * 3 + 2] = Math.sin(theta) * r;

      sd[i] = Math.random();
      sz[i] = 2.5 + Math.random() * 5.0;
    }

    return { positions: pos, seeds: sd, sizes: sz };
  }, []);

  const radialTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
      grad.addColorStop(0, 'rgba(235, 246, 255, 0.55)');
      grad.addColorStop(0.55, 'rgba(215, 235, 255, 0.28)');
      grad.addColorStop(1, 'rgba(215, 235, 255, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    }
    const tex = new THREE.CanvasTexture(canvas);
    return tex;
  }, []);

  useFrame((state) => {
    const snow = snowDynamics.accumulation;
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = state.clock.elapsedTime;
      materialRef.current.uniforms.uSnow.value = snow;
      materialRef.current.uniforms.uPixelRatio.value = state.viewport.dpr;
    }
    if (discMaterialRef.current) {
      discMaterialRef.current.opacity = snow * 0.55;
    }
  });

  const baseY = -TREE_CONFIG.treeHeight / 2 - 0.56;

  return (
    <group>
      {/* Soft frosted snow blanket on the ground */}
      <mesh position={[0, baseY, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[TREE_CONFIG.treeRadius * 1.9, 64]} />
        <meshBasicMaterial
          ref={discMaterialRef}
          map={radialTexture}
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Sparkling snow drift particles */}
      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={GROUND_SNOW_COUNT}
            array={positions}
            itemSize={3}
          />
          <bufferAttribute
            attach="attributes-aSeed"
            count={GROUND_SNOW_COUNT}
            array={seeds}
            itemSize={1}
          />
          <bufferAttribute
            attach="attributes-aSize"
            count={GROUND_SNOW_COUNT}
            array={sizes}
            itemSize={1}
          />
        </bufferGeometry>
        {/* @ts-ignore */}
        <groundSnowMaterial
          ref={materialRef}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
};

export default GroundSnow;
