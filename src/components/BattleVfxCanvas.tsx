import React, { useEffect, useImperativeHandle, useRef } from 'react';
import type { ElementType } from '../types/game';
import { isAppPaused, prefersReducedMotion, subscribeAppPause } from '../utils/renderActivity';

export type BattleSide = 'left' | 'right';

export interface BattleVfxHandle {
  /** 仙门人物普攻：精致 1/4 尺度五彩琉璃拖曳尾焰发光飞剑（1~2连单剑 -> 3~4连双剑 -> 5+连三剑） */
  triggerSwordAttack: (side: BattleSide, opts?: { combo?: number; isCrit?: boolean }) => void;
  /** 拼写斩杀 / 心算斩杀：高空斜贯巨型炽金琉璃重剑 */
  triggerSpellExecute: (side: BattleSide) => void;
  /** 山海经 BOSS / 心魔出手：黑紫暗红妖焰魔煞 */
  triggerBossAttack: (side: BattleSide, isCrit?: boolean) => void;
  /** 七大门派专属绝学奥义（约 1.25s 高精贴图 + 纯有机 WebGL 混合演出） */
  triggerUltimate: (side: BattleSide, element: ElementType) => void;
}

interface BattleVfxCanvasProps {
  className?: string;
}

interface ActiveEffect {
  program: 'strike' | 'ult';
  startMs: number;
  durationMs: number;
  dir: number; // +1 left -> right, -1 right -> left
  kind: number; // strike: 0=sword, 1=execute, 2=boss | ult: 0..6
  count: number; // 1..3 for combo sword count
  isCrit: number; // 0 or 1
  seed: number;
}

const ELEMENT_TO_ULT_CODE: Record<ElementType, number> = {
  sword: 0,   // 林清风 · 万剑归宗（图一古篆神剑垂直镇落）
  flame: 1,   // 苏红袖 · 红莲焚天诀（图二灼热红莲烈火）
  thunder: 2, // 墨尘 · 九霄神雷引（紫霄雷云三道神雷）
  wind: 3,    // 顾长歌 · 山河画卷斩（图三金色仙山画卷动态斜展）
  nature: 4,  // 云霓裳 · 九转花语阵（图四粉白荷花瓣活体太极图）
  chaos: 5,   // 铁战 · 苍龙裂地斩（图五红黑月牙刀光+龙形虚影）
  ice: 6,     // 月神 · 太阴月华诀（图七满月+图六紫白星辉月光洪流）
  ink: 3,     // 兜底山河画卷
};

const ULT_TEXTURE_URLS: Partial<Record<number, string>> = {
  0: '/assets/vfx/ult_divine_sword.png',
  1: '/assets/vfx/ult_crimson_lotus.png',
  3: '/assets/vfx/ult_shanhe_scroll.png',
  4: '/assets/vfx/ult_lotus_petal.png',
  5: '/assets/mount_golden_dragon.webp',
  6: '/assets/vfx/ult_full_moon.png',
};

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const GLSL_COMMON = `
precision highp float;
varying vec2 v_uv;

const float PI = 3.14159265;
const float TAU = 6.28318530;

mat2 rot2d(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c, -s, s, c);
}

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
  float a = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = rot * p * 2.04 + vec2(1.9, 6.7);
    a *= 0.5;
  }
  return v;
}

// Five-Color Glazed Crystal Spectrum (五彩琉璃：青碧 -> 紫霞 -> 绯红 -> 琥珀金)
vec3 glazedSpectrum(float phase) {
  vec3 c1 = vec3(0.16, 0.92, 0.94);
  vec3 c2 = vec3(0.68, 0.36, 1.00);
  vec3 c3 = vec3(1.00, 0.34, 0.64);
  vec3 c4 = vec3(1.00, 0.80, 0.24);
  float t = fract(phase) * 4.0;
  if (t < 1.0) return mix(c1, c2, smoothstep(0.0, 1.0, t));
  if (t < 2.0) return mix(c2, c3, smoothstep(0.0, 1.0, t - 1.0));
  if (t < 3.0) return mix(c3, c4, smoothstep(0.0, 1.0, t - 2.0));
  return mix(c4, c1, smoothstep(0.0, 1.0, t - 3.0));
}

vec2 bezierPos(vec2 a, vec2 b, vec2 c, float t) {
  float it = 1.0 - t;
  return it * it * a + 2.0 * it * t * b + t * t * c;
}

vec2 bezierTan(vec2 a, vec2 b, vec2 c, float t) {
  return normalize(2.0 * (1.0 - t) * (b - a) + 2.0 * t * (c - b) + vec2(0.0001));
}
`;

/**
 * PROGRAM 1: Normal Glazed Flying Sword (1/4 sleek scale, Combo 1-3 + Crit) / Giant Execute Sword / Boss Demonic Flame
 */
