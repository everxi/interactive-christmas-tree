import React, { useEffect, useRef, useMemo, useState, useCallback } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../store';
import { TREE_CONFIG, THEMES } from '../constants';
import { TreeMorphState } from '../types';
import './TreeSystem/Shaders';

type HanabiStyle = 'chrysanthemum' | 'peony' | 'kamuro' | 'saturn' | 'senrin';

interface ActiveWish {
  id: number;
  startTime: number;
  curve: THREE.Curve<THREE.Vector3>;
}

interface LaunchingShell {
  id: number;
  startTime: number;
  flightMs: number;
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  style: HanabiStyle;
  scale: number;
  particleCount: number;
  primaryColor: string;
  secondaryColor: string;
}

interface Explosion {
  id: number;
  startTime: number;
  durationMs: number;
  position: THREE.Vector3;
  style: HanabiStyle;
  scale: number;
  pointSize: number;
  positions: Float32Array;
  velocities: Float32Array;
  colors: Float32Array;
  particleCount: number;
  dragFactor: number;
  gravity: number;
}

interface ScheduledShell {
  launchAt: number;
  targetPos: THREE.Vector3;
  style: HanabiStyle;
  scale: number;
  particleCount: number;
  primaryColor: string;
  secondaryColor: string;
}

const HANABI_COLORS = [
  '#FFD98A', // Warm Gold
  '#FFC1D9', // Sakura Pink
  '#CFE9FF', // Ice Blue
  '#CFF5EC', // Mint Cyan
  '#E9D5FF', // Soft Lavender
  '#FFB48A', // Coral Amber
  '#FFFFFF', // Pure Silver White
];

