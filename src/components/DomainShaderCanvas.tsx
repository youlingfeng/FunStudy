import React, { useEffect, useRef, useState } from 'react';
import type { DomainVfxKind } from '../data/domains';
import {
  isBackdropActive,
  prefersReducedMotion,
  subscribeBackdropActivity,
} from '../utils/renderActivity';

interface DomainShaderCanvasProps {
  kind: DomainVfxKind;
  textureUrl?: string;
  fallbackColor?: string;
  className?: string;
  /** 'domain' = 紫霄神雷界人物/抽卡领域; 'tribulation_sky' = 渡劫高空深蓝劫云漩涡 */
  variant?: 'domain' | 'tribulation_sky';
  /** 0..1 live crimson-gold storm flash intensity during tribulation lightning strike */
  strikeIntensity?: number;
}

const VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

/** Shared GLSL math & noise toolkit prepended to every elemental domain shader */
const GLSL_COMMON = `
precision mediump float;
varying vec2 v_uv;
uniform float u_time;
uniform vec2 u_res;
uniform sampler2D u_tex;
uniform float u_hasTex;
uniform float u_skyMode;
uniform float u_strike;

const float PI = 3.14159265;
const float TAU = 6.28318530;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.54;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += amp * noise(p);
    p = rot * p * 2.04 + vec2(1.7, 9.2);
    amp *= 0.5;
  }
  return v;
}

mat2 rot2d(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c, -s, s, c);
}

vec2 getCenteredCoord() {
  vec2 uv = (v_uv - 0.5) * 2.0;
  float aspect = u_res.x / max(u_res.y, 1.0);
  return vec2(uv.x * aspect, uv.y);
}
`;

/* ============================================================================
   1. 火领域 · 红莲业火界 (Blooming Crimson Lotus + Billowing Curling Silk Flames)
   ============================================================================ */
const FIRE_SHADER = GLSL_COMMON + `
void main() {
  vec2 p = getCenteredCoord();
  vec2 c = p - vec2(0.0, -0.02);
  float r = length(c);
  float t = u_time;

  float edgeFade = smoothstep(1.02, 0.34, r);
  if (edgeFade <= 0.001) { gl_FragColor = vec4(0.0); return; }

  // 1. Real-time curl-warped wispy silk flames billowing upward & drifting left/right
  float heightFactor = smoothstep(-0.55, 0.85, c.y);
  float sway = sin(c.y * 2.7 - t * 1.45) * 0.14 * heightFactor
             + cos(c.y * 4.4 - t * 2.05) * 0.055 * heightFactor;

  vec2 fp = vec2((c.x - sway) * 2.25, c.y * 1.65 - t * 0.96);
  vec2 q = vec2(
    fbm(fp + vec2(0.0, -t * 0.46)),
    fbm(fp + vec2(4.7, -t * 0.58 + 1.9))
  );
  vec2 r2 = vec2(
    fbm(fp + 2.05 * q + vec2(1.7, -t * 0.52)),
    fbm(fp + 2.05 * q + vec2(8.3, -t * 0.38))
  );
  float f = fbm(fp + 1.75 * r2);

  // Sharp curling flame ribbons (ridged fBm creates vivid silk-like flame tongues!)
  float ridge = 1.0 - abs(f * 2.0 - 1.0);
  float wisp = pow(max(ridge, 0.001), 2.15);

  // Flame plume rises from lotus heart (y ~ -0.35) up to drifting licking tips (y ~ +0.88)
  float taper = mix(0.68, 0.36, smoothstep(-0.35, 0.85, c.y));
  float horizMask = smoothstep(taper + 0.38, 0.05, abs(c.x - sway * 0.85) + (q.x - 0.5) * 0.22);
  float vertMask = smoothstep(-0.78, -0.22, c.y) * smoothstep(0.96, 0.18, c.y);
  float mainFlame = smoothstep(0.16, 0.78, (f * 0.58 + wisp * 0.78) * horizMask * vertMask);
  float hotTendril = pow(max(wisp * horizMask * vertMask, 0.001), 1.65);

  // Side licking flame ribbons flaring gracefully outward off the lotus petals
  vec2 sideP = vec2(abs(c.x) * 2.5 - 0.55, c.y * 2.1 - t * 1.05 - abs(c.x) * 0.9);
  float sideN = fbm(sideP + 1.4 * q);
  float sideRidge = pow(max(1.0 - abs(sideN * 2.0 - 1.0), 0.001), 2.6);
  float sideMask = smoothstep(0.95, 0.32, abs(c.x)) * smoothstep(0.14, 0.42, abs(c.x))
                 * smoothstep(-0.55, -0.08, c.y) * smoothstep(0.62, -0.05, c.y);
  float sideFlame = sideRidge * sideMask * 1.15;

  // 2. Blooming Crimson Lotus texture anchored in lower half with live heat shimmer
  vec3 lotusCol = vec3(0.0);
  if (u_hasTex > 0.5) {
    vec2 heatShift = vec2(
      sin(p.y * 12.0 - t * 3.1 + q.x * 3.0),
      cos(p.x * 10.0 - t * 2.5 + q.y * 3.0)
    ) * 0.0085 * smoothstep(-0.75, 0.15, p.y);
    // Position blooming lotus cleanly in lower half behind hero's legs/hips
    vec2 texUv = (p - vec2(0.0, -0.14)) * 0.52 + 0.5 + heatShift;
    if (texUv.x > 0.01 && texUv.x < 0.99 && texUv.y > 0.01 && texUv.y < 0.99) {
      vec3 raw = texture2D(u_tex, texUv).rgb;
      float rawLuma = max(max(raw.r, raw.g), raw.b);
      float cleanMask = smoothstep(0.04, 0.16, rawLuma);
      float breathe = 0.92 + 0.14 * sin(t * 2.4 + q.x * 2.0);
      lotusCol = raw * cleanMask * breathe * 1.18;
    }
  }

  // 3. Rising luminous embers + starry night sparkle dust
  vec2 eg = vec2(c.x * 9.5 + sin(c.y * 3.6 + t * 1.8) * 0.42, c.y * 8.5 - t * 1.35);
  vec2 eId = floor(eg);
  vec2 eUv = fract(eg) - 0.5;
  float er = hash(eId);
  float ember = 0.0;
  if (er > 0.72) {
    vec2 eo = (vec2(hash(eId + 7.1), hash(eId + 19.3)) - 0.5) * 0.62;
    float flick = 0.45 + 0.55 * sin(t * (4.2 + er * 4.5) + er * 21.0);
    ember = exp(-length(eUv - eo) * 15.0) * flick * smoothstep(0.96, 0.16, r);
  }

  // Palette matching reference: deep crimson -> blazing vermilion -> incandescent white-gold
  vec3 colCrimson = vec3(0.68, 0.06, 0.03);
  vec3 colVerm    = vec3(1.00, 0.30, 0.05);
  vec3 colGold    = vec3(1.00, 0.78, 0.22);
  vec3 colWhite   = vec3(1.00, 0.96, 0.80);

  vec3 flameCol = vec3(0.0);
  flameCol += mix(colCrimson, colVerm, smoothstep(0.15, 0.72, mainFlame)) * mainFlame * 0.92;
  flameCol += mix(colVerm, colGold, 0.68) * (hotTendril * 1.18 + sideFlame * 0.95);
  flameCol += colWhite * pow(max(hotTendril, 0.001), 2.1) * 1.05;

  // Incandescent lotus heart glow connecting lotus petals into the rising flames
  float heartGlow = exp(-length(vec2(c.x * 1.45, (c.y + 0.26) * 1.8)) * 2.8) * (0.58 + 0.1 * sin(t * 3.0));
  vec3 color = flameCol + lotusCol + mix(colGold, colWhite, 0.42) * heartGlow;
  color += mix(colGold, colWhite, step(0.84, er)) * ember * 1.35;

  float luma = max(max(color.r, color.g), color.b);
  float alpha = clamp(luma * 1.15, 0.0, 0.97) * edgeFade;
  gl_FragColor = vec4(color * edgeFade, alpha);
}
`;

