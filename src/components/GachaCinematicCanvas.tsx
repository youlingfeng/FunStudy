import React, { useEffect, useRef } from 'react';
import type { ItemRarity } from '../types/game';
import {
  isAppPaused,
  prefersReducedMotion,
  subscribeAppPause,
} from '../utils/renderActivity';

export type GachaVisualPhase = 'idle' | 'vortex' | 'wave' | 'shatter' | 'burst' | 'backdrop';

interface GachaCinematicCanvasProps {
  phase: GachaVisualPhase;
  /** Target highest rarity driving the color escalation & mythic fracture */
  rarity: ItemRarity;
  /** Active phase elapsed seconds override or continuous clock */
  className?: string;
}

const RARITY_RGB: Record<ItemRarity, [number, number, number]> = {
  凡品: [0.58, 0.72, 0.88],
  玄品: [0.22, 0.88, 0.65],
  地品: [0.22, 0.75, 0.98],
  天品: [0.76, 0.44, 0.99],
  仙品: [0.99, 0.78, 0.22],
  神品: [1.0, 0.34, 0.38],
};

const RARITY_SEC_RGB: Record<ItemRarity, [number, number, number]> = {
  凡品: [0.82, 0.92, 1.0],
  玄品: [0.65, 1.0, 0.85],
  地品: [0.72, 0.95, 1.0],
  天品: [0.96, 0.68, 1.0],
  仙品: [1.0, 0.95, 0.65],
  神品: [1.0, 0.88, 0.34],
};

const PHASE_CODE: Record<GachaVisualPhase, number> = {
  idle: 0,
  vortex: 1,
  wave: 2,
  shatter: 3,
  burst: 4,
  backdrop: 5,
};

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

/**
 * Pure Organic Cosmic Tide & Nebula Fragment Shader (Zero geometric stripes, zero polygon grid lines)
 * - phase 0 (idle): Deep silk FBM cosmic nebula + twinkling starfield
 * - phase 1 (vortex): Organic fluid gravitational nebula spiral converging into a glowing event horizon
 * - phase 2 (wave): Organic fluid resonance wave & billowing plasma color escalation
 * - phase 3 (shatter): Organic mythic gold-to-crimson supernova flare + radial RGB plasma shockwave
 * - phase 4 (burst): Soft organic volumetric starburst & luminous ember cascade
 * - phase 5 (backdrop): Clean radiant cosmic starfield aura behind splash & 10-pillar summary wall
 */
