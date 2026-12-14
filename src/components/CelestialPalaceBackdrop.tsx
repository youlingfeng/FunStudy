import React, { useEffect, useRef } from 'react';
import {
  isBackdropActive,
  prefersReducedMotion,
  subscribeBackdropActivity,
} from '../utils/renderActivity';

interface CelestialPalaceBackdropProps {
  /** Slightly dims the left-center cloud abyss when WebGL domain or Wardrobe focus is active */
  dimForShowcase?: boolean;
  /** Optional accent color from the currently equipped/previewed Immortal Domain */
  domainGlow?: string | null;
}

const CRANES = [
  { id: 'c1', top: '13%', scale: 0.84, alpha: 0.88, dur: '31s', delay: '-6s', blur: '' },
  { id: 'c2', top: '24%', scale: 0.56, alpha: 0.66, dur: '42s', delay: '-22s', blur: 'blur-[0.4px]' },
  { id: 'c3', top: '64%', scale: 0.98, alpha: 0.82, dur: '27s', delay: '-15s', blur: '' },
];

const MOTES = [
  { left: '14%', bottom: '18%', size: 4, dur: '7.2s', delay: '0s', gold: true },
  { left: '26%', bottom: '12%', size: 3, dur: '8.6s', delay: '-2.1s', gold: false },
  { left: '38%', bottom: '22%', size: 5, dur: '6.8s', delay: '-4.2s', gold: true },
  { left: '52%', bottom: '16%', size: 3, dur: '9.4s', delay: '-1.5s', gold: false },
  { left: '66%', bottom: '26%', size: 4, dur: '7.8s', delay: '-5.4s', gold: true },
  { left: '78%', bottom: '20%', size: 4, dur: '8.2s', delay: '-3.0s', gold: true },
  { left: '88%', bottom: '34%', size: 3, dur: '7.0s', delay: '-6.1s', gold: false },
];

/**
 * Full-bleed 2.5D Celestial Palace Backdrop (青黛暮金仙阙)
 * - Smooth damped mouse 3D depth parallax (direct DOM CSS-var updates via rAF — 0 React re-renders)
 * - Drifting cloud sea, gliding red-crowned immortal cranes, warm gold aura motes
 * - Strictly honors renderActivity.ts power-saving (zero rAF when blurred/idle/occluded)
 */
