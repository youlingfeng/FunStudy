import React, { useEffect, useRef, useState } from 'react';
import { isAppPaused, subscribeAppPause } from '../utils/renderActivity';

interface TribulationStrikeOverlayProps {
  /** Normalized horizontal strike impact coordinate (0 = left, 1 = right; hero on left ~ 0.24) */
  targetX?: number;
  /** Total strike visual duration in ms (default 1350ms) */
  durationMs?: number;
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
 * 渡劫答错 · 赤金天雷劈落（图一风格纯有机 WebGL 实时着色器）
 * - 翻滚厚重的暗紫/红暗积雨云壁，被天雷由内剧烈照亮出滚烫赤金云边
 * - 炽白内核 + 熔金内晕 + 赤红大气光柱的主天雷从云巅直贯主角
 * - 多层自然分叉的紫白/金红次级细枝电弧 + 落点炽金爆闪与余烬
 */
const FRAG_SRC = `
precision highp float;
varying vec2 v_uv;

uniform vec2 u_res;
uniform float u_progress; // 0..1 over durationMs
uniform float u_targetX;  // 0..1 normalized screen X
uniform float u_seed;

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
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.04 + vec2(1.9, 6.7);
    a *= 0.5;
  }
  return v;
}

// Organic jagged lightning path offset as function of vertical y (0=bottom, 1=top)
float boltOffset(float y, float seed, float snap) {
  float macro = sin(y * 5.2 + seed * 6.28) * 0.048 * sin(y * 3.14159);
  float mid = (noise(vec2(y * 8.5, snap + seed * 9.0)) - 0.5) * 0.095;
  float fine = (noise(vec2(y * 22.0, snap * 1.7 + seed * 17.0)) - 0.5) * 0.036;
  float micro = (noise(vec2(y * 48.0, snap * 2.3 + seed * 31.0)) - 0.5) * 0.012;
  // Pin closer near top cloud entry and bottom hero impact
  float pin = smoothstep(0.0, 0.14, y) * smoothstep(1.0, 0.86, y);
  return (macro + mid + fine + micro) * (0.35 + 0.65 * pin);
}

// Forked secondary branch splitting off from parent path
float forkBranch(vec2 p, float parentX, float yStart, float yEnd, float dir, float spread, float thickness, float seed, float snap) {
  // Branch travels downward from yStart -> yEnd
  if (p.y > yStart || p.y < yEnd) return 0.0;
  float frac = clamp((yStart - p.y) / max(yStart - yEnd, 0.001), 0.0, 1.0);
  float bx = parentX
           + dir * spread * pow(frac, 0.82)
           + (noise(vec2(p.y * 16.0 + seed * 11.0, snap * 1.4)) - 0.5) * 0.065 * frac
           + (noise(vec2(p.y * 38.0 + seed * 23.0, snap * 2.1)) - 0.5) * 0.020 * frac;
  float d = abs(p.x - bx);
  float taper = (1.0 - frac * 0.72) * smoothstep(0.0, 0.06, frac);
  float core = exp(-d / max(thickness * taper, 0.0008));
  float halo = exp(-d / max(thickness * 5.8, 0.004)) * 0.36;
  return (core + halo) * taper;
}

void main() {
  float aspect = u_res.x / max(u_res.y, 1.0);
  // Work in aspect-corrected coordinates where y in [0, 1] (0=bottom, 1=top)
  vec2 p = vec2((v_uv.x - u_targetX) * aspect, v_uv.y);
  float prog = clamp(u_progress, 0.0, 1.0);

  // Temporal choreography:
  // 0.00..0.09: lightning leader tears downward from sky to ground
  // 0.09..0.28: scorching primary impact flash
  // 0.28..0.46: realistic secondary re-strike flicker
  // 0.46..1.00: fiery crimson-gold cloud afterglow & plasma fade
  float leaderTip = 1.0 - smoothstep(0.0, 0.095, prog);
  float strikeMask = smoothstep(leaderTip - 0.06, leaderTip + 0.04, p.y);

  float primaryFlash = smoothstep(0.04, 0.11, prog) * (1.0 - smoothstep(0.20, 0.58, prog));
  float restrike = exp(-pow((prog - 0.34) / 0.075, 2.0)) * 0.88;
  float thirdPulse = exp(-pow((prog - 0.47) / 0.055, 2.0)) * 0.42;
  float boltPower = clamp(primaryFlash * 1.25 + restrike + thirdPulse, 0.0, 1.45);
  float afterglow = smoothstep(0.02, 0.14, prog) * (1.0 - smoothstep(0.45, 1.0, prog));

  // Subtle jitter step on re-strike so lightning snaps organically
  float snap = u_seed * 10.0 + floor(prog * 14.0) * 0.45;

  // 1. Main scorching vertical thunderbolt path (slightly leaning from sky center toward hero)
  float lean = (p.y - 0.14) * 0.11;
  float mainX = lean + boltOffset(p.y, u_seed, snap);
  float dMain = abs(p.x - mainX);

  float mainCore = exp(-dMain * 88.0) * 1.45;
  float mainSheath = exp(-dMain * 21.0) * 0.85;
  float mainColumn = exp(-dMain * 4.4) * 0.55;
  float mainBolt = (mainCore + mainSheath) * strikeMask * boltPower;

  // 2. Branching secondary arcs (matching Figure 1's dramatic upper-left violet-white fork + fiery lower twigs!)
  float xAt88 = (0.88 - 0.14) * 0.11 + boltOffset(0.88, u_seed, snap);
  float xAt74 = (0.74 - 0.14) * 0.11 + boltOffset(0.74, u_seed, snap);
  float xAt56 = (0.56 - 0.14) * 0.11 + boltOffset(0.56, u_seed, snap);
  float xAt42 = (0.42 - 0.14) * 0.11 + boltOffset(0.42, u_seed, snap);

  // Prominent upper-left cold violet-white sky fork (iconic detail from Figure 1 top-left!)
  float upperLeftFork = forkBranch(p, xAt88 - 0.05, 0.98, 0.44, -1.0, 0.34, 0.0042, u_seed + 1.3, snap) * 0.95;
  float upperMidTwig  = forkBranch(p, xAt88, 0.88, 0.52, -1.0, 0.17, 0.0028, u_seed + 2.7, snap) * 0.72;
  float midRightFork  = forkBranch(p, xAt74, 0.74, 0.24,  1.0, 0.26, 0.0034, u_seed + 4.1, snap) * 0.82;
  float midLeftFork   = forkBranch(p, xAt56, 0.56, 0.16, -1.0, 0.22, 0.0030, u_seed + 5.9, snap) * 0.78;
  float lowRightTwig  = forkBranch(p, xAt42, 0.42, 0.10,  1.0, 0.16, 0.0024, u_seed + 7.4, snap) * 0.66;

  float warmBranches = (upperMidTwig + midRightFork + midLeftFork + lowRightTwig) * strikeMask * boltPower;
  float violetFork = upperLeftFork * strikeMask * boltPower;

  // 3. Thick billowing volumetric storm clouds backlit intensely in fiery crimson-gold (Figure 1 signature!)
  vec2 cp = vec2(p.x * 2.15, p.y * 2.35 - prog * 0.22);
  vec2 cWarp = vec2(
    fbm(cp + vec2(0.0, prog * 0.4)),
    fbm(cp + vec2(3.7, -prog * 0.35))
  );
  float cDens = fbm(cp + 1.25 * cWarp);
  // Clouds billow heavily on both flanks of the bolt and across the upper canopy
  float flankMask = smoothstep(0.04, 0.36, abs(p.x - mainX)) * smoothstep(1.35, 0.22, abs(p.x - mainX));
  float canopyMask = smoothstep(0.55, 0.98, p.y) * smoothstep(1.4, 0.15, abs(p.x));
  float cloudShape = smoothstep(0.28, 0.78, cDens * 0.92 + (flankMask * 0.28 + canopyMask * 0.34));
  float cloudVis = cloudShape * max(flankMask * 0.85, canopyMask * 0.95);

  // Sample slightly closer to the lightning column to compute dramatic 3D backlit cloud rim illumination!
  float towardBolt = sign(mainX - p.x) * 0.085;
  float cToward = fbm(cp + vec2(towardBolt, 0.0) + 1.25 * cWarp);
  float rimLit = clamp((cDens - cToward) * 3.4 + 0.52, 0.0, 1.0);
  float boltProximity = exp(-dMain * 2.25);

  vec3 colCloudDark   = vec3(0.11, 0.05, 0.14);
  vec3 colCloudViolet = vec3(0.26, 0.11, 0.24);
  vec3 colCloudRed    = vec3(0.76, 0.19, 0.10);
  vec3 colCloudAmber  = vec3(1.00, 0.56, 0.22);
  vec3 colBoltGold    = vec3(1.00, 0.72, 0.28);
  vec3 colBoltWhite   = vec3(1.00, 0.98, 0.92);
  vec3 colVioletArc   = vec3(0.74, 0.62, 1.00);

  vec3 cloudCol = mix(colCloudDark, colCloudViolet, smoothstep(0.2, 0.8, p.y) * 0.75);
  float fireScatter = clamp(boltProximity * (0.55 + 0.85 * rimLit) * (0.45 + 0.95 * boltPower), 0.0, 1.35);
  cloudCol = mix(cloudCol, colCloudRed, clamp(fireScatter * 0.85, 0.0, 1.0));
  cloudCol += colCloudAmber * pow(clamp(fireScatter * rimLit, 0.0, 1.2), 1.65) * 1.05;

  // 4. Hero impact blast flash at ground/character chest level (p.y ~ 0.18)
  float impactDist = length(vec2(p.x - mainX, (p.y - 0.18) * 1.25));
  float impactBurst = exp(-impactDist * 5.2) * smoothstep(0.07, 0.13, prog) * (1.0 - smoothstep(0.18, 0.65, prog));
  float impactFlash = exp(-impactDist * 14.0) * smoothstep(0.08, 0.12, prog) * (1.0 - smoothstep(0.16, 0.42, prog));

  // Compose final organic HDR-style strike image
  vec3 color = vec3(0.0);
  // Dramatic red-lit storm cloud walls framing the strike
  color += cloudCol * cloudVis * afterglow * 0.92;
  // Scorching vertical atmospheric light column behind the bolt
  color += mix(colCloudRed, colBoltGold, 0.52) * mainColumn * strikeMask * (boltPower * 0.75 + afterglow * 0.35);
  // Impact blast & fiery ground glow
  color += colCloudAmber * impactBurst * 0.95 + colBoltWhite * impactFlash * 1.15;
  // Upper-left violet-white branch (Figure 1)
  color += mix(colVioletArc, colBoltWhite, 0.65) * violetFork * 1.15;
  // Warm crimson-gold secondary branches
  color += mix(colBoltGold, colBoltWhite, 0.58) * warmBranches * 1.22;
  // Blazing main white-gold lightning bolt core
  color += mix(colBoltGold, colBoltWhite, 0.45) * mainSheath * strikeMask * boltPower * 1.15;
  color += colBoltWhite * mainCore * strikeMask * boltPower * 1.45;

  // Brief full-frame blinding flash peak on impact
  float screenFlash = exp(-pow((prog - 0.11) / 0.045, 2.0)) * 0.28;
  color += vec3(1.0, 0.82, 0.65) * screenFlash;

  // Soft edge fade at outer stage borders so overlay blends seamlessly
  float stageFade = smoothstep(0.0, 0.06, v_uv.x) * smoothstep(1.0, 0.94, v_uv.x)
                  * smoothstep(0.0, 0.05, v_uv.y);
  float luma = max(max(color.r, color.g), color.b);
  float alpha = clamp(max(cloudVis * afterglow * 0.78, luma * 1.05), 0.0, 0.96) * stageFade;

  gl_FragColor = vec4(color, alpha);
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

export const TribulationStrikeOverlay: React.FC<TribulationStrikeOverlayProps> = ({
  targetX = 0.24,
  durationMs = 1350,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const glOpts: WebGLContextAttributes = {
      alpha: true,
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

    gl.useProgram(program);
    const posLoc = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const resLoc = gl.getUniformLocation(program, 'u_res');
    const progLoc = gl.getUniformLocation(program, 'u_progress');
    const targetXLoc = gl.getUniformLocation(program, 'u_targetX');
    const seedLoc = gl.getUniformLocation(program, 'u_seed');

    const seed = Math.random() * 10 + 1.13;
    gl.clearColor(0, 0, 0, 0);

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
    let disposed = false;
    let elapsedMs = 0;
    let lastMs = performance.now();

    const tick = (now: number) => {
      if (disposed || gl.isContextLost() || isAppPaused()) {
        rafId = 0;
        return;
      }
      elapsedMs += Math.min(80, now - lastMs);
      lastMs = now;
      const p = Math.min(1, elapsedMs / durationMs);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(resLoc, canvas.width, canvas.height);
      gl.uniform1f(progLoc, p);
      gl.uniform1f(targetXLoc, targetX);
      gl.uniform1f(seedLoc, seed);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      if (p < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const syncLoop = () => {
      if (!disposed && !isAppPaused() && elapsedMs < durationMs) {
        if (rafId === 0) {
          lastMs = performance.now();
          rafId = window.requestAnimationFrame(tick);
        }
      } else if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const unsubPause = subscribeAppPause(syncLoop);
    syncLoop();

    return () => {
      disposed = true;
      unsubPause();
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [durationMs, targetX]);

  if (fallback) {
    return (
      <div
        className={`pointer-events-none ${className}`}
        style={{
          background: `radial-gradient(ellipse at ${Math.round(targetX * 100)}% 45%, rgba(255,244,214,0.85) 0%, rgba(234,88,12,0.52) 26%, rgba(127,29,29,0.28) 60%, transparent 85%)`,
        }}
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none select-none w-full h-full ${className}`}
    />
  );
};
