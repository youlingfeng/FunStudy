import React, { useEffect, useRef, useState } from 'react';
import { isAppPaused, prefersReducedMotion, subscribeAppPause } from '../utils/renderActivity';

interface TribulationAscensionCanvasProps {
  /** Player's currently equipped HD character skin imageUrl for the 法天象地 giant avatar */
  heroImageUrl: string;
  /** Primary / glow accent colors from the equipped skin palette */
  primaryColor?: string;
  glowColor?: string;
  /** Ancient Dao stele transparent sprite (default /assets/breakthrough/dao_stele.png) */
  steleImageUrl?: string;
  /** When true (user skipped ahead to Act 2), smoothly fast-forward to sovereign giant avatar state */
  fastForward?: boolean;
  className?: string;
}

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

/**
 * 渡劫成功 · 天道神石开裂迸发金光 + 人物法天象地（全动态 WebGL 着色器）
 *
 * 时间轴：
 *  0.00s - 0.95s : 暗邃劫云余烬中，天道神石悬浮；碑面古篆符文与道纹明灭流转、石心蓄力
 *  0.75s - 2.05s : 神石由内而外膨胀震颤 -> 天然岩脉+Voronoi裂纹向四周开裂错位 -> 裂纹迸发360°体积金光与流光星屑
 *  1.05s - 2.65s+: 参考首页「法宝震荡」美学（无描边、先模糊后清晰多波次扩放），神石背后浮现巍峨人物「法天象地」巨像，
 *                  神石崩散化作漫天金辉后，巨型金色法身稳立天地间持续柔和呼吸。
 */
