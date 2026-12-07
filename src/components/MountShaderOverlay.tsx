import React, { useEffect, useRef, useState } from 'react';
import {
  isBackdropActive,
  prefersReducedMotion,
  subscribeBackdropActivity,
} from '../utils/renderActivity';

export type MountVfxKind = 'dragon_gold' | 'phoenix_flame';

interface MountShaderOverlayProps {
  imageUrl: string;
  alt: string;
  vfxKind: MountVfxKind;
  className?: string;
  style?: React.CSSProperties;
}

const VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision mediump float;
varying vec2 v_uv;

uniform float u_time;
uniform float u_kind; // 0.0 = dragon_gold, 1.0 = phoenix_flame
uniform sampler2D u_tex;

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
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = p * 2.06 + vec2(2.3, 6.7);
    a *= 0.5;
  }
  return v;
}

float wrapDist(float a, float b) {
  float d = abs(a - b);
  return min(d, 1.0 - d);
}

void main() {
  // Flip Y for image texture sampling
  vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
  vec4 base = texture2D(u_tex, uv);

  if (u_kind < 0.5) {
    // ===== 1. 神龙：金光沿龙身由头至尾缓慢游走全身 =====
    if (base.a < 0.02) {
      gl_FragColor = vec4(0.0);
      return;
    }

    float t = u_time;
    // Sinuous meridian coordinate following the dragon's S-curved body (right head -> left tail)
    float bodyCoord = (1.0 - uv.x) + sin(uv.y * 5.2 + uv.x * 3.0) * 0.08;
    // Primary slow golden wave (~4.5s per full body glide)
    float headPos1 = fract(t * 0.22);
    float d1 = wrapDist(fract(bodyCoord * 0.92), headPos1);
    float goldWave1 = exp(-pow(d1 * 5.2, 2.0));

    // Gentle secondary counter-harmonic pulse for continuous living radiance
    float headPos2 = fract(t * 0.22 + 0.52);
    float d2 = wrapDist(fract(bodyCoord * 0.92), headPos2);
    float goldWave2 = exp(-pow(d2 * 6.5, 2.0)) * 0.45;

    float wave = clamp(goldWave1 + goldWave2, 0.0, 1.25);

    // Subtle internal dragon-scale meridian veins lit up as the golden wave glides through
    float n1 = fbm(uv * vec2(8.5, 6.0) + vec2(t * 0.35, -t * 0.18));
    float vein = pow(max(1.0 - abs(n1 * 2.0 - 1.0), 0.0), 2.1);

    // Weight glow slightly stronger on golden bright scales & dragon core
    float lum = dot(base.rgb, vec3(0.299, 0.587, 0.114));
    float scaleBoost = smoothstep(0.18, 0.82, lum);

    vec3 warmGold = vec3(1.0, 0.84, 0.30);
    vec3 coreWhiteGold = vec3(1.0, 0.97, 0.80);
    vec3 goldLight = mix(warmGold, coreWhiteGold, clamp(vein * 0.75 + scaleBoost * 0.35, 0.0, 1.0));

    // Soft additive internal golden glow strictly inside the dragon's body
    float glowAmt = wave * (0.34 + 0.48 * vein + 0.24 * scaleBoost);
    vec3 finalRgb = base.rgb + goldLight * glowAmt * 0.72;
    // Preserve crisp details without blowing out to flat white
    finalRgb = min(finalRgb, vec3(1.0));

    gl_FragColor = vec4(finalRgb, base.a);
  } else {
    // ===== 2. 凤凰：炽烈赤金火焰沿羽翼与尾羽流动 =====
    float t = u_time;

    // Flowing curl-warped fire streams sweeping backward from head/breast along wings & tail
    vec2 flowP = vec2(uv.x * 5.2 - t * 1.45, uv.y * 4.4 + t * 0.68);
    float warp = fbm(flowP * 0.85 + vec2(0.0, t * 0.4));
    float f = fbm(flowP + vec2(warp * 1.65, -warp * 1.2));
    float flameTongue = pow(max(1.0 - abs(f * 2.0 - 1.0), 0.0), 1.85);

    // Secondary faster ember shimmer dancing along feather tips
    float sparkN = fbm(vec2(uv.x * 11.0 - t * 2.4, uv.y * 9.0 + t * 1.1));
    float ember = smoothstep(0.66, 0.92, sparkN);

    // Check nearby alpha slightly offset forward/down so wispy flames trail softly off feather edges
    float aTail1 = texture2D(u_tex, clamp(uv + vec2(0.022, 0.014), 0.002, 0.998)).a;
    float aTail2 = texture2D(u_tex, clamp(uv + vec2(0.044, 0.026), 0.002, 0.998)).a;
    float aUp = texture2D(u_tex, clamp(uv + vec2(0.0, 0.024), 0.002, 0.998)).a;
    float haloSource = max(max(aTail1, aTail2 * 0.75), aUp * 0.85);

    // Soft edge fade to never clip harshly at canvas boundary
    float borderFade = smoothstep(0.0, 0.05, v_uv.x) * smoothstep(1.0, 0.95, v_uv.x)
                     * smoothstep(0.0, 0.05, v_uv.y) * smoothstep(1.0, 0.95, v_uv.y);

    vec3 flameRed = vec3(1.0, 0.24, 0.05);
    vec3 flameOrange = vec3(1.0, 0.58, 0.10);
    vec3 flameGold = vec3(1.0, 0.92, 0.48);
    vec3 fireCol = mix(flameRed, flameOrange, clamp(f * 1.25, 0.0, 1.0));
    fireCol = mix(fireCol, flameGold, clamp(flameTongue * 0.75 + ember * 0.6, 0.0, 1.0));

    // Inside the phoenix body: vivid flowing fire shimmering across feathers
    float lum = dot(base.rgb, vec3(0.299, 0.587, 0.114));
    float bodyFireAmt = (0.24 + 0.58 * flameTongue + 0.32 * ember) * (0.55 + 0.55 * lum);
    vec3 litBody = min(base.rgb + fireCol * bodyFireAmt * 0.58, vec3(1.0));

    // Outside feather edges: soft trailing fire wisps licking off wings & tail
    float outerMask = clamp(haloSource - base.a * 0.85, 0.0, 1.0) * borderFade;
    float outerFlame = outerMask * smoothstep(0.22, 0.82, flameTongue * 0.85 + f * 0.45) * 0.72;

    float finalAlpha = clamp(base.a + outerFlame, 0.0, 1.0);
    if (finalAlpha < 0.01) {
      gl_FragColor = vec4(0.0);
      return;
    }
    vec3 finalRgb = mix(fireCol, litBody, smoothstep(0.05, 0.45, base.a));
    gl_FragColor = vec4(finalRgb, finalAlpha);
  }
}
`;

export const MountShaderOverlay: React.FC<MountShaderOverlayProps> = React.memo(
  ({ imageUrl, alt, vfxKind, className = '', style }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [webglReady, setWebglReady] = useState(false);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas || prefersReducedMotion()) {
        setWebglReady(false);
        return;
      }

      const gl = canvas.getContext('webgl', {
        alpha: true,
        antialias: false,
        premultipliedAlpha: false,
        powerPreference: 'low-power',
      });
      if (!gl) {
        setWebglReady(false);
        return;
      }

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

      const uTime = gl.getUniformLocation(program, 'u_time');
      const uKind = gl.getUniformLocation(program, 'u_kind');
      const uTex = gl.getUniformLocation(program, 'u_tex');

      const tex = gl.createTexture();
      if (!tex) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      let destroyed = false;
      let texReady = false;
      let rafId = 0;
      let lastDraw = 0;
      let elapsedSec = 0;
      let lastTick = 0;
      const frameInterval = 1000 / 24; // Smooth 24 FPS cap for cool fan operation

      const drawFrame = (sec: number) => {
        if (destroyed || !texReady) return;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(program);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(uTex, 0);
        gl.uniform1f(uTime, sec);
        gl.uniform1f(uKind, vfxKind === 'dragon_gold' ? 0.0 : 1.0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      };

      const loop = (now: number) => {
        if (destroyed || !isBackdropActive()) {
          rafId = 0;
          lastTick = 0;
          return;
        }
        if (lastTick === 0) lastTick = now;
        const dt = Math.min(0.1, (now - lastTick) / 1000);
        lastTick = now;
        elapsedSec += dt;

        if (now - lastDraw >= frameInterval) {
          lastDraw = now;
          drawFrame(elapsedSec);
        }
        rafId = window.requestAnimationFrame(loop);
      };

      const startLoop = () => {
        if (destroyed || !texReady || rafId !== 0 || !isBackdropActive()) return;
        lastTick = 0;
        rafId = window.requestAnimationFrame(loop);
      };

      const unsub = subscribeBackdropActivity(() => {
        if (isBackdropActive()) {
          startLoop();
        } else if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      });

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (destroyed) return;
        const maxW = 512;
        const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
        canvas.width = Math.max(2, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(2, Math.round(img.naturalHeight * scale));

        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        texReady = true;
        setWebglReady(true);
        drawFrame(elapsedSec);
        startLoop();
      };
      img.src = imageUrl;

      return () => {
        destroyed = true;
        unsub();
        if (rafId) window.cancelAnimationFrame(rafId);
        gl.deleteTexture(tex);
        gl.deleteBuffer(buf);
        gl.deleteProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      };
    }, [imageUrl, vfxKind]);

    return (
      <div className={`relative inline-flex items-center justify-center ${className}`} style={style}>
        {/* Keep native img for layout sizing + seamless fallback until WebGL texture uploads */}
        <img
          src={imageUrl}
          alt={alt}
          decoding="async"
          className={`w-full h-full object-contain select-none ${webglReady ? 'opacity-0' : 'opacity-100'}`}
        />
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={`absolute inset-0 w-full h-full object-contain pointer-events-none select-none transition-opacity duration-200 ${
            webglReady ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>
    );
  }
);

MountShaderOverlay.displayName = 'MountShaderOverlay';