export const CelestialPalaceBackdrop: React.FC<CelestialPalaceBackdropProps> = React.memo(
  ({ dimForShowcase = false, domainGlow = null }) => {
    const rootRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      const el = rootRef.current;
      if (!el || typeof window === 'undefined' || prefersReducedMotion()) return;

      let targetX = 0;
      let targetY = 0;
      let currentX = 0;
      let currentY = 0;
      let rafId: number | null = null;
      let active = isBackdropActive();

      const stopLoop = () => {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      };

      const step = () => {
        rafId = null;
        if (!active) return;

        const dx = targetX - currentX;
        const dy = targetY - currentY;
        currentX += dx * 0.085;
        currentY += dy * 0.085;

        el.style.setProperty('--px', currentX.toFixed(4));
        el.style.setProperty('--py', currentY.toFixed(4));

        if (Math.abs(dx) > 0.0015 || Math.abs(dy) > 0.0015) {
          rafId = window.requestAnimationFrame(step);
        }
      };

      const kickLoop = () => {
        if (!active || rafId !== null) return;
        rafId = window.requestAnimationFrame(step);
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!active) return;
        const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
        const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
        targetX = Math.max(-1, Math.min(1, nx));
        targetY = Math.max(-1, Math.min(1, ny));
        kickLoop();
      };

      const onPointerLeave = () => {
        targetX = 0;
        targetY = 0;
        kickLoop();
      };

      const syncActivity = () => {
        active = isBackdropActive() && !prefersReducedMotion();
        if (!active) {
          stopLoop();
        } else {
          kickLoop();
        }
      };

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerleave', onPointerLeave, { passive: true });
      const unsub = subscribeBackdropActivity(syncActivity);

      return () => {
        stopLoop();
        unsub();
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerleave', onPointerLeave);
      };
    }, []);

    return (
      <div
        ref={rootRef}
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#08131f]"
        style={{ ['--px' as string]: '0', ['--py' as string]: '0' }}
      >
        {/* Layer 1: Far 2.5D Celestial Palace Panorama (subtle inverse parallax) */}
        <div
          className="absolute -inset-6 bg-cover bg-center will-change-transform"
          style={{
            backgroundImage: `url('/assets/lobby/palace_dusk_bg.jpg')`,
            transform:
              'translate3d(calc(var(--px, 0) * -14px), calc(var(--py, 0) * -9px), 0) scale(1.06)',
          }}
        />

        {/* Layer 2: Warm Golden Halo Rim-Light behind Right-Top Celestial Pavilion */}
        <div
          className="absolute -top-24 right-[8%] w-[520px] h-[520px] rounded-full opacity-45 blur-3xl will-change-transform"
          style={{
            background:
              'radial-gradient(circle, rgba(253,224,71,0.38) 0%, rgba(245,158,11,0.16) 42%, transparent 72%)',
            transform:
              'translate3d(calc(var(--px, 0) * -20px), calc(var(--py, 0) * -12px), 0)',
          }}
        />

        {/* Layer 3: Drifting Silky Mist & Cloud Veil (Mid Parallax) */}
        <div
          className="absolute inset-0 will-change-transform"
          style={{
            transform:
              'translate3d(calc(var(--px, 0) * -22px), calc(var(--py, 0) * -13px), 0)',
          }}
        >
          <div
            className="absolute -inset-x-16 bottom-[-10%] h-[44%] anim-lobby-cloud-a opacity-60"
            style={{
              background:
                'radial-gradient(ellipse 48% 58% at 22% 72%, rgba(165,243,252,0.18) 0%, transparent 70%), radial-gradient(ellipse 52% 60% at 78% 82%, rgba(253,230,138,0.16) 0%, transparent 72%)',
              filter: 'blur(26px)',
            }}
          />
          <div
            className="absolute -inset-x-16 top-[18%] h-[36%] anim-lobby-cloud-b opacity-40"
            style={{
              background:
                'radial-gradient(ellipse 40% 55% at 62% 45%, rgba(186,230,253,0.16) 0%, transparent 70%), radial-gradient(ellipse 35% 50% at 18% 55%, rgba(56,189,248,0.12) 0%, transparent 70%)',
              filter: 'blur(30px)',
            }}
          />
        </div>

        {/* Layer 4: Gliding Immortal Red-Crowned Cranes (2.5D depth parallax) */}
        <div
          className="absolute inset-0 overflow-hidden will-change-transform"
          style={{
            transform:
              'translate3d(calc(var(--px, 0) * -28px), calc(var(--py, 0) * -16px), 0)',
          }}
        >
          {CRANES.map((c) => (
            <img
              key={c.id}
              src="/assets/lobby/immortal_crane.png"
              alt=""
              aria-hidden="true"
              decoding="async"
              className={`absolute left-0 w-24 sm:w-32 h-auto select-none anim-lobby-crane ${c.blur}`}
              style={{
                top: c.top,
                filter: 'drop-shadow(0 6px 14px rgba(15,23,42,0.38))',
                ['--crane-scale' as string]: String(c.scale),
                ['--crane-alpha' as string]: String(c.alpha),
                ['--crane-dur' as string]: c.dur,
                ['--crane-delay' as string]: c.delay,
              }}
            />
          ))}
        </div>

        {/* Layer 5: Floating Spirit Qi Golden Motes (Foreground Parallax) */}
        <div
          className="absolute inset-0 overflow-hidden will-change-transform"
          style={{
            transform:
              'translate3d(calc(var(--px, 0) * -36px), calc(var(--py, 0) * -20px), 0)',
          }}
        >
          {MOTES.map((m, idx) => (
            <span
              key={idx}
              className="absolute rounded-full anim-lobby-mote"
              style={{
                left: m.left,
                bottom: m.bottom,
                width: `${m.size}px`,
                height: `${m.size}px`,
                backgroundColor: m.gold ? '#fde68a' : '#bae6fd',
                boxShadow: m.gold
                  ? '0 0 12px rgba(251,191,36,0.9)'
                  : '0 0 10px rgba(56,189,248,0.85)',
                ['--mote-dur' as string]: m.dur,
                ['--mote-delay' as string]: m.delay,
              }}
            />
          ))}
        </div>

        {/* Layer 6: Atmospheric Contrast Vignette + Left-Center Hero & WebGL Domain Backing Veil */}
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{
            background: dimForShowcase
              ? 'radial-gradient(ellipse 46% 62% at 34% 54%, rgba(6,16,30,0.62) 0%, rgba(7,15,28,0.34) 55%, rgba(4,9,18,0.72) 100%)'
              : 'radial-gradient(ellipse 44% 60% at 35% 55%, rgba(6,16,30,0.44) 0%, rgba(7,15,28,0.18) 54%, rgba(4,9,18,0.62) 100%)',
          }}
        />

        {/* Subtle Domain Ambient Tint behind Hero */}
        {domainGlow && (
          <div
            className="absolute inset-0 transition-all duration-700"
            style={{
              background: `radial-gradient(circle 34% at 35% 56%, ${domainGlow} 0%, transparent 72%)`,
            }}
          />
        )}

        {/* Top & Bottom Edge Scrims for Crisp HUD Readability */}
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#060d18]/78 via-[#060d18]/32 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#050b15]/85 via-[#050b15]/38 to-transparent" />
      </div>
    );
  }
);