/* ============================================================================
   2. 水领域 · 沧溟碧波界 (Coiling Spirit Water Dragon + Ocean Caustics & Ripples)
   ============================================================================ */
const WATER_SHADER = GLSL_COMMON + `
float causticLayer(vec2 uv, float t) {
  vec2 p = uv * 3.4;
  float v = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    p = rot2d(0.75 + fi * 0.42) * p;
    p += vec2(sin(p.y * 1.35 + t * (0.72 + fi * 0.18)), cos(p.x * 1.35 - t * (0.62 + fi * 0.14))) * 0.55;
    v += 1.0 / (abs(sin(p.x) + cos(p.y)) + 0.36);
  }
  return pow(clamp(v * 0.14, 0.0, 1.4), 2.1);
}

void main() {
  vec2 p = getCenteredCoord();
  vec2 c = p - vec2(0.0, 0.03);
  float r = length(c);
  float ang = atan(c.y, c.x);
  float t = u_time;

  float edgeFade = smoothstep(1.02, 0.34, r);
  if (edgeFade <= 0.001) { gl_FragColor = vec4(0.0); return; }

  // 1. Live Swimming Coiling Water Dragon (HEAD-FIRST COUNTERCLOCKWISE orbit + serpentine undulation!)
  vec3 dragonCol = vec3(0.0);
  if (u_hasTex > 0.5) {
    // In GLSL column-major rot2d(+a), sampling at +a rotates the rendered dragon COUNTERCLOCKWISE (head-first!)
    vec2 rc = rot2d(t * 0.24) * c;
    float rang = atan(rc.y, rc.x);
    float rr = length(rc);
    // Serpentine swimming undulation rippling smoothly along the dragon's coiling body
    float swimWave = sin(rang * 4.0 - t * 2.5) * 0.022 + cos(rang * 2.0 + t * 1.6) * 0.012;
    vec2 undulated = rc * (1.0 + swimWave * smoothstep(0.18, 0.72, rr));
    vec2 texUv = undulated * 0.52 + 0.5;
    if (texUv.x > 0.01 && texUv.x < 0.99 && texUv.y > 0.01 && texUv.y < 0.99) {
      vec3 raw = texture2D(u_tex, texUv).rgb;
      float rawLuma = max(max(raw.r, raw.g), raw.b);
      float cleanMask = smoothstep(0.045, 0.16, rawLuma);
      // Shimmering spirit-water light traveling along dragon scales from head to tail
      float scaleShimmer = 0.88 + 0.28 * sin(rang * 2.0 - t * 2.2) + 0.12 * sin(rr * 16.0 - t * 3.0);
      dragonCol = raw * cleanMask * scaleShimmer * 1.18;
    }
  }

  // 2. Dancing underwater caustics & swirling ocean mist behind the dragon
  vec2 swirlUv = rot2d(0.32 / (r + 0.58) - t * 0.12) * c;
  float caustics = causticLayer(swirlUv, t) * smoothstep(0.95, 0.16, r);
  float mist = fbm(rot2d(-t * 0.16) * c * 2.2 + vec2(t * 0.1, -t * 0.14));
  float mistBody = smoothstep(0.24, 0.84, mist) * smoothstep(0.95, 0.16, r);

  // 3. Soft expanding concentric water ripples
  float rippleWave = 0.5 + 0.5 * sin(r * 16.0 - t * 2.2 + mist * 1.4);
  float rippleRings = pow(max(rippleWave, 0.001), 4.2) * smoothstep(0.90, 0.14, r) * 0.42;

  // 4. Rising luminous water-pearl bubbles & ocean spray
  vec2 bg = vec2(c.x * 7.8 + sin(c.y * 3.0 + t * 1.3) * 0.34, c.y * 7.8 - t * 0.92);
  vec2 bId = floor(bg);
  vec2 bUv = fract(bg) - 0.5;
  float br = hash(bId);
  float bubble = 0.0;
  if (br > 0.74) {
    vec2 bo = (vec2(hash(bId + 4.3), hash(bId + 17.7)) - 0.5) * 0.55;
    float d = length(bUv - bo);
    float rad = 0.075 + fract(br * 13.7) * 0.075;
    float rim = exp(-abs(d - rad) * 48.0);
    float glint = exp(-length(bUv - bo - vec2(-rad * 0.35, rad * 0.35)) * 38.0);
    bubble = (rim * 0.72 + glint * 1.3) * smoothstep(0.94, 0.18, r);
  }

  // 5. Lower wave mist pool
  float pool = exp(-length(vec2(c.x * 0.68, (c.y + 0.64) * 2.5)) * 2.2);

  vec3 colDeep   = vec3(0.03, 0.24, 0.52);
  vec3 colAzure  = vec3(0.08, 0.64, 0.92);
  vec3 colJade   = vec3(0.32, 0.92, 0.90);
  vec3 colPearl  = vec3(0.88, 0.99, 1.00);

  vec3 color = vec3(0.0);
  color += mix(colDeep, colAzure, mist) * mistBody * 0.58;
  color += mix(colAzure, colJade, 0.55) * caustics * 0.45;
  color += mix(colJade, colPearl, 0.45) * rippleRings;
  color += mix(colDeep, colJade, 0.48) * pool * 0.55;
  color += dragonCol;
  color += colPearl * bubble * 1.15;

  float luma = max(max(color.r, color.g), color.b);
  float alpha = clamp(luma * 1.16, 0.0, 0.97) * edgeFade;
  gl_FragColor = vec4(color * edgeFade, alpha);
}
`;

/* ============================================================================
   3. 雷电领域 · 3D 螺旋雷云漩涡（支持紫霄神雷界 & 渡劫高空深蓝劫云漩涡）
   ============================================================================ */
