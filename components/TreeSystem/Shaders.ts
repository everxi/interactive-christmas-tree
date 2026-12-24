import * as THREE from 'three';
import { extend } from '@react-three/fiber';
import { shaderMaterial } from '@react-three/drei';

// --- Foliage Morph Shader (with progressive snow coating) ---
export const FoliageMaterial = shaderMaterial(
  {
    uTime: 0,
    uProgress: 0,
    uPixelRatio: 1,
    uSize: 8.0,
    uBoost: 0.0, // Energy Boost for Wish absorption
    uSnow: 0.0,  // Progressive silver-white snow coverage (0..1)
  },
  // Vertex Shader
  `
    uniform float uTime;
    uniform float uProgress;
    uniform float uPixelRatio;
    uniform float uSize;
    uniform float uBoost;
    uniform float uSnow;

    attribute vec3 aTargetPosition;
    attribute float aScale;
    attribute vec3 aColor;

    varying vec3 vColor;
    varying float vAlpha;

    float easeInOutCubic(float x) {
      return x < 0.5 ? 4.0 * x * x * x : 1.0 - pow(-2.0 * x + 2.0, 3.0) / 2.0;
    }

    void main() {
      vec3 boostColor = vec3(1.0, 1.0, 0.8);
      vec3 baseColor = mix(aColor, boostColor, uBoost * 0.8);

      float t = easeInOutCubic(uProgress);
      vec3 pos = mix(position, aTargetPosition, t);

      // Gentle breathing animation
      float floatY = sin(uTime * 1.0 + pos.x * 0.5) * 0.15;
      float driftX = cos(uTime * 0.8 + pos.y * 0.5) * 0.05;
      float driftZ = sin(uTime * 0.7 + pos.y * 0.5) * 0.05;

      pos.y += floatY * t;
      pos.x += driftX * t;
      pos.z += driftZ * t;

      // Expansion on Boost
      vec3 dir = normalize(pos + vec3(0.0001));
      pos += dir * uBoost * 0.5;

      // Organic snow accumulation: outer & upper branches frost first
      float seed = dot(aTargetPosition, vec3(12.9898, 78.233, 151.7182));
      float randVal = fract(sin(seed) * 43758.5453);
      float hNorm = clamp((aTargetPosition.y + 9.0) / 18.0, 0.0, 1.0);
      float maxR = max(0.2, (1.0 - hNorm) * 6.0);
      float outerNorm = clamp(length(aTargetPosition.xz) / maxR, 0.0, 1.0);
      float snowThreshold = clamp(0.16 + randVal * 0.62 - outerNorm * 0.22 - hNorm * 0.10, 0.02, 0.92);
      float snowCover = smoothstep(snowThreshold, snowThreshold + 0.18, uSnow) * smoothstep(0.75, 1.0, t);

      vec3 snowColor = mix(vec3(0.86, 0.94, 1.0), vec3(1.0, 1.0, 1.0), randVal);
      vColor = mix(baseColor, snowColor, snowCover * 0.9);

      // Slight settling lift on snow-covered needles
      pos.y += snowCover * 0.04;

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      gl_Position = projectionMatrix * mvPosition;

      float scatterScale = mix(4.0, 1.0, t);
      float breath = 1.0 + 0.3 * sin(uTime * 3.0 + pos.y * 2.0 + pos.x);
      float boostScale = 1.0 + uBoost * 2.0;
      float snowScale = 1.0 + snowCover * 0.45;

      gl_PointSize = uSize * aScale * breath * scatterScale * boostScale * snowScale * uPixelRatio * (20.0 / -mvPosition.z);

      float blink = sin(uTime * 4.0 + seed);
      float twinkleAlpha = 0.3 + 0.7 * (0.5 + 0.5 * blink);

      float baseAlpha = mix(mix(twinkleAlpha, 1.0, t), 1.0, uBoost);
      vAlpha = mix(baseAlpha, 1.0, snowCover * 0.75);
    }
  `,
  // Fragment Shader
  `
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      vec2 uv = gl_PointCoord.xy - 0.5;
      float r = length(uv);
      if (r > 0.5) discard;

      float glow = 1.0 - (r * 2.0);
      glow = pow(glow, 2.0);

      gl_FragColor = vec4(vColor, vAlpha * glow);
    }
  `
);

