import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import Foliage from './Foliage';
import Ornaments from './Ornaments';
import Gifts from './Gifts';
import Ribbon from './Ribbon';
import Star from './Star';
import BaseRings from './BaseRings';
import Polaroids from './Polaroids';
import GroundSnow from './GroundSnow';
import SheddingSnow from './SheddingSnow';
import { snowDynamics, useStore } from '../../store';
import { TreeMorphState } from '../../types';

const FULL_SNOW_SECONDS = 120.0; // 2 minutes from start to full snow coverage

const smoothstep01 = (x: number): number => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

const ChristmasTree: React.FC = () => {
  const groupRef = useRef<THREE.Group>(null);
  const morphProgress = useStore((state) => state.morphProgress);
  const treeState = useStore((state) => state.treeState);

  useFrame((_, delta) => {
    if (groupRef.current) {
      const targetScale = THREE.MathUtils.lerp(3.0, 1.0, morphProgress);
      const currentScale = groupRef.current.scale.x;
      const smoothScale = THREE.MathUtils.lerp(currentScale, targetScale, 0.1);
      groupRef.current.scale.setScalar(smoothScale);
    }

    // Progressive snow accumulation (4 minutes) & shedding
    const isGatheredSteady =
      treeState === TreeMorphState.TREE_SHAPE &&
      morphProgress > 0.95 &&
      !snowDynamics.isRotating;

    if (isGatheredSteady) {
      snowDynamics.stillTimer += delta;
      // Gentle 2.0s pause before snow starts settling, then 4 minutes (240s) to full coverage
      if (snowDynamics.stillTimer > 2.0) {
        snowDynamics.progress = Math.min(
          1.0,
          snowDynamics.progress + delta / FULL_SNOW_SECONDS
        );
        snowDynamics.accumulation = smoothstep01(snowDynamics.progress);
      }
    } else {
      snowDynamics.stillTimer = 0;
      if (snowDynamics.accumulation > 0.001) {
        if (snowDynamics.accumulation > 0.08 && snowDynamics.shedPulse < 0.35) {
          snowDynamics.shedPulse = Math.min(1.0, snowDynamics.accumulation * 1.15);
        }
        const decaySpeed =
          treeState === TreeMorphState.SCATTERED ||
          treeState === TreeMorphState.RIDE_RIBBON ||
          treeState === TreeMorphState.RIDE_PREPARE ||
          treeState === TreeMorphState.RIDE
            ? 0.65
            : 0.45;
        snowDynamics.accumulation = Math.max(
          0,
          snowDynamics.accumulation - delta * decaySpeed
        );
        snowDynamics.progress = snowDynamics.accumulation;
      } else {
        snowDynamics.accumulation = 0;
        snowDynamics.progress = 0;
      }
    }
  });

  return (
    <group ref={groupRef}>
      <Foliage />
      <Ornaments />
      <Gifts />
      <Polaroids />
      {morphProgress > 0.6 && <BaseRings />}
      <GroundSnow />
      <SheddingSnow />
      <Ribbon />
      <Star />
    </group>
  );
};

export default ChristmasTree;
