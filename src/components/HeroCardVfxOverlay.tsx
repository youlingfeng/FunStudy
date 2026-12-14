import React, { useEffect, useRef } from 'react';
import { isBackdropActive, prefersReducedMotion } from '../utils/renderActivity';

export type HeroCardVfxType = 'artifact_pulse' | 'pet_orbit' | 'mount_flyin';

export interface HeroCardVfxEvent {
  id: number;
  type: HeroCardVfxType;
  color: string;
  secondaryColor?: string;
  textureUrl?: string;
  durationMs: number;
}

interface HeroCardVfxOverlayProps {
  event: HeroCardVfxEvent | null;
  className?: string;
  /** Filter which VFX modes this canvas renders: 'backdrop' (artifact_pulse), 'foreground' (mount/pet), or 'all' */
  layer?: 'all' | 'backdrop' | 'foreground';
  /** Full-viewport backdrop scaling for majestic sky-filling artifact phantom */
  fullScreenBackdrop?: boolean;
  /** Optional custom launch origin in screen UV [0..1, 0..1] (top-left origin), e.g. palace gate roof [0.58, 0.44] */
  launchOriginUv?: [number, number];
  /** Optional custom hero center target in screen UV [0..1, 0..1] (top-left origin) */
  heroTargetUv?: [number, number];
}

const VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Unified on-demand WebGL fragment shader supporting 3 card-wide VFX modes:
// u_mode = 0: Artifact full-card translucent phantom + shockwave refraction + golden rim + fBm mist dissolve
// u_mode = 1: Pet 3D elliptical orbit luminous stardust ribbon trail
// u_mode = 2: Hero flying-mount distant swoop sword-wind streak + landing shockwave
const FRAGMENT_SHADER = `
precision mediump float;
varying vec2 v_uv;

uniform vec2 u_res;
uniform float u_progress;
uniform float u_mode;
uniform vec3 u_color1;
uniform vec3 u_color2;
uniform sampler2D u_tex;
uniform float u_hasTex;
uniform float u_fullBackdrop;
uniform vec2 u_originUv;
uniform vec2 u_targetUv;
uniform float u_useCustomPath;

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
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = p * 2.05 + vec2(3.1, 7.4);
    a *= 0.5;
  }
  return v;
}

float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}

// ===== MODE 0: ARTIFACT SHOCKWAVE + FULL-CARD TRANSLUCENT PHANTOM =====
// Phase 1 (early): soft blurred misty silhouette expanding outward
// Phase 2 (mid-late): focuses sharply into a pure, crisp translucent artifact phantom (no outline stroke)
vec4 renderArtifactPulse(vec2 uv, float p, float aspect) {
  // Center of phantom: full-viewport sky backdrop centers slightly toward open sky, card mode stays centered
  vec2 centerUv = u_fullBackdrop > 0.5 ? vec2(0.46, 0.50) : vec2(0.5, 0.48);
  vec2 centered = (uv - centerUv) * vec2(aspect, 1.0);
  float dist = length(centered);

  // Envelope: quick misty surge in, extended clear manifestation hold, smooth mist fade out
  float envIn = smoothstep(0.0, 0.16, p);
  float envOut = 1.0 - smoothstep(0.68, 1.0, p);
  float env = envIn * envOut;

  // Clarity curve: 0.0 (blurred misty silhouette) -> 1.0 (crisp detailed translucent phantom)
  float clarity = smoothstep(0.18, 0.50, p);

  // Shockwave ring sweeping outward from artifact/hero region across the full sky or card
  vec2 origin = u_fullBackdrop > 0.5
    ? (vec2(u_targetUv.x - 0.08, 1.0 - u_targetUv.y + 0.12) - vec2(0.5, 0.5)) * vec2(aspect, 1.0)
    : vec2(-0.18 * aspect, 0.14);
  float waveDist = length((uv - vec2(0.5, 0.5)) * vec2(aspect, 1.0) - origin);
  float waveR = mix(0.06, u_fullBackdrop > 0.5 ? 2.15 : 1.55, pow(p, 0.72));
  float waveBand = exp(-pow((waveDist - waveR) * (u_fullBackdrop > 0.5 ? 10.5 : 14.0), 2.0)) * (1.0 - smoothstep(0.62, 0.95, p));
  float waveBand2 = exp(-pow((waveDist - (waveR - 0.18)) * 15.0, 2.0)) * smoothstep(0.10, 0.26, p) * (1.0 - smoothstep(0.58, 0.92, p));

  // Air-refraction distortion stronger during early blurred shockwave, settles cleanly when phantom focuses
  vec2 dir = normalize(centered - origin + vec2(0.0001));
  vec2 distort = dir * waveBand * mix(0.036, 0.006, clarity);

  // Full-sky / Full-card expanding phantom scale (backdrop scaled down by 1/3 for balanced sky composition)
  float startScale = u_fullBackdrop > 0.5 ? 0.35 : 0.50;
  float targetMaxScale = u_fullBackdrop > 0.5 ? 0.82 : 1.04;
  float phantomScale = mix(startScale, targetMaxScale, 1.0 - pow(1.0 - min(p * 1.18, 1.0), 3.0));
  vec2 texUv = (uv - centerUv + distort) * vec2(aspect, 1.0) / max(phantomScale, 0.01);
  // Flip Y because WebGL UV y=0 is bottom while PNG/WebP y=0 is top
  texUv = vec2(texUv.x, -texUv.y) * 0.78 + 0.5;

  vec3 col = vec3(0.0);
  float alpha = 0.0;

  if (u_hasTex > 0.5 && texUv.x >= 0.01 && texUv.x <= 0.99 && texUv.y >= 0.01 && texUv.y <= 0.99) {
    vec4 sSharp = texture2D(u_tex, texUv);

    // 9-tap soft radial blur used heavily at onset (blurR = 0.042) and shrinking to 0 as clarity -> 1.0
    float blurR = mix(0.042, 0.0, clarity);
    vec4 sFinal = sSharp;
    if (blurR > 0.0015) {
      vec4 acc = sSharp * 2.0;
      float dDiag = blurR * 0.7071;
      acc += texture2D(u_tex, clamp(texUv + vec2( blurR,  0.0  ), 0.005, 0.995));
      acc += texture2D(u_tex, clamp(texUv + vec2(-blurR,  0.0  ), 0.005, 0.995));
      acc += texture2D(u_tex, clamp(texUv + vec2( 0.0,   blurR ), 0.005, 0.995));
      acc += texture2D(u_tex, clamp(texUv + vec2( 0.0,  -blurR ), 0.005, 0.995));
      acc += texture2D(u_tex, clamp(texUv + vec2( dDiag,  dDiag), 0.005, 0.995));
      acc += texture2D(u_tex, clamp(texUv + vec2(-dDiag,  dDiag), 0.005, 0.995));
      acc += texture2D(u_tex, clamp(texUv + vec2( dDiag, -dDiag), 0.005, 0.995));
      acc += texture2D(u_tex, clamp(texUv + vec2(-dDiag, -dDiag), 0.005, 0.995));
      vec4 sBlur = acc / 10.0;
      sFinal = mix(sBlur, sSharp, clarity * clarity);
    }

    // fBm spiritual mist dissolve on exit
    float mist = fbm(uv * 5.0 + vec2(0.0, -p * 1.6));
    float dissolveMask = smoothstep(p * 1.24 - 0.72, p * 1.24 - 0.28, mist);
    float fadeFactor = mix(1.0, dissolveMask, smoothstep(0.64, 0.98, p));

    // Early: misty monochromatic aura tint; Later: pure crisp artifact artwork with gentle spiritual glow
    float lum = dot(sFinal.rgb, vec3(0.299, 0.587, 0.114));
    vec3 mistyColor = mix(u_color1, u_color2, 0.45) * (0.75 + lum * 0.6);
    vec3 clearColor = mix(sFinal.rgb * 1.18, mix(u_color1, u_color2, 0.35), 0.16);
    vec3 spiritTint = mix(mistyColor, clearColor, clarity);

    // Pure translucent body without any hard outline stroke
    float bodyAlpha = sFinal.a * mix(0.24, 0.50, clarity) * env * fadeFactor;
    float shimmer = mix(0.90 + 0.10 * sin(p * 16.0 + dist * 7.0), 1.0, clarity * 0.72);

    col += spiritTint * bodyAlpha * shimmer;
    alpha += bodyAlpha;
  }

  // Luminous shockwave ripple rings (strongest during early trigger, fades gracefully as phantom turns crisp)
  vec3 ringCol = mix(u_color1, vec3(1.0, 0.95, 0.78), 0.5);
  float ringAlpha = waveBand * 0.42 + waveBand2 * 0.20;
  col += ringCol * ringAlpha;
  alpha += ringAlpha * 0.76;

  // Radial spiritual aura glow filling card softly
  float cardGlow = exp(-dist * 1.85) * env * mix(0.18, 0.10, clarity);
  col += u_color1 * cardGlow;
  alpha += cardGlow * 0.55;

  // Soft vignette at card border so phantom never clips harshly
  float borderFade = smoothstep(0.0, 0.08, uv.x) * smoothstep(1.0, 0.92, uv.x)
                   * smoothstep(0.0, 0.08, uv.y) * smoothstep(1.0, 0.92, uv.y);
  return vec4(col * borderFade, clamp(alpha * borderFade, 0.0, 0.84));
}

// ===== MODE 1: PET 3D ORBIT / GATE-ROOF BIG-TO-SMALL SWOOP STARDUST RIBBON =====
vec2 screenUvToPos(vec2 screenUv, float aspect) {
  return vec2((screenUv.x - 0.5) * aspect, (0.5 - screenUv.y));
}

vec2 petOrbitPos(float t, float aspect) {
  if (u_useCustomPath > 0.5) {
    // Matches the DOM big-to-small camera-swoop from palace gate roof -> close foreground apex -> hero lower-right side
    vec2 pStart = screenUvToPos(u_originUv, aspect);
    vec2 pEnd = screenUvToPos(u_targetUv + vec2(0.085, 0.13), aspect);
    vec2 pApex = mix(pStart, pEnd, 0.45) + vec2(0.06 * aspect, 0.18);
    float u = clamp(t, 0.0, 1.0);
    if (u < 0.28) {
      float q = u / 0.28;
      float e = 1.0 - pow(1.0 - q, 2.2);
      return mix(pStart, pApex, e);
    } else {
      float q = clamp((u - 0.28) / 0.58, 0.0, 1.0);
      float e = 1.0 - pow(1.0 - q, 2.1);
      vec2 pCtrl = mix(pApex, pEnd, 0.5) + vec2(-0.14 * aspect, -0.06);
      float inv = 1.0 - e;
      return inv * inv * pApex + 2.0 * inv * e * pCtrl + e * e * pEnd;
    }
  }
  float theta = t * TAU;
  // Mirrors the pet DOM elliptical orbit around the hero (rests at bottom-right)
  float cx = 0.23 * aspect;
  float rx = 0.26 * aspect;
  float x = (cx + rx * (cos(theta) - 1.0));
  float y = -0.14 + 0.16 * (1.0 - cos(theta)) * 0.65 + 0.09 * sin(theta);
  return vec2(x, y);
}

vec4 renderPetOrbit(vec2 uv, float p, float aspect) {
  vec2 pos = (uv - 0.5) * vec2(aspect, 1.0);
  float env = smoothstep(0.0, 0.08, p) * (1.0 - smoothstep(0.84, 1.0, p));
  if (env <= 0.001) return vec4(0.0);

  vec3 col = vec3(0.0);
  float alpha = 0.0;

  // Sample 14 ribbon trail points behind current pet progress p
  float trailLen = u_useCustomPath > 0.5 ? 0.24 : 0.20;
  vec2 prevPt = petOrbitPos(p, aspect);
  for (int i = 1; i <= 14; i++) {
    float frac = float(i) / 14.0;
    float tp = max(0.0, p - frac * trailLen);
    vec2 curPt = petOrbitPos(tp, aspect);
    float d = segDist(pos, prevPt, curPt);

    // Big-to-small ribbon thickness: thickest near foreground apex (tp ~ 0.28), tapers smoothly toward hero
    float frontBoost = u_useCustomPath > 0.5
      ? mix(1.45, 0.65, smoothstep(0.24, 0.85, tp))
      : mix(0.45, 1.15, smoothstep(-0.35, 0.35, -sin(tp * TAU)));
    float width = mix(0.020, 0.003, frac) * frontBoost;
    float segGlow = exp(-pow(d / max(width, 0.002), 1.6)) * (1.0 - frac) * frontBoost;

    vec3 segColor = mix(vec3(1.0, 0.97, 0.88), mix(u_color1, u_color2, frac), 0.65);
    col += segColor * segGlow * 0.24;
    alpha += segGlow * 0.18;

    // Tiny stardust sparkles shed along the swoop
    float sparkN = hash(vec2(float(i) * 13.7, floor(p * 32.0)));
    vec2 sparkOffset = vec2(sin(float(i) * 4.3 + p * 12.0), cos(float(i) * 5.7 - p * 10.0)) * 0.028 * frac;
    float sd = length(pos - (curPt + sparkOffset));
    float spark = exp(-sd * 95.0) * (1.0 - frac) * (0.5 + 0.5 * sparkN) * frontBoost;
    col += mix(u_color1, vec3(1.0), 0.7) * spark * 0.55;
    alpha += spark * 0.45;

    prevPt = curPt;
  }

  return vec4(col * env, clamp(alpha * env, 0.0, 0.82));
}

// ===== MODE 2: HERO FLYING MOUNT DISTANT SWOOP STREAK + LANDING WAVE =====
vec4 renderMountFlyIn(vec2 uv, float p, float aspect) {
  vec2 pos = (uv - 0.5) * vec2(aspect, 1.0);
  vec3 col = vec3(0.0);
  float alpha = 0.0;

  vec2 p0 = u_useCustomPath > 0.5 ? screenUvToPos(u_originUv, aspect) : vec2(0.46 * aspect, 0.44);
  vec2 p2 = u_useCustomPath > 0.5 ? screenUvToPos(u_targetUv, aspect) : vec2(0.0, -0.05);
  vec2 p1 = u_useCustomPath > 0.5
    ? mix(p0, p2, 0.52) + vec2(0.03 * aspect, 0.12)
    : vec2(0.10 * aspect, 0.08);

  // Phase A (0.14..0.82): Sky-splitting sword-wind rainbow swooping from palace gate roof to hero
  float swoopP = clamp((p - 0.14) / 0.66, 0.0, 1.0);
  float swoopEnv = smoothstep(0.12, 0.24, p) * (1.0 - smoothstep(0.72, 0.94, p));
  if (swoopEnv > 0.001) {
    float headT = 1.0 - pow(1.0 - swoopP, 2.4);
    vec2 prevPt = (1.0 - headT) * (1.0 - headT) * p0 + 2.0 * (1.0 - headT) * headT * p1 + headT * headT * p2;

    for (int i = 1; i <= 10; i++) {
      float frac = float(i) / 10.0;
      float t = max(0.0, headT - frac * 0.42);
      vec2 curPt = (1.0 - t) * (1.0 - t) * p0 + 2.0 * (1.0 - t) * t * p1 + t * t * p2;
      float d = segDist(pos, prevPt, curPt);
      float w = mix(0.032, 0.004, frac);
      float glow = exp(-pow(d / w, 1.55)) * (1.0 - frac * 0.85);
      vec3 c = mix(vec3(1.0, 0.98, 0.92), mix(u_color1, u_color2, frac), 0.62);
      col += c * glow * 0.28 * swoopEnv;
      alpha += glow * 0.20 * swoopEnv;
      prevPt = curPt;
    }

    // Subtle wind speed lines near flight corridor
    float windNoise = fbm(vec2(pos.x * 4.0 + pos.y * 4.0 + p * 8.0, (pos.y - pos.x) * 14.0));
    vec2 midCorridor = mix(p0, p2, 0.5);
    float windStreak = smoothstep(0.62, 0.86, windNoise) * exp(-length(pos - midCorridor) * 2.4) * swoopEnv * 0.32;
    col += mix(u_color1, vec3(1.0), 0.5) * windStreak;
    alpha += windStreak * 0.6;
  }

  // Phase B (0.62..1.0): Elliptical wind-cloud landing ring beneath the flying mount
  if (p > 0.60) {
    float lp = clamp((p - 0.60) / 0.40, 0.0, 1.0);
    float lEnv = smoothstep(0.0, 0.14, lp) * (1.0 - smoothstep(0.45, 1.0, lp));
    vec2 footPos = pos - (p2 + vec2(0.0, u_useCustomPath > 0.5 ? -0.17 : -0.18));
    // Perspective-squashed elliptical ring beneath feet
    vec2 ringCoord = vec2(footPos.x, footPos.y * 3.1);
    float r = length(ringCoord);
    float targetR = mix(0.04, u_useCustomPath > 0.5 ? 0.34 : 0.58, pow(lp, 0.7));
    float ring1 = exp(-pow((r - targetR) * 20.0, 2.0)) * lEnv;
    float ring2 = exp(-pow((r - targetR * 0.72) * 24.0, 2.0)) * lEnv * 0.55;
    vec3 ringC = mix(u_color1, vec3(1.0, 0.96, 0.84), 0.48);
    col += ringC * (ring1 * 0.72 + ring2 * 0.45);
    alpha += (ring1 * 0.62 + ring2 * 0.38);
  }

  float borderFade = smoothstep(0.0, 0.06, uv.x) * smoothstep(1.0, 0.94, uv.x)
                   * smoothstep(0.0, 0.06, uv.y) * smoothstep(1.0, 0.94, uv.y);
  return vec4(col * borderFade, clamp(alpha * borderFade, 0.0, 0.85));
}

void main() {
  float aspect = u_res.x / max(u_res.y, 1.0);
  if (u_mode < 0.5) {
    gl_FragColor = renderArtifactPulse(v_uv, u_progress, aspect);
  } else if (u_mode < 1.5) {
    gl_FragColor = renderPetOrbit(v_uv, u_progress, aspect);
  } else {
    gl_FragColor = renderMountFlyIn(v_uv, u_progress, aspect);
  }
}
`;

