import React from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Environment, PerspectiveCamera } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import ChristmasTree from './TreeSystem';
import WishSystem from './WishSystem';
import Snow from './Snow';
import ShootingStars from './ShootingStars';
import CameraRig from './CameraRig';
import { THEMES } from '../constants';
import { useStore } from '../store';

// Self-hosted HDR environment so the scene does not depend on an overseas
// CDN (raw.githack.com) at runtime.
const ENVIRONMENT_HDR = `${import.meta.env.BASE_URL || "/"}static/env/potsdamer_platz_1k.hdr`;

const ResponsiveCamera: React.FC = () => {
  const { size } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  const isMobilePortrait = aspect < 0.8;
  const fov = isMobilePortrait ? 48 : 40;
  const initialZ = isMobilePortrait ? 48.0 : 45.5;
  const initialY = isMobilePortrait ? 8.3 : 7.2;

  return <PerspectiveCamera makeDefault position={[0, initialY, initialZ]} fov={fov} />;
};

const Scene: React.FC = () => {
  const theme = useStore((state) => state.theme);
  const themeConfig = THEMES[theme];

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      gl={{ 
        antialias: false, 
        powerPreference: "high-performance",
        alpha: false,
        stencil: false,
        depth: true
      }}
    >
      <color attach="background" args={[themeConfig.background]} />

      <ResponsiveCamera />

      {/* Camera Rig handles all controls (Mouse, Keyboard, Gesture, Opening & Journey) */}
      <CameraRig />

      {/* Lighting */}
      <ambientLight intensity={0.1} color="#330011" />
      <spotLight 
        position={[20, 30, 10]} 
        angle={0.5} 
        penumbra={1} 
        intensity={2} 
        color="#fff0f5" 
      />
      <pointLight position={[-10, 5, -10]} intensity={1.5} color={themeConfig.starEmissive} />

      {/* 
         Content Group: 
         - Positioned at Y=-2 to elevate the tree structure relative to the center 
      */}
      <group position={[0, -2, 0]}>
        <ChristmasTree />
        <WishSystem />
      </group>

      <Snow />
      <ShootingStars />

      {/* Post Processing */}
      <EffectComposer disableNormalPass>
        {/* Cinematic Bloom */}
        <Bloom 
          luminanceThreshold={0.2} 
          mipmapBlur 
          intensity={1.2} 
          radius={0.6} 
          levels={8}
        />
        <Vignette eskil={false} offset={0.1} darkness={1.0} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
      
      <Environment files={ENVIRONMENT_HDR} />
    </Canvas>
  );
};

export default Scene;