const FRAG_SRC = `
precision highp float;
varying vec2 v_uv;

uniform float u_time;
uniform vec2 u_res;
uniform sampler2D u_steleTex;
uniform float u_hasStele;
uniform float u_steleAspect; // width / height of dao_stele.png
uniform sampler2D u_heroTex;
uniform float u_hasHero;
uniform float u_heroAspect;  // width / height of hero portrait
uniform vec3 u_colPrimary;
uniform vec3 u_colGlow;

const float PI = 3.14159265;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec2 hash2(vec2 p) {
  return vec2(
    hash(p),
    hash(p + vec2(37.2, 17.9))
  );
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
  float a = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

// Voronoi fracture field returning vec3(edgeDist, cellCenterOffsetX, cellCenterOffsetY)
vec3 voronoiCracks(vec2 x) {
  vec2 n = floor(x);
  vec2 f = fract(x);
  float md1 = 8.0;
  float md2 = 8.0;
  vec2 bestOffset = vec2(0.0);

  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash2(n + g);
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < md1) {
        md2 = md1;
        md1 = d;
        bestOffset = n + g + o;
      } else if (d < md2) {
        md2 = d;
      }
    }
  }
  float edge = sqrt(md2) - sqrt(md1);
  return vec3(edge, bestOffset);
}

// 9-tap soft radial blur sampler for hero 法天象地 waves (same blurred-to-crisp philosophy as HeroCardVfxOverlay!)
vec4 sampleHeroSoft(vec2 uv, float blurR) {
  if (uv.x < 0.01 || uv.x > 0.99 || uv.y < 0.01 || uv.y > 0.99) return vec4(0.0);
  vec4 s0 = texture2D(u_heroTex, uv);
  if (blurR <= 0.0015) return s0;
  vec4 acc = s0 * 2.0;
  float dd = blurR * 0.7071;
  acc += texture2D(u_heroTex, clamp(uv + vec2( blurR,  0.0  ), 0.005, 0.995));
  acc += texture2D(u_heroTex, clamp(uv + vec2(-blurR,  0.0  ), 0.005, 0.995));
  acc += texture2D(u_heroTex, clamp(uv + vec2( 0.0,   blurR ), 0.005, 0.995));
  acc += texture2D(u_heroTex, clamp(uv + vec2( 0.0,  -blurR ), 0.005, 0.995));
  acc += texture2D(u_heroTex, clamp(uv + vec2( dd,  dd), 0.005, 0.995));
  acc += texture2D(u_heroTex, clamp(uv + vec2(-dd,  dd), 0.005, 0.995));
  acc += texture2D(u_heroTex, clamp(uv + vec2( dd, -dd), 0.005, 0.995));
  acc += texture2D(u_heroTex, clamp(uv + vec2(-dd, -dd), 0.005, 0.995));
  return acc / 10.0;
}

// Render one 法天象地 phantom wave (early = misty blurred giant, later = crisp towering deity, ZERO outline stroke)
vec4 renderAvatarWave(vec2 c, float heroAspect, float waveScale, float clarity, float opacity, float t, vec3 goldCol, vec3 accentCol) {
  if (opacity <= 0.002 || u_hasHero < 0.5) return vec4(0.0);
  // Subtle ethereal breath & golden heat-mist warp (stronger when misty, settles as clarity -> 1)
  float breath = 1.0 + sin(t * 1.4) * 0.014;
  vec2 q = c / max(waveScale * breath, 0.01);
  vec2 drift = vec2(
    sin(q.y * 5.0 - t * 1.8),
    cos(q.x * 4.5 - t * 1.5)
  ) * mix(0.018, 0.002, clarity);

  // Map to hero portrait UV (majestic full-height framing keeping head/crown 100% uncropped inside viewport!)
  vec2 huv = vec2((q.x + drift.x) / max(heroAspect, 0.35), q.y + drift.y) * 1.12 + vec2(0.5, 0.52);
  if (huv.x < 0.01 || huv.x > 0.99 || huv.y < 0.01 || huv.y > 0.99) return vec4(0.0);

  float blurR = mix(0.044, 0.0, clarity);
  vec4 tex = sampleHeroSoft(huv, blurR);
  if (tex.a <= 0.005) return vec4(0.0);

  // Bottom ethereal mist dissolve so the colossal figure rises naturally from clouds/golden sea
  float baseMist = smoothstep(0.02, 0.24, huv.y);
  float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));

  // Early blurred wave: radiant golden-mist deity silhouette; Later focused wave: crisp luminous golden-infused hero!
  vec3 mistyCol = mix(goldCol, accentCol, 0.28) * (0.72 + luma * 0.85);
  vec3 crispCol = mix(tex.rgb * 1.16, goldCol * (0.75 + luma * 0.65), 0.34);
  // Subtle divine warm rim shimmer
  crispCol += goldCol * (0.18 + 0.14 * smoothstep(0.45, 0.95, luma));

  vec3 col = mix(mistyCol, crispCol, clarity);
  float a = tex.a * baseMist * opacity;
  return vec4(col * a, a);
}

void main() {
  float aspect = u_res.x / max(u_res.y, 1.0);
  float t = u_time;

  // Center of stage: on widescreen shift slightly right (+0.18) so left calligraphy title has generous room
  float centerX = aspect > 1.15 ? 0.60 : 0.50;
  float centerY = aspect > 1.15 ? 0.50 : 0.54;
  vec2 c = vec2((v_uv.x - centerX) * aspect, v_uv.y - centerY);
  float r = length(c);
  float ang = atan(c.y, c.x);

  // ===== TIMELINE ENVELOPES =====
  // Swell from inside out (0.65s -> 1.85s)
  float swell = smoothstep(0.65, 1.85, t);
  // Crack propagation from core outward (0.78s -> 1.78s)
  float crackProg = smoothstep(0.78, 1.78, t);
  // Peak golden eruption burst (1.28s -> 2.35s)
  float burstSurge = smoothstep(1.12, 1.58, t) * (1.0 - smoothstep(1.92, 2.75, t));
  // Stele shatter & golden dissolution (1.78s -> 2.55s)
  float shatter = smoothstep(1.72, 2.52, t);
  float steleAlive = 1.0 - smoothstep(2.05, 2.68, t);

  vec3 colGoldDeep  = vec3(0.86, 0.52, 0.10);
  vec3 colGoldMid   = vec3(1.00, 0.78, 0.26);
  vec3 colGoldWhite = vec3(1.00, 0.97, 0.84);
  vec3 colRunePurp  = vec3(0.76, 0.64, 1.00);

  // ===== 1. CELESTIAL STORM-CLEARING SKY & RISING GOLDEN MIST =====
  vec2 skyP = c * 1.45;
  vec2 skyWarp = vec2(fbm(skyP + vec2(t * 0.08, -t * 0.06)), fbm(skyP - vec2(t * 0.07, t * 0.05) + 3.4));
  float skyCloud = fbm(skyP + skyWarp * 1.15);

  // Transitions from dark indigo-violet storm to luminous golden celestial heaven as stele erupts!
  float heavenOpen = smoothstep(1.05, 2.35, t);
  vec3 bgStorm = mix(vec3(0.025, 0.032, 0.085), vec3(0.11, 0.08, 0.22), skyCloud);
  vec3 bgHeaven = mix(vec3(0.04, 0.035, 0.09), vec3(0.24, 0.15, 0.07), skyCloud);
  vec3 color = mix(bgStorm, bgHeaven, heavenOpen);

  // Soft celestial golden halo glowing behind the towering avatar
  float haloBreath = 0.88 + 0.12 * sin(t * 1.6);
  float bigHalo = exp(-r * 2.15) * (0.28 + 0.62 * heavenOpen + 0.55 * burstSurge) * haloBreath;
  color += mix(colGoldDeep, colGoldMid, 0.55) * bigHalo;

  // ===== 2. VOLUMETRIC 360° GOLDEN GOD RAYS BURSTING FROM CRACKING STELE =====
  float rayNoise1 = 0.5 + 0.5 * sin(ang * 13.0 + t * 0.55 + fbm(vec2(ang * 2.4, t * 0.3)) * 2.6);
  float rayNoise2 = 0.5 + 0.5 * cos(ang * 23.0 - t * 0.42 + noise(vec2(ang * 4.5, 1.9)) * 3.1);
  float rayBeams = pow(max(rayNoise1 * 0.62 + rayNoise2 * 0.52, 0.001), 3.4);
  float rayFalloff = exp(-r * 1.65) * smoothstep(0.02, 0.16, r);
  float rayStrength = (crackProg * 0.35 + burstSurge * 0.96 + heavenOpen * 0.22 * haloBreath);
  color += mix(colGoldMid, colGoldWhite, 0.38) * rayBeams * rayFalloff * rayStrength;

  // ===== 3. BACKGROUND HERO「法天象地」(Multi-Wave Blurred -> Crisp Colossal Avatar!) =====
  // Wave 1 (earliest, 0.95s -> 2.40s): giant softly blurred misty aura surging outward!
  float w1p = clamp((t - 0.95) / 1.45, 0.0, 1.0);
  if (w1p > 0.0 && w1p < 1.0) {
    float w1Scale = mix(0.86, 1.42, 1.0 - pow(1.0 - w1p, 2.4));
    float w1Op = smoothstep(0.0, 0.20, w1p) * (1.0 - smoothstep(0.45, 1.0, w1p)) * 0.46;
    vec4 w1 = renderAvatarWave(c, u_heroAspect, w1Scale, 0.08 + w1p * 0.18, w1Op, t, colGoldMid, u_colGlow);
    color += w1.rgb * 1.15;
  }

  // Wave 2 (mid, 1.25s -> 2.65s): clearer resonance phantom expanding smoothly!
  float w2p = clamp((t - 1.25) / 1.40, 0.0, 1.0);
  if (w2p > 0.0 && w2p < 1.0) {
    float w2Scale = mix(0.92, 1.24, 1.0 - pow(1.0 - w2p, 2.6));
    float w2Op = smoothstep(0.0, 0.22, w2p) * (1.0 - smoothstep(0.55, 1.0, w2p)) * 0.56;
    vec4 w2 = renderAvatarWave(c, u_heroAspect, w2Scale, 0.38 + w2p * 0.35, w2Op, t, colGoldMid, u_colPrimary);
    color = mix(color, color + w2.rgb * 0.95, 0.85);
  }

  // Wave 3 (sovereign 法天象地 main colossal deity, 1.48s -> eternal steady hold!)
  float w3p = clamp((t - 1.48) / 1.05, 0.0, 1.0);
  if (w3p > 0.0) {
    float ease3 = 1.0 - pow(1.0 - w3p, 3.0);
    float w3Scale = mix(0.92, 1.08, ease3);
    float w3Clarity = smoothstep(0.08, 0.80, w3p);
    float w3Op = smoothstep(0.0, 0.30, w3p) * 0.92;
    vec4 w3 = renderAvatarWave(c, u_heroAspect, w3Scale, w3Clarity, w3Op, t, colGoldMid, u_colPrimary);
    // Blend cleanly so the crisp towering deity stands proudly in front of the golden rays
    color = color * (1.0 - w3.a * 0.62) + w3.rgb * 1.08;
  }

  // ===== 4. FOREGROUND ANCIENT DAO STELE (Rune Flicker -> Internal Swell -> Fracture -> Golden Burst) =====
  if (u_hasStele > 0.5 && steleAlive > 0.002) {
    // High-frequency seismic tremor intensifying right before shatter
    float tremorAmp = (swell * 0.006 + crackProg * 0.011) * (1.0 - shatter * 0.6);
    vec2 tremor = vec2(sin(t * 62.0), cos(t * 77.0)) * tremorAmp;
    // Gentle levitation float before eruption
    float bob = sin(t * 2.2) * 0.012 * (1.0 - shatter);

    vec2 sc = c - vec2(0.0, bob) - tremor;

    // Outward radial swelling deformation (by-inside-out bulge!)
    float sr = length(sc);
    float bulge = 1.0 + swell * 0.16 * exp(-sr * 2.4) + shatter * 0.22;
    vec2 scSwelled = sc / bulge;

    // Stele screen height (~0.74 of viewport height)
    float steleH = 0.74;
    float steleW = steleH * max(u_steleAspect, 0.25);
    vec2 baseUv = vec2(scSwelled.x / steleW + 0.5, scSwelled.y / steleH + 0.5);

    // Organic fBm-warped jagged rock fracture veins (replaces geometric Voronoi polygons with natural lightning-like rock cracks!)
    vec2 crackWarp = vec2(
      fbm(baseUv * vec2(7.5, 14.0) + vec2(2.1, 0.7)),
      fbm(baseUv * vec2(7.5, 14.0) + vec2(6.4, 3.9))
    ) - 0.5;
    vec3 vor = voronoiCracks(baseUv * vec2(3.1, 6.2) + crackWarp * 1.15 + vec2(1.4, 0.8));
    float vorEdge = vor.x;
    vec2 shardCenter = (vor.yz - vec2(1.4, 0.8)) / vec2(3.1, 6.2);
    vec2 shardDir = normalize(shardCenter - vec2(0.5, 0.46) + vec2(0.001));

    // Push individual rock shards slightly apart outward along fractures during peak crack & shatter!
    float splitPush = (pow(crackProg, 2.0) * 0.024 + pow(shatter, 1.5) * 0.11);
    vec2 crackedUv = baseUv - shardDir * splitPush;

    if (crackedUv.x >= 0.005 && crackedUv.x <= 0.995 && crackedUv.y >= 0.005 && crackedUv.y <= 0.995) {
      vec4 st = texture2D(u_steleTex, crackedUv);
      if (st.a > 0.02) {
        // Detect carved pale-violet runes vs molten-gold lower veins directly from the stele artwork!
        float maxC = max(st.r, max(st.g, st.b));
        float minC = min(st.r, min(st.g, st.b));
        float isGoldVein = smoothstep(0.14, 0.34, st.r - st.b) * smoothstep(0.28, 0.62, st.r);
        float isCarvedRune = smoothstep(0.36, 0.66, maxC) * (1.0 - isGoldVein)
                           * smoothstep(0.18, 0.02, abs(st.r - st.b));

        // 1) Rune characters dynamically flickering / breathing明灭变化 across vertical columns & glyphs!
        vec2 glyphCell = floor(crackedUv * vec2(14.0, 26.0));
        float cellRand = hash(glyphCell);
        float sweepWave = sin(crackedUv.y * 9.0 - t * 5.2 + crackedUv.x * 4.0) * 0.5 + 0.5;
        float glyphBlink = 0.20 + 0.80 * pow(max(0.5 + 0.5 * sin(t * (4.2 + cellRand * 6.5) + cellRand * 25.0), 0.001), 1.7);
        float runeEnergy = (glyphBlink * 0.72 + sweepWave * 0.55) * (0.65 + swell * 1.15);

        // Darken/brighten carved glyphs dramatically so they visibly wink on and off!
        vec3 baseStone = st.rgb * (0.85 - isCarvedRune * 0.32 * (1.0 - glyphBlink));
        vec3 runeGlowCol = mix(colRunePurp, colGoldWhite, clamp(swell * 0.85 + sweepWave * 0.25, 0.0, 1.0));
        baseStone += runeGlowCol * isCarvedRune * runeEnergy * 1.15;

        // 2) Spreading jagged organic rock cracks expanding from interior outward!
        float distFromCore = length((crackedUv - vec2(0.5, 0.42)) * vec2(1.15, 0.85));
        float crackWave = smoothstep(crackProg * 0.92 + 0.08, crackProg * 0.92 - 0.16, distFromCore);
        float fissureWidth = mix(0.012, 0.056, crackProg) + shatter * 0.045;
        float procCrack = (1.0 - smoothstep(0.0, fissureWidth, vorEdge)) * crackWave;
        float procCrackCore = (1.0 - smoothstep(0.0, fissureWidth * 0.34, vorEdge)) * crackWave;

        // Amplify both natural texture gold veins and newly fractured jagged fissures!
        float totalCrack = clamp(isGoldVein * (0.55 + swell * 1.75) + procCrack * 1.25, 0.0, 1.7);
        float hotSeam = clamp(isGoldVein * swell * 1.3 + procCrackCore * 1.5, 0.0, 1.7);

        // Internal incandescent pressure illuminating the stone from within
        float innerGlow = exp(-distFromCore * 2.8) * swell * 0.42;
        vec3 steleCol = baseStone + colGoldDeep * innerGlow;
        steleCol += mix(colGoldMid, colGoldWhite, 0.38) * totalCrack * 1.25;
        steleCol += colGoldWhite * hotSeam * 1.35;

        // Dissolve stone shards outward into golden light at climax
        float shardNoise = fbm(crackedUv * 6.0 + shardCenter * 3.0);
        float shardDissolve = smoothstep(shatter * 1.25 - 0.28, shatter * 1.25 + 0.10, shardNoise + (1.0 - distFromCore) * 0.25);
        // Bright molten rim right along the dissolving edge
        float dissolveEdge = smoothstep(0.0, 0.18, shardDissolve) * (1.0 - smoothstep(0.18, 0.45, shardDissolve)) * shatter;
        steleCol += colGoldWhite * dissolveEdge * 2.2;

        float steleAlpha = st.a * steleAlive * mix(1.0, shardDissolve, shatter);
        color = mix(color, steleCol, clamp(steleAlpha, 0.0, 1.0));
      }
    }

    // Intense outward golden flare bleeding straight out of the stele cracks into surrounding air
    float coreFlare = exp(-r * 4.0) * (crackProg * 0.36 + burstSurge * 0.88);
    color += mix(colGoldMid, colGoldWhite, 0.50) * coreFlare;
  }

  // ===== 5. GOLDEN RADIANT EMBERS & STARDUST BURSTING OUTWARD =====
  float sparks = 0.0;
  for (int layer = 0; layer < 2; layer++) {
    float fl = float(layer);
    float radScroll = r * (6.5 + fl * 4.0) - t * (1.45 + fl * 0.75);
    float angSeg = ang * (14.0 + fl * 10.0);
    vec2 cell = floor(vec2(angSeg, radScroll));
    vec2 lf = fract(vec2(angSeg, radScroll)) - 0.5;
    float rnd = hash(cell + fl * 31.7);
    if (rnd > 0.72) {
      vec2 jitter = (hash2(cell + fl * 19.3) - 0.5) * 0.55;
      float d = length(lf - jitter);
      float dotGlow = exp(-d * d * 42.0);
      float life = smoothstep(0.08, 0.22, r) * smoothstep(1.35, 0.30, r);
      sparks += dotGlow * life * (0.4 + 0.6 * sin(t * 6.0 + rnd * 20.0));
    }
  }
  color += mix(colGoldMid, colGoldWhite, 0.65) * sparks * (0.25 + burstSurge * 1.15 + heavenOpen * 0.52);

  // Brief climax golden-white screen bloom as the stele bursts open (~1.58s)
  float climaxFlash = exp(-pow((t - 1.62) / 0.16, 2.0)) * 0.24;
  color += colGoldWhite * climaxFlash;

  // Soft tone-mapping to keep golden highlights rich and prevent flat white clipping
  color = color / (1.0 + color * 0.22);

  gl_FragColor = vec4(color, 1.0);
}
`;

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [0.98, 0.75, 0.14];
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