function hexToRgb01(hex: string | undefined, fallback: [number, number, number]): [number, number, number] {
  if (!hex) return fallback;
  const clean = hex.trim();
  const m6 = clean.match(/^#([0-9a-f]{6})$/i);
  if (m6) {
    const n = parseInt(m6[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  const mRgb = clean.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (mRgb) {
    return [Number(mRgb[1]) / 255, Number(mRgb[2]) / 255, Number(mRgb[3]) / 255];
  }
  return fallback;
}

export const HeroCardVfxOverlay: React.FC<HeroCardVfxOverlayProps> = React.memo(({
  event,
  className = '',
  layer = 'all',
  fullScreenBackdrop = false,
  launchOriginUv,
  heroTargetUv,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glStateRef = useRef<{
    gl: WebGLRenderingContext;
    program: WebGLProgram;
    uRes: WebGLUniformLocation | null;
    uProgress: WebGLUniformLocation | null;
    uMode: WebGLUniformLocation | null;
    uColor1: WebGLUniformLocation | null;
    uColor2: WebGLUniformLocation | null;
    uTex: WebGLUniformLocation | null;
    uHasTex: WebGLUniformLocation | null;
    uFullBackdrop: WebGLUniformLocation | null;
    uOriginUv: WebGLUniformLocation | null;
    uTargetUv: WebGLUniformLocation | null;
    uUseCustomPath: WebGLUniformLocation | null;
    texCache: Map<string, { tex: WebGLTexture; ready: boolean }>;
  } | null>(null);

  // Initialize a single reusable WebGL context once on mount (0 FPS while idle!)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
      powerPreference: 'low-power',
    });
    if (!gl) return;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        gl.deleteShader(s);
        return null;
      }
      return s;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const aPos = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const texCache = new Map<string, { tex: WebGLTexture; ready: boolean }>();
    glStateRef.current = {
      gl,
      program,
      uRes: gl.getUniformLocation(program, 'u_res'),
      uProgress: gl.getUniformLocation(program, 'u_progress'),
      uMode: gl.getUniformLocation(program, 'u_mode'),
      uColor1: gl.getUniformLocation(program, 'u_color1'),
      uColor2: gl.getUniformLocation(program, 'u_color2'),
      uTex: gl.getUniformLocation(program, 'u_tex'),
      uHasTex: gl.getUniformLocation(program, 'u_hasTex'),
      uFullBackdrop: gl.getUniformLocation(program, 'u_fullBackdrop'),
      uOriginUv: gl.getUniformLocation(program, 'u_originUv'),
      uTargetUv: gl.getUniformLocation(program, 'u_targetUv'),
      uUseCustomPath: gl.getUniformLocation(program, 'u_useCustomPath'),
      texCache,
    };

    return () => {
      for (const entry of texCache.values()) {
        gl.deleteTexture(entry.tex);
      }
      texCache.clear();
      gl.deleteBuffer(buf);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      glStateRef.current = null;
    };
  }, []);

  // Run rAF ONLY during an active event; clears and stops at 0 FPS immediately when finished!
  useEffect(() => {
    const state = glStateRef.current;
    const canvas = canvasRef.current;
    if (!event || !state || !canvas || prefersReducedMotion()) return;

    const { gl } = state;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.0);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const clearCanvas = () => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    };

    // Layer filtering: keep backdrop artifact phantom and foreground mount/pet trails cleanly separated!
    const matchesLayer =
      layer === 'all' ||
      (layer === 'backdrop' && event.type === 'artifact_pulse') ||
      (layer === 'foreground' && (event.type === 'mount_flyin' || event.type === 'pet_orbit'));
    if (!matchesLayer) {
      clearCanvas();
      return;
    }

    // Load or reuse artifact texture if needed
    let texEntry: { tex: WebGLTexture; ready: boolean } | null = null;
    if (event.type === 'artifact_pulse' && event.textureUrl) {
      const existing = state.texCache.get(event.textureUrl);
      if (existing) {
        texEntry = existing;
      } else {
        const tex = gl.createTexture();
        if (tex) {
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
          const created = { tex, ready: false };
          state.texCache.set(event.textureUrl, created);
          texEntry = created;

          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            if (!glStateRef.current) return;
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            created.ready = true;
          };
          img.src = event.textureUrl;
        }
      }
    }

    const modeNum = event.type === 'artifact_pulse' ? 0 : event.type === 'pet_orbit' ? 1 : 2;
    const c1 = hexToRgb01(event.color, [0.98, 0.78, 0.28]);
    const c2 = hexToRgb01(event.secondaryColor, [0.35, 0.85, 0.98]);

    let rafId = 0;
    let startTs = 0;
    let lastDrawTs = 0;
    let cancelled = false;
    const frameIntervalMs = 1000 / 32; // Smooth 32 FPS cap for low GPU heat

    const hasCustomPath = Boolean(launchOriginUv && heroTargetUv);
    const originUv = launchOriginUv ?? [0.58, 0.44];
    const targetUv = heroTargetUv ?? [0.35, 0.54];

    const tick = (now: number) => {
      if (cancelled) return;
      if (!isBackdropActive()) {
        clearCanvas();
        return;
      }
      if (!startTs) startTs = now;
      const elapsed = now - startTs;
      const p = Math.min(1, elapsed / Math.max(300, event.durationMs));

      if (now - lastDrawTs >= frameIntervalMs || p >= 1) {
        lastDrawTs = now;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(state.program);

        gl.uniform2f(state.uRes, canvas.width, canvas.height);
        gl.uniform1f(state.uProgress, p);
        gl.uniform1f(state.uMode, modeNum);
        gl.uniform3f(state.uColor1, c1[0], c1[1], c1[2]);
        gl.uniform3f(state.uColor2, c2[0], c2[1], c2[2]);
        gl.uniform1f(state.uFullBackdrop, fullScreenBackdrop ? 1.0 : 0.0);
        gl.uniform2f(state.uOriginUv, originUv[0], originUv[1]);
        gl.uniform2f(state.uTargetUv, targetUv[0], targetUv[1]);
        gl.uniform1f(state.uUseCustomPath, hasCustomPath ? 1.0 : 0.0);

        if (texEntry && texEntry.ready) {
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, texEntry.tex);
          gl.uniform1i(state.uTex, 0);
          gl.uniform1f(state.uHasTex, 1.0);
        } else {
          gl.uniform1f(state.uHasTex, 0.0);
        }

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      if (p < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        clearCanvas();
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      clearCanvas();
    };
  }, [event, layer, fullScreenBackdrop, launchOriginUv, heroTargetUv]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
});

HeroCardVfxOverlay.displayName = 'HeroCardVfxOverlay';
