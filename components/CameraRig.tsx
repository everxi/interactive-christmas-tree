import React, { useRef, useEffect, useCallback } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CameraControls } from "@react-three/drei";
import { snowDynamics, useStore } from "../store";
import { TreeMorphState } from "../types";
import { DURATIONS, TREE_CONFIG } from "../constants";

const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

// World-space center of the tree-top Star (Tree group is at y = -2)
const STAR_WORLD_Y = TREE_CONFIG.treeHeight / 2 + 0.25 - 2; // 7.25

// Gaze pitch for the opening of the ride (degrees above horizontal).
// Only the look target changes; the camera position path is untouched.
const OPENING_PITCH_START_DEG = 12;
const OPENING_PITCH_END_DEG = 12;

const CameraRig: React.FC = () => {
  const controlsRef = useRef<CameraControls>(null);
  const {
    treeState,
    morphProgress,
    gestureTargetX,
    isCameraEnabled,
    ribbonProgress,
    setMorphProgress,
    setTreeState,
    setRibbonProgress,
  } = useStore((state) => state);

  const { camera, gl, size } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  const isMobilePortrait = aspect < 0.8;
  const overviewZ = isMobilePortrait ? 48.0 : 45.5;
  const overviewY = isMobilePortrait ? 8.3 : 7.2;

  const rideStartTime = useRef<number | null>(null);
  const prepareStartTime = useRef<number | null>(null);
  const prepareStartPos = useRef(new THREE.Vector3(0, 8.5, 50));
  const prepareStartTarget = useRef(new THREE.Vector3(0, 0, 0));
  const fireworkStartTime = useRef<number | null>(null);
  const ribbonFinishTime = useRef<number | null>(null);
  const prevAzimuthRef = useRef<number | null>(null);

  const isGatheredLocked =
    morphProgress >= 0.8 &&
    treeState !== TreeMorphState.SCATTERED;

  // Three-Act Cinematic Flight Choreography (88s flight + 2s approach = 90s total):
  // Act 1 (~20s): Low sweep around the tree base with a mild upward gaze.
  // Act 2 (~44s): Mid-tree cruise with gentle radial breathing waves.
  // Act 3 (~24s): Spiral approach toward the Star from slightly below, holding steady 1.5s at center.
  const getSpiralFrame = useCallback(
    (u: number) => {
      const clampedU = Math.max(0, Math.min(1, u));
      // Reserve final ~1.5s (1.5 / 88 ≈ 0.017) for a calm Star close-up hold
      const m = Math.min(1, clampedU / 0.983);

      // 3.0 total turns with smooth acceleration/deceleration across acts; finishes dead-front (+Z)
      const turnProgress =
        0.75 * smoothstep(0.0, 0.25, m) +
        1.5 * smoothstep(0.2, 0.75, m) +
        0.75 * smoothstep(0.7, 1.0, m);
      const angle = Math.PI / 2 + turnProgress * Math.PI * 2;

      const startRadius = isMobilePortrait ? 19.0 : 15.0;
      const midRadius = isMobilePortrait ? 13.5 : 11.0;
      const endRadius = isMobilePortrait ? 1.3 : 1.45;

      const baseOuter = THREE.MathUtils.lerp(
        startRadius,
        midRadius,
        smoothstep(0.0, 0.35, m)
      );
      const starApproach = smoothstep(0.68, 1.0, m);
      const baseRadius = THREE.MathUtils.lerp(
        baseOuter,
        endRadius,
        Math.pow(starApproach, 1.15)
      );

      // Gentle radial breathing during Act 2 mid-tree cruise
      const breathWindow =
        smoothstep(0.18, 0.3, m) * (1.0 - smoothstep(0.62, 0.74, m));
      const breathOffset =
        Math.sin((m - 0.22) * Math.PI * 4) *
        (isMobilePortrait ? 1.6 : 1.4) *
        breathWindow;
      const radius = baseRadius + breathOffset;

      // Height progression across the 3 acts (finishes slightly below Star center for a heroic upward angle)
      const starApproachY = STAR_WORLD_Y - 0.12;
      const camY =
        THREE.MathUtils.lerp(-9.2, -6.2, smoothstep(0.0, 0.25, m)) +
        THREE.MathUtils.lerp(0, 9.6, smoothstep(0.2, 0.75, m)) +
        THREE.MathUtils.lerp(0, starApproachY - 3.4, smoothstep(0.7, 1.0, m));

      const pos = new THREE.Vector3(
        Math.cos(angle) * radius,
        camY,
        Math.sin(angle) * radius
      );

      // Original look target: converges onto the Star center (7.25) from mid-flight onward.
      const legacyLookY =
        -1.5 +
        2.7 * smoothstep(0.05, 0.5, m) +
        (STAR_WORLD_Y - 1.2) * smoothstep(0.45, 0.92, m);

      // Keep the opening gaze at a gentle upward pitch instead of the old ~24° tilt.
      // Pitch is derived from the fixed camera position so the flight path is unchanged.
      const legacyPitch = Math.atan2(legacyLookY - camY, radius);
      const openingPitch = THREE.MathUtils.degToRad(
        OPENING_PITCH_START_DEG +
          (OPENING_PITCH_END_DEG - OPENING_PITCH_START_DEG) *
            smoothstep(0.15, 0.45, m)
      );
      const lookPitch = THREE.MathUtils.lerp(
        openingPitch,
        legacyPitch,
        smoothstep(0.4, 0.6, m)
      );
      const lookY = camY + Math.tan(lookPitch) * radius;
      const target = new THREE.Vector3(0, lookY, 0);

      return { pos, target };
    },
    [isMobilePortrait]
  );

  // Mouse Wheel Control (scatter/gather only after intro finishes)
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      const state = useStore.getState();
      if (state.isCameraEnabled && state.isHandDetected) return;

      if (
        state.treeState === TreeMorphState.INTRO_MORPH ||
        state.treeState === TreeMorphState.INTRO_RIBBON ||
        state.treeState === TreeMorphState.RIDE ||
        state.treeState === TreeMorphState.RIDE_RIBBON ||
        state.treeState === TreeMorphState.RIDE_FIREWORK ||
        state.treeState === TreeMorphState.RIDE_PREPARE
      ) {
        return;
      }

      const delta = e.deltaY * 0.0015;
      const current = state.morphProgress;
      const next = Math.max(0, Math.min(1, current + delta));

      state.setMorphProgress(next);

      if (next < 0.1 && state.treeState !== TreeMorphState.SCATTERED) {
        state.setTreeState(TreeMorphState.SCATTERED);
      } else if (next > 0.5 && state.treeState === TreeMorphState.SCATTERED) {
        state.setTreeState(TreeMorphState.TREE_SHAPE);
      }
    };

    const domElement = gl.domElement;
    domElement.addEventListener("wheel", handleWheel, { passive: true });
    return () => domElement.removeEventListener("wheel", handleWheel);
  }, [gl]);

  // Keyboard Controls (Horizontal rotation preserved; vertical disabled when gathered)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key))
        return;

      const state = useStore.getState();
      if (
        state.treeState === TreeMorphState.INTRO_MORPH ||
        state.treeState === TreeMorphState.INTRO_RIBBON ||
        state.treeState === TreeMorphState.RIDE ||
        state.treeState === TreeMorphState.RIDE_RIBBON ||
        state.treeState === TreeMorphState.RIDE_FIREWORK ||
        state.treeState === TreeMorphState.RIDE_PREPARE
      ) {
        return;
      }

      if (
        (e.key === "ArrowUp" || e.key === "ArrowDown") &&
        state.morphProgress >= 0.8
      ) {
        return;
      }

      e.preventDefault();
      if (!controlsRef.current) return;

      const rotSpeed = 0.05;
      const moveSpeed = 0.5;

      switch (e.key) {
        case "ArrowLeft":
          controlsRef.current.rotate(-rotSpeed, 0, true);
          break;
        case "ArrowRight":
          controlsRef.current.rotate(rotSpeed, 0, true);
          break;
        case "ArrowUp": {
          const t = new THREE.Vector3();
          const p = new THREE.Vector3();
          controlsRef.current.getTarget(t);
          controlsRef.current.getPosition(p);
          if (t.y < 10) {
            controlsRef.current.setTarget(t.x, t.y + moveSpeed, t.z, true);
            controlsRef.current.setPosition(p.x, p.y + moveSpeed, p.z, true);
          }
          break;
        }
        case "ArrowDown": {
          const t = new THREE.Vector3();
          const p = new THREE.Vector3();
          controlsRef.current.getTarget(t);
          controlsRef.current.getPosition(p);
          if (t.y > -9.0) {
            controlsRef.current.setTarget(t.x, t.y - moveSpeed, t.z, true);
            controlsRef.current.setPosition(p.x, p.y - moveSpeed, p.z, true);
          }
          break;
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Lock camera polar angle to max downward angle (1.4 rad) once gathered
  useEffect(() => {
    if (
      controlsRef.current &&
      isGatheredLocked &&
      treeState === TreeMorphState.TREE_SHAPE
    ) {
      controlsRef.current.rotatePolarTo(1.4, true);
    }
  }, [isGatheredLocked, treeState]);

  // Capture start pose when entering RIDE_PREPARE
  useEffect(() => {
    if (treeState === TreeMorphState.RIDE_PREPARE && controlsRef.current) {
      controlsRef.current.enabled = false;
      controlsRef.current.getPosition(prepareStartPos.current);
      controlsRef.current.getTarget(prepareStartTarget.current);
      prepareStartTime.current = null;
    }
  }, [treeState]);

  // Entering RIDE_FIREWORK: smoothly pull back from close-up Star to full Christmas Tree view
  useEffect(() => {
    if (treeState === TreeMorphState.RIDE_FIREWORK && controlsRef.current) {
      controlsRef.current.enabled = false;
      controlsRef.current.setLookAt(0, overviewY, overviewZ, 0, 0, 0, true);
    }
  }, [treeState, overviewY, overviewZ]);

  // Exit / Reset to TREE_SHAPE
  useEffect(() => {
    if (treeState === TreeMorphState.TREE_SHAPE && controlsRef.current) {
      controlsRef.current.enabled = true;
      rideStartTime.current = null;
      prepareStartTime.current = null;
      fireworkStartTime.current = null;
      ribbonFinishTime.current = null;
      controlsRef.current.setLookAt(0, overviewY, overviewZ, 0, 0, 0, true);
    }
  }, [treeState, overviewY, overviewZ]);

  useFrame((state, delta) => {
    // === OPENING PHASE 1: 7s SMOOTH ASSEMBLY ===
    if (treeState === TreeMorphState.INTRO_MORPH) {
      snowDynamics.isRotating = false;
      if (controlsRef.current) {
        controlsRef.current.enabled = true;
        controlsRef.current.rotatePolarTo(1.4, true);
      }
      const next = Math.min(1, morphProgress + delta / DURATIONS.introMorph);
      setMorphProgress(next);

      if (next >= 1) {
        setRibbonProgress(0);
        setTreeState(TreeMorphState.INTRO_RIBBON);
      }
      return;
    }

    // === OPENING PHASE 2 & JOURNEY PHASE 1: RIBBON + STAR ===
    if (
      treeState === TreeMorphState.INTRO_RIBBON ||
      treeState === TreeMorphState.RIDE_RIBBON
    ) {
      snowDynamics.isRotating = false;
      const next = Math.min(1, ribbonProgress + delta / DURATIONS.ribbon);
      setRibbonProgress(next);

      if (next >= 1) {
        if (ribbonFinishTime.current === null) {
          ribbonFinishTime.current = state.clock.elapsedTime;
        }

        if (state.clock.elapsedTime - ribbonFinishTime.current > DURATIONS.star) {
          ribbonFinishTime.current = null;
          if (treeState === TreeMorphState.INTRO_RIBBON) {
            setRibbonProgress(0);
            setTreeState(TreeMorphState.TREE_SHAPE);
          } else {
            setTreeState(TreeMorphState.RIDE_PREPARE);
          }
        }
      }
      return;
    }

    // === JOURNEY PHASE 2: SMOOTH APPROACH TO SPIRAL START (2s) ===
    if (treeState === TreeMorphState.RIDE_PREPARE) {
      snowDynamics.isRotating = false;
      if (controlsRef.current) controlsRef.current.enabled = false;

      if (prepareStartTime.current === null) {
        prepareStartTime.current = state.clock.elapsedTime;
      }

      const elapsed = state.clock.elapsedTime - prepareStartTime.current;
      const t = Math.min(1, elapsed / DURATIONS.ridePrepare);
      const eased = easeInOutCubic(t);

      const { pos: endPos, target: endTarget } = getSpiralFrame(0);
      camera.position.lerpVectors(prepareStartPos.current, endPos, eased);

      const currentLook = new THREE.Vector3().lerpVectors(
        prepareStartTarget.current,
        endTarget,
        eased
      );
      camera.lookAt(currentLook);

      if (t >= 1) {
        prepareStartTime.current = null;
        rideStartTime.current = null;
        setTreeState(TreeMorphState.RIDE);
      }
      return;
    }

    // === JOURNEY PHASE 3: 88s SPIRAL ASCENT & STAR APPROACH (Total 90s) ===
    if (treeState === TreeMorphState.RIDE) {
      snowDynamics.isRotating = false;
      if (controlsRef.current) controlsRef.current.enabled = false;

      if (rideStartTime.current === null) {
        rideStartTime.current = state.clock.elapsedTime;
      }

      // Hold the flight steady while a clicked Polaroid is being showcased;
      // once it slides back, the ride resumes from the same point.
      if (useStore.getState().showcasedPhotoIndex !== null) {
        rideStartTime.current += delta;
      }

      const elapsed = state.clock.elapsedTime - rideStartTime.current;
      const u = Math.min(elapsed / DURATIONS.ride, 1.0);

      const { pos, target } = getSpiralFrame(u);
      camera.position.copy(pos);
      camera.lookAt(target);

      if (u >= 1.0) {
        rideStartTime.current = null;
        setTreeState(TreeMorphState.RIDE_FIREWORK);
      }
      return;
    }

    // === JOURNEY PHASE 4: HANABI FINALE FIREWORKS ===
    if (treeState === TreeMorphState.RIDE_FIREWORK) {
      snowDynamics.isRotating = false;
      if (fireworkStartTime.current === null) {
        fireworkStartTime.current = state.clock.elapsedTime;
      }
      const elapsed = state.clock.elapsedTime - fireworkStartTime.current;

      if (elapsed > DURATIONS.firework) {
        fireworkStartTime.current = null;
        setTreeState(TreeMorphState.TREE_SHAPE);
      }
      return;
    }

    // === INTERACTIVE MODE ===
    if (controlsRef.current) {
      if (!controlsRef.current.enabled) controlsRef.current.enabled = true;

      const currentAz = controlsRef.current.azimuthAngle;
      if (prevAzimuthRef.current !== null) {
        const dAz = Math.abs(currentAz - prevAzimuthRef.current);
        snowDynamics.isRotating = dAz > 0.0012;
      } else {
        snowDynamics.isRotating = false;
      }
      prevAzimuthRef.current = currentAz;

      const store = useStore.getState();
      if (
        isCameraEnabled &&
        store.isHandDetected &&
        gestureTargetX !== null
      ) {
        const targetAzimuth = gestureTargetX * Math.PI;
        const targetPolar = isGatheredLocked
          ? 1.4
          : Math.PI / 2 + (store.gestureTargetY ?? 0) * (Math.PI / 6);
        controlsRef.current.rotateTo(targetAzimuth, targetPolar, true);
      }
    }
  });

  return (
    <CameraControls
      ref={controlsRef}
      makeDefault
      minPolarAngle={1.4}
      maxPolarAngle={isGatheredLocked ? 1.4 : 1.85}
      minDistance={15}
      maxDistance={75}
      smoothTime={1.0}
      dollySpeed={0.5}
    />
  );
};

export default CameraRig;