const buildHanabiGeometry = (
  style: HanabiStyle,
  count: number,
  primaryHex: string,
  secondaryHex: string
) => {
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  const primary = new THREE.Color(primaryHex);
  const secondary = new THREE.Color(secondaryHex);
  const gold = new THREE.Color('#FFD98A');
  const white = new THREE.Color('#FFFFFF');
  const tmpColor = new THREE.Color();

  // Golden angle for clean Fibonacci sphere distribution
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  if (style === 'saturn') {
    const ringCount = Math.floor(count * 0.68);
    const coreCount = count - ringCount;
    const tiltX = (Math.random() - 0.5) * 0.9 + 0.35;
    const tiltZ = (Math.random() - 0.5) * 0.8;
    const rotEuler = new THREE.Euler(tiltX, 0, tiltZ);
    const dir = new THREE.Vector3();

    for (let i = 0; i < count; i++) {
      if (i < ringCount) {
        const theta = (i / ringCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.04;
        const speed = 17.5 + (Math.random() - 0.5) * 1.4;
        dir.set(Math.cos(theta), (Math.random() - 0.5) * 0.06, Math.sin(theta)).applyEuler(rotEuler);
        velocities[i * 3] = dir.x * speed;
        velocities[i * 3 + 1] = dir.y * speed;
        velocities[i * 3 + 2] = dir.z * speed;
        tmpColor.copy(primary).lerp(white, Math.random() * 0.25);
      } else {
        const idx = i - ringCount;
        const y = 1 - (idx / Math.max(1, coreCount - 1)) * 2;
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = goldenAngle * idx;
        const speed = 8.5 + Math.random() * 2.5;
        velocities[i * 3] = Math.cos(theta) * r * speed;
        velocities[i * 3 + 1] = y * speed;
        velocities[i * 3 + 2] = Math.sin(theta) * r * speed;
        tmpColor.copy(secondary);
      }
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }
    return { positions, velocities, colors, dragFactor: 0.9, gravity: 2.8, durationMs: 2500 };
  }

  if (style === 'senrin') {
    const clusterCount = 7;
    const centers: THREE.Vector3[] = [];
    for (let c = 0; c < clusterCount; c++) {
      const y = 1 - (c / (clusterCount - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * c + Math.random() * 0.4;
      const spreadSpeed = 9.0 + Math.random() * 3.5;
      centers.push(
        new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r).multiplyScalar(spreadSpeed)
      );
    }

    for (let i = 0; i < count; i++) {
      const cIdx = i % clusterCount;
      const subTheta = Math.random() * Math.PI * 2;
      const subPhi = Math.acos(2 * Math.random() - 1);
      const subSpeed = 3.5 + Math.random() * 3.2;

      velocities[i * 3] = centers[cIdx].x + subSpeed * Math.sin(subPhi) * Math.cos(subTheta);
      velocities[i * 3 + 1] = centers[cIdx].y + subSpeed * Math.sin(subPhi) * Math.sin(subTheta);
      velocities[i * 3 + 2] = centers[cIdx].z + subSpeed * Math.cos(subPhi);

      tmpColor.copy(cIdx % 2 === 0 ? primary : secondary).lerp(white, Math.random() * 0.2);
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }
    return { positions, velocities, colors, dragFactor: 0.92, gravity: 3.0, durationMs: 2450 };
  }

  if (style === 'kamuro') {
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / Math.max(1, count - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i + (Math.random() - 0.5) * 0.15;
      const speed = 10.5 + Math.random() * 5.0;

      velocities[i * 3] = Math.cos(theta) * r * speed;
      velocities[i * 3 + 1] = y * speed + 1.5;
      velocities[i * 3 + 2] = Math.sin(theta) * r * speed;

      tmpColor.copy(gold).lerp(white, Math.random() * 0.45);
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }
    return { positions, velocities, colors, dragFactor: 1.08, gravity: 4.8, durationMs: 3200 };
  }

  if (style === 'peony') {
    const outerCount = Math.floor(count * 0.65);
    const innerCount = count - outerCount;
    for (let i = 0; i < count; i++) {
      const isOuter = i < outerCount;
      const idx = isOuter ? i : i - outerCount;
      const groupLen = isOuter ? outerCount : innerCount;

      const y = 1 - (idx / Math.max(1, groupLen - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * idx + (Math.random() - 0.5) * 0.08;
      const speed = isOuter ? 16.5 + Math.random() * 2.0 : 9.2 + Math.random() * 1.5;

      velocities[i * 3] = Math.cos(theta) * r * speed;
      velocities[i * 3 + 1] = y * speed;
      velocities[i * 3 + 2] = Math.sin(theta) * r * speed;

      tmpColor.copy(isOuter ? primary : secondary);
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }
    return { positions, velocities, colors, dragFactor: 0.94, gravity: 2.9, durationMs: 2500 };
  }

  // Default: 'chrysanthemum' (classic spherical Japanese Kikuka with glowing core + tails)
  const coreCount = Math.floor(count * 0.25);
  for (let i = 0; i < count; i++) {
    const isCore = i < coreCount;
    const idx = isCore ? i : i - coreCount;
    const groupLen = isCore ? coreCount : count - coreCount;

    const y = 1 - (idx / Math.max(1, groupLen - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * idx + (Math.random() - 0.5) * 0.06;
    const speed = isCore ? 7.5 + Math.random() * 2.0 : 15.0 + Math.random() * 3.5;

    velocities[i * 3] = Math.cos(theta) * r * speed;
    velocities[i * 3 + 1] = y * speed;
    velocities[i * 3 + 2] = Math.sin(theta) * r * speed;

    tmpColor.copy(isCore ? secondary : primary).lerp(white, isCore ? 0.2 : 0.08);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  return { positions, velocities, colors, dragFactor: 0.96, gravity: 3.3, durationMs: 2650 };
};

const WishSystem: React.FC = () => {
  const {
    wishCount,
    triggerAbsorption,
    triggerHourlyCelebration,
    setFlyingWish,
    treeState,
    morphProgress,
    theme,
  } = useStore((state) => state);
  const { camera, size } = useThree();

  const aspect = size.width / Math.max(1, size.height);
  const isMobile = aspect < 0.85 || size.width < 640;

  const [activeWishes, setActiveWishes] = useState<ActiveWish[]>([]);
  const [shells, setShells] = useState<LaunchingShell[]>([]);
  const [explosions, setExplosions] = useState<Explosion[]>([]);

  const prevWishCount = useRef(wishCount);
  const fireworkStateStartRef = useRef<number>(0);
  const lastHourKeyRef = useRef<string>('');
  const scheduledShellsRef = useRef<ScheduledShell[]>([]);

  useEffect(() => {
    setFlyingWish(activeWishes.length > 0);
  }, [activeWishes.length, setFlyingWish]);

  const pickVisibleSkyPosition = useCallback(
    (lateralNormalized?: number, heightOverride?: number) => {
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      fwd.y = 0;
      if (fwd.lengthSq() < 0.001) fwd.set(0, 0, -1);
      fwd.normalize();

      const right = new THREE.Vector3()
        .crossVectors(fwd, new THREE.Vector3(0, 1, 0))
        .normalize();

      const depth = isMobile ? 35 + Math.random() * 12 : 36 + Math.random() * 16;
      const maxLateral = isMobile ? 12 : 28;
      const lat =
        lateralNormalized !== undefined
          ? lateralNormalized * maxLateral
          : (Math.random() * 2 - 1) * maxLateral;

      const y =
        heightOverride !== undefined
          ? heightOverride
          : isMobile
          ? 7 + Math.random() * 15
          : 4 + Math.random() * 15;

      const pos = new THREE.Vector3()
        .addScaledVector(fwd, depth)
        .addScaledVector(right, lat);
      pos.y = y;
      return pos;
    },
    [camera, isMobile]
  );

  const spawnHanabiExplosion = useCallback(
    (
      position: THREE.Vector3,
      style: HanabiStyle,
      rawScale: number,
      particleCount: number,
      primaryColor: string,
      secondaryColor: string
    ) => {
      const responsiveScale = rawScale * (isMobile ? 0.72 : 1.0);
      const pointSize = (isMobile ? 0.35 : 0.48) * responsiveScale;
      const built = buildHanabiGeometry(style, particleCount, primaryColor, secondaryColor);

      setExplosions((ex) => [
        ...ex,
        {
          id: Date.now() + Math.random(),
          startTime: Date.now(),
          durationMs: built.durationMs,
          position,
          style,
          scale: responsiveScale,
          pointSize,
          positions: built.positions,
          velocities: built.velocities,
          colors: built.colors,
          particleCount,
          dragFactor: built.dragFactor,
          gravity: built.gravity,
        },
      ]);
    },
    [isMobile]
  );

  const launchShell = useCallback(
    (
      targetPos: THREE.Vector3,
      style: HanabiStyle,
      scale: number,
      particleCount: number,
      primaryColor: string,
      secondaryColor: string
    ) => {
      const startPos = new THREE.Vector3(
        targetPos.x + (Math.random() - 0.5) * 3,
        -12,
        targetPos.z + (Math.random() - 0.5) * 3
      );
      setShells((prev) => [
        ...prev,
        {
          id: Date.now() + Math.random(),
          startTime: Date.now(),
          flightMs: 750,
          startPos,
          targetPos,
          style,
          scale,
          particleCount,
          primaryColor,
          secondaryColor,
        },
      ]);
    },
    []
  );

  // Schedule authentic Japanese Hanabi Taikai program on entering RIDE_FIREWORK
  useEffect(() => {
    if (treeState === TreeMorphState.RIDE_FIREWORK) {
      const now = Date.now();
      fireworkStateStartRef.current = now;

      const pickPair = (idx: number): [string, string] => {
        const c1 = HANABI_COLORS[idx % HANABI_COLORS.length];
        const c2 = HANABI_COLORS[(idx + 2) % HANABI_COLORS.length];
        return [c1, c2];
      };

      // Measured single/paired shots with breathing room (~1.25s - 1.55s apart),
      // followed by a crisp 5-shot Starmine finale & Kamuro gold curtain call.
      const program: Array<{
        offsetMs: number;
        lat: number;
        yOffset: number;
        style: HanabiStyle;
        scale: number;
        count: number;
      }> = [
        { offsetMs: 1400, lat: -0.45, yOffset: 10, style: 'chrysanthemum', scale: 0.95, count: 400 },
        { offsetMs: 2800, lat: 0.42, yOffset: 12, style: 'peony', scale: 0.95, count: 400 },
        { offsetMs: 4250, lat: -0.1, yOffset: 15, style: 'saturn', scale: 1.0, count: 420 },
        { offsetMs: 5650, lat: 0.55, yOffset: 9, style: 'senrin', scale: 0.95, count: 440 },
        { offsetMs: 7100, lat: -0.55, yOffset: 13, style: 'peony', scale: 1.0, count: 420 },
        { offsetMs: 8550, lat: 0.15, yOffset: 14, style: 'chrysanthemum', scale: 1.05, count: 450 },
        // Starmine climax finale (~1.5x density: 8 balanced rhythmic shots + Kamuro centerpiece)
        { offsetMs: 10050, lat: -0.78, yOffset: 9, style: 'peony', scale: 0.95, count: 420 },
        { offsetMs: 10260, lat: 0.78, yOffset: 9, style: 'peony', scale: 0.95, count: 420 },
        { offsetMs: 10480, lat: -0.45, yOffset: 13, style: 'saturn', scale: 1.0, count: 430 },
        { offsetMs: 10700, lat: 0.45, yOffset: 13, style: 'saturn', scale: 1.0, count: 430 },
        { offsetMs: 10940, lat: -0.22, yOffset: 16, style: 'chrysanthemum', scale: 1.08, count: 460 },
        { offsetMs: 11160, lat: 0.22, yOffset: 16, style: 'chrysanthemum', scale: 1.08, count: 460 },
        { offsetMs: 11400, lat: -0.62, yOffset: 14, style: 'senrin', scale: 1.0, count: 440 },
        { offsetMs: 11650, lat: 0.0, yOffset: 18, style: 'kamuro', scale: 1.28, count: 580 },
      ];

      scheduledShellsRef.current = program.map((item, idx) => {
        const [primaryColor, secondaryColor] = pickPair(idx);
        return {
          launchAt: now + item.offsetMs,
          targetPos: pickVisibleSkyPosition(
            item.lat,
            item.yOffset + (isMobile ? 2 : 0)
          ),
          style: item.style,
          scale: item.scale,
          particleCount: item.count,
          primaryColor,
          secondaryColor,
        };
      });
    } else {
      fireworkStateStartRef.current = 0;
    }
  }, [treeState, pickVisibleSkyPosition, isMobile]);

  // User Wish Trigger
  useEffect(() => {
    if (wishCount > prevWishCount.current) {
      const id = Date.now() + Math.random();

      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      fwd.y = 0;
      fwd.normalize();

      const startPos = camera.position.clone().add(fwd.multiplyScalar(15));
      startPos.y = -12;

      const endPos = new THREE.Vector3(0, TREE_CONFIG.treeHeight / 2, 0);
      const mid = new THREE.Vector3().lerpVectors(startPos, endPos, 0.5);
      mid.y += 8;

      const dir = new THREE.Vector3().subVectors(endPos, startPos).normalize();
      const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0));
      mid.add(side.multiplyScalar((Math.random() - 0.5) * 10));

      const curve = new THREE.QuadraticBezierCurve3(startPos, mid, endPos);
      setActiveWishes((prev) => [...prev, { id, startTime: Date.now(), curve }]);
    }
    prevWishCount.current = wishCount;
  }, [wishCount, camera]);

  useFrame(() => {
    const now = Date.now();

    // === TOP-OF-THE-HOUR CELEBRATION (when gathered in TREE_SHAPE) ===
    if (treeState === TreeMorphState.TREE_SHAPE && morphProgress > 0.8) {
      const d = new Date(now);
      if (d.getMinutes() === 0 && d.getSeconds() <= 3) {
        const hourKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}`;
        if (lastHourKeyRef.current !== hourKey) {
          lastHourKeyRef.current = hourKey;
          triggerHourlyCelebration();
          triggerAbsorption(true);

          const hourlyProgram: Array<{ lat: number; y: number; style: HanabiStyle; delay: number }> = [
            { lat: -0.65, y: 11, style: 'peony', delay: 0 },
            { lat: 0.65, y: 11, style: 'chrysanthemum', delay: 320 },
            { lat: -0.25, y: 14, style: 'saturn', delay: 680 },
            { lat: 0.25, y: 14, style: 'senrin', delay: 1020 },
            { lat: 0.0, y: 16, style: 'kamuro', delay: 1450 },
          ];
          hourlyProgram.forEach((item, idx) => {
            scheduledShellsRef.current.push({
              launchAt: now + item.delay,
              targetPos: pickVisibleSkyPosition(item.lat, item.y + (isMobile ? 2 : 0)),
              style: item.style,
              scale: idx === hourlyProgram.length - 1 ? 1.2 : 1.0,
              particleCount: idx === hourlyProgram.length - 1 ? 520 : 420,
              primaryColor: HANABI_COLORS[idx % HANABI_COLORS.length],
              secondaryColor: HANABI_COLORS[(idx + 3) % HANABI_COLORS.length],
            });
          });
        }
      }
    }

    // Launch scheduled shells
    if (scheduledShellsRef.current.length > 0) {
      const remaining: ScheduledShell[] = [];
      for (const s of scheduledShellsRef.current) {
        if (now >= s.launchAt) {
          launchShell(
            s.targetPos,
            s.style,
            s.scale,
            s.particleCount,
            s.primaryColor,
            s.secondaryColor
          );
        } else {
          remaining.push(s);
        }
      }
      scheduledShellsRef.current = remaining;
    }

    // Update rising shells -> bloom at apex
    setShells((prev) => {
      if (prev.length === 0) return prev;
      const next: LaunchingShell[] = [];
      let changed = false;

      for (const sh of prev) {
        if (now - sh.startTime >= sh.flightMs) {
          changed = true;
          spawnHanabiExplosion(
            sh.targetPos,
            sh.style,
            sh.scale,
            sh.particleCount,
            sh.primaryColor,
            sh.secondaryColor
          );
          if (sh.style === 'kamuro') {
            triggerAbsorption(true);
          }
        } else {
          next.push(sh);
        }
      }
      return changed ? next : prev;
    });

    // Active User Wishes
    let hitType: 'none' | 'normal' | 'special' = 'none';
    setActiveWishes((prev) => {
      if (prev.length === 0) return prev;
      const next: ActiveWish[] = [];
      let changed = false;

      for (const w of prev) {
        const age = (now - w.startTime) / 5500;
        if (age >= 1.0) {
          changed = true;
          const finalPos = w.curve.getPointAt(1);
          const isSpecial = Math.random() < 0.35;
          if (isSpecial) hitType = 'special';
          else if (hitType === 'none') hitType = 'normal';

          const styles: HanabiStyle[] = ['chrysanthemum', 'peony', 'saturn'];
          const style = styles[Math.floor(Math.random() * styles.length)];
          const c1 = HANABI_COLORS[Math.floor(Math.random() * HANABI_COLORS.length)];
          const c2 = HANABI_COLORS[Math.floor(Math.random() * HANABI_COLORS.length)];
          spawnHanabiExplosion(finalPos, style, 0.9, 420, c1, c2);
        } else {
          next.push(w);
        }
      }
      return changed ? next : prev;
    });

    if (hitType !== 'none') {
      triggerAbsorption(hitType === 'special');
    }

    setExplosions((prev) => {
      if (prev.length === 0) return prev;
      const filtered = prev.filter((e) => now - e.startTime < e.durationMs);
      return filtered.length === prev.length ? prev : filtered;
    });
  });

  return (
    <group>
      {activeWishes.map((wish) => (
        <WishParticle key={wish.id} wish={wish} trailColor={THEMES[theme].uiAccent} />
      ))}
      {shells.map((sh) => (
        <ShellStreak key={sh.id} shell={sh} />
      ))}
      {explosions.map((ex) => (
        <ExplosionEffect key={ex.id} explosion={ex} />
      ))}
    </group>
  );
};

// --- Rising Hanabi Launch Shell with Spark Trail ---
const ShellStreak: React.FC<{ shell: LaunchingShell }> = ({ shell }) => {
  const pointsRef = useRef<THREE.Points>(null);
  const trailLen = 22;

  const { positions, colors } = useMemo(() => {
    const pos = new Float32Array(trailLen * 3);
    const col = new Float32Array(trailLen * 3);
    const head = new THREE.Color('#fff5d6');
    const tail = new THREE.Color('#f59e0b');
    const tmp = new THREE.Color();

    for (let i = 0; i < trailLen; i++) {
      pos[i * 3] = shell.startPos.x;
      pos[i * 3 + 1] = shell.startPos.y;
      pos[i * 3 + 2] = shell.startPos.z;
      const frac = i / (trailLen - 1);
      const fade = Math.pow(1.0 - frac, 1.8);
      tmp.lerpColors(head, tail, frac);
      col[i * 3] = tmp.r * fade;
      col[i * 3 + 1] = tmp.g * fade;
      col[i * 3 + 2] = tmp.b * fade;
    }
    return { positions: pos, colors: col };
  }, [shell]);

  useFrame(() => {
    if (!pointsRef.current) return;
    const u = Math.min(1, (Date.now() - shell.startTime) / shell.flightMs);
    // Decelerate smoothly as shell climbs toward apex
    const posAttr = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;

    for (let i = 0; i < trailLen; i++) {
      const lagU = Math.max(0, u - i * 0.012);
      const lagEased = 1 - Math.pow(1 - lagU, 2.2);
      arr[i * 3] = THREE.MathUtils.lerp(shell.startPos.x, shell.targetPos.x, lagEased);
      arr[i * 3 + 1] = THREE.MathUtils.lerp(shell.startPos.y, shell.targetPos.y, lagEased);
      arr[i * 3 + 2] = THREE.MathUtils.lerp(shell.startPos.z, shell.targetPos.z, lagEased);
    }
    posAttr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={trailLen} array={positions} itemSize={3} />
        <bufferAttribute attach="attributes-color" count={trailLen} array={colors} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial
        vertexColors
        size={0.32}
        transparent
        opacity={0.9}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
};

// --- Single Wish Projectile ---
const WishParticle: React.FC<{ wish: ActiveWish; trailColor: string }> = ({
  wish,
  trailColor,
}) => {
  const meshRef = useRef<THREE.Points>(null);
  const trailRef = useRef<THREE.Points>(null);

  const trailLen = 300;
  const trailPositions = useRef<Float32Array>(new Float32Array(trailLen * 3));
  const trailIdx = useRef(0);

  const count = 80;
  const { positions, sizes, offsets } = useMemo(() => {
    const p = new Float32Array(count * 3);
    const s = new Float32Array(count);
    const o = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      s[i] = Math.random() * 15.0 + 10.0;
      o[i] = Math.random() * 100;
    }
    return { positions: p, sizes: s, offsets: o };
  }, []);

  useFrame(() => {
    if (!meshRef.current) return;
    const now = Date.now();
    const t = Math.min(1, (now - wish.startTime) / 5500);
    const ease = t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
    const pos = wish.curve.getPointAt(ease);

    meshRef.current.position.copy(pos);
    // @ts-ignore
    meshRef.current.material.uniforms.uTime.value = now / 1000;

    if (trailRef.current) {
      const tPos = trailPositions.current;
      const idx = trailIdx.current;
      tPos[idx * 3] = pos.x;
      tPos[idx * 3 + 1] = pos.y;
      tPos[idx * 3 + 2] = pos.z;

      trailIdx.current = (idx + 1) % trailLen;
      trailRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  return (
    <group>
      <points ref={meshRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
          <bufferAttribute attach="attributes-aSize" count={count} array={sizes} itemSize={1} />
          <bufferAttribute attach="attributes-aOffset" count={count} array={offsets} itemSize={1} />
        </bufferGeometry>
        {/* @ts-ignore */}
        <wishParticleMaterial
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uColorCore={new THREE.Color('#ff1493')}
          uColorGlow={new THREE.Color('#ffb74d')}
        />
      </points>

      <points ref={trailRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={trailLen}
            array={trailPositions.current}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.2}
          color={trailColor}
          transparent
          opacity={0.3}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>
    </group>
  );
};

// --- Hanabi Explosion Effect ---
const ExplosionEffect: React.FC<{ explosion: Explosion }> = ({ explosion }) => {
  const meshRef = useRef<THREE.Points>(null);
  const count = explosion.particleCount;
  const { positions, velocities } = explosion;

  useFrame((_, delta) => {
    if (!meshRef.current) return;
    const t = (Date.now() - explosion.startTime) / 1000;
    const lifeNorm = Math.min(1, t / (explosion.durationMs / 1000));

    const posAttr = meshRef.current.geometry.attributes.position;
    const arr = posAttr.array as Float32Array;
    const scale = explosion.scale;

    const drag = Math.max(0.06, 1.0 - lifeNorm * explosion.dragFactor);
    const grav = explosion.gravity * scale * lifeNorm;

    for (let i = 0; i < count; i++) {
      arr[i * 3] += velocities[i * 3] * scale * delta * drag;
      arr[i * 3 + 1] += (velocities[i * 3 + 1] * scale * drag - grav) * delta;
      arr[i * 3 + 2] += velocities[i * 3 + 2] * scale * delta * drag;
    }
    posAttr.needsUpdate = true;

    const mat = meshRef.current.material as THREE.PointsMaterial;
    // Kamuro flickers gently as embers fade; others fade smoothly after peak bloom
    const baseFade = Math.max(0, Math.pow(1.0 - lifeNorm, 1.45));
    const flicker =
      explosion.style === 'kamuro' && lifeNorm > 0.45
        ? 0.72 + 0.28 * Math.sin(t * 24)
        : 1.0;
    mat.opacity = baseFade * flicker;
  });

  return (
    <points ref={meshRef} position={explosion.position} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
        <bufferAttribute attach="attributes-color" count={count} array={explosion.colors} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial
        vertexColors={true}
        size={explosion.pointSize}
        transparent
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
};

export default WishSystem;