const FRAG_SRC = `
precision highp float;
varying vec2 v_uv;

uniform vec2 u_res;
uniform float u_time;
uniform float u_phaseTime;
uniform int u_phase;
uniform vec3 u_colorA;
uniform vec3 u_colorB;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += amp * noise(p);
    p = rot * p * 2.02;
    amp *= 0.5;
  }
  return v;
}

float starLayer(vec2 uv, float scale, float t) {
  vec2 gv = fract(uv * scale) - 0.5;
  vec2 id = floor(uv * scale);
  float h = hash(id);
  vec2 offs = vec2(h - 0.5, fract(h * 34.7) - 0.5) * 0.72;
  float d = length(gv - offs);
  float twinkle = 0.52 + 0.48 * sin(t * (1.8 + h * 3.6) + h * 6.283);
  return smoothstep(0.055, 0.004, d) * twinkle * step(0.68, h);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);

  // Pure deep obsidian cosmic base
  vec3 col = vec3(0.015, 0.020, 0.048);

  // Domain-warped organic nebula clouds (no stripes or grids!)
  vec2 flowUv = uv * 1.75 + vec2(u_time * 0.045, -u_time * 0.032);
  float warp = fbm(flowUv);
  float tide = fbm(flowUv + vec2(warp * 1.45, -warp * 1.25));

  // Soft twinkling cosmic starfield
  float stars = starLayer(uv + vec2(u_time * 0.006, 0.0), 8.5, u_time)
              + starLayer(uv * 1.35 - vec2(0.0, u_time * 0.010), 15.0, u_time) * 0.68;

  if (u_phase == 0 || u_phase == 5) {
    // IDLE / BACKDROP: Pure organic nebula clouds + twinkling stars (zero stripes/grids!)
    vec3 tintA = u_phase == 0 ? vec3(0.10, 0.28, 0.58) : u_colorA;
    vec3 tintB = u_phase == 0 ? vec3(0.75, 0.52, 0.20) : u_colorB;
    col += mix(tintA, tintB, smoothstep(0.25, 0.80, tide)) * tide * (u_phase == 0 ? 0.28 : 0.42);
    col += vec3(0.86, 0.93, 1.0) * stars * 0.85;

    if (u_phase == 5) {
      float halo = exp(-r * 1.9) * (0.75 + 0.25 * tide);
      col += mix(u_colorA, u_colorB, 0.5) * halo * 0.52;
    }
  } else if (u_phase == 1) {
    // PHASE 1: VORTEX — Pure organic swirling nebula collapse (no hard geometric circles!)
    float pt = clamp(u_phaseTime / 1.15, 0.0, 1.0);
    float swirlAmt = 2.6 + pt * 5.6;
    float sAng = ang + swirlAmt / (r + 0.22) - u_time * 3.4;
    vec2 swirlUv = vec2(cos(sAng), sin(sAng)) * (r * (1.7 - pt * 0.45));
    float swirlCloud = fbm(swirlUv * 2.1 - vec2(u_time * 1.3, 0.0));
    float swirlDetail = fbm(swirlUv * 4.0 + vec2(swirlCloud * 1.2));

    float pull = smoothstep(1.25, 0.06, r) * (0.4 + 0.6 * pt);
    vec3 vColA = mix(vec3(0.18, 0.58, 0.98), u_colorA, pt * 0.35);
    vec3 vColB = mix(vec3(0.75, 0.94, 1.0), u_colorB, pt * 0.45);
    col += mix(vColA, vColB, swirlDetail) * swirlCloud * pull * 1.25;
    col += vec3(0.9, 0.96, 1.0) * stars * (1.0 - pt * 0.5);

    // Soft organic luminous event-horizon haze collapsing inward
    float coreR = mix(0.42, 0.10, pt * pt);
    float coreMist = exp(-abs(r - coreR) * 7.5) * (0.6 + 0.4 * swirlCloud);
    col += mix(vColA, vec3(1.0, 0.95, 0.82), pt) * coreMist * (0.85 + pt * 0.9);
    float coreDark = smoothstep(coreR * 0.35, coreR * 0.95, r);
    col *= mix(0.18, 1.0, coreDark);
  } else if (u_phase == 2) {
    // PHASE 2: WAVE — Billowing organic plasma tide & color escalation
    float pt = clamp(u_phaseTime / 1.15, 0.0, 1.0);
    vec3 startCol = vec3(0.20, 0.72, 1.0);
    vec3 activeA = mix(startCol, u_colorA, smoothstep(0.15, 0.70, pt));
    vec3 activeB = mix(vec3(0.78, 0.96, 1.0), u_colorB, smoothstep(0.20, 0.75, pt));

    // Soft expanding nebula shockwave
    float waveR = pt * 1.45;
    float shock = exp(-abs(r - waveR) * 8.5) * (0.65 + 0.45 * tide) * (1.0 - pt * 0.35);
    col += mix(activeA, activeB, 0.55) * shock * 1.35;

    // Organic flowing silk resonance aura across horizon
    float silkWave = (fbm(vec2(uv.x * 2.6 - u_time * 1.8, uv.y * 2.2)) - 0.5) * 0.28;
    float bandDist = abs(uv.y - silkWave);
    float silkAura = exp(-bandDist * 4.8) * (0.55 + 0.65 * tide);
    float silkCore = exp(-bandDist * 14.0) * (0.7 + 0.3 * warp);
    col += activeA * silkAura * 1.05;
    col += activeB * silkCore * 1.45;

    // Blazing organic nebula heart
    col += mix(activeA, vec3(1.0), 0.45) * exp(-r * (3.6 - pt * 1.4)) * (0.85 + pt * 0.85);
  } else if (u_phase == 3) {
    // PHASE 3: MYTHIC REVERSAL — Organic Gold-to-Crimson Supernova & Plasma Aberration (no polygon cracks!)
    float pt = clamp(u_phaseTime / 0.85, 0.0, 1.0);
    float rev = smoothstep(0.18, 0.58, pt);
    vec3 baseGold = vec3(1.0, 0.80, 0.24);
    vec3 mythicRed = vec3(1.0, 0.22, 0.32);
    vec3 curA = mix(baseGold, mythicRed, rev);
    vec3 curB = vec3(1.0, 0.90, 0.42);

    // Turbulent fiery plasma eruption
    float erupt = fbm(vec2(ang * 3.0 + u_time * 2.5, r * 3.8 - u_time * 5.2));
    vec2 dir = normalize(uv + vec2(0.0001));
    float ab = 0.028 * rev;
    float rGlow = exp(-length(uv - dir * ab) * 2.2);
    float gGlow = exp(-r * 2.5);
    float bGlow = exp(-length(uv + dir * ab) * 2.2);

    col += vec3(rGlow * 1.4, gGlow * 0.85, bGlow * 0.5) * mix(baseGold, mythicRed, rev * 0.88);
    col += mix(curA, curB, erupt) * erupt * exp(-r * 1.1) * 1.4;

    // Expanding crimson-gold plasma ring
    float ringR = rev * 1.35;
    col += curB * exp(-abs(r - ringR) * 7.5) * (0.6 + 0.4 * erupt) * 1.3;

    // Warm radiant climax into burst
    float flash = smoothstep(0.72, 1.0, pt);
    col = mix(col, vec3(1.0, 0.94, 0.84), flash * 0.85);
  } else if (u_phase == 4) {
    // PHASE 4: BURST — Soft organic nebula starburst + starlight glow
    float pt = clamp(u_phaseTime / 0.85, 0.0, 1.0);
    float radialFade = exp(-r * 1.35) * (0.7 + 0.35 * tide);
    col += mix(u_colorA, u_colorB, 0.5) * radialFade * (1.25 - pt * 0.4);
    col += u_colorB * tide * exp(-r * 1.8) * 0.85;
    col += vec3(1.0) * stars * 1.35;

    float openFlash = exp(-pt * 4.8);
    col = mix(col, mix(vec3(1.0), u_colorB, 0.25), openFlash * 0.88);
  }

  // Soft cinematic edge vignette
  float vig = smoothstep(1.42, 0.30, r);
  col *= mix(0.45, 1.0, vig);

  // Soft filmic tone-mapping
  col = col / (1.0 + col * 0.45);
  gl_FragColor = vec4(col, 1.0);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

export const GachaCinematicCanvas: React.FC<GachaCinematicCanvasProps> = ({
  phase,
  rarity,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    phase,
    rarity,
    phaseElapsed: 0,
  });
  const wakeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (stateRef.current.phase !== phase) {
      stateRef.current.phase = phase;
      stateRef.current.phaseElapsed = 0;
    }
    stateRef.current.rarity = rarity;
    wakeRef.current?.();
  }, [phase, rarity]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'default',
    });

    let rafId = 0;
    let disposed = false;
    let hasDrawnOnce = false;
    let elapsedSec = 0;
    let lastTickMs = 0;
    let lastDrawMs = 0;

    const shouldAnimate = () => !disposed && !isAppPaused() && !prefersReducedMotion();

    const resize = () => {
      // Gentle idle backdrop uses <=1.0 DPR to save GPU; active draw cinematics use up to 1.35 DPR
      const maxDpr = stateRef.current.phase === 'idle' ? 1.0 : 1.35;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const w = Math.max(1, Math.floor(window.innerWidth * dpr));
      const h = Math.max(1, Math.floor(window.innerHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener('resize', resize);

    // ===== WEBGL PATH =====
    if (gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      if (vs && fs) {
        const prog = gl.createProgram();
        if (prog) {
          gl.attachShader(prog, vs);
          gl.attachShader(prog, fs);
          gl.linkProgram(prog);
          if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            gl.useProgram(prog);
            const buf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(
              gl.ARRAY_BUFFER,
              new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
              gl.STATIC_DRAW
            );
            const posLoc = gl.getAttribLocation(prog, 'a_pos');
            gl.enableVertexAttribArray(posLoc);
            gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

            const uRes = gl.getUniformLocation(prog, 'u_res');
            const uTime = gl.getUniformLocation(prog, 'u_time');
            const uPhaseTime = gl.getUniformLocation(prog, 'u_phaseTime');
            const uPhase = gl.getUniformLocation(prog, 'u_phase');
            const uColorA = gl.getUniformLocation(prog, 'u_colorA');
            const uColorB = gl.getUniformLocation(prog, 'u_colorB');

            const drawGl = () => {
              if (disposed || gl.isContextLost()) return;
              const cur = stateRef.current;
              const cA = RARITY_RGB[cur.rarity];
              const cB = RARITY_SEC_RGB[cur.rarity];

              gl.uniform2f(uRes, canvas.width, canvas.height);
              gl.uniform1f(uTime, elapsedSec);
              gl.uniform1f(uPhaseTime, cur.phaseElapsed);
              gl.uniform1i(uPhase, PHASE_CODE[cur.phase]);
              gl.uniform3f(uColorA, cA[0], cA[1], cA[2]);
              gl.uniform3f(uColorB, cB[0], cB[1], cB[2]);

              gl.drawArrays(gl.TRIANGLES, 0, 6);
              hasDrawnOnce = true;
            };

            const renderGl = (now: number) => {
              if (!shouldAnimate()) {
                rafId = 0;
                return;
              }
              // Cap idle ambient starfield to ~24 FPS; keep full 60 FPS for active draw cinematics!
              const minFrameMs = stateRef.current.phase === 'idle' ? 42 : 0;
              if (minFrameMs > 0 && lastDrawMs > 0 && now - lastDrawMs < minFrameMs) {
                rafId = requestAnimationFrame(renderGl);
                return;
              }
              const dt = lastTickMs > 0 ? Math.min(0.1, (now - lastTickMs) * 0.001) : 0;
              lastTickMs = now;
              lastDrawMs = now;
              elapsedSec += dt;
              stateRef.current.phaseElapsed += dt;
              drawGl();
              rafId = requestAnimationFrame(renderGl);
            };

            const syncLoop = () => {
              resize();
              if (shouldAnimate()) {
                if (rafId === 0) {
                  lastTickMs = performance.now();
                  lastDrawMs = 0;
                  rafId = requestAnimationFrame(renderGl);
                }
              } else {
                if (rafId !== 0) {
                  cancelAnimationFrame(rafId);
                  rafId = 0;
                }
                if (!hasDrawnOnce) drawGl();
              }
            };

            wakeRef.current = () => {
              resize();
              if (!hasDrawnOnce || !shouldAnimate()) drawGl();
              syncLoop();
            };

            const onResize = () => {
              resize();
              if (rafId === 0 && hasDrawnOnce) drawGl();
            };
            window.removeEventListener('resize', resize);
            window.addEventListener('resize', onResize);

            const unsubPause = subscribeAppPause(syncLoop);
            syncLoop();

            return () => {
              disposed = true;
              wakeRef.current = null;
              unsubPause();
              window.removeEventListener('resize', onResize);
              if (rafId) cancelAnimationFrame(rafId);
              gl.deleteBuffer(buf);
              gl.deleteProgram(prog);
              gl.deleteShader(vs);
              gl.deleteShader(fs);
            };
          }
          gl.deleteProgram(prog);
        }
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      }
    }

    // ===== GRACEFUL CANVAS 2D FALLBACK =====
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return () => window.removeEventListener('resize', resize);
    }
    const motes = Array.from({ length: 85 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.2 + Math.random() * 2.5,
      s: 0.3 + Math.random() * 0.8,
    }));

    const draw2d = (tMs: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const cur = stateRef.current;
      const cA = RARITY_RGB[cur.rarity];
      const rgbStr = `rgb(${Math.round(cA[0] * 255)},${Math.round(cA[1] * 255)},${Math.round(cA[2] * 255)})`;

      ctx.fillStyle = '#050712';
      ctx.fillRect(0, 0, w, h);

      const grad = ctx.createRadialGradient(w * 0.5, h * 0.48, 10, w * 0.5, h * 0.48, Math.max(w, h) * 0.6);
      grad.addColorStop(0, rgbStr);
      grad.addColorStop(1, 'rgba(5,7,18,0)');
      ctx.globalAlpha = cur.phase === 'idle' ? 0.24 : 0.62;
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#fef08a';
      ctx.globalAlpha = 0.7;
      for (const m of motes) {
        const px = ((m.x + tMs * 0.00003 * m.s) % 1) * w;
        const py = ((m.y - tMs * 0.00006 * m.s + 10) % 1) * h;
        ctx.beginPath();
        ctx.arc(px, py, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      hasDrawnOnce = true;
    };

    const render2d = (now: number) => {
      if (!shouldAnimate()) {
        rafId = 0;
        return;
      }
      const minFrameMs = stateRef.current.phase === 'idle' ? 42 : 0;
      if (minFrameMs > 0 && lastDrawMs > 0 && now - lastDrawMs < minFrameMs) {
        rafId = requestAnimationFrame(render2d);
        return;
      }
      const dt = lastTickMs > 0 ? Math.min(0.1, (now - lastTickMs) * 0.001) : 0;
      lastTickMs = now;
      lastDrawMs = now;
      elapsedSec += dt;
      draw2d(elapsedSec * 1000);
      rafId = requestAnimationFrame(render2d);
    };

    const sync2d = () => {
      if (shouldAnimate()) {
        if (rafId === 0) {
          lastTickMs = performance.now();
          lastDrawMs = 0;
          rafId = requestAnimationFrame(render2d);
        }
      } else {
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (!hasDrawnOnce) draw2d(elapsedSec * 1000);
      }
    };

    wakeRef.current = sync2d;
    const unsubPause = subscribeAppPause(sync2d);
    sync2d();

    return () => {
      disposed = true;
      wakeRef.current = null;
      unsubPause();
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return <canvas ref={canvasRef} className={`fixed inset-0 w-full h-full pointer-events-none ${className}`} />;
};