const THUNDER_SHADER = GLSL_COMMON + `
// 4-octave billowy cumulonimbus cloud density along logarithmic spiral coordinates
float stormFbm(vec2 p) {
  float v = 0.0;
  float amp = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += amp * noise(p);
    p = rot * p * 2.02 + vec2(2.3, 7.1);
    amp *= 0.5;
  }
  return v;
}

// Compute 3D puffy cauliflower cumulonimbus cloud layer + directional eye-lit normal shading
vec2 spiralCloudLayer(vec2 q, float r, float ang, float twist, float scale, float spinSpeed, float t) {
  float logR = log(max(r, 0.08));
  float spiralAng = ang + logR * twist - t * spinSpeed;
  vec2 sp = vec2(cos(spiralAng), sin(spiralAng)) * (r * scale + 0.38)
          + vec2(logR * 1.45 - t * spinSpeed * 0.42, spiralAng * 0.55);
  vec2 warp = vec2(
    stormFbm(sp * 1.05 + vec2(t * 0.14, -t * 0.11)),
    stormFbm(sp * 1.05 + vec2(-t * 0.12 + 4.2, t * 0.15 + 1.9))
  );
  float base = stormFbm(sp + warp * 1.45);
  // Add crisp puffy cauliflower cumulus detail on top of spiral ridges
  float billowDetail = stormFbm(sp * 2.55 + warp * 1.95);
  float d = base * 0.68 + billowDetail * 0.36;

  // Sample slightly closer to the eye to derive strong 3D illuminated inner cloud-cliff terraces!
  float rIn = max(r - 0.055, 0.05);
  float logRIn = log(rIn);
  float spAngIn = ang + logRIn * twist - t * spinSpeed;
  vec2 spIn = vec2(cos(spAngIn), sin(spAngIn)) * (rIn * scale + 0.38)
            + vec2(logRIn * 1.45 - t * spinSpeed * 0.42, spAngIn * 0.55);
  float dIn = stormFbm(spIn + warp * 1.45) * 0.68 + stormFbm(spIn * 2.55 + warp * 1.95) * 0.36;

  float spAngSide = spiralAng + 0.11;
  vec2 spSide = vec2(cos(spAngSide), sin(spAngSide)) * (r * scale + 0.38)
              + vec2(logR * 1.45 - t * spinSpeed * 0.42, spAngSide * 0.55);
  float dSide = stormFbm(spSide + warp * 1.45) * 0.68 + stormFbm(spSide * 2.55 + warp * 1.95) * 0.36;

  float puff = smoothstep(0.22, 0.80, d);
  float ridgeLit = clamp((d - dIn) * 4.2 + (d - dSide) * 1.85 + 0.46, 0.0, 1.0);
  // Crisp bright puff crests vs deep dark cloud troughs (Figure 2 sculptural contrast)
  ridgeLit = smoothstep(0.18, 0.88, ridgeLit) * (0.65 + 0.55 * smoothstep(0.45, 0.82, billowDetail));
  return vec2(puff, clamp(ridgeLit, 0.0, 1.0));
}

// Branching lightning bolt shooting outward from the storm eye across the swirling cloud wall
float vortexBolt(vec2 c, float baseAngle, float eyeR, float maxR, float seed, float t) {
  vec2 q = rot2d(-baseAngle) * c;
  // Only shoot along +X direction from eye rim outward
  float x = q.x;
  float span = smoothstep(eyeR - 0.03, eyeR + 0.07, x) * smoothstep(maxR + 0.12, maxR - 0.22, x);
  if (span <= 0.001) return 0.0;

  // Intermittent dramatic flicker + crawling pulse
  float cyc = sin(t * (3.1 + seed * 1.7) + seed * 17.0) * 0.5 + 0.5;
  float burst = pow(max(cyc, 0.001), 2.4);
  float flicker = 0.38 + 0.62 * burst;
  float snapT = floor(t * (7.5 + seed * 3.0)) * 1.7 + seed * 13.0;

  // Main jagged lightning trunk
  float meander = sin((x - eyeR) * 4.8 + seed * 6.28 - t * 1.2) * 0.12
                + (noise(vec2(x * 7.5, snapT)) - 0.5) * 0.22
                + (noise(vec2(x * 18.0, snapT * 1.6)) - 0.5) * 0.085
                + (noise(vec2(x * 36.0, snapT * 2.3)) - 0.5) * 0.028;
  float distMain = abs(q.y - meander);
  float coreMain = exp(-distMain * 64.0) * 1.35 + exp(-distMain * 14.0) * 0.42;

  // Secondary forked branch splitting off midway
  float branchStart = eyeR + (maxR - eyeR) * (0.34 + 0.18 * fract(seed * 3.7));
  float bx = x - branchStart;
  float branchSpan = smoothstep(0.0, 0.05, bx) * smoothstep(0.46, 0.06, bx);
  float branchDir = (fract(seed * 5.3) > 0.5 ? 1.0 : -1.0);
  float bPath = meander + branchDir * bx * 0.62
              + (noise(vec2(bx * 14.0 + 3.1, snapT * 1.3)) - 0.5) * 0.11;
  float distB = abs(q.y - bPath);
  float coreB = (exp(-distB * 74.0) * 0.9 + exp(-distB * 18.0) * 0.25) * branchSpan;

  // Subtle third fine twig
  float twigStart = eyeR + (maxR - eyeR) * (0.56 + 0.14 * fract(seed * 7.1));
  float tx = x - twigStart;
  float twigSpan = smoothstep(0.0, 0.04, tx) * smoothstep(0.30, 0.05, tx);
  float tPath = meander - branchDir * tx * 0.54
              + (noise(vec2(tx * 20.0 + 9.2, snapT * 1.9)) - 0.5) * 0.08;
  float distT = abs(q.y - tPath);
  float coreT = (exp(-distT * 86.0) * 0.65 + exp(-distT * 22.0) * 0.18) * twigSpan;

  return (coreMain + coreB + coreT) * span * flicker;
}

void main() {
  vec2 p = getCenteredCoord();
  float t = u_time;
  float isSky = step(0.5, u_skyMode);
  float strike = clamp(u_strike, 0.0, 1.0);

  // In tribulation_sky mode: frame the looming spiral vortex slightly high with dramatic overhead tunnel perspective
  vec2 center = isSky > 0.5 ? vec2(0.0, 0.16) : vec2(0.0, 0.02);
  vec2 c = p - center;
  vec2 cv = isSky > 0.5 ? vec2(c.x * 0.88, c.y * 1.18) : c;
  float r = length(cv);
  float ang = atan(cv.y, cv.x);

  // Outer mask: full-bleed sky canopy for tribulation_sky (soft fade only near bottom floor), feathered circle for domain
  float domainFade = smoothstep(1.06, 0.34, r);
  float skyFade = smoothstep(-1.05, -0.18, p.y);
  float edgeFade = mix(domainFade, skyFade, isSky);
  if (edgeFade <= 0.001) { gl_FragColor = vec4(0.0); return; }

  float eyeR = isSky > 0.5 ? 0.25 : 0.22;

  // 1. Two deep counter-depth swirling cumulonimbus cloud decks forming a 3D funnel around the eye
  vec2 outerDeck = spiralCloudLayer(cv, r, ang, 2.55, 2.25, 0.24, t);
  vec2 innerDeck = spiralCloudLayer(cv, r, ang + 0.45, 3.15, 3.35, 0.38, t * 1.15 + 3.7);

  // Funnel wall density: hollow calm eye in center, dense billowing cloud cliffs surrounding it
  float wallStart = smoothstep(eyeR - 0.02, eyeR + 0.14, r);
  float wallRim = exp(-pow((r - (eyeR + 0.055)) / 0.12, 2.0));
  float midRing = smoothstep(eyeR + 0.02, eyeR + 0.35, r) * smoothstep(1.75, 0.48, r);
  float cloudDens = clamp((outerDeck.x * 0.72 + innerDeck.x * 0.62) * wallStart + wallRim * 0.42, 0.0, 1.0);
  float cloudLit = clamp(innerDeck.y * 0.58 + outerDeck.y * 0.42, 0.0, 1.0);

  // Subtle deep eye sky gradient (matching Figure 2's iconic serene royal-navy vortex center!)
  float eyeMask = 1.0 - smoothstep(eyeR - 0.03, eyeR + 0.06, r);
  float eyeGlow = exp(-pow(r / max(eyeR, 0.01), 2.0) * 1.4);

  // 2. Branching electric arcs cracking across the swirling cloud cliffs from the eye rim
  float slowRot = t * 0.09;
  float b1 = vortexBolt(cv, -0.24 + sin(slowRot) * 0.18, eyeR, isSky > 0.5 ? 1.38 : 0.96, 0.17, t);
  float b2 = vortexBolt(cv, 2.86 - sin(slowRot * 0.85) * 0.18, eyeR, isSky > 0.5 ? 1.32 : 0.94, 0.53, t);
  float b3 = vortexBolt(cv, 1.12 + cos(slowRot * 1.2) * 0.25, eyeR, isSky > 0.5 ? 1.12 : 0.88, 0.81, t) * 0.72;
  float b4 = vortexBolt(cv, -1.92 + sin(slowRot * 1.1) * 0.22, eyeR, isSky > 0.5 ? 1.15 : 0.88, 0.39, t) * 0.68;
  float bolts = b1 + b2 + b3 + b4;

  // Internal cloud-belly lightning flicker illuminating nearby cloud cliffs
  float cloudFlash = pow(max(0.5 + 0.5 * sin(t * 3.8 + innerDeck.x * 5.0), 0.001), 4.5) * 0.55
                   + clamp(bolts, 0.0, 1.0) * 0.65;

  // 3. Dual Palettes:
  //    - domain ('紫霄神雷界'): deep amethyst-indigo shadow -> violet cloud wall -> electric ice-blue/white
  //    - tribulation_sky (Figure 2): abyssal storm navy -> steel-blue billowy cumulus -> bright ice-white eye rim
  vec3 domDeep   = vec3(0.05, 0.03, 0.15);
  vec3 domMid    = vec3(0.22, 0.13, 0.48);
  vec3 domBright = vec3(0.62, 0.42, 0.98);
  vec3 domEye    = vec3(0.11, 0.10, 0.34);

  vec3 skyDeep   = vec3(0.02, 0.05, 0.13);
  vec3 skyMid    = vec3(0.10, 0.24, 0.46);
  vec3 skyBright = vec3(0.56, 0.78, 0.98);
  vec3 skyEye    = vec3(0.08, 0.19, 0.46);

  vec3 colDeep   = mix(domDeep, skyDeep, isSky);
  vec3 colMid    = mix(domMid, skyMid, isSky);
  vec3 colBright = mix(domBright, skyBright, isSky);
  vec3 colEye    = mix(domEye, skyEye, isSky);
  vec3 colArc    = mix(vec3(0.68, 0.52, 1.0), vec3(0.45, 0.80, 1.0), isSky);
  vec3 colWhite  = vec3(0.95, 0.98, 1.00);

  // When a tribulation crimson lightning strike hits (u_strike > 0), dramatically backlight the entire storm crimson-gold!
  vec3 strikeDeep   = vec3(0.16, 0.03, 0.06);
  vec3 strikeMid    = vec3(0.58, 0.15, 0.10);
  vec3 strikeBright = vec3(1.00, 0.62, 0.28);
  colDeep   = mix(colDeep, strikeDeep, strike * 0.85);
  colMid    = mix(colMid, strikeMid, strike * 0.90);
  colBright = mix(colBright, strikeBright, strike * 0.92);
  colEye    = mix(colEye, vec3(0.42, 0.10, 0.10), strike * 0.82);
  colArc    = mix(colArc, vec3(1.0, 0.55, 0.25), strike * 0.9);

  // Depth shading: bright lit terrace walls near the eye, brooding darker storm walls farther out
  float depthShade = mix(1.05, 0.38, smoothstep(eyeR + 0.06, 1.35, r));
  vec3 cloudCol = mix(colDeep, colMid, clamp(cloudLit * 0.95 * depthShade, 0.0, 1.0));
  // Bright cold/violet rim illumination along the inner circular cliff wall of the storm eye
  float innerCliffLit = wallRim * (0.45 + 0.75 * cloudLit);
  cloudCol = mix(cloudCol, colBright, clamp(innerCliffLit * 0.78 + cloudLit * midRing * 0.34, 0.0, 0.92));
  // Add dramatic cloud-flash bounce light
  cloudCol += colBright * (cloudFlash * (0.32 * wallRim + 0.24 * cloudLit * wallStart));

  // Compose deep storm eye + volumetric spiral cloud tunnel
  vec3 eyeCol = colEye * (0.72 + 0.36 * eyeGlow) + colBright * (wallRim * 0.22);
  vec3 color = mix(eyeCol, cloudCol, clamp(cloudDens * 1.12, 0.0, 1.0));

  // Layer blazing branching lightning arcs over the cloud cliffs
  color += colArc * clamp(bolts, 0.0, 1.5) * 0.85;
  color += mix(colArc, colWhite, 0.78) * pow(clamp(bolts, 0.0, 1.7), 1.55) * 1.15;

  // Extra scorching crimson flash pulse on strike
  color += vec3(1.0, 0.48, 0.20) * strike * (0.28 * wallRim + 0.18 * cloudLit);

  float luma = max(max(color.r, color.g), color.b);
  float baseAlpha = isSky > 0.5
    ? clamp(0.84 + cloudDens * 0.16 + eyeMask * 0.12, 0.0, 0.98)
    : clamp(max(cloudDens * 0.90 + eyeMask * 0.72, luma * 1.08), 0.0, 0.96);
  float alpha = baseAlpha * edgeFade;
  gl_FragColor = vec4(color, alpha);
}
`;