// --- Base Rings Shader ---
export const RingMaterial = shaderMaterial(
  {
    uTime: 0,
    uColor: new THREE.Color('#ffd700'),
  },
  `
    uniform float uTime;
    varying float vAngle;
    
    void main() {
      vec3 pos = position;
      
      float angle = uTime * 0.2;
      float c = cos(angle);
      float s = sin(angle);
      
      float x = pos.x * c - pos.z * s;
      float z = pos.x * s + pos.z * c;
      pos.x = x;
      pos.z = z;
      
      pos.y += sin(pos.x * 0.5 + uTime) * 0.1;

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      gl_PointSize = 3.0 * (15.0 / -mvPosition.z);
      
      vAngle = atan(pos.x, pos.z);
    }
  `,
  `
    uniform vec3 uColor;
    void main() {
      float r = length(gl_PointCoord.xy - 0.5);
      if (r > 0.5) discard;
      
      float glow = 1.0 - (r * 2.0);
      gl_FragColor = vec4(uColor, glow);
    }
  `
);

// --- Ground Snow Blanket & Frost Particles Shader ---
export const GroundSnowMaterial = shaderMaterial(
  {
    uTime: 0,
    uSnow: 0,
    uPixelRatio: 1,
  },
  `
    uniform float uTime;
    uniform float uSnow;
    uniform float uPixelRatio;

    attribute float aSeed;
    attribute float aSize;

    varying float vAlpha;
    varying float vSparkle;

    void main() {
      vec3 pos = position;
      float threshold = aSeed * 0.78;
      float appear = smoothstep(threshold, threshold + 0.22, uSnow);

      // Gentle drift mound height as snow thickens
      pos.y += appear * (0.08 + aSeed * 0.22);

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      gl_Position = projectionMatrix * mvPosition;

      gl_PointSize = aSize * appear * uPixelRatio * (22.0 / -mvPosition.z);

      float glint = 0.75 + 0.25 * sin(uTime * 2.4 + aSeed * 40.0);
      vAlpha = appear * 0.65 * glint;
      vSparkle = glint;
    }
  `,
  `
    varying float vAlpha;
    varying float vSparkle;

    void main() {
      if (vAlpha < 0.01) discard;
      vec2 uv = gl_PointCoord.xy - 0.5;
      float r = length(uv);
      if (r > 0.5) discard;

      float soft = pow(1.0 - r * 2.0, 1.8);
      vec3 col = mix(vec3(0.84, 0.92, 1.0), vec3(1.0), vSparkle);
      gl_FragColor = vec4(col, vAlpha * soft);
    }
  `
);

// --- 6-Pointed Ice Crystal Snowflake Shader ---
export const CrystalSnowMaterial = shaderMaterial(
  {
    uTime: 0,
    uPixelRatio: 1,
    uOpacityMultiplier: 1,
  },
  `
    uniform float uTime;
    uniform float uPixelRatio;

    attribute float aSize;
    attribute float aAngle;
    attribute float aRotSpeed;
    attribute float aOpacity;

    varying float vAngle;
    varying float vOpacity;

    void main() {
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      gl_PointSize = aSize * uPixelRatio * (28.0 / -mvPosition.z);
      vAngle = aAngle + uTime * aRotSpeed;
      vOpacity = aOpacity;
    }
  `,
  `
    varying float vAngle;
    varying float vOpacity;
    uniform float uOpacityMultiplier;

    void main() {
      vec2 uv = gl_PointCoord.xy - 0.5;
      float c = cos(vAngle);
      float s = sin(vAngle);
      vec2 p = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) * 2.0;

      float r = length(p);
      if (r > 1.0) discard;

      // Fold angle into 6-fold hexagonal symmetry
      float a = atan(p.y, p.x);
      float sector = 3.14159265 / 3.0;
      float fa = abs(mod(a + sector * 0.5, sector) - sector * 0.5);
      vec2 q = vec2(cos(fa), sin(fa)) * r;

      // Main radial crystal spine
      float spine = smoothstep(0.06, 0.012, q.y) * smoothstep(0.95, 0.72, q.x);

      // Two chevron side branches along each crystal arm
      float b1 = abs(q.y - (q.x - 0.32) * 0.85);
      float branch1 = smoothstep(0.045, 0.01, b1) * step(0.30, q.x) * step(q.x, 0.62);

      float b2 = abs(q.y - (q.x - 0.58) * 0.85);
      float branch2 = smoothstep(0.04, 0.008, b2) * step(0.56, q.x) * step(q.x, 0.82);

      // Tiny hexagonal center gem
      float hexDist = max(q.x * 0.866025 + q.y * 0.5, q.x);
      float core = smoothstep(0.18, 0.08, hexDist);

      float crystal = clamp(max(max(spine, branch1), max(branch2, core)), 0.0, 1.0);
      float halo = pow(max(0.0, 1.0 - r), 2.8) * 0.25;
      float alpha = (crystal * 0.92 + halo) * vOpacity * uOpacityMultiplier;

      if (alpha < 0.02) discard;

      vec3 iceColor = mix(vec3(0.78, 0.92, 1.0), vec3(1.0, 1.0, 1.0), crystal);
      gl_FragColor = vec4(iceColor, alpha);
    }
  `
);

