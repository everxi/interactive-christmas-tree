import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { getRandomSpherePoint } from "../../utils/geometry";
import { TREE_CONFIG, THEMES, STATIC_PHOTO_FILES } from "../../constants";
import { useStore } from "../../store";
import { TreeMorphState } from "../../types";

const buildPhotoUrl = (filename: string): string => {
  const base = import.meta.env.BASE_URL || "/";
  return `${base}static/photos/${encodeURIComponent(filename)}`;
};

// Click-to-showcase Polaroid timing (seconds) and framing limits.
const SHOWCASE_DISTANCE = 4.2;
const SHOWCASE_POP_SECONDS = 0.45;
const SHOWCASE_HOLD_SECONDS = 2.0;
const SHOWCASE_RETURN_SECONDS = 0.6;
const SHOWCASE_MAX_HEIGHT_FRACTION = 0.72;
const SHOWCASE_MAX_WIDTH_FRACTION = 0.78;

const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const CAPTION_FONT_FAMILY =
  '"Polaroid Hand", "Kaiti SC", "KaiTi", "STKaiti", "PingFang SC", "Microsoft YaHei", sans-serif';

const wrapCaptionLines = (
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] => {
  const lines: string[] = [];
  let current = "";
  for (const char of Array.from(text)) {
    if (char === "\n") {
      if (current) lines.push(current);
      current = "";
      continue;
    }
    const candidate = current + char;
    if (current && ctx.measureText(candidate).width > maxWidth) {
      lines.push(current);
      current = char;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
};

// Rasterise the caption into the thick bottom border of each Polaroid.
const createCaptionTexture = (
  text: string,
  isLandscape: boolean
): THREE.CanvasTexture | null => {
  if (!text) return null;
  const width = isLandscape ? 1.0 : 0.8;
  const height = isLandscape ? 0.8 : 1.0;
  const borderSide = width * 0.0625;
  const borderBottom = height * 0.25;
  const planeWidth = (width - borderSide * 2) * 0.95;
  const planeHeight = borderBottom * 0.78;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = Math.max(72, Math.round(512 * (planeHeight / planeWidth)));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const paddingX = canvas.width * 0.035;
  const paddingY = canvas.height * 0.07;
  const maxWidth = canvas.width - paddingX * 2;
  let fontSize = Math.max(18, Math.round(canvas.height * 0.48));
  let lines: string[] = [];
  let lineHeight = 0;

  while (fontSize >= 12) {
    ctx.font = `${fontSize}px ${CAPTION_FONT_FAMILY}`;
    lines = wrapCaptionLines(ctx, text, maxWidth);
    lineHeight = fontSize * 1.28;
    if (lines.length * lineHeight <= canvas.height - paddingY * 2) break;
    fontSize -= 1;
  }

  ctx.font = `${fontSize}px ${CAPTION_FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#4b3a2f";
  const startY = (canvas.height - lines.length * lineHeight) / 2 + lineHeight / 2;
  lines.forEach((line, index) => {
    ctx.fillText(line, canvas.width / 2, startY + index * lineHeight);
  });

  const captionTexture = new THREE.CanvasTexture(canvas);
  captionTexture.colorSpace = THREE.SRGBColorSpace;
  captionTexture.anisotropy = 8;
  captionTexture.needsUpdate = true;
  return captionTexture;
};

// --- Single Polaroid Component ---
const PolaroidFrame: React.FC<{
  position: THREE.Vector3;
  rotation: THREE.Euler;
  scale: number;
  delayOffset: number;
  texture: THREE.Texture | null;
  isLandscape: boolean;
  hookColor: string;
  caption: string;
  captionFontReady: boolean;
}> = ({ position, rotation, scale, delayOffset, texture, isLandscape, hookColor, caption, captionFontReady }) => {
  // Dimensions: ~ 0.8 x 1.0 units (Aspect ratio ~ 4:5)
  const width = isLandscape ? 1.0 : 0.8;
  const height = isLandscape ? 0.8 : 1.0;
  const thickness = 0.02;
  const borderTop = height * 0.05;
  const borderSide = width * 0.0625;
  const borderBottom = height * 0.25; // Classic thick bottom

  // Inner photo dimensions
  const photoW = width - borderSide * 2;
  const photoH = height - (borderTop + borderBottom);

  // Random slight sway for realism
  const groupRef = useRef<THREE.Group>(null);
  const captionTexture = useMemo(
    () => (captionFontReady ? createCaptionTexture(caption, isLandscape) : null),
    [caption, isLandscape, captionFontReady]
  );

  useEffect(() => {
    return () => {
      captionTexture?.dispose();
    };
  }, [captionTexture]);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.elapsedTime;

    // Wind sway effect
    const swayX = Math.sin(t * 1.5 + delayOffset) * 0.05;
    const swayZ = Math.cos(t * 1.2 + delayOffset) * 0.05;

    groupRef.current.rotation.x = rotation.x + swayX;
    groupRef.current.rotation.z = rotation.z + swayZ;

    // Add rotation.y from props (facing outwards)
    groupRef.current.rotation.y = rotation.y;
  });

  const photoOffsetY = (borderBottom - borderTop) / 2;
  const photoAspect = photoW / photoH;
  const imageAspect = texture?.image
    ? (texture.image as HTMLImageElement).width /
      (texture.image as HTMLImageElement).height
    : photoAspect;
  if (texture) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    if (imageAspect > photoAspect) {
      const repeatX = photoAspect / imageAspect;
      texture.repeat.set(repeatX, 1);
      texture.offset.set((1 - repeatX) / 2, 0);
    } else {
      const repeatY = imageAspect / photoAspect;
      texture.repeat.set(1, repeatY);
      texture.offset.set(0, (1 - repeatY) / 2);
    }
  }

  return (
    <group ref={groupRef} position={position} scale={scale}>
      {/* The Clip/Hook (Visual detail) */}
      <mesh position={[0, height / 2 + 0.05, 0]} castShadow>
        <torusGeometry args={[0.05, 0.01, 8, 16]} />
        <meshStandardMaterial
          color={hookColor}
          metalness={0.8}
          roughness={0.2}
        />
      </mesh>

      {/* White Paper Frame */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[width, height, thickness]} />
        <meshStandardMaterial
          color="#ffffff"
          roughness={0.4} // Matte paper feel
          metalness={0.0}
        />
      </mesh>

      {/* Photo Area (Placeholder for user upload) */}
      <mesh position={[0, photoOffsetY, thickness / 2]}>
        <planeGeometry args={[photoW, photoH]} />
        <meshStandardMaterial color="#000000" roughness={0.8} metalness={0.0} />
      </mesh>

      <mesh position={[0, photoOffsetY, thickness / 2 + 0.002]}>
        <planeGeometry args={[photoW, photoH]} />
        <meshBasicMaterial
          color="#ffffff"
          map={texture ?? undefined}
          toneMapped={false}
        />
      </mesh>

      {captionTexture && (
        <mesh position={[0, -height / 2 + borderBottom / 2, thickness / 2 + 0.003]}>
          <planeGeometry args={[photoW * 0.95, borderBottom * 0.78]} />
          <meshBasicMaterial
            map={captionTexture}
            transparent
            toneMapped={false}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
};

// --- Manager Component ---
const Polaroids: React.FC = () => {
  const groupRef = useRef<THREE.Group>(null);
  const morphProgress = useStore((state) => state.morphProgress);
  const uploadedPhotoUrls = useStore((state) => state.uploadedPhotoUrls);
  const photoCaptions = useStore((state) => state.photoCaptions);
  const theme = useStore((state) => state.theme);
  const [captionFontReady, setCaptionFontReady] = useState(false);
  const hookColor = THEMES[theme].ornamentColor;

  // Canvas text needs the handwriting font resolved before the textures are drawn.
  useEffect(() => {
    let cancelled = false;
    if (typeof document !== "undefined" && "fonts" in document) {
      document.fonts
        .load('32px "Polaroid Hand"', "如果见不到你，祝你早安，午安，晚安。")
        .then(() => {
          if (!cancelled) setCaptionFontReady(true);
        })
        .catch(() => {
          if (!cancelled) setCaptionFontReady(true);
        });
    } else {
      setCaptionFontReady(true);
    }
    return () => {
      cancelled = true;
    };
  }, []);
  const staticPhotoUrls = useMemo(
    () => STATIC_PHOTO_FILES.map(buildPhotoUrl),
    []
  );
  const photoUrls = useMemo(() => {
    if (staticPhotoUrls.length > 0) {
      return staticPhotoUrls;
    }
    if (uploadedPhotoUrls.length > 0) {
      return uploadedPhotoUrls;
    }
    return [];
  }, [staticPhotoUrls, uploadedPhotoUrls]);

  const count = photoUrls.length;

  // Generate Positions
  const items = useMemo(() => {
    if (count === 0) {
      return [];
    }
    const itemsData = [];
    const height = TREE_CONFIG.treeHeight;
    const radius = TREE_CONFIG.treeRadius;
    const chaosR = TREE_CONFIG.chaosRadius;

    // Use Stratified Sampling to ensure even distribution from top to bottom
    // We split the height into equal segments and place one polaroid in each.
    // This guarantees "average frequency" is visually consistent across the whole tree.

    for (let i = 0; i < count; i++) {
      // Vertical Position: Stratified
      // Normalizes i to 0..1 range, adds random jitter within the segment
      const segmentSize = 1.0 / count;
      const yNorm = i * segmentSize + Math.random() * segmentSize * 0.8; // 0.8 to avoid overlap at edges

      // Actual Y coordinate (-height/2 to height/2)
      // yNorm 0 is Bottom, 1 is Top.
      const yPos = yNorm * height - height / 2;

      // Radius at this height (Cone shape)
      // 1.0 at bottom, 0.0 at top
      const rAtY = (1 - yNorm) * radius;

      // Angle: Random
      const theta = Math.random() * Math.PI * 2;

      // Target Position (On surface)
      // Push slightly out (1.1x) so they hang clearly
      const tX = Math.cos(theta) * rAtY * 1.1;
      const tZ = Math.sin(theta) * rAtY * 1.1;

      const tPos = new THREE.Vector3(tX, yPos, tZ);

      // Chaos Position (Random sphere)
      const cPos = getRandomSpherePoint(chaosR);

      // Calculate rotation to face outwards
      const angle = Math.atan2(tX, tZ);
      const rotation = new THREE.Euler(
        (Math.random() - 0.5) * 0.15, // Slight random tilt X
        angle, // Face outward Y
        (Math.random() - 0.5) * 0.15 // Random dangle tilt Z
      );

      itemsData.push({
        id: i,
        cPos,
        tPos,
        rotation,
        // Fixed scale ~0.7 to match Gift Boxes (which are 0.6 size)
        // Polaroid frame is 0.8 x 1.0.
        // 0.8 * 0.7 = 0.56 (Width). 1.0 * 0.7 = 0.7 (Height).
        baseScale: 0.7,
        delayOffset: Math.random() * 10,
        photoUrl: photoUrls[i],
      });
    }

    // Keep image order: bottom -> top
    return itemsData;
  }, [count, photoUrls]);

  // Easing function
  const ease = (t: number) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  if (count === 0) {
    return null;
  }

  return (
    <group ref={groupRef}>
      {items.map((item) => (
        <AnimatedPolaroid
          key={item.id}
          item={item}
          morphProgress={morphProgress}
          ease={ease}
          hookColor={hookColor}
          caption={photoCaptions[item.id] ?? ""}
          captionFontReady={captionFontReady}
        />
      ))}
    </group>
  );
};

// Helper component to handle the morph animation per-item efficiently
const AnimatedPolaroid: React.FC<{
  item: any;
  morphProgress: number;
  ease: (t: number) => number;
  hookColor: string;
  caption: string;
  captionFontReady: boolean;
}> = ({ item, morphProgress, ease, hookColor, caption, captionFontReady }) => {
  return <MovingGroup item={item} morphProgress={morphProgress} ease={ease} hookColor={hookColor} caption={caption} captionFontReady={captionFontReady} />;
};

const MovingGroup: React.FC<{
  item: any;
  morphProgress: number;
  ease: any;
  hookColor: string;
  caption: string;
  captionFontReady: boolean;
}> = ({ item, morphProgress, ease, hookColor, caption, captionFontReady }) => {
  const groupRef = useRef<THREE.Group>(null);
  const texture = useTexture(item.photoUrl);
  const isLandscape = useMemo(() => {
    const img = texture?.image as HTMLImageElement | undefined;
    return !!img && img.width > img.height;
  }, [texture]);

  const showcaseStartRef = useRef<number | null>(null);
  const anchorPosRef = useRef(new THREE.Vector3());
  const anchorQuatRef = useRef(new THREE.Quaternion());
  const anchorScaleRef = useRef(item.baseScale);
  const displayPosRef = useRef(new THREE.Vector3());
  const displayQuatRef = useRef(new THREE.Quaternion());
  const displayScaleRef = useRef(item.baseScale);

  useFrame((state) => {
    const group = groupRef.current;
    if (!group) return;
    const activeIndex = useStore.getState().showcasedPhotoIndex;

    if (activeIndex === item.id) {
      if (showcaseStartRef.current === null) {
        showcaseStartRef.current = state.clock.elapsedTime;
        anchorPosRef.current.copy(group.position);
        anchorQuatRef.current.copy(group.quaternion);
        anchorScaleRef.current = group.scale.x;

        // The flight is held while a photo is out, so this camera-facing pose
        // stays fixed: pop to screen center, hold, then slide back to the anchor.
        const cam = state.camera as THREE.PerspectiveCamera;
        const parent = group.parent;
        if (parent) {
          parent.updateWorldMatrix(true, false);

          const cameraPos = cam.getWorldPosition(new THREE.Vector3());
          const cameraDir = cam.getWorldDirection(new THREE.Vector3());
          const worldTarget = cameraPos.addScaledVector(cameraDir, SHOWCASE_DISTANCE);
          displayPosRef.current.copy(parent.worldToLocal(worldTarget));

          // Null-out the frame's resting tilt so the photo faces the camera.
          const parentWorldQuat = parent.getWorldQuaternion(new THREE.Quaternion());
          const innerBaseQuat = new THREE.Quaternion().setFromEuler(item.rotation);
          const cameraQuat = cam.getWorldQuaternion(new THREE.Quaternion());
          displayQuatRef.current
            .copy(parentWorldQuat)
            .invert()
            .multiply(cameraQuat)
            .multiply(innerBaseQuat.invert());

          const parentScale = parent.getWorldScale(new THREE.Vector3()).x || 1;
          const frameWidth = isLandscape ? 1.0 : 0.8;
          const frameHeight = isLandscape ? 0.8 : 1.0;
          const visibleHeight =
            2 * SHOWCASE_DISTANCE * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
          const visibleWidth = visibleHeight * cam.aspect;
          const worldScale = Math.min(
            (visibleHeight * SHOWCASE_MAX_HEIGHT_FRACTION) / frameHeight,
            (visibleWidth * SHOWCASE_MAX_WIDTH_FRACTION) / frameWidth
          );
          displayScaleRef.current = worldScale / parentScale;
        }
      }

      const elapsed = state.clock.elapsedTime - showcaseStartRef.current;
      const popEnd = SHOWCASE_POP_SECONDS;
      const holdEnd = popEnd + SHOWCASE_HOLD_SECONDS;
      const returnEnd = holdEnd + SHOWCASE_RETURN_SECONDS;

      if (elapsed >= returnEnd) {
        group.position.copy(anchorPosRef.current);
        group.quaternion.copy(anchorQuatRef.current);
        group.scale.setScalar(anchorScaleRef.current);
        showcaseStartRef.current = null;
        useStore.getState().setShowcasedPhotoIndex(null);
        return;
      }

      if (elapsed < popEnd) {
        const a = easeOutCubic(elapsed / popEnd);
        group.position.lerpVectors(anchorPosRef.current, displayPosRef.current, a);
        group.quaternion.slerpQuaternions(
          anchorQuatRef.current,
          displayQuatRef.current,
          a
        );
        group.scale.setScalar(
          THREE.MathUtils.lerp(anchorScaleRef.current, displayScaleRef.current, a)
        );
      } else if (elapsed < holdEnd) {
        group.position.copy(displayPosRef.current);
        group.quaternion.copy(displayQuatRef.current);
        group.scale.setScalar(displayScaleRef.current);
      } else {
        const a = easeInOutCubic((elapsed - holdEnd) / SHOWCASE_RETURN_SECONDS);
        group.position.lerpVectors(displayPosRef.current, anchorPosRef.current, a);
        group.quaternion.slerpQuaternions(
          displayQuatRef.current,
          anchorQuatRef.current,
          a
        );
        group.scale.setScalar(
          THREE.MathUtils.lerp(displayScaleRef.current, anchorScaleRef.current, a)
        );
      }
      return;
    }

    // Normal in-tree behavior (also restores the photo if a showcase is cancelled).
    showcaseStartRef.current = null;
    const t = ease(morphProgress);

    // Position
    groupRef.current.position.lerpVectors(item.cPos, item.tPos, t);

    // Scale
    // FIXED: Kept constant scale so they don't shrink when scattered
    const s = item.baseScale;
    groupRef.current.scale.setScalar(s);
    groupRef.current.quaternion.identity();
  });

  const handlePhotoClick = (event: { stopPropagation: () => void }) => {
    const store = useStore.getState();
    if (store.showcasedPhotoIndex !== null) return;
    const state = store.treeState;
    const canShowcase =
      state === TreeMorphState.RIDE ||
      state === TreeMorphState.TREE_SHAPE ||
      state === TreeMorphState.SCATTERED;
    if (!canShowcase) return;
    event.stopPropagation();
    store.setShowcasedPhotoIndex(item.id);
  };

  return (
    <group ref={groupRef} onClick={handlePhotoClick}>
      <PolaroidFrame
        position={new THREE.Vector3(0, 0, 0)} // Local zero
        rotation={item.rotation}
        scale={1}
        delayOffset={item.delayOffset}
        texture={texture}
        isLandscape={isLandscape}
        hookColor={hookColor}
        caption={caption}
        captionFontReady={captionFontReady}
      />
    </group>
  );
};

export default Polaroids;