const STRIKE_FRAG = GLSL_COMMON + `
uniform vec2 u_res;
uniform float u_p;       // 0..1 progress
uniform float u_dir;     // +1 left->right, -1 right->left
uniform float u_kind;    // 0=glazed sword, 1=giant execute sword, 2=boss demonic flame
uniform float u_count;   // 1, 2, or 3 swords
uniform float u_isCrit;  // 0 or 1
uniform float u_seed;

vec3 renderGlazedSword(vec2 p, float prog, vec2 startPt, vec2 ctrlPt, vec2 endPt, float swordScale, float phaseShift, float isExecute, float isCrit) {
  if (prog <= 0.0 || prog >= 1.0) return vec3(0.0);

  float flightRaw = clamp(prog / 0.56, 0.0, 1.0);
  float tp = 1.0 - pow(1.0 - flightRaw, 1.85);
  float aliveBlade = smoothstep(0.0, 0.08, prog) * (1.0 - smoothstep(0.52, 0.64, prog));

  vec3 col = vec3(0.0);

  // 1. Sleek Crystalline Luminous Flying Sword Body
  if (aliveBlade > 0.002) {
    vec2 head = bezierPos(startPt, ctrlPt, endPt, tp);
    vec2 dir = bezierTan(startPt, ctrlPt, endPt, tp);
    vec2 nrm = vec2(-dir.y, dir.x);
    vec2 rel = p - head;
    float lx = dot(rel, dir) / swordScale;
    float ly = dot(rel, nrm) / swordScale;

    float bladeLen = smoothstep(-0.23, -0.13, lx) * smoothstep(0.17, 0.06, lx);
    float halfW = mix(0.022, 0.003, smoothstep(-0.13, 0.16, lx)) * (0.78 + 0.22 * sin(clamp((lx + 0.16) * 10.0, 0.0, PI)));
    float dBlade = abs(ly) / max(halfW, 0.002);
    float bladeCore = exp(-dBlade * dBlade * 2.8) * bladeLen;
    float bladeSheath = exp(-abs(ly) * 38.0) * smoothstep(-0.24, -0.10, lx) * smoothstep(0.18, -0.02, lx);

    float guardDist = length(vec2((lx + 0.145) * 2.8, ly * 1.15));
    float guardGlow = exp(-guardDist * 28.0) * 0.92;

    float prismPhase = lx * 2.4 - prog * 3.8 + phaseShift;
    vec3 prismCol = isExecute > 0.5
      ? mix(vec3(1.0, 0.72, 0.18), glazedSpectrum(prismPhase), 0.42)
      : glazedSpectrum(prismPhase);

    vec3 whiteCore = vec3(1.0, 0.98, 0.94);
    col += prismCol * (bladeSheath * 0.95 + guardGlow * 0.82) * aliveBlade;
    col += mix(prismCol, whiteCore, 0.74) * bladeCore * (1.55 + isCrit * 0.35 + isExecute * 0.35) * aliveBlade;
  }

  // 2. Silky Continuous fBm Five-Color Glazed Flame Wake (exact segment projection, zero banding)
  float trailFade = smoothstep(0.02, 0.14, prog) * (1.0 - smoothstep(0.50, 0.96, prog));
  if (trailFade > 0.002) {
    float tailLen = isExecute > 0.5 ? 0.54 : (0.38 + isCrit * 0.06);
    float tailStart = max(0.0, tp - tailLen * (1.0 - smoothstep(0.56, 0.96, prog) * 0.65));
    float tailEnd = min(1.0, tp);

    float minD = 9.9;
    float bestAge = 0.0;
    float bestSigned = 0.0;

    vec2 prevPt = bezierPos(startPt, ctrlPt, endPt, tailEnd);
    for (int i = 1; i <= 12; i++) {
      float f0 = float(i - 1) / 12.0;
      float f1 = float(i) / 12.0;
      vec2 curPt = bezierPos(startPt, ctrlPt, endPt, mix(tailEnd, tailStart, f1));
      vec2 ba = curPt - prevPt;
      vec2 pa = p - prevPt;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.00001), 0.0, 1.0);
      vec2 delta = pa - ba * h;
      float d = length(delta);
      if (d < minD) {
        minD = d;
        bestAge = mix(f0, f1, h);
        vec2 segN = normalize(vec2(-ba.y, ba.x) + vec2(0.0001));
        bestSigned = dot(delta, segN);
      }
      prevPt = curPt;
    }

    vec2 flameUv = vec2(bestAge * 6.5 - prog * 7.8 + phaseShift * 3.0, bestSigned * 15.0 / max(swordScale, 0.15));
    vec2 fWarp = vec2(fbm(flameUv + vec2(-prog * 3.2, 0.0)), fbm(flameUv + vec2(3.1, prog * 2.4)));
    float f1 = fbm(flameUv + 1.35 * fWarp);
    float ridge = 1.0 - abs(f1 * 2.0 - 1.0);
    float flameWisp = pow(max(ridge, 0.001), 1.65) * 0.65 + f1 * 0.45;

    float wakeWidth = swordScale * mix(0.022, 0.092, pow(bestAge, 0.78)) * (0.58 + 0.92 * flameWisp);
    float wakeCore = exp(-pow(minD / max(wakeWidth * 0.36, 0.0018), 2.0));
    float wakeFlame = exp(-pow(minD / max(wakeWidth, 0.003), 1.85)) * smoothstep(0.16, 0.82, flameWisp + (1.0 - bestAge) * 0.32);
    float ageEnv = (1.0 - smoothstep(0.68, 1.0, bestAge)) * smoothstep(0.0, 0.05, bestAge + 0.02);

    vec3 wakeCol = isExecute > 0.5
      ? mix(vec3(1.0, 0.62, 0.14), glazedSpectrum(bestAge * 1.15 - prog * 2.2 + phaseShift), 0.56)
      : glazedSpectrum(bestAge * 1.25 - prog * 2.4 + phaseShift + fWarp.x * 0.18);
    vec3 hotCoreCol = mix(wakeCol, vec3(1.0, 0.96, 0.92), 0.72);

    col += wakeCol * wakeFlame * ageEnv * trailFade * (1.15 + isExecute * 0.32);
    col += hotCoreCol * wakeCore * ageEnv * trailFade * (1.02 + isCrit * 0.30);

    float sparkN = pow(max(noise(flameUv * 4.2 + fWarp * 2.0), 0.001), 5.6);
    float sparkMask = exp(-minD / max(swordScale * 0.11, 0.006)) * ageEnv * trailFade;
    col += mix(wakeCol, vec3(1.0, 0.97, 0.88), 0.62) * sparkN * sparkMask * 2.1;
  }

  // 3. Crisp Glazed Impact Blossom & Embers at Target
  float hitP = clamp((prog - 0.48) / 0.52, 0.0, 1.0);
  if (hitP > 0.0) {
    vec2 dp = p - endPt;
    float dr = length(dp);
    float dang = atan(dp.y, dp.x);

    float flashEnv = smoothstep(0.0, 0.12, hitP) * (1.0 - smoothstep(0.18, 0.86, hitP));
    float mistEnv = smoothstep(0.0, 0.18, hitP) * (1.0 - smoothstep(0.32, 1.0, hitP));

    float radiusScale = max(swordScale * 1.65, 0.28) * (1.0 + isCrit * 0.32 + isExecute * 0.42);
    float coreFlash = exp(-dr * 10.5 / radiusScale) * flashEnv;
    float burstMist = fbm(vec2(dang * 2.8 + phaseShift, dr * 8.5 / radiusScale - hitP * 4.5));
    float mistCloud = exp(-dr * 4.8 / radiusScale) * smoothstep(0.26, 0.78, burstMist) * mistEnv;

    float emberCount = isExecute > 0.5 ? 18.0 : (isCrit > 0.5 ? 16.0 : 10.0);
    float radMove = dr * (9.5 / radiusScale) - hitP * 4.8;
    vec2 eCell = floor(vec2(dang * emberCount / PI, radMove));
    vec2 eFrac = fract(vec2(dang * emberCount / PI, radMove)) - 0.5;
    float eRnd = hash(eCell + phaseShift * 17.0);
    float embers = 0.0;
    if (eRnd > (isCrit > 0.5 || isExecute > 0.5 ? 0.56 : 0.74)) {
      float ed = length(eFrac);
      embers = exp(-ed * ed * 36.0) * smoothstep(0.015, 0.07, dr) * exp(-dr * 3.4 / radiusScale) * mistEnv;
    }

    vec3 hitPrism = isExecute > 0.5
      ? mix(vec3(1.0, 0.72, 0.18), glazedSpectrum(dang * 0.4 + hitP * 1.8 + phaseShift), 0.45)
      : glazedSpectrum(dang * 0.35 + hitP * 1.6 + phaseShift);
    col += hitPrism * mistCloud * (1.10 + isExecute * 0.42);
    col += mix(hitPrism, vec3(1.0, 0.98, 0.92), 0.75) * coreFlash * (1.30 + isCrit * 0.42 + isExecute * 0.50);
    col += mix(hitPrism, vec3(1.0, 0.95, 0.80), 0.55) * embers * (1.50 + isCrit * 0.75 + isExecute * 0.85);
  }

  return col;
}

vec3 renderBossFlame(vec2 p, float prog, vec2 startPt, vec2 ctrlPt, vec2 endPt, float isCrit) {
  float flightRaw = clamp(prog / 0.55, 0.0, 1.0);
  float tp = 1.0 - pow(1.0 - flightRaw, 1.75);
  float alive = smoothstep(0.0, 0.08, prog) * (1.0 - smoothstep(0.52, 0.68, prog));

  vec3 colDarkPurp = vec3(0.42, 0.08, 0.68);
  vec3 colCrimson  = vec3(0.95, 0.16, 0.22);
  vec3 colCore     = vec3(1.00, 0.76, 0.52);

  vec3 col = vec3(0.0);
  float scale = 0.58 + isCrit * 0.16;

  if (alive > 0.002) {
    vec2 head = bezierPos(startPt, ctrlPt, endPt, tp);
    float d = length(p - head) / scale;
    float swirl = fbm((p - head) * 16.0 - vec2(prog * 8.0, 0.0));
    float orb = exp(-d * 18.0) * (0.8 + 0.4 * swirl);
    float aura = exp(-d * 7.0) * smoothstep(0.22, 0.78, swirl);
    col += mix(colDarkPurp, colCrimson, 0.65) * aura * alive * 1.15;
    col += mix(colCrimson, colCore, 0.65) * orb * alive * 1.45;
  }

  float trailFade = smoothstep(0.02, 0.14, prog) * (1.0 - smoothstep(0.48, 0.96, prog));
  if (trailFade > 0.002) {
    float tailStart = max(0.0, tp - 0.42);
    float minD = 9.9;
    float bestAge = 0.0;
    vec2 prevPt = bezierPos(startPt, ctrlPt, endPt, tp);
    for (int i = 1; i <= 10; i++) {
      float f0 = float(i - 1) / 10.0;
      float f1 = float(i) / 10.0;
      vec2 curPt = bezierPos(startPt, ctrlPt, endPt, mix(tp, tailStart, f1));
      vec2 ba = curPt - prevPt;
      vec2 pa = p - prevPt;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.00001), 0.0, 1.0);
      float d = length(pa - ba * h);
      if (d < minD) { minD = d; bestAge = mix(f0, f1, h); }
      prevPt = curPt;
    }
    float smoke = fbm(p * 9.0 + vec2(bestAge * 4.0 - prog * 6.0, u_seed * 3.0));
    float w = scale * mix(0.026, 0.092, bestAge) * (0.6 + 0.85 * smoke);
    float flame = exp(-pow(minD / max(w, 0.004), 1.7)) * smoothstep(0.22, 0.80, smoke + (1.0 - bestAge) * 0.3);
    float ageEnv = 1.0 - smoothstep(0.68, 1.0, bestAge);
    col += mix(colCrimson, colDarkPurp, bestAge * 0.85) * flame * ageEnv * trailFade * 1.15;
  }

  float hitP = clamp((prog - 0.48) / 0.52, 0.0, 1.0);
  if (hitP > 0.0) {
    vec2 dp = p - endPt;
    float dr = length(dp);
    float env = smoothstep(0.0, 0.14, hitP) * (1.0 - smoothstep(0.28, 1.0, hitP));
    float mist = fbm(dp * 10.0 / scale - vec2(0.0, hitP * 4.0));
    col += mix(colDarkPurp, colCrimson, mist) * exp(-dr * 5.2 / scale) * env * 1.25;
    col += colCore * exp(-dr * 12.0 / scale) * smoothstep(0.0, 0.1, hitP) * (1.0 - smoothstep(0.18, 0.72, hitP)) * 1.25;
  }
  return col;
}

void main() {
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec2 p = vec2((v_uv.x - 0.5) * aspect, v_uv.y - 0.5);

  vec2 atkPt = vec2(-0.27 * aspect * u_dir, -0.04);
  vec2 defPt = vec2( 0.27 * aspect * u_dir, -0.05);

  vec3 color = vec3(0.0);

  if (u_kind < 0.5) {
    // 1/4 精致尺寸五彩琉璃发光飞剑（原 0.82 -> 0.24，凌厉纤细灵动！）
    float baseScale = 0.24 * (1.0 + u_isCrit * 0.22);
    if (u_count < 1.5) {
      vec2 ctrl = vec2(0.0, 0.08 + (fract(u_seed) - 0.5) * 0.06);
      color += renderGlazedSword(p, u_p, atkPt, ctrl, defPt, baseScale, u_seed, 0.0, u_isCrit);
    } else if (u_count < 2.5) {
      vec2 c1 = vec2(0.0,  0.12);
      vec2 c2 = vec2(0.0, -0.09);
      color += renderGlazedSword(p, clamp(u_p * 1.08, 0.0, 1.0), atkPt + vec2(0.0, 0.03), c1, defPt + vec2(0.0, 0.015), baseScale * 0.96, u_seed, 0.0, u_isCrit);
      color += renderGlazedSword(p, clamp((u_p - 0.09) * 1.10, 0.0, 1.0), atkPt - vec2(0.0, 0.03), c2, defPt - vec2(0.0, 0.02), baseScale * 0.94, u_seed + 0.37, 0.0, u_isCrit);
    } else {
      vec2 c1 = vec2(-0.02 * u_dir,  0.15);
      vec2 c2 = vec2( 0.00,          0.02);
      vec2 c3 = vec2( 0.02 * u_dir, -0.11);
      color += renderGlazedSword(p, clamp(u_p * 1.12, 0.0, 1.0), atkPt + vec2(0.0, 0.045), c1, defPt + vec2(0.0, 0.025), baseScale * 0.94, u_seed, 0.0, u_isCrit);
      color += renderGlazedSword(p, clamp((u_p - 0.08) * 1.12, 0.0, 1.0), atkPt, c2, defPt, baseScale * 1.04, u_seed + 0.33, 0.0, u_isCrit);
      color += renderGlazedSword(p, clamp((u_p - 0.16) * 1.15, 0.0, 1.0), atkPt - vec2(0.0, 0.04), c3, defPt - vec2(0.0, 0.025), baseScale * 0.94, u_seed + 0.67, 0.0, u_isCrit);
    }
  } else if (u_kind < 1.5) {
    // 拼写/心算斩杀：高空斜贯巨型炽金琉璃重剑（约普通飞剑 2.8 倍尺度）
    vec2 highStart = vec2(-0.18 * aspect * u_dir, 0.44);
    vec2 highCtrl  = vec2( 0.06 * aspect * u_dir, 0.24);
    color += renderGlazedSword(p, u_p, highStart, highCtrl, defPt, 0.66, u_seed, 1.0, 1.0);
  } else {
    vec2 ctrl = vec2(0.0, 0.07);
    color += renderBossFlame(p, u_p, atkPt, ctrl, defPt, u_isCrit);
  }

  float luma = max(max(color.r, color.g), color.b);
  float alpha = clamp(luma * 1.12, 0.0, 0.98);
  gl_FragColor = vec4(color, alpha);
}
`;