/* ============================================================================
   4. 八卦领域 · 先天八卦界 (Golden Taiji + Sequential Bagua + Dual Coiling Dragons)
   ============================================================================ */
const BAGUA_SHADER = GLSL_COMMON + `
// Returns 1.0 for Yang (solid line) or 0.0 for Yin (broken line) in Xiantian Bagua order
float trigramBit(float sector, float lineIdx) {
  if (sector < 0.5) return 1.0; // 乾
  if (sector < 1.5) return lineIdx < 1.5 ? 1.0 : 0.0; // 兑
  if (sector < 2.5) return (lineIdx < 0.5 || lineIdx > 1.5) ? 1.0 : 0.0; // 离
  if (sector < 3.5) return lineIdx < 0.5 ? 1.0 : 0.0; // 震
  if (sector < 4.5) return 0.0; // 坤
  if (sector < 5.5) return lineIdx > 1.5 ? 1.0 : 0.0; // 艮
  if (sector < 6.5) return (lineIdx > 0.5 && lineIdx < 1.5) ? 1.0 : 0.0; // 坎
  return lineIdx > 0.5 ? 1.0 : 0.0; // 巽
}

// Sample a clean 185-deg dragon arc (head + antlers + claws + scaled body tapering smoothly at tail)
vec2 sampleHalfDragon(vec2 rc, float t) {
  float rang = atan(rc.y, rc.x); // -PI..PI; head & antlers sit at +170..+100 deg, torso +90..0 deg
  float rr = length(rc);
  // Subtle serpentine swimming undulation
  float swim = sin(rang * 4.0 - t * 2.3) * 0.018;
  vec2 und = rc * (1.0 + swim * smoothstep(0.25, 0.85, rr));
  // Scale 0.44 places the twin dragons cleanly OUTSIDE the Bagua trigram ring!
  vec2 texUv = und * 0.44 + 0.5;
  if (texUv.x <= 0.01 || texUv.x >= 0.99 || texUv.y <= 0.01 || texUv.y >= 0.99) {
    return vec2(0.0);
  }
  // Keep head (+175 deg) through torso (+90..+5 deg) and fade tail smoothly from +15 deg down to -18 deg
  float deg = mod(rang * 180.0 / PI + 360.0, 360.0); // 0..360
  float headCut = 1.0 - smoothstep(168.0, 178.0, deg);
  float tailFade = deg < 180.0
    ? smoothstep(0.0, 26.0, deg) * headCut
    : smoothstep(340.0, 360.0, deg) * 0.28; // tiny soft wisp past 0 deg
  vec3 raw = texture2D(u_tex, texUv).rgb;
  float luma = max(max(raw.r, raw.g), raw.b);
  float mask = smoothstep(0.045, 0.16, luma) * tailFade;
  return vec2(luma * mask, mask);
}

void main() {
  vec2 p = getCenteredCoord();
  vec2 c = p - vec2(0.0, 0.03);
  float r = length(c);
  float t = u_time;

  float edgeFade = smoothstep(1.03, 0.34, r);
  if (edgeFade <= 0.001) { gl_FragColor = vec4(0.0); return; }

  // Palette: Black-Gold Obsidian Lacquer + Antique Bronze + Gilded Gold + Molten White-Gold
  vec3 colObsidian  = vec3(0.03, 0.025, 0.04);
  vec3 colInkGold   = vec3(0.14, 0.10, 0.05);
  vec3 colBronze    = vec3(0.46, 0.30, 0.09);
  vec3 colAmber     = vec3(0.92, 0.64, 0.16);
  vec3 colGold      = vec3(1.00, 0.85, 0.38);
  vec3 colWhite     = vec3(1.00, 0.97, 0.84);

  // 1. Soft dark-gold swirling aura mist + warm antique-gold compass backlight behind the black trigrams
  vec2 qp = rot2d(t * 0.07) * c * 2.1;
  float qi = fbm(qp + vec2(fbm(qp + t * 0.12), fbm(qp - t * 0.10 + 3.1)));
  float qiMask = smoothstep(0.18, 0.85, qi) * smoothstep(0.98, 0.14, r);
  // Subtle gilded annulus behind r=0.37..0.62 so the obsidian-black trigrams stand out clearly!
  float compassBand = smoothstep(0.34, 0.38, r) * smoothstep(0.64, 0.60, r);

  // 2. Central Black-Gold Taiji Yin-Yang rotating smoothly
  vec2 tc = rot2d(t * 0.24) * c;
  float taijiR = 0.33;
  float taijiMask = smoothstep(taijiR + 0.015, taijiR - 0.015, r);
  float sCurve = tc.x - (taijiR * 0.5) * sin(clamp(tc.y / taijiR, -1.0, 1.0) * PI);
  float yangHalf = smoothstep(-0.022, 0.022, sCurve);
  float seamGlow = exp(-abs(sCurve) * 44.0) * taijiMask;
  float taijiRim = exp(-abs(r - taijiR) * 48.0);
  // Yin-yang eyes belong in the ROUND HEAD of each fish, never the thin tail.
  // The dividing S-curve is x = 0.5*R*sin(pi*y/R), NOT the x axis:
  //   y=+0.5R -> ink fish spans x=[-0.866R, +0.5R]  (broad head, upper-left)
  //   y=-0.5R -> gold fish spans x=[-0.5R, +0.866R] (broad head, lower-right)
  // so the eye centres are (-0.18R, +0.5R) and (+0.18R, -0.5R).
  // Placing them at (+/-0.5R, 0) puts both on the tapering tails.
  float eyeInkHeadD  = length(tc - vec2(-taijiR * 0.18,  taijiR * 0.50)); // ink head  -> gold eye
  float eyeGoldHeadD = length(tc - vec2( taijiR * 0.18, -taijiR * 0.50)); // gold head -> obsidian eye
  float eyeInkHead  = smoothstep(0.058, 0.036, eyeInkHeadD);
  float eyeGoldHead = smoothstep(0.058, 0.036, eyeGoldHeadD);
  float eyeInkHeadRim  = exp(-abs(eyeInkHeadD  - 0.047) * 52.0) * (1.0 - yangHalf);
  float eyeGoldHeadRim = exp(-abs(eyeGoldHeadD - 0.047) * 52.0) * yangHalf;

  // 3. Black-Gold Xiantian Eight Trigrams with gilded rim & SEQUENTIAL molten-gold ignition (黑金描边 + 顺序明灭!)
  vec2 bc = rot2d(-t * 0.08) * c;
  float bang = mod(atan(bc.y, bc.x) + PI + PI / 8.0, TAU);
  float sector = floor(bang / (TAU / 8.0)); // 0..7 in sequential ring order
  float localAng = mod(bang, TAU / 8.0) - (TAU / 16.0);
  float absLocal = abs(localAng);
  float tangOuter = smoothstep(0.255, 0.220, absLocal);
  float tangInner = smoothstep(0.228, 0.195, absLocal);

  // Sequential chasing wave lighting trigrams 0 -> 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 0
  float activePos = mod(t * 1.45, 8.0);
  float rawDiff = mod(activePos - sector + 8.0, 8.0);
  float ignite = clamp(smoothstep(0.28, 0.0, abs(rawDiff - 0.25)) + exp(-rawDiff * 1.3), 0.0, 1.0);
  float seqBloom = exp(-rawDiff * 1.45) * 0.92;

  float trigramOuter = 0.0;
  float trigramCore = 0.0;
  float trigramHalo = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float barR = 0.43 + fi * 0.064;
    float isYang = trigramBit(sector, fi);
    float gapOuter = isYang > 0.5 ? 1.0 : smoothstep(0.020, 0.046, absLocal);
    float gapInner = isYang > 0.5 ? 1.0 : smoothstep(0.038, 0.064, absLocal);
    float bOut = smoothstep(0.026, 0.017, abs(r - barR)) * tangOuter * gapOuter;
    float bIn  = smoothstep(0.016, 0.008, abs(r - barR)) * tangInner * gapInner;
    float halo = exp(-abs(r - barR) * 19.0) * smoothstep(0.30, 0.15, absLocal) * gapOuter;
    trigramOuter = max(trigramOuter, bOut);
    trigramCore = max(trigramCore, bIn);
    trigramHalo += halo;
  }
  float trigramRim = clamp(trigramOuter - trigramCore * 0.92, 0.0, 1.0);
  trigramHalo = clamp(trigramHalo, 0.0, 1.0);

  // Inner & outer gilded Bagua compass rings
  float ringInner = exp(-abs(r - 0.37) * 52.0);
  float ringOuter = exp(-abs(r - 0.62) * 42.0);
  float ringOuterGlow = exp(-abs(r - 0.62) * 11.0) * 0.36;

  // 4. Dual Coiling Black-Gold Dragons (玄墨鎏金双龙): translucent obsidian body + soft antique-gold scale & edge rim!
  vec3 dragonsCol = vec3(0.0);
  float dragonsAlpha = 0.0;
  if (u_hasTex > 0.5) {
    vec2 d1c = rot2d(t * 0.18) * c;
    vec2 d2c = rot2d(t * 0.18 + PI) * c;
    vec2 d1 = sampleHalfDragon(d1c, t);
    vec2 d2 = sampleHalfDragon(d2c, t + 2.4);

    float shimmer1 = 0.88 + 0.26 * sin(atan(d1c.y, d1c.x) * 3.0 - t * 2.4);
    float shimmer2 = 0.88 + 0.26 * sin(atan(d2c.y, d2c.x) * 3.0 - t * 2.4);

    vec3 dObsidian = vec3(0.04, 0.035, 0.05);
    vec3 dBronze   = vec3(0.46, 0.33, 0.12);
    vec3 dGoldRim  = vec3(0.92, 0.78, 0.44);

    // Edge contour + scale ridges pick up soft antique gold so black dragons read clearly against dark backdrop
    float rim1 = smoothstep(0.06, 0.24, d1.y) * (1.0 - smoothstep(0.32, 0.72, d1.y));
    float scale1 = smoothstep(0.36, 0.92, d1.x);
    vec3 dCol1 = mix(dObsidian, dBronze, smoothstep(0.14, 0.52, d1.x) * 0.68);
    dCol1 = mix(dCol1, dGoldRim, clamp(scale1 * 0.72 + rim1 * 0.58, 0.0, 0.92)) * (0.86 + 0.16 * shimmer1);

    float rim2 = smoothstep(0.06, 0.24, d2.y) * (1.0 - smoothstep(0.32, 0.72, d2.y));
    float scale2 = smoothstep(0.36, 0.92, d2.x);
    vec3 dCol2 = mix(dObsidian, dBronze, smoothstep(0.14, 0.52, d2.x) * 0.68);
    dCol2 = mix(dCol2, dGoldRim, clamp(scale2 * 0.72 + rim2 * 0.58, 0.0, 0.92)) * (0.86 + 0.16 * shimmer2);

    float a1 = d1.y * 0.72;
    float a2 = d2.y * 0.72;
    dragonsCol = mix(dragonsCol, dCol2, a2);
    dragonsAlpha = max(dragonsAlpha, a2);
    dragonsCol = mix(dragonsCol, dCol1, a1);
    dragonsAlpha = max(dragonsAlpha, a1);
  }

  // 5. Floating antique-gold Daoist qi sparks
  vec2 sg = vec2(c.x * 9.5, c.y * 9.0 - t * 0.85);
  vec2 sId = floor(sg);
  vec2 sUv = fract(sg) - 0.5;
  float sr = hash(sId);
  float spark = 0.0;
  if (sr > 0.78) {
    vec2 so = (vec2(hash(sId + 5.1), hash(sId + 17.3)) - 0.5) * 0.6;
    float tw = 0.5 + 0.5 * sin(t * (3.0 + sr * 4.0) + sr * 19.0);
    spark = exp(-length(sUv - so) * 16.0) * tw * smoothstep(0.96, 0.2, r);
  }

  // Compose Black-Gold Obsidian & Gilded Bagua Domain
  vec3 color = mix(colObsidian, colBronze, qi * 0.85) * qiMask * 0.72;
  float alpha = qiMask * 0.58;

  // Warm bronze-gold backlit compass ring behind trigrams (makes black-gold bars pop crisply!)
  vec3 bandCol = mix(colInkGold, colBronze * 0.92, 0.42 + 0.35 * qi);
  color = mix(color, bandCol, compassBand * 0.68);
  alpha = max(alpha, compassBand * 0.68);

  // Central Black-Gold Taiji disk (obsidian yin + gilded antique-gold yang)
  vec3 yinFish  = colObsidian + colInkGold * qi * 0.65;
  vec3 yangFish = mix(colBronze, colGold, 0.66 + 0.14 * qi);
  vec3 taijiCol = mix(yinFish, yangFish, yangHalf);
  taijiCol = mix(taijiCol, colGold, eyeInkHead * (1.0 - yangHalf));
  taijiCol += colWhite * eyeInkHeadRim * 0.55;
  taijiCol = mix(taijiCol, colObsidian, eyeGoldHead * yangHalf);
  taijiCol += colGold * eyeGoldHeadRim * 0.80;
  color = mix(color, taijiCol, taijiMask * 0.92);
  color += colGold * seamGlow * 0.95 + colGold * taijiRim * 1.1;
  alpha = max(alpha, taijiMask * 0.92);

  // Dual Coiling Black-Gold Dragons wrapping cleanly around the outer perimeter
  color = mix(color, dragonsCol, dragonsAlpha);
  alpha = max(alpha, dragonsAlpha);

  // Gilded compass rings
  color += mix(colAmber, colGold, 0.65) * (ringInner * 0.92 + ringOuter * 1.0 + ringOuterGlow);

  // Black-Gold Trigrams: obsidian core with crisp gilded gold rim, flashing to molten gold in sequential order!
  vec3 barCoreCol = mix(colObsidian, mix(colAmber, colGold, 0.65), ignite * 0.82);
  vec3 barRimCol  = mix(colGold * 0.98, colWhite * 1.45, ignite);
  color = mix(color, barCoreCol, trigramCore * 0.94);
  color += barRimCol * trigramRim * (0.95 + ignite * 0.95);
  color += colGold * trigramHalo * seqBloom;
  alpha = max(alpha, clamp(trigramOuter * 0.95 + trigramHalo * seqBloom + ringOuter * 0.85, 0.0, 0.97));

  // Rising golden sparks
  color += mix(colGold, colWhite, step(0.88, sr)) * spark * 1.2;
  alpha = max(alpha, spark * 0.82);

  gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.97) * edgeFade);
}
`;

