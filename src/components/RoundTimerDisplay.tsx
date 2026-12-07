import React, { useEffect, useRef } from 'react';

interface RoundTimerDisplayProps {
  /** True while actively counting down (e.g. phase === 'answering' && Boolean(question)) */
  active: boolean;
  /** Total round duration in milliseconds */
  durationMs: number;
  /** Changes on every new round/question to reset the countdown cleanly */
  roundKey: string | number;
  /** Highlight text & bar crimson when <= 3s remain */
  highlightLow?: boolean;
}

/**
 * Isolated zero-re-render round countdown display.
 * Updates DOM text & progress bar width directly via refs so parent battle arenas
 * (2,500+ lines) never re-render 20 times/second while waiting for an answer.
 */
export const RoundTimerDisplay: React.FC<RoundTimerDisplayProps> = React.memo(
  ({ active, durationMs, roundKey, highlightLow = true }) => {
    const textRef = useRef<HTMLDivElement | null>(null);
    const barRef = useRef<HTMLDivElement | null>(null);
    const startRef = useRef<number>(Date.now());

    useEffect(() => {
      const textEl = textRef.current;
      const barEl = barRef.current;
      const applyVisual = (remainMs: number, isAnswering: boolean) => {
        const ratio = Math.max(0, Math.min(1, remainMs / Math.max(1, durationMs)));
        if (textEl) {
          textEl.textContent = `${(remainMs / 1000).toFixed(1)}s`;
          const isLow = highlightLow && isAnswering && remainMs <= 3000;
          textEl.className = `text-2xl font-mono font-black tracking-tight ${
            isLow ? 'text-rose-400 animate-pulse' : 'text-cyan-200'
          }`;
        }
        if (barEl) {
          barEl.style.width = `${ratio * 100}%`;
          const isBarLow = highlightLow && ratio < 0.3;
          barEl.className = `h-full transition-[width] duration-75 linear ${
            isBarLow ? 'bg-rose-500' : 'bg-gradient-to-r from-cyan-400 to-amber-300'
          }`;
        }
      };

      if (!active) {
        applyVisual(durationMs, false);
        return;
      }

      startRef.current = Date.now();
      applyVisual(durationMs, true);

      const id = window.setInterval(() => {
        const remain = Math.max(0, durationMs - (Date.now() - startRef.current));
        applyVisual(remain, true);
        if (remain <= 0) {
          window.clearInterval(id);
        }
      }, 100);

      return () => window.clearInterval(id);
    }, [active, durationMs, roundKey, highlightLow]);

    return (
      <>
        <div
          ref={textRef}
          className="text-2xl font-mono font-black tracking-tight text-cyan-200"
        >
          {(durationMs / 1000).toFixed(1)}s
        </div>
        <div className="w-24 h-1.5 rounded-full bg-slate-800 overflow-hidden mt-0.5">
          <div
            ref={barRef}
            className="h-full transition-[width] duration-75 linear bg-gradient-to-r from-cyan-400 to-amber-300"
            style={{ width: '100%' }}
          />
        </div>
      </>
    );
  }
);
