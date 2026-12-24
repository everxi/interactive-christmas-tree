import React, { useEffect, useRef } from 'react';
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

const FULL_SNOW_SECONDS = 120.0; // 2 minutes from bare to full snow coverage

const smoothstep01 = (x: number): number => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

const ChristmasTree: React.FC = () => {
  const groupRef = useRef<THREE.Group>(null);
  const morphProgress = useStore((state) => state.morphProgress);
  const treeState = useStore((state) => state.treeState);
  const prevTreeStateRef = useRef(treeState);

  // Shake the accumulated snow off when the fireworks finale begins, or when
  // the rider exits the journey back to the static view.
  useEffect(() => {
    const prev = prevTreeStateRef.current;
    if (prev === treeState) return;
    const wasRide =
      prev === TreeMorphState.RIDE_RIBBON ||
      prev === TreeMorphState.RIDE_PREPARE ||
      prev === TreeMorphState.RIDE ||
      prev === TreeMorphState.RIDE_FIREWORK;
    const fireworksStarted =
      prev === TreeMorphState.RIDE &&
      treeState === TreeMorphState.RIDE_FIREWORK;
    const exitedRide =
      wasRide && treeState === TreeMorphState.TREE_SHAPE;
    if (
      (fireworksStarted || exitedRide) &&
      snowDynamics.accumulation > 0.001
    ) {
      snowDynamics.shedding = true;
      snowDynamics.shedPulse = Math.max(
        snowDynamics.shedPulse,
        Math.min(1.0, snowDynamics.accumulation * 1.15)
      );
    }
    prevTreeStateRef.current = treeState;
  }, [treeState]);

  useFrame((_, delta) => {
    if (groupRef.current) {
      const targetScale = THREE.MathUtils.lerp(3.0, 1.0, morphProgress);
      const currentScale = groupRef.current.scale.x;
      const smoothScale = THREE.MathUtils.lerp(currentScale, targetScale, 0.1);
      groupRef.current.scale.setScalar(smoothScale);
    }

    // Progressive snow accumulation (120 seconds) & shedding.
    // RIDE_FIREWORK is deliberately excluded from accumulation: the finale
    // starts by shaking the snow off.
    const isRideAccumulating =
      treeState === TreeMorphState.RIDE_RIBBON ||
      treeState === TreeMorphState.RIDE_PREPARE ||
      treeState === TreeMorphState.RIDE;
    const isGatheredSteady =
      treeState === TreeMorphState.TREE_SHAPE &&
      morphProgress > 0.95 &&
      !snowDynamics.isRotating;

    if (snowDynamics.shedding) {
      // Shedding overrides accumulation: at ride start, at firework start,
      // and after the rider exits the journey.
      snowDynamics.stillTimer = 0;
      if (snowDynamics.accumulation > 0.001) {
        if (snowDynamics.accumulation > 0.08 && snowDynamics.shedPulse < 0.35) {
          snowDynamics.shedPulse = Math.min(1.0, snowDynamics.accumulation * 1.15);
        }
        const decaySpeed =
          treeState === TreeMorphState.SCATTERED || isRideAccumulating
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
        snowDynamics.shedding = false;
      }
    } else if (isRideAccumulating) {
      // Snow keeps settling throughout the journey, at the same rate as the
      // gathered TREE_SHAPE view, up to the start of the fireworks finale.
      snowDynamics.stillTimer = 0;
      snowDynamics.progress = Math.min(
        1.0,
        snowDynamics.progress + delta / FULL_SNOW_SECONDS
      );
      snowDynamics.accumulation = smoothstep01(snowDynamics.progress);
    } else if (isGatheredSteady) {
      snowDynamics.stillTimer += delta;
      // Gentle 2.0s pause before snow first starts settling, then 120s to
      // full coverage. Once started (e.g. after a ride), resume immediately.
      const settlingDelay = snowDynamics.progress > 0 ? 0 : 2.0;
      if (snowDynamics.stillTimer > settlingDelay) {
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
        const decaySpeed = treeState === TreeMorphState.SCATTERED ? 0.65 : 0.45;
        snowDynamics.accumulation = Math.max(
          0,
          snowDynamics.accumulation - delta * decaySpeed
        );
        snowDynamics.progress = snowDynamics.accumulation;
      } else {
        snowDynamics.accumulation = 0;
        snowDynamics.progress = 0;
        snowDynamics.shedding = false;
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