function createPlaceholderTexture(gl: WebGLRenderingContext, unit: number): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([0, 0, 0, 0])
  );
  return tex;
}

export const TribulationAscensionCanvas: React.FC<TribulationAscensionCanvasProps> = React.memo(({
  heroImageUrl,
  primaryColor = '#fbbf24',
  glowColor = '#f59e0b',
  steleImageUrl = '/assets/breakthrough/dao_stele.png',
  fastForward = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallback, setFallback] = useState(false);
  const fastForwardRef = useRef(fastForward);
  fastForwardRef.current = fastForward;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const glOpts: WebGLContextAttributes = {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
    };
    const gl =
      (canvas.getContext('webgl', glOpts) as WebGLRenderingContext | null) ??
      (canvas.getContext('experimental-webgl', glOpts) as WebGLRenderingContext | null);
    if (!gl || gl.isContextLost()) {
      setFallback(true);
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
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

    const steleTex = createPlaceholderTexture(gl, 0);
    const heroTex = createPlaceholderTexture(gl, 1);

    let hasStele = 0.0;
    let steleAspect = 336 / 820;
    let hasHero = 0.0;
    let heroAspect = 0.85;
    let disposed = false;

    const loadTex = (url: string, unit: number, tex: WebGLTexture | null, onReady: (aspect: number) => void) => {
      if (!url || !tex) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (disposed || gl.isContextLost()) return;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        onReady(img.naturalWidth / Math.max(img.naturalHeight, 1));
      };
      img.src = url;
    };

    loadTex(steleImageUrl, 0, steleTex, (asp) => {
      hasStele = 1.0;
      steleAspect = asp;
    });
    loadTex(heroImageUrl, 1, heroTex, (asp) => {
      hasHero = 1.0;
      heroAspect = asp;
    });

    gl.useProgram(program);
    const posLoc = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const timeLoc = gl.getUniformLocation(program, 'u_time');
    const resLoc = gl.getUniformLocation(program, 'u_res');
    const steleTexLoc = gl.getUniformLocation(program, 'u_steleTex');
    const hasSteleLoc = gl.getUniformLocation(program, 'u_hasStele');
    const steleAspLoc = gl.getUniformLocation(program, 'u_steleAspect');
    const heroTexLoc = gl.getUniformLocation(program, 'u_heroTex');
    const hasHeroLoc = gl.getUniformLocation(program, 'u_hasHero');
    const heroAspLoc = gl.getUniformLocation(program, 'u_heroAspect');
    const colPrimaryLoc = gl.getUniformLocation(program, 'u_colPrimary');
    const colGlowLoc = gl.getUniformLocation(program, 'u_colGlow');

    if (steleTexLoc) gl.uniform1i(steleTexLoc, 0);
    if (heroTexLoc) gl.uniform1i(heroTexLoc, 1);

    const [pr, pg, pb] = hexToRgb01(primaryColor);
    const [gr, gg, gb] = hexToRgb01(glowColor);
    if (colPrimaryLoc) gl.uniform3f(colPrimaryLoc, pr, pg, pb);
    if (colGlowLoc) gl.uniform3f(colGlowLoc, gr, gg, gb);

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.max(2, Math.round(rect.width * dpr));
      canvas.height = Math.max(2, Math.round(rect.height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    syncSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
    ro?.observe(canvas);

    let rafId = 0;
    let hasDrawnOnce = false;
    let elapsedSec = prefersReducedMotion() ? 2.8 : 0;
    let lastMs = performance.now();

    const draw = (tSec: number) => {
      if (disposed || gl.isContextLost()) return;
      gl.uniform1f(timeLoc, tSec);
      gl.uniform2f(resLoc, canvas.width, canvas.height);
      gl.uniform1f(hasSteleLoc, hasStele);
      gl.uniform1f(steleAspLoc, steleAspect);
      gl.uniform1f(hasHeroLoc, hasHero);
      gl.uniform1f(heroAspLoc, heroAspect);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      hasDrawnOnce = true;
    };

    const tick = (now: number) => {
      if (disposed || gl.isContextLost() || isAppPaused()) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.08, (now - lastMs) * 0.001);
      lastMs = now;
      if (fastForwardRef.current && elapsedSec < 2.65) {
        elapsedSec = Math.min(2.65, elapsedSec + dt * 5.0);
      } else {
        elapsedSec += dt;
      }
      draw(elapsedSec);
      rafId = window.requestAnimationFrame(tick);
    };

    const syncLoop = () => {
      if (!disposed && !isAppPaused()) {
        if (rafId === 0) {
          lastMs = performance.now();
          rafId = window.requestAnimationFrame(tick);
        }
      } else {
        if (rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (!hasDrawnOnce) draw(elapsedSec);
      }
    };

    const unsubPause = subscribeAppPause(syncLoop);
    syncLoop();

    return () => {
      disposed = true;
      unsubPause();
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      if (steleTex) gl.deleteTexture(steleTex);
      if (heroTex) gl.deleteTexture(heroTex);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [glowColor, heroImageUrl, primaryColor, steleImageUrl]);

  if (fallback) {
    return (
      <div className={`relative w-full h-full bg-[#060916] overflow-hidden ${className}`}>
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 58% 48%, rgba(251,191,36,0.34) 0%, rgba(120,53,15,0.22) 45%, rgba(5,7,18,0.96) 80%)',
          }}
        />
        <img
          src={heroImageUrl}
          alt=""
          className="absolute inset-0 w-full h-full object-contain opacity-75 drop-shadow-[0_0_40px_rgba(251,191,36,0.55)]"
        />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none select-none w-full h-full ${className}`}
    />
  );
});