/* ============================================================================
   5. 时空领域 · 太虚星穹界 (3D Tilted Logarithmic Spiral Galaxy Vortex)
   ============================================================================ */
const SPACETIME_SHADER = GLSL_COMMON + `
void main() {
  vec2 p = getCenteredCoord();
  vec2 c = p - vec2(0.0, 0.03);
  float screenR = length(c);
  float t = u_time;

  float edgeFade = smoothstep(1.02, 0.28, screenR);
  if (edgeFade <= 0.001) { gl_FragColor = vec4(0.0); return; }

  // 1. 3D Tilted Perspective Galaxy Plane (matching reference image 3!)
  vec2 tilted = rot2d(-0.24) * c;
  vec2 gp = vec2(tilted.x, tilted.y * 1.92);
  float gr = length(gp);
  float gang = atan(gp.y, gp.x);

  float logR = log(max(gr, 0.015));

  // Tight luminous 2-arm + secondary logarithmic spiral arms
  float armPhase = logR * 5.8 - gang * 2.0 - t * 0.78;
  float armNoise = fbm(vec2(gang * 2.5 - t * 0.15, logR * 3.2 - t * 0.35));
  float mainArm = pow(max(0.5 + 0.5 * cos(armPhase + (armNoise - 0.5) * 1.4), 0.001), 4.2);
  float fineFilament = pow(max(0.5 + 0.5 * cos(armPhase * 2.0 + 0.8 + armNoise * 2.2), 0.001), 7.0);
  float spiralMask = smoothstep(1.38, 0.12, gr);

  // 2. Orbiting star clusters & bokeh starlight riding along the spiral arms!
  float stars = 0.0;
  for (int layer = 0; layer < 2; layer++) {
    float fl = float(layer);
    float spd = layer == 0 ? 0.26 : 0.42;
    vec2 sp = rot2d(t * spd) * gp * (layer == 0 ? 9.5 : 16.0);
    vec2 sId = floor(sp);
    vec2 sUv = fract(sp) - 0.5;
    float rnd = hash(sId + fl * 37.1);
    if (rnd > (layer == 0 ? 0.66 : 0.76)) {
      vec2 so = (vec2(hash(sId + 5.3 + fl), hash(sId + 19.7 + fl)) - 0.5) * 0.68;
      float d = length(sUv - so);
      float tw = 0.55 + 0.45 * sin(t * (2.2 + rnd * 4.5) + rnd * 28.0);
      // Brighter stars cluster along spiral arms
      float armBoost = 0.35 + mainArm * 1.35;
      float sizeK = layer == 0 ? 11.5 : 18.0;
      stars += exp(-d * sizeK) * tw * armBoost * spiralMask;
    }
  }

  // 3. Background deep-field twinkling stars outside the tilted plane
  vec2 bgP = rot2d(t * 0.04) * c * 11.0;
  vec2 bgId = floor(bgP);
  vec2 bgUv = fract(bgP) - 0.5;
  float bgr = hash(bgId);
  float bgStar = 0.0;
  if (bgr > 0.82) {
    vec2 bo = (vec2(hash(bgId + 11.1), hash(bgId + 29.4)) - 0.5) * 0.6;
    bgStar = exp(-length(bgUv - bo) * 16.0) * (0.5 + 0.5 * sin(t * 3.0 + bgr * 20.0));
  }

  // 4. Incandescent galactic core singularity + subtle radial star-rays
  float coreBright = exp(-gr * 5.2) * (1.15 + 0.14 * sin(t * 2.1));
  float coreHalo = exp(-gr * 2.1) * 0.62;
  float coreRays = pow(max(0.5 + 0.5 * sin(gang * 8.0 + t * 0.5), 0.001), 4.0) * exp(-gr * 3.4) * 0.45;

  // Sapphire-cobalt-cyan-starlight palette matching reference image 3!
  vec3 colDeepBlue = vec3(0.05, 0.14, 0.46);
  vec3 colCobalt   = vec3(0.18, 0.44, 0.98);
  vec3 colCyan     = vec3(0.45, 0.84, 1.00);
  vec3 colViolet   = vec3(0.46, 0.32, 0.96);
  vec3 colWhite    = vec3(0.95, 0.98, 1.00);

  vec3 color = vec3(0.0);
  color += mix(colDeepBlue, colViolet, armNoise) * spiralMask * (0.42 + armNoise * 0.35);
  color += mix(colCobalt, colCyan, 0.55) * mainArm * spiralMask * 1.18;
  color += mix(colCyan, colWhite, 0.65) * fineFilament * spiralMask * 0.95;
  color += mix(colCobalt, colWhite, 0.52) * coreHalo + colWhite * coreBright + colCyan * coreRays;
  color += mix(colCyan, colWhite, 0.62) * stars * 1.25 + colWhite * bgStar * 0.95;

  float luma = max(max(color.r, color.g), color.b);
  float alpha = clamp(luma * 1.18, 0.0, 0.97) * edgeFade;
  gl_FragColor = vec4(color * edgeFade, alpha);
}
`;