/**
 * PROGRAM 2: 7 High-Craft Sect Ultimates (Premultiplied Alpha: opaque high-res sprites + HDR additive glow!)
 * 0 = 林清风《万剑归宗》: 图一黄金古篆巨剑垂直镇落 + 两侧小飞剑共鸣齐坠 + 金焰火雾
 * 1 = 苏红袖《红莲焚天诀》: 图二红莲烈火绽放 + 丝绸卷云金红烈焰
 * 2 = 墨尘《九霄神雷引》: 紫霄雷云压顶 + 3 道分支九霄神雷
 * 3 = 顾长歌《山河画卷斩》: 图三金色仙山画卷动态斜向展开 + 山河金霞冲击
 * 4 = 云霓裳《九转花语阵》: 图四粉白荷花瓣旋舞拼成无框活体太极双鱼图 + 花雨散落
 * 5 = 铁战《苍龙裂地斩》: 图五绯红炽白外刃+暗蓝黑内影巨幅弯月刀光 + 半透明神龙虚影
 * 6 = 月神《太阴月华诀》: 图七写实满月升空 + 图六璀璨紫白星辉月光洪流与漫天星尘
 */
const ULT_FRAG = GLSL_COMMON + `
uniform vec2 u_res;
uniform float u_p;         // 0..1 over ~1280ms
uniform float u_dir;       // +1 left->right, -1 right->left
uniform float u_ultType;   // 0..6
uniform float u_seed;
uniform sampler2D u_tex;
uniform float u_hasTex;
uniform float u_texAspect; // sprite width / height

// Premultiplied alpha compositing helper: places src over dst cleanly
vec4 premulOver(vec4 dst, vec4 src) {
  return src + dst * (1.0 - src.a);
}

// Companion mini descending sword streak for 万剑归宗
float miniPlungeSword(vec2 p, float x0, float yHead, float scale) {
  vec2 rel = (p - vec2(x0, yHead)) / scale;
  float blade = exp(-abs(rel.x) * 48.0) * smoothstep(-0.08, 0.02, rel.y) * smoothstep(0.24, 0.04, rel.y);
  float trail = exp(-abs(rel.x) * 18.0) * smoothstep(0.02, 0.14, rel.y) * smoothstep(0.75, 0.08, rel.y) * 0.55;
  return blade * 1.35 + trail;
}

// Organic branching heavenly bolt for 九霄神雷引
float skyBolt(vec2 p, float xCenter, float prog, float seed) {
  float fade = smoothstep(0.0, 0.14, prog) * (1.0 - smoothstep(0.32, 0.95, prog));
  if (fade <= 0.002) return 0.0;
  float tip = 0.55 - smoothstep(0.0, 0.18, prog) * 0.85;
  float span = smoothstep(tip - 0.05, tip + 0.05, p.y);
  float snap = floor(prog * 10.0) * 1.3 + seed * 11.0;
  float jag = sin(p.y * 7.0 + seed * 5.0) * 0.032
            + (noise(vec2(p.y * 12.0, snap)) - 0.5) * 0.068
            + (noise(vec2(p.y * 28.0, snap * 1.7)) - 0.5) * 0.024;
  float d = abs(p.x - (xCenter + jag));
  float mainB = exp(-d * 78.0) * 1.45 + exp(-d * 18.0) * 0.52;
  float bMask = smoothstep(0.35, 0.25, p.y) * smoothstep(-0.22, -0.08, p.y);
  float bx = xCenter + jag + (0.28 - p.y) * (fract(seed * 3.1) > 0.5 ? 0.42 : -0.42)
           + (noise(vec2(p.y * 22.0 + 4.0, snap)) - 0.5) * 0.035;
  float dB = abs(p.x - bx);
  float forkB = (exp(-dB * 86.0) * 0.85 + exp(-dB * 22.0) * 0.25) * bMask;
  return (mainB + forkB) * span * fade;
}

// Sample a single real rotated lotus petal sprite (ult_lotus_petal.png) tinted pink or pearl-white
vec4 stampLotusPetal(vec2 p, vec2 pos, float angle, float size, vec3 tint, float alphaScale) {
  vec2 rel = rot2d(-angle) * (p - pos);
  float h = size;
  float w = size * max(u_texAspect, 0.35);
  vec2 uv = vec2(rel.x / w + 0.5, rel.y / h + 0.5);
  if (uv.x < 0.01 || uv.x > 0.99 || uv.y < 0.01 || uv.y > 0.99) return vec4(0.0);
  if (u_hasTex > 0.5) {
    vec4 s = texture2D(u_tex, uv);
    float a = s.a * alphaScale;
    vec3 rgb = mix(s.rgb, s.rgb * tint, 0.72) + tint * (0.14 * s.a);
    return vec4(rgb * a, a);
  }
  // Smooth organic petal fallback
  float r = length(vec2(rel.x / (w * 0.45), rel.y / (h * 0.48)));
  float a = smoothstep(1.0, 0.4, r) * alphaScale;
  return vec4(tint * a, a);
}

void main() {
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec2 p = vec2((v_uv.x - 0.5) * aspect, v_uv.y - 0.5);
  vec2 defPt = vec2( 0.26 * aspect * u_dir, -0.06);
  vec2 atkPt = vec2(-0.26 * aspect * u_dir, -0.04);

  float prog = clamp(u_p, 0.0, 1.0);
  float env = smoothstep(0.0, 0.10, prog) * (1.0 - smoothstep(0.78, 1.0, prog));

  vec4 outCol = vec4(0.0); // Premultiplied RGBA output!
  int ult = int(floor(u_ultType + 0.5));

  if (ult == 0) {
    // ===== 0. 林清风 · 《万剑归宗》图一黄金古篆神剑垂直镇落 + 两侧共鸣小剑 + 金焰火雾 =====
    // Fast heavenly plunge (0.0 -> 0.34), impaled radiant hold with tremor (0.34 -> 0.76), golden mist fade
    float dropT = clamp(prog / 0.34, 0.0, 1.0);
    float dropEase = 1.0 - pow(1.0 - dropT, 2.6);
    float impactP = clamp((prog - 0.30) / 0.70, 0.0, 1.0);
    float tremor = sin(prog * 95.0) * 0.008 * exp(-impactP * 4.5) * step(0.30, prog);

    float swordH = 0.76;
    float swordW = swordH * max(u_texAspect, 0.22);
    float swordCenterY = mix(0.86, defPt.y + 0.16, dropEase);
    vec2 swordCenter = vec2(defPt.x + tremor, swordCenterY);

    vec3 colGold  = vec3(1.00, 0.78, 0.24);
    vec3 colAmber = vec3(0.96, 0.46, 0.08);
    vec3 colWhite = vec3(1.00, 0.98, 0.88);
    vec3 colCyan  = vec3(0.34, 0.94, 0.96);

    // 1) Golden flame mist rising behind & around the plunging divine sword
    vec2 fp = vec2((p.x - defPt.x) * 3.8, (p.y - defPt.y) * 2.4 - prog * 3.8);
    float flameN = fbm(fp + vec2(fbm(fp - prog * 2.2), fbm(fp + 2.7)));
    float ridge = pow(max(1.0 - abs(flameN * 2.0 - 1.0), 0.001), 2.0);
    float swordColumn = exp(-abs(p.x - defPt.x) * 5.2) * smoothstep(-0.36, 0.08, p.y - defPt.y) * smoothstep(0.65, -0.05, p.y - defPt.y);
    vec3 auraCol = mix(colAmber, colGold, ridge) * swordColumn * (0.45 + 0.85 * ridge) * env * 1.15;
    outCol.rgb += auraCol;

    // 2) 6 sleek companion swords raining down symmetrically on left & right of the main greatsword!
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      float sideSign = mod(fi, 2.0) < 0.5 ? -1.0 : 1.0;
      float rank = floor(fi * 0.5) + 1.0;
      float delay = 0.05 + fi * 0.045;
      float sp = clamp((prog - delay) / 0.46, 0.0, 1.0);
      if (sp > 0.0 && sp < 1.0) {
        float sx = defPt.x + sideSign * (0.11 + rank * 0.085);
        float sy = mix(0.68 + rank * 0.08, defPt.y - 0.14, 1.0 - pow(1.0 - min(sp * 1.4, 1.0), 2.2));
        float sAlpha = smoothstep(0.0, 0.12, sp) * (1.0 - smoothstep(0.62, 1.0, sp));
        float sw = miniPlungeSword(p, sx, sy, 0.52);
        outCol.rgb += mix(colCyan, colGold, 0.55) * sw * sAlpha * 0.85;
        outCol.rgb += colWhite * pow(clamp(sw, 0.0, 1.5), 1.8) * sAlpha * 0.65;
      }
    }

    // 3) Monumental Golden Runic Divine Greatsword sprite (ult_divine_sword.png)
    if (u_hasTex > 0.5) {
      vec2 suv = vec2((p.x - swordCenter.x) / swordW + 0.5, (p.y - swordCenter.y) / swordH + 0.5);
      if (suv.x >= 0.005 && suv.x <= 0.995 && suv.y >= 0.005 && suv.y <= 0.995) {
        vec4 s = texture2D(u_tex, suv);
        if (s.a > 0.02) {
          // Make engraved golden runes along the center spine blaze brightly on impact!
          float isGoldRune = smoothstep(0.18, 0.42, s.r - s.b) * smoothstep(0.38, 0.72, s.r);
          float runePulse = 0.55 + 0.95 * smoothstep(0.24, 0.45, prog) * (0.75 + 0.25 * sin(suv.y * 16.0 - prog * 18.0));
          float dissolve = 1.0 - smoothstep(0.74, 0.98, prog);
          vec3 sRgb = s.rgb * 1.08 + mix(colGold, colWhite, 0.45) * isGoldRune * runePulse * 0.92;
          // Bright golden plasma heat licking up the blade tip
          float tipFire = smoothstep(0.28, 0.0, suv.y) * (0.55 + 0.65 * ridge);
          sRgb += mix(colAmber, colWhite, 0.5) * tipFire * 0.85;
          float sa = s.a * smoothstep(0.0, 0.08, prog) * dissolve;
          outCol = premulOver(outCol, vec4(sRgb * sa, sa));
        }
      }
    }

    // 4) Ground impact golden flame mist & flying sparks when sword strikes!
    if (impactP > 0.0) {
      vec2 gp = p - vec2(defPt.x, defPt.y - 0.18);
      float gr = length(vec2(gp.x * 0.72, gp.y * 1.45));
      float gEnv = smoothstep(0.0, 0.14, impactP) * (1.0 - smoothstep(0.28, 1.0, impactP));
      float gMist = fbm(vec2(gp.x * 6.0, gp.y * 7.0 - impactP * 5.0));
      outCol.rgb += mix(colAmber, colGold, gMist) * exp(-gr * 4.2) * (0.5 + 0.8 * gMist) * gEnv * 1.35;
      outCol.rgb += colWhite * exp(-gr * 10.5) * smoothstep(0.0, 0.10, impactP) * (1.0 - smoothstep(0.18, 0.65, impactP)) * 1.35;
    }

  } else if (ult == 1) {
    // ===== 1. 苏红袖 · 《红莲焚天诀》图二红莲烈火绽放 + 丝绸卷云烈焰 =====
    vec2 dp = p - (defPt + vec2(0.0, -0.02));
    float dr = length(dp);

    // Tall curling silk fire ribbons rising dramatically behind & from the lotus heart (Figure 2!)
    float sway = sin(dp.y * 5.5 - prog * 6.0) * 0.075 * smoothstep(-0.20, 0.48, dp.y);
    vec2 fp = vec2((dp.x - sway) * 3.4, dp.y * 2.3 - prog * 3.6);
    vec2 q = vec2(fbm(fp + vec2(0.0, -prog * 2.0)), fbm(fp + vec2(4.2, -prog * 2.5)));
    float f = fbm(fp + 1.85 * q);
    float ridge = pow(max(1.0 - abs(f * 2.0 - 1.0), 0.001), 2.15);

    float taper = mix(0.34, 0.15, smoothstep(-0.22, 0.54, dp.y));
    float horizMask = smoothstep(taper + 0.24, 0.03, abs(dp.x - sway) + (q.x - 0.5) * 0.18);
    float vertMask = smoothstep(-0.30, -0.04, dp.y) * smoothstep(0.62, 0.02, dp.y);
    float silkFire = smoothstep(0.18, 0.78, (f * 0.52 + ridge * 0.88) * horizMask * vertMask);
    float hotWisp = pow(max(ridge * horizMask * vertMask, 0.001), 1.65);

    vec3 cDeep = vec3(0.68, 0.05, 0.03);
    vec3 cMid  = vec3(0.98, 0.28, 0.05);
    vec3 cGold = vec3(1.00, 0.80, 0.24);
    vec3 cHot  = vec3(1.00, 0.97, 0.84);

    // Back rising silk flame ribbons
    outCol.rgb += mix(cDeep, cMid, silkFire) * silkFire * env * 1.10;
    outCol.rgb += cGold * hotWisp * env * 1.15;

    // Blooming high-res Crimson Fire Lotus sprite (ult_crimson_lotus.png) with live heat shimmer!
    if (u_hasTex > 0.5) {
      float bloomEase = 1.0 - pow(1.0 - min(prog * 2.1, 1.0), 3.0);
      float lotusH = mix(0.18, 0.58, bloomEase) * (1.0 + sin(prog * 10.0) * 0.025);
      float lotusW = lotusH * max(u_texAspect, 0.8);
      vec2 heatW = vec2(sin(dp.y * 16.0 - prog * 12.0), cos(dp.x * 14.0 - prog * 9.0)) * 0.007;
      vec2 luv = vec2((dp.x + heatW.x) / lotusW + 0.5, (dp.y + 0.06 + heatW.y) / lotusH + 0.5);
      if (luv.x >= 0.005 && luv.x <= 0.995 && luv.y >= 0.005 && luv.y <= 0.995) {
        vec4 s = texture2D(u_tex, luv);
        float lotusEnv = smoothstep(0.0, 0.16, prog) * (1.0 - smoothstep(0.76, 1.0, prog));
        // Additive radiant lotus flame petals (gold edges blazing!)
        outCol.rgb += s.rgb * (1.28 + 0.32 * ridge) * s.a * lotusEnv;
      }
    }

    // Floating fiery embers rising around the lotus
    vec2 eCell = floor(vec2(dp.x * 19.0 + q.x * 2.5, dp.y * 15.0 - prog * 9.5));
    vec2 eFrac = fract(vec2(dp.x * 19.0 + q.x * 2.5, dp.y * 15.0 - prog * 9.5)) - 0.5;
    float eRnd = hash(eCell + u_seed * 13.0);
    float embers = eRnd > 0.75 ? exp(-dot(eFrac, eFrac) * 42.0) * horizMask * vertMask : 0.0;
    outCol.rgb += cHot * embers * env * 1.45;
    outCol.rgb += mix(cMid, cGold, 0.55) * exp(-dr * 5.2) * env * 0.55;
    outCol.a = clamp(max(max(outCol.r, outCol.g), outCol.b), 0.0, 0.96);

  } else if (ult == 2) {
    // ===== 2. 墨尘 · 《九霄神雷引》紫霄雷云压顶 + 3 道分支九霄神雷 =====
    vec2 cp = vec2((p.x - defPt.x) * 2.4, (p.y - 0.34) * 3.8);
    float cloud = fbm(cp + vec2(prog * 0.8, fbm(cp - prog * 0.6)));
    float cloudMask = smoothstep(0.58, 0.12, abs(p.x - defPt.x)) * smoothstep(0.02, 0.42, p.y) * smoothstep(0.26, 0.75, cloud);

    float b1 = skyBolt(p, defPt.x, clamp(prog * 1.35, 0.0, 1.0), u_seed + 0.11);
    float b2 = skyBolt(p, defPt.x - 0.14, clamp((prog - 0.14) * 1.35, 0.0, 1.0), u_seed + 0.47) * 0.92;
    float b3 = skyBolt(p, defPt.x + 0.13, clamp((prog - 0.26) * 1.40, 0.0, 1.0), u_seed + 0.83) * 0.92;
    float bolts = b1 + b2 + b3;

    vec3 cCloud  = vec3(0.24, 0.10, 0.48);
    vec3 cViolet = vec3(0.66, 0.28, 1.00);
    vec3 cIce    = vec3(0.62, 0.88, 1.00);
    vec3 cWhite  = vec3(0.98, 0.99, 1.00);

    vec3 col = mix(cCloud, cViolet, clamp(bolts * 0.65 + 0.25, 0.0, 1.0)) * cloudMask * env * 0.95;
    col += cViolet * clamp(bolts, 0.0, 1.6) * 1.05;
    col += mix(cIce, cWhite, 0.72) * pow(clamp(bolts, 0.0, 1.8), 1.55) * 1.25;
    float imp = exp(-length(p - defPt) * 5.2) * clamp(bolts * 0.45 + 0.25, 0.0, 1.0) * env;
    col += mix(cViolet, cIce, 0.55) * imp * 1.15;
    outCol = vec4(col, clamp(max(max(col.r, col.g), col.b), 0.0, 0.96));

  } else if (ult == 3) {
    // ===== 3. 顾长歌 · 《山河画卷斩》图三金色仙山画卷动态斜向展开 + 山河金霞冲击 =====
    // Diagonal scroll unfurling smoothly from caster side toward defender!
    float unroll = smoothstep(0.04, 0.56, prog);
    float fadeOut = 1.0 - smoothstep(0.76, 1.0, prog);

    vec2 scrollCenter = vec2(0.02 * aspect * u_dir, 0.02);
    float tiltAngle = -0.24 * u_dir;
    vec2 sc = rot2d(-tiltAngle) * (p - scrollCenter);

    float scrollW = min(aspect * 0.82, 1.24);
    float scrollH = scrollW / max(u_texAspect, 2.2);
    // Horizontal coordinate from caster end (0) -> defender end (1)
    float along = (sc.x * u_dir) / scrollW + 0.5;
    float across = sc.y / scrollH + 0.5;

    // 1) Celestial mist clouds rolling beneath & off the unfurling scroll
    vec2 mistP = vec2(sc.x * 2.5 - prog * 2.2 * u_dir, sc.y * 3.8);
    float mCloud = fbm(mistP + vec2(fbm(mistP + prog), fbm(mistP - prog * 0.8)));
    float mistBand = exp(-abs(sc.y) * 4.8) * smoothstep(-0.15, 0.15, along) * smoothstep(unroll + 0.14, unroll - 0.12, along);
    outCol.rgb += mix(vec3(0.18, 0.78, 0.76), vec3(1.0, 0.84, 0.36), mCloud) * mistBand * mCloud * fadeOut * 0.85;

    // 2) Unfurling Golden Celestial Landscape Scroll sprite (ult_shanhe_scroll.png)
    if (u_hasTex > 0.5 && across >= 0.005 && across <= 0.995 && along >= 0.0 && along <= unroll + 0.08) {
      // Map UV so left/right rollers and gilded mountains unroll cleanly along caster->defender direction
      float texU = u_dir > 0.0 ? along : (1.0 - along);
      // Reveal edge: keep the leading golden scroll roller sliding forward at along == unroll!
      float leadEdge = unroll;
      float sampledU = texU;
      float insideRoll = step(along, leadEdge);
      // Draw the advancing ornate roller cap right at the unrolling frontier!
      float frontierDist = along - leadEdge;
      bool isFrontierRoller = frontierDist > 0.0 && frontierDist < 0.075;
      if (isFrontierRoller) {
        sampledU = u_dir > 0.0 ? (0.925 + frontierDist) : (0.075 - frontierDist);
      }

      if (insideRoll > 0.5 || isFrontierRoller) {
        vec4 s = texture2D(u_tex, vec2(clamp(sampledU, 0.004, 0.996), across));
        if (s.a > 0.02) {
          // Luminous golden Dao light wave sweeping along the painted mountains & river!
          float wave = exp(-pow((along - unroll + 0.06) * 8.5, 2.0));
          float goldPulse = 0.88 + 0.25 * sin(prog * 10.0 - along * 6.0);
          vec3 sRgb = s.rgb * goldPulse + vec3(1.0, 0.88, 0.45) * wave * 0.72;
          // Enhance turquoise spirit river glow inside the painting
          float isRiver = smoothstep(0.12, 0.32, s.b - s.r * 0.7);
          sRgb += vec3(0.28, 0.96, 0.94) * isRiver * 0.38;
          float sa = s.a * smoothstep(0.0, 0.10, prog) * fadeOut;
          outCol = premulOver(outCol, vec4(sRgb * sa, sa));
        }
      }
    }

    // 3) Golden Mountain-River Qi Surge erupting onto defender once scroll unrolls!
    float surgeP = clamp((prog - 0.38) / 0.62, 0.0, 1.0);
    if (surgeP > 0.0) {
      vec2 dp = p - defPt;
      float dr = length(dp);
      float sEnv = smoothstep(0.0, 0.18, surgeP) * (1.0 - smoothstep(0.45, 1.0, surgeP));
      float sMist = fbm(dp * 6.5 - vec2(surgeP * 3.5 * u_dir, surgeP * 2.0));
      outCol.rgb += mix(vec3(0.22, 0.86, 0.82), vec3(1.0, 0.82, 0.30), sMist) * exp(-dr * 3.8) * sEnv * 1.25;
      outCol.rgb += vec3(1.0, 0.96, 0.78) * exp(-dr * 8.5) * smoothstep(0.0, 0.14, surgeP) * (1.0 - smoothstep(0.28, 0.85, surgeP)) * 1.05;
    }

  } else if (ult == 4) {
    // ===== 4. 云霓裳 · 《九转花语阵》图四粉白荷花瓣活体太极双鱼图（纯花瓣构成、无圆框线） =====
    vec2 center = defPt + vec2(0.0, 0.02);
    float gather = smoothstep(0.0, 0.34, prog);
    float scatter = smoothstep(0.72, 1.0, prog);
    float spin = prog * 3.2 + (1.0 - gather) * 1.8;
    float R = 0.255;

    // Soft dreamy rose-jade spiritual mist glow behind the living petal Taiji (zero hard circle line!)
    float dr = length(p - center);
    float mist = fbm((p - center) * 6.5 - vec2(0.0, prog * 2.2));
    outCol.rgb += mix(vec3(0.98, 0.54, 0.74), vec3(0.55, 0.95, 0.82), mist) * exp(-dr * 4.4) * env * 0.58;

    vec3 pinkTint  = vec3(1.06, 0.58, 0.76); // 娇嫩荷花粉
    vec3 whiteTint = vec3(1.02, 1.02, 0.98); // 玉白荷瓣

    // Stamp 28 real lotus petals forming BOTH interlocking Yin/Yang Taiji fish bodies (14 Pink + 14 White)!
    // Each fish spans along a crescent lobe from head (broad) to tapering tail curving around the opposite head.
    for (int halfIdx = 0; halfIdx < 2; halfIdx++) {
      float sideRot = float(halfIdx) * PI;
      vec3 fishTint = halfIdx == 0 ? pinkTint : whiteTint;
      vec3 eyeTint  = halfIdx == 0 ? whiteTint : pinkTint;

      // 13 body petals sweeping from outer crescent curve into the swirling fish head
      for (int i = 0; i < 13; i++) {
        float fi = float(i);
        float t = fi / 12.0; // 0 = broad fish head, 1 = graceful curving tail tip
        // Parametric Taiji fish spine: starts near head (0, +0.48R), sweeps outward to R, curves around to tail (0, -0.82R)
        float theta = mix(0.25, PI * 1.08, t) + sideRot;
        float rad = mix(R * 0.42, R * 0.88, sin(t * PI * 0.78));
        // Secondary staggered row inside fish belly so the Taiji silhouette reads unmistakably lush & full!
        float innerRow = mod(fi, 2.0) > 0.5 ? 0.62 : 1.0;
        vec2 localTarget = vec2(cos(theta), sin(theta)) * (rad * mix(0.76, 1.0, innerRow));
        // Fill head lobe cleanly
        if (i < 4) {
          float ha = sideRot + PI * 0.5 + (fi - 1.5) * 0.52;
          localTarget = vec2(cos(sideRot + PI * 0.5), sin(sideRot + PI * 0.5)) * (R * 0.46)
                      + vec2(cos(ha), sin(ha)) * (R * 0.24);
        }

        vec2 rotTarget = rot2d(spin) * localTarget;
        // Swirl in from outer blossom ring -> hold rotating Taiji -> scatter gracefully outward!
        vec2 swirlDir = normalize(rotTarget + vec2(0.001));
        vec2 startPos = center + rot2d(-1.4) * rotTarget * 2.25;
        vec2 endPos   = center + rotTarget * 1.45 + swirlDir * (0.28 + 0.16 * hash(vec2(fi, float(halfIdx))));
        vec2 petPos   = mix(mix(startPos, center + rotTarget, gather), endPos, scatter * scatter);

        float petAngle = atan(rotTarget.y, rotTarget.x) + PI * 0.5 + spin * 0.35 + scatter * (fi * 0.6);
        float petSize  = mix(0.118, 0.072, t) * (0.85 + 0.15 * gather);
        float petAlpha = smoothstep(0.0, 0.14, prog) * (1.0 - smoothstep(0.78, 1.0, prog));

        vec4 pet = stampLotusPetal(p, petPos, petAngle, petSize, fishTint, petAlpha * 0.94);
        outCol = premulOver(outCol, pet);
      }

      // Contrasting Taiji Eye (阴阳鱼眼：粉鱼嵌白瓣眼、白鱼嵌粉瓣眼!)
      vec2 eyeLocal = vec2(cos(sideRot + PI * 0.5), sin(sideRot + PI * 0.5)) * (R * 0.48);
      vec2 eyePos = center + rot2d(spin) * eyeLocal * (1.0 + scatter * 0.85);
      float eyeAlpha = smoothstep(0.16, 0.36, prog) * (1.0 - smoothstep(0.76, 1.0, prog));
      vec4 eyePet1 = stampLotusPetal(p, eyePos, spin + sideRot, 0.082, eyeTint, eyeAlpha);
      vec4 eyePet2 = stampLotusPetal(p, eyePos, spin + sideRot + PI * 0.55, 0.072, eyeTint, eyeAlpha * 0.88);
      outCol = premulOver(outCol, eyePet1);
      outCol = premulOver(outCol, eyePet2);
    }

  } else if (ult == 5) {
    // ===== 5. 铁战 · 《苍龙裂地斩》从目标头顶左上方劈落、圆弧外刃朝向右下方 + 刀光内龙形虚影 =====
    // Place geometric arc center to the UPPER-LEFT of defender so the convex outer crescent blade faces
    // LOWER-RIGHT (ang ~ -45 deg = (+0.71, -0.71)), cleaving from high overhead diagonally down into the lower-right ground!
    vec2 arcCenter = defPt + vec2(-0.26 * u_dir, 0.22);
    vec2 sc = (p - arcCenter) * vec2(u_dir, 1.0);
    float r = length(sc);
    float ang = atan(sc.y, sc.x); // -PI..PI

    // Sweeping crescent arc centered around -45 deg (lower-right!): +32 deg -> -93 deg
    float sweepProg = clamp(prog / 0.54, 0.0, 1.0);
    float sweepHead = mix(0.56, -1.62, 1.0 - pow(1.0 - sweepProg, 2.15));
    float sweepTail = sweepHead + mix(0.82, 1.98, smoothstep(0.0, 0.65, prog));
    float arcFade = smoothstep(0.0, 0.08, prog) * (1.0 - smoothstep(0.58, 0.98, prog));

    // Distance along swept arc window (strictly within (-PI, PI), zero seam!)
    float inArc = smoothstep(sweepHead - 0.14, sweepHead + 0.12, ang)
                * smoothstep(sweepTail + 0.28, sweepTail - 0.58, ang);
    float arcFrac = clamp((ang - sweepHead) / max(sweepTail - sweepHead, 0.01), 0.0, 1.0);
    float taperProfile = sin(clamp(arcFrac, 0.0, 1.0) * PI);

    // Figure 5 Crescent Geometry: sweeping radius (~0.42) with blazing convex outer edge bowing toward LOWER-RIGHT!
    float outerR = 0.42 + sin(ang * 2.4 + prog * 4.0) * 0.010;
    float crescentWidth = mix(0.028, 0.165, pow(max(taperProfile, 0.0), 0.72));
    float innerR = outerR - crescentWidth;

    float dOuter = r - outerR;
    float bladeBody = smoothstep(0.022, -0.004, dOuter) * smoothstep(innerR - 0.035, innerR + 0.045, r) * inArc;

    // 1) Figure 5 Dramatic Deep Indigo-Black Inner Shadow Wake (dark crescent behind crimson edge!)
    float shadowBand = smoothstep(outerR - 0.015, outerR - 0.075, r) * smoothstep(innerR - 0.065, innerR + 0.025, r) * inArc;
    float shadowTurb = fbm(vec2(ang * 3.5 + prog * 4.0, r * 12.0));
    vec3 colAbyss  = vec3(0.03, 0.04, 0.11);
    vec3 colIndigo = vec3(0.14, 0.18, 0.42);
    float shadowA = shadowBand * (0.68 + 0.25 * shadowTurb) * arcFade;
    outCol = premulOver(outCol, vec4(mix(colAbyss, colIndigo, shadowTurb * 0.65) * shadowA, shadowA));

    // 2) Figure 5 Blazing Scarlet-Crimson Main Blade Crescent + Razor White-Hot Outer Edge!
    float rimGlow = exp(-abs(dOuter) * 72.0) * inArc;
    float crimsonZone = smoothstep(0.012, -0.003, dOuter) * smoothstep(outerR - crescentWidth * 0.72, outerR - 0.018, r) * inArc;
    float fireNoise = fbm(vec2(ang * 5.0 - prog * 6.0, r * 16.0));
    vec3 colCrimson = vec3(0.98, 0.11, 0.22);
    vec3 colOrange  = vec3(1.00, 0.42, 0.16);
    vec3 colWhite   = vec3(1.00, 0.96, 0.94);

    float crimA = crimsonZone * (0.78 + 0.22 * fireNoise) * arcFade;
    vec3 crimRgb = mix(colCrimson, colOrange, fireNoise * 0.42);
    outCol = premulOver(outCol, vec4(crimRgb * crimA, crimA));

    // 3) Coiled Golden-Crimson Dragon Phantom (龙形虚影) charging inside the sweeping crescent blade!
    if (u_hasTex > 0.5 && bladeBody > 0.01) {
      // Map polar arc coordinates smoothly onto the horizontal dragon texture so the dragon curves WITH the crescent!
      float du = clamp(1.0 - arcFrac * 1.15, 0.0, 1.0);
      float dv = clamp((r - (innerR - 0.01)) / max(outerR - innerR + 0.04, 0.05), 0.0, 1.0);
      if (du >= 0.01 && du <= 0.99 && dv >= 0.02 && dv <= 0.98) {
        vec4 dTex = texture2D(u_tex, vec2(du, dv));
        if (dTex.a > 0.04) {
          float dLuma = dot(dTex.rgb, vec3(0.299, 0.587, 0.114));
          // Translucent blazing molten gold-crimson dragon silhouette emerging inside the blade light!
          vec3 dragCol = mix(vec3(1.0, 0.26, 0.14), vec3(1.0, 0.88, 0.36), clamp(dLuma * 1.35, 0.0, 1.0));
          float dragA = dTex.a * bladeBody * arcFade * 0.88;
          outCol.rgb += dragCol * dragA * 1.45;
        }
      }
    }

    // Razor white-hot outer arc edge + fiery flare bloom
    outCol.rgb += colCrimson * exp(-abs(dOuter) * 16.0) * inArc * arcFade * 0.95;
    outCol.rgb += colWhite * rimGlow * arcFade * 1.65;

    // Ground impact scarlet-gold burst right where the cleave splits the earth at target's feet
    float impP = clamp((prog - 0.36) / 0.64, 0.0, 1.0);
    if (impP > 0.0) {
      float dr = length(p - (defPt + vec2(0.02 * u_dir, -0.18)));
      float impEnv = smoothstep(0.0, 0.14, impP) * (1.0 - smoothstep(0.32, 1.0, impP));
      outCol.rgb += mix(colCrimson, vec3(1.0, 0.72, 0.26), 0.45) * exp(-dr * 4.6) * impEnv * 1.15;
    }

  } else {
    // ===== 6. 月神 · 《太阴月华诀》图七写实满月升空 + 图六紫白星辉月光洪流 =====
    vec2 moonPos = vec2(-0.22 * aspect * u_dir, 0.20);
    float moonScale = mix(0.22, 0.36, 1.0 - pow(1.0 - min(prog * 2.4, 1.0), 3.0));
    float moonEnv = smoothstep(0.0, 0.18, prog) * (1.0 - smoothstep(0.76, 1.0, prog));

    vec3 colViolet = vec3(0.68, 0.38, 1.00);
    vec3 colRose   = vec3(0.95, 0.62, 1.00);
    vec3 colMoonW  = vec3(0.97, 0.96, 1.00);

    // 1) Soft dreamy outer violet-silver halo around Figure 7 full moon
    float mr = length(p - moonPos);
    outCol.rgb += mix(colViolet, colMoonW, 0.55) * exp(-mr * 4.5) * moonEnv * 0.85;

    // 2) Photorealistic Figure 7 Full Moon sprite (ult_full_moon.png)
    if (u_hasTex > 0.5) {
      vec2 muv = (p - moonPos) / moonScale + 0.5;
      if (muv.x >= 0.005 && muv.x <= 0.995 && muv.y >= 0.005 && muv.y <= 0.995) {
        vec4 ms = texture2D(u_tex, muv);
        if (ms.a > 0.02) {
          vec3 mRgb = mix(ms.rgb, ms.rgb * vec3(0.96, 0.94, 1.06), 0.45) * 1.12;
          float ma = ms.a * moonEnv;
          outCol = premulOver(outCol, vec4(mRgb * ma, ma));
        }
      }
    }

    // 3) Figure 6 Dazzling Violet-Pink-White Starlight Beam Torrent streaming from Moon -> Defender!
    float beamP = clamp((prog - 0.14) / 0.86, 0.0, 1.0);
    if (beamP > 0.0) {
      vec2 bVec = defPt - moonPos;
      float bLen = length(bVec);
      vec2 bDir = bVec / max(bLen, 0.001);
      vec2 bNrm = vec2(-bDir.y, bDir.x);

      vec2 rel = p - moonPos;
      float along = dot(rel, bDir);
      float perp = dot(rel, bNrm);

      float tipReach = bLen * min(1.18, smoothstep(0.0, 0.34, beamP) * 1.22);
      float beamEnv = smoothstep(0.0, 0.16, beamP) * (1.0 - smoothstep(0.62, 1.0, beamP));
      float span = smoothstep(-0.04, 0.08, along) * smoothstep(tipReach + 0.08, tipReach - 0.12, along);

      // Widening conical starlight beam from moon heart across the battlefield (matching Figure 6!)
      float frac = clamp(along / max(bLen, 0.01), 0.0, 1.2);
      float halfW = mix(0.055, 0.195, frac);
      float beamCore = exp(-pow(perp / max(halfW * 0.34, 0.01), 2.0)) * span;
      float beamSheath = exp(-pow(perp / max(halfW, 0.02), 1.7)) * span;

      // Streaming silky horizontal light streaks inside the beam (Figure 6 iconic texture!)
      float streaks = pow(max(noise(vec2(along * 4.5 - prog * 14.0, perp * 44.0)), 0.001), 2.2);
      outCol.rgb += mix(colViolet, colRose, 0.55) * beamSheath * (0.52 + 0.68 * streaks) * beamEnv * 1.15;
      outCol.rgb += mix(colRose, colMoonW, 0.78) * beamCore * (0.85 + 0.45 * streaks) * beamEnv * 1.45;

      // Dense Glittering Crystalline Stardust & Twinkling 4-Point Star Flares (Figure 6 signature!)
      float dust = 0.0;
      float flares = 0.0;
      for (int layer = 0; layer < 2; layer++) {
        float fl = float(layer);
        float scroll = along * (22.0 + fl * 14.0) - prog * (19.0 + fl * 9.0);
        float across = perp * (26.0 + fl * 16.0);
        vec2 cell = floor(vec2(scroll, across));
        vec2 lf = fract(vec2(scroll, across)) - 0.5;
        float rnd = hash(cell + fl * 41.3 + u_seed * 7.0);
        if (rnd > 0.62) {
          vec2 jitter = vec2(hash(cell + 3.1) - 0.5, hash(cell + 9.7) - 0.5) * 0.58;
          vec2 dxy = lf - jitter;
          float d2 = dot(dxy, dxy);
          float twinkle = 0.5 + 0.5 * sin(prog * 22.0 + rnd * 40.0);
          float inStream = exp(-pow(perp / max(halfW * 1.35, 0.03), 2.0)) * span;
          dust += exp(-d2 * 48.0) * inStream * (0.6 + 0.5 * twinkle);
          // Occasional prominent 4-point cross star-sparkle (Figure 6 upper sparkles!)
          if (rnd > 0.90) {
            float crossStar = exp(-abs(dxy.x) * 32.0 - abs(dxy.y) * 6.0)
                            + exp(-abs(dxy.y) * 32.0 - abs(dxy.x) * 6.0);
            flares += crossStar * inStream * twinkle * 0.95;
          }
        }
      }
      outCol.rgb += mix(colRose, colMoonW, 0.72) * dust * beamEnv * 1.45;
      outCol.rgb += colMoonW * flares * beamEnv * 1.55;

      // Radiant starlight impact burst on defender!
      float imp = exp(-length(p - defPt) * 4.8) * smoothstep(0.18, 0.42, beamP) * (1.0 - smoothstep(0.55, 1.0, beamP));
      outCol.rgb += mix(colViolet, colMoonW, 0.65) * imp * 1.35;
    }
  }

  // Soft highlight tone-rolloff + guarantee cross-browser premultiplied alpha preserves both dark shadows & pure glows
  outCol.rgb = outCol.rgb / (1.0 + outCol.rgb * 0.16);
  float glowA = clamp(max(max(outCol.r, outCol.g), outCol.b) * 0.88, 0.0, 0.96);
  outCol.a = clamp(max(outCol.a, glowA), 0.0, 1.0);
  gl_FragColor = outCol;
}
`;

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