// --- Ribbon Particle Shader ---
export const RibbonParticleMaterial = shaderMaterial(
  {
    uTime: 0,
    uVisibleProgress: 0,
    uOpacityMultiplier: 1.0,
    uColor: new THREE.Color('#fcd34d'),
  },
  `
    uniform float uTime;
    uniform float uVisibleProgress;
    uniform float uOpacityMultiplier;
    attribute float aProgress;
    attribute float aScale;
    
    varying float vAlpha;
    
    void main() {
      vec3 pos = position;
      pos.y += sin(uTime * 2.0 + aProgress * 10.0) * 0.1;
      
      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      gl_PointSize = (8.0 * aScale + 4.0) * (20.0 / -mvPosition.z);
      
      float visible = smoothstep(aProgress + 0.05, aProgress, uVisibleProgress);
      float twinkle = 0.5 + 0.5 * sin(uTime * 5.0 + aProgress * 20.0);
      vAlpha = visible * twinkle * uOpacityMultiplier;
    }
  `,
  `
    uniform vec3 uColor;
    varying float vAlpha;
    
    void main() {
      if (vAlpha < 0.01) discard;
      vec2 uv = gl_PointCoord.xy - 0.5;
      float r = length(uv);
      if (r > 0.5) discard;
      float glow = 1.0 - (r * 2.0);
      glow = pow(glow, 1.5);
      gl_FragColor = vec4(uColor, vAlpha * glow);
    }
  `
);

// --- Wish Particle Shader (Magic Energy Ball) ---
export const WishParticleMaterial = shaderMaterial(
  {
    uTime: 0,
    uColorCore: new THREE.Color('#ff1493'),
    uColorGlow: new THREE.Color('#ff7f50'),
  },
  `
    uniform float uTime;
    attribute float aSize;
    attribute float aOffset;
    
    varying float vAlpha;
    varying vec3 vColor;
    
    void main() {
       vec3 pos = position;
       pos.x += sin(uTime * 10.0 + aOffset) * 0.05;
       pos.y += cos(uTime * 8.0 + aOffset) * 0.05;
       pos.z += sin(uTime * 9.0 + aOffset) * 0.05;

       vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
       gl_Position = projectionMatrix * mvPosition;
       gl_PointSize = aSize * (30.0 / -mvPosition.z);
       vAlpha = 1.0;
    }
  `,
  `
    uniform vec3 uColorCore;
    uniform vec3 uColorGlow;
    varying float vAlpha;

    void main() {
        vec2 uv = gl_PointCoord.xy - 0.5;
        float r = length(uv);
        if (r > 0.5) discard;
        float glow = 1.0 - (r * 2.0);
        glow = pow(glow, 1.5);
        vec3 c = mix(uColorGlow, uColorCore, 1.0 - r * 2.0);
        if (r < 0.1) c += 0.5;
        gl_FragColor = vec4(c, glow);
    }
  `
);

extend({
  FoliageMaterial,
  RibbonParticleMaterial,
  RingMaterial,
  WishParticleMaterial,
  GroundSnowMaterial,
  CrystalSnowMaterial,
});