/* ============================================================================
   6. 修罗领域 · 血海修罗界 (Transforming Crimson Blood Moon + Flowing Blood Streams)
   ============================================================================ */
const SHURA_SHADER = GLSL_COMMON + `
void main() {
  vec2 p = getCenteredCoord();
  vec2 c = p - vec2(0.0, 0.02);
  float r = length(c);
  float t = u_time;

  float edgeFade = smoothstep(1.02, 0.28, r);
  if (edgeFade <= 0.001) { gl_FragColor = vec4(0.0); return; }

  // 1. Transforming Crimson Blood Moon right behind the hero's head/shoulders (ref image 4!)
  vec2 mc = p - vec2(0.0, 0.26);
  float mr = length(mc);
  float mang = atan(mc.y, mc.x);
  float moonR = 0.34;
  float moonMask = smoothstep(moonR + 0.015, moonR - 0.02, mr);

  // Smooth periodic Blood Moon transformation: Full Blazing Blood Moon <-> Dark Eclipse Shadow sweep
  float phaseCycle = sin(t * 0.45);
  vec2 shadowCenter = vec2(phaseCycle * 0.38, sin(t * 0.28) * 0.08);
  float eclipseCut = smoothstep(moonR * 0.92, moonR * 0.72, length(mc - shadowCenter))
                   * smoothstep(0.15, 0.85, 1.0 - abs(phaseCycle));

  // Blazing crimson lunar corona & pulsing surface blood clouds
  float moonTex = fbm(mc * 6.0 + vec2(t * 0.12, -t * 0.08));
  float coronaNoise = fbm(vec2(cos(mang) * 3.0 + t * 0.42, sin(mang) * 3.0 - t * 0.38));
  float moonRim = exp(-abs(mr - moonR) * (24.0 - coronaNoise * 8.0));
  float moonHalo = exp(-mr * 2.5) * (0.72 + 0.14 * sin(t * 2.2));

  // 2. Flowing Liquid Blood Waves & Ribbons streaming around the hero's sides & feet!
  // Left & right inward-sweeping liquid blood currents
  float sideCoord = abs(c.x);
  vec2 flowUv = vec2(
    c.x * 2.15 - sign(c.x) * t * 0.42,
    c.y * 2.05 - t * 0.56 + sin(c.x * 3.2 - t * 1.1) * 0.25
  );
  vec2 q = vec2(
    fbm(flowUv + vec2(0.0, -t * 0.35)),
    fbm(flowUv + vec2(4.1, -t * 0.45 + 1.7))
  );
  float liquidField = fbm(flowUv + 1.85 * q);
  // Crisp glossy liquid-blood ribbon bands (distinct wet edges + bright specular ridge!)
  float ribbon = smoothstep(0.42, 0.58, liquidField);
  float wetCrest = pow(max(1.0 - abs(liquidField * 2.0 - 1.0), 0.001), 4.5);

  // Surround mask: rich surging blood sea at bottom + sweeping liquid ribbons wrapping left & right
  float perimeterMask = smoothstep(0.10, 0.52, sideCoord) * smoothstep(0.96, 0.40, sideCoord)
                      + smoothstep(0.05, -0.68, c.y) * smoothstep(0.96, 0.12, sideCoord);
  perimeterMask = clamp(perimeterMask, 0.0, 1.0) * smoothstep(0.88, -0.35, c.y);
  float bloodStream = ribbon * perimeterMask;
  float bloodSpec = wetCrest * perimeterMask;

  // Sweeping blood-mist atmosphere behind hero
  float mist = fbm(c * 2.0 + vec2(t * 0.12, -t * 0.24));
  float mistMask = smoothstep(0.18, 0.85, mist) * smoothstep(0.96, 0.14, r);

  // 3. Airborne splashing blood droplets & crimson sparks drifting outward
  vec2 dg = vec2(c.x * 9.0 - sign(c.x) * t * 0.75, c.y * 8.5 - t * 1.05);
  vec2 dId = floor(dg);
  vec2 dUv = fract(dg) - 0.5;
  float dr = hash(dId);
  float droplet = 0.0;
  if (dr > 0.73) {
    vec2 doff = (vec2(hash(dId + 6.7), hash(dId + 18.2)) - 0.5) * 0.6;
    float tw = 0.55 + 0.45 * sin(t * (3.5 + dr * 3.5) + dr * 17.0);
    droplet = exp(-length(dUv - doff) * 14.0) * tw * smoothstep(0.95, 0.18, r);
  }

  vec3 colVenous    = vec3(0.24, 0.01, 0.03);
  vec3 colDeepBlood = vec3(0.58, 0.03, 0.07);
  vec3 colScarlet   = vec3(0.96, 0.12, 0.15);
  vec3 colBlaze     = vec3(1.00, 0.42, 0.34);
  vec3 colMoonCore  = vec3(1.00, 0.82, 0.76);

  // Background crimson mist
  vec3 color = mix(colVenous, colDeepBlood, mist) * mistMask * 0.78;
  float alpha = mistMask * 0.65;

  // Transforming Blood Moon
  vec3 moonSurf = mix(colDeepBlood, colScarlet, 0.45 + moonTex * 0.55);
  moonSurf = mix(moonSurf, colVenous * 0.65, eclipseCut * 0.88);
  color = mix(color, moonSurf, moonMask * 0.94);
  color += mix(colScarlet, colBlaze, coronaNoise) * moonHalo * 0.78;
  color += mix(colBlaze, colMoonCore, 0.52) * moonRim * (1.15 + eclipseCut * 0.55);
  alpha = max(alpha, clamp(moonMask * 0.96 + moonHalo * 0.75 + moonRim * 0.9, 0.0, 0.96));

  // Glossy Flowing Liquid Blood Streams wrapping around the hero
  vec3 streamCol = mix(colVenous, colScarlet, 0.42 + q.x * 0.52);
  color = mix(color, streamCol, bloodStream * 0.88);
  color += mix(colBlaze, colMoonCore, 0.42) * bloodSpec * 1.15;
  color += mix(colScarlet, colBlaze, step(0.84, dr)) * droplet * 1.25;
  alpha = max(alpha, clamp(bloodStream * 0.92 + bloodSpec * 0.85 + droplet * 0.9, 0.0, 0.96));

  gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.96) * edgeFade);
}
`;