function linkProgram(gl: WebGLRenderingContext, vs: WebGLShader, fsSrc: string): WebGLProgram | null {
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!fs) return null;
  const prog = gl.createProgram();
  if (!prog) {
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

interface TexEntry {
  tex: WebGLTexture;
  ready: number;
  aspect: number;
}

export const BattleVfxCanvas = React.forwardRef<BattleVfxHandle, BattleVfxCanvasProps>(
  ({ className = '' }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const effectsRef = useRef<ActiveEffect[]>([]);
    const wakeRef = useRef<(() => void) | null>(null);

    const pushEffect = (eff: Omit<ActiveEffect, 'startMs' | 'seed'>) => {
      if (prefersReducedMotion()) return;
      effectsRef.current.push({
        ...eff,
        startMs: performance.now(),
        seed: Math.random() * 10 + 0.37,
      });
      if (effectsRef.current.length > 8) {
        effectsRef.current.splice(0, effectsRef.current.length - 8);
      }
      wakeRef.current?.();
    };

    useImperativeHandle(ref, () => ({
      triggerSwordAttack: (side, opts) => {
        const combo = opts?.combo ?? 1;
        const count = combo >= 5 ? 3 : combo >= 3 ? 2 : 1;
        pushEffect({
          program: 'strike',
          durationMs: count === 3 ? 740 : count === 2 ? 680 : 600,
          dir: side === 'left' ? 1 : -1,
          kind: 0,
          count,
          isCrit: opts?.isCrit ? 1 : 0,
        });
      },
      triggerSpellExecute: (side) => {
        pushEffect({
          program: 'strike',
          durationMs: 820,
          dir: side === 'left' ? 1 : -1,
          kind: 1,
          count: 1,
          isCrit: 1,
        });
      },
      triggerBossAttack: (side, isCrit = false) => {
        pushEffect({
          program: 'strike',
          durationMs: 620,
          dir: side === 'left' ? 1 : -1,
          kind: 2,
          count: 1,
          isCrit: isCrit ? 1 : 0,
        });
      },
      triggerUltimate: (side, element) => {
        pushEffect({
          program: 'ult',
          durationMs: 1280,
          dir: side === 'left' ? 1 : -1,
          kind: ELEMENT_TO_ULT_CODE[element] ?? 0,
          count: 1,
          isCrit: 1,
        });
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const glOpts: WebGLContextAttributes = {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: true,
      };
      const gl =
        (canvas.getContext('webgl', glOpts) as WebGLRenderingContext | null) ??
        (canvas.getContext('experimental-webgl', glOpts) as WebGLRenderingContext | null);
      if (!gl || gl.isContextLost()) return;

      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      if (!vs) return;
      const strikeProg = linkProgram(gl, vs, STRIKE_FRAG);
      const ultProg = linkProgram(gl, vs, ULT_FRAG);
      gl.deleteShader(vs);
      if (!strikeProg || !ultProg) {
        if (strikeProg) gl.deleteProgram(strikeProg);
        if (ultProg) gl.deleteProgram(ultProg);
        return;
      }

      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );

      // Load dedicated ultimate textures asynchronously into texture map
      let disposed = false;
      const placeholderTex = gl.createTexture();
      if (placeholderTex) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, placeholderTex);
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
      }

      const ultTexMap = new Map<number, TexEntry>();
      Object.entries(ULT_TEXTURE_URLS).forEach(([codeStr, url]) => {
        if (!url) return;
        const code = Number(codeStr);
        const tex = gl.createTexture();
        if (!tex) return;
        gl.activeTexture(gl.TEXTURE0);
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
        const entry: TexEntry = { tex, ready: 0, aspect: 1.0 };
        ultTexMap.set(code, entry);

        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          if (disposed || gl.isContextLost()) return;
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          entry.ready = 1.0;
          entry.aspect = img.naturalWidth / Math.max(img.naturalHeight, 1);
        };
        img.src = url;
      });

      const sLoc = {
        pos: gl.getAttribLocation(strikeProg, 'a_pos'),
        res: gl.getUniformLocation(strikeProg, 'u_res'),
        p: gl.getUniformLocation(strikeProg, 'u_p'),
        dir: gl.getUniformLocation(strikeProg, 'u_dir'),
        kind: gl.getUniformLocation(strikeProg, 'u_kind'),
        count: gl.getUniformLocation(strikeProg, 'u_count'),
        isCrit: gl.getUniformLocation(strikeProg, 'u_isCrit'),
        seed: gl.getUniformLocation(strikeProg, 'u_seed'),
      };

      const uLoc = {
        pos: gl.getAttribLocation(ultProg, 'a_pos'),
        res: gl.getUniformLocation(ultProg, 'u_res'),
        p: gl.getUniformLocation(ultProg, 'u_p'),
        dir: gl.getUniformLocation(ultProg, 'u_dir'),
        ultType: gl.getUniformLocation(ultProg, 'u_ultType'),
        seed: gl.getUniformLocation(ultProg, 'u_seed'),
        tex: gl.getUniformLocation(ultProg, 'u_tex'),
        hasTex: gl.getUniformLocation(ultProg, 'u_hasTex'),
        texAspect: gl.getUniformLocation(ultProg, 'u_texAspect'),
      };

      gl.clearColor(0, 0, 0, 0);
      gl.enable(gl.BLEND);

      const syncSize = () => {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
        const w = Math.max(2, Math.round(rect.width * dpr));
        const h = Math.max(2, Math.round(rect.height * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        gl.viewport(0, 0, canvas.width, canvas.height);
      };
      syncSize();
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
      ro?.observe(canvas);

      let rafId = 0;

      const tick = (now: number) => {
        if (disposed || gl.isContextLost() || isAppPaused()) {
          rafId = 0;
          return;
        }
        const list = effectsRef.current;
        for (let i = list.length - 1; i >= 0; i--) {
          if (now - list[i].startMs >= list[i].durationMs) {
            list.splice(i, 1);
          }
        }

        gl.clear(gl.COLOR_BUFFER_BIT);

        if (list.length === 0) {
          rafId = 0;
          return;
        }

        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        for (let i = 0; i < list.length; i++) {
          const eff = list[i];
          const p = Math.min(1, Math.max(0, (now - eff.startMs) / eff.durationMs));
          if (eff.program === 'strike') {
            // Additive glowing energy blend for flying glazed swords & flames
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
            gl.useProgram(strikeProg);
            gl.enableVertexAttribArray(sLoc.pos);
            gl.vertexAttribPointer(sLoc.pos, 2, gl.FLOAT, false, 0, 0);
            gl.uniform2f(sLoc.res, canvas.width, canvas.height);
            gl.uniform1f(sLoc.p, p);
            gl.uniform1f(sLoc.dir, eff.dir);
            gl.uniform1f(sLoc.kind, eff.kind);
            gl.uniform1f(sLoc.count, eff.count);
            gl.uniform1f(sLoc.isCrit, eff.isCrit);
            gl.uniform1f(sLoc.seed, eff.seed);
          } else {
            // Premultiplied alpha: renders BOTH crisp solid sprites/shadows AND radiant additive glow!
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.useProgram(ultProg);
            gl.enableVertexAttribArray(uLoc.pos);
            gl.vertexAttribPointer(uLoc.pos, 2, gl.FLOAT, false, 0, 0);
            const entry = ultTexMap.get(eff.kind);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, entry ? entry.tex : placeholderTex);
            if (uLoc.tex) gl.uniform1i(uLoc.tex, 0);
            gl.uniform1f(uLoc.hasTex, entry ? entry.ready : 0.0);
            gl.uniform1f(uLoc.texAspect, entry ? entry.aspect : 1.0);
            gl.uniform2f(uLoc.res, canvas.width, canvas.height);
            gl.uniform1f(uLoc.p, p);
            gl.uniform1f(uLoc.dir, eff.dir);
            gl.uniform1f(uLoc.ultType, eff.kind);
            gl.uniform1f(uLoc.seed, eff.seed);
          }
          gl.drawArrays(gl.TRIANGLES, 0, 6);
        }

        rafId = window.requestAnimationFrame(tick);
      };

      wakeRef.current = () => {
        if (!disposed && !isAppPaused() && rafId === 0 && effectsRef.current.length > 0) {
          syncSize();
          rafId = window.requestAnimationFrame(tick);
        }
      };

      const unsubPause = subscribeAppPause(() => {
        if (isAppPaused()) {
          if (rafId !== 0) {
            window.cancelAnimationFrame(rafId);
            rafId = 0;
          }
        } else if (effectsRef.current.length > 0) {
          wakeRef.current?.();
        }
      });

      return () => {
        disposed = true;
        wakeRef.current = null;
        unsubPause();
        if (rafId) window.cancelAnimationFrame(rafId);
        ro?.disconnect();
        ultTexMap.forEach((entry) => gl.deleteTexture(entry.tex));
        ultTexMap.clear();
        if (placeholderTex) gl.deleteTexture(placeholderTex);
        gl.deleteBuffer(buffer);
        gl.deleteProgram(strikeProg);
        gl.deleteProgram(ultProg);
      };
    }, []);

    return (
      <canvas
        ref={canvasRef}
        className={`pointer-events-none select-none w-full h-full ${className}`}
      />
    );
  }
);