const FRAGMENT_SHADERS: Record<DomainVfxKind, string> = {
  fire: FIRE_SHADER,
  water: WATER_SHADER,
  thunder: THUNDER_SHADER,
  bagua: BAGUA_SHADER,
  spacetime: SPACETIME_SHADER,
  shura: SHURA_SHADER,
};

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export const DomainShaderCanvas: React.FC<DomainShaderCanvasProps> = React.memo(({
  kind,
  textureUrl,
  fallbackColor = '#38bdf8',
  className = '',
  variant = 'domain',
  strikeIntensity = 0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallback, setFallback] = useState(false);
  const skyModeRef = useRef(variant === 'tribulation_sky' ? 1.0 : 0.0);
  const strikeRef = useRef(strikeIntensity);
  skyModeRef.current = variant === 'tribulation_sky' ? 1.0 : 0.0;
  strikeRef.current = strikeIntensity;

  useEffect(() => {
    setFallback(false);
    const canvas = canvasRef.current;
    if (!canvas) return;

    const glOpts: WebGLContextAttributes = {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      powerPreference: 'default',
    };
    const gl =
      (canvas.getContext('webgl', glOpts) as WebGLRenderingContext | null) ??
      (canvas.getContext('experimental-webgl', glOpts) as WebGLRenderingContext | null);

    if (!gl || gl.isContextLost()) {
      setFallback(true);
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADERS[kind] ?? BAGUA_SHADER);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      setFallback(true);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      setFallback(true);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      setFallback(true);
      return;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    // Optional domain artwork texture (e.g. blooming Red Fire Lotus / Coiling Water Dragon)
    const texture = gl.createTexture();
    let texReady = 0.0;
    let disposed = false;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    // 1x1 black placeholder until image loads so WebGL never warns about incomplete texture
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 255])
    );

    const posLoc = gl.getAttribLocation(program, 'a_pos');
    const timeLoc = gl.getUniformLocation(program, 'u_time');
    const resLoc = gl.getUniformLocation(program, 'u_res');
    const texLoc = gl.getUniformLocation(program, 'u_tex');
    const hasTexLoc = gl.getUniformLocation(program, 'u_hasTex');
    const skyModeLoc = gl.getUniformLocation(program, 'u_skyMode');
    const strikeLoc = gl.getUniformLocation(program, 'u_strike');

    gl.useProgram(program);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
    if (texLoc) gl.uniform1i(texLoc, 0);
    gl.clearColor(0, 0, 0, 0);

    let rafId = 0;
    let isVisibleInViewport = true;
    let hasDrawnOnce = false;
    let elapsedSec = 0;
    let lastActiveMs = 0;
    let lastDrawMs = 0;
    // Cap ambient shader updates to ~24 FPS (cinema cadence for slow ethereal domains; cuts iGPU heat sharply)
    const MIN_FRAME_MS = 42;

    const drawFrame = (tSec: number) => {
      if (disposed || gl.isContextLost()) return;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(timeLoc, tSec);
      gl.uniform2f(resLoc, canvas.width, canvas.height);
      if (hasTexLoc) gl.uniform1f(hasTexLoc, texReady);
      if (skyModeLoc) gl.uniform1f(skyModeLoc, skyModeRef.current);
      if (strikeLoc) gl.uniform1f(strikeLoc, strikeRef.current);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      hasDrawnOnce = true;
    };

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      // Soft glowing domain VFX behind sharp WebP hero: 0.85 DPR cuts fragment pixels by >50% with smooth upscale
      const dpr = Math.min(window.devicePixelRatio || 1, 0.85);
      const w = Math.max(2, Math.round(rect.width * dpr));
      const h = Math.max(2, Math.round(rect.height * dpr));
      const resized = canvas.width !== w || canvas.height !== h;
      if (resized) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (resized && rafId === 0 && hasDrawnOnce) {
        drawFrame(prefersReducedMotion() ? 3.2 : elapsedSec);
      }
    };

    const shouldAnimate = () =>
      !disposed && isVisibleInViewport && isBackdropActive() && !prefersReducedMotion();

    const render = (now: number) => {
      if (!shouldAnimate()) {
        rafId = 0;
        return;
      }
      if (lastDrawMs > 0 && now - lastDrawMs < MIN_FRAME_MS) {
        rafId = window.requestAnimationFrame(render);
        return;
      }
      const dtSec = lastActiveMs > 0 ? Math.min(0.1, (now - lastActiveMs) * 0.001) : 0;
      lastActiveMs = now;
      lastDrawMs = now;
      elapsedSec += dtSec;
      drawFrame(elapsedSec);
      rafId = window.requestAnimationFrame(render);
    };

    const syncLoop = () => {
      if (shouldAnimate()) {
        if (rafId === 0) {
          lastActiveMs = performance.now();
          lastDrawMs = 0;
          rafId = window.requestAnimationFrame(render);
        }
      } else {
        if (rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (!hasDrawnOnce && isVisibleInViewport) {
          drawFrame(prefersReducedMotion() ? 3.2 : elapsedSec);
        }
      }
    };

    if (textureUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (disposed || gl.isContextLost()) return;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        texReady = 1.0;
        if (rafId === 0) {
          drawFrame(prefersReducedMotion() ? 3.2 : elapsedSec || 3.2);
        }
      };
      img.src = textureUrl;
    }

    syncSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
    ro?.observe(canvas);

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry) return;
              isVisibleInViewport = entry.isIntersecting;
              syncLoop();
            },
            { rootMargin: '80px' }
          )
        : null;
    io?.observe(canvas);

    const unsubActivity = subscribeBackdropActivity(syncLoop);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      setFallback(true);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    syncLoop();

    return () => {
      disposed = true;
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      unsubActivity();
      io?.disconnect();
      ro?.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      if (texture) gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [kind, textureUrl]);

  if (fallback) {
    return (
      <div
        className={`pointer-events-none rounded-full blur-2xl opacity-65 animate-pulse ${className}`}
        style={{
          background: `radial-gradient(circle, ${fallbackColor}99 0%, transparent 70%)`,
        }}
      />
    );
  }

  const useNormalBlend = kind === 'bagua' || kind === 'thunder' || kind === 'shura';

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none select-none ${className}`}
      style={{ mixBlendMode: useNormalBlend ? 'normal' : 'screen' }}
    />
  );
});

/* ============================================================================
   Shared Single-Context Offscreen WebGL Thumbnail Snapshotter
   Renders pixel-exact miniature previews of every real WebGL domain shader
   without spawning 6 concurrent WebGL contexts (zero GPU waste / zero context loss!)
   ============================================================================ */
const THUMB_PREVIEW_TIME: Record<DomainVfxKind, number> = {
  fire: 3.4,
  water: 0.35,
  thunder: 2.15,
  bagua: 1.65,
  spacetime: 4.2,
  shura: 3.1,
};

const thumbCache = new Map<string, string>();
let thumbQueue: Promise<void> = Promise.resolve();

function loadImageAsync(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function renderDomainThumbnailDataUrl(kind: DomainVfxKind, textureUrl?: string): Promise<string | null> {
  const cacheKey = `${kind}::${textureUrl ?? ''}`;
  const cached = thumbCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  const run = async (): Promise<string | null> => {
    const again = thumbCache.get(cacheKey);
    if (again) return again;

    const loadedImg = textureUrl ? await loadImageAsync(textureUrl) : null;
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 200;

    const glOpts: WebGLContextAttributes = {
      alpha: true,
      antialias: true,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
    };
    const gl =
      (canvas.getContext('webgl', glOpts) as WebGLRenderingContext | null) ??
      (canvas.getContext('experimental-webgl', glOpts) as WebGLRenderingContext | null);
    if (!gl) return null;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADERS[kind] ?? BAGUA_SHADER);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return null;
    }
    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return null;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return null;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (loadedImg) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, loadedImg);
    } else {
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([0, 0, 0, 255])
      );
    }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program);
    const posLoc = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
    const timeLoc = gl.getUniformLocation(program, 'u_time');
    const resLoc = gl.getUniformLocation(program, 'u_res');
    const texLoc = gl.getUniformLocation(program, 'u_tex');
    const hasTexLoc = gl.getUniformLocation(program, 'u_hasTex');
    const skyModeLoc = gl.getUniformLocation(program, 'u_skyMode');
    const strikeLoc = gl.getUniformLocation(program, 'u_strike');
    if (texLoc) gl.uniform1i(texLoc, 0);
    if (hasTexLoc) gl.uniform1f(hasTexLoc, loadedImg ? 1.0 : 0.0);
    if (skyModeLoc) gl.uniform1f(skyModeLoc, 0.0);
    if (strikeLoc) gl.uniform1f(strikeLoc, 0.0);
    gl.uniform1f(timeLoc, THUMB_PREVIEW_TIME[kind] ?? 2.0);
    gl.uniform2f(resLoc, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.finish();

    let dataUrl: string | null = null;
    try {
      dataUrl = canvas.toDataURL('image/png');
    } catch {
      dataUrl = null;
    }

    if (texture) gl.deleteTexture(texture);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    gl.getExtension('WEBGL_lose_context')?.loseContext();

    if (dataUrl) thumbCache.set(cacheKey, dataUrl);
    return dataUrl;
  };

  const resultPromise = thumbQueue.then(run, run);
  thumbQueue = resultPromise.then(() => undefined, () => undefined);
  return resultPromise;
}

interface DomainThumbnailProps {
  kind: DomainVfxKind;
  textureUrl?: string;
  fallbackColor: string;
  alt: string;
}

export const DomainThumbnail: React.FC<DomainThumbnailProps> = React.memo(({
  kind,
  textureUrl,
  fallbackColor,
  alt,
}) => {
  const cacheKey = `${kind}::${textureUrl ?? ''}`;
  const [src, setSrc] = useState<string | null>(() => thumbCache.get(cacheKey) ?? null);

  useEffect(() => {
    let active = true;
    const cached = thumbCache.get(cacheKey);
    if (cached) {
      setSrc(cached);
      return;
    }
    renderDomainThumbnailDataUrl(kind, textureUrl).then((url) => {
      if (active && url) setSrc(url);
    });
    return () => {
      active = false;
    };
  }, [cacheKey, kind, textureUrl]);

  const useNormalBlend = kind === 'bagua' || kind === 'thunder' || kind === 'shura';

  if (!src) {
    return (
      <div
        className="w-24 h-24 rounded-full blur-xl opacity-55"
        style={{ background: fallbackColor }}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      decoding="async"
      className="relative z-10 w-full h-full object-contain select-none"
      style={{ mixBlendMode: useNormalBlend ? 'normal' : 'screen' }}
    />
  );
});
