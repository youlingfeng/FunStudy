import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getRealmByIndex, REALM_STAGES } from '../data/realms';

interface RealmConduitBarProps {
  realmIndex: number;
}

/**
 * 透明玻璃灵脉管道境界条：
 * - 较粗的 3D 透明玻璃管道贯通所有大/小境界
 * - 管道内金光模拟液态灵气流淌（流光渐变 + 流动波纹气泡 + 前端涌动光晕）
 * - 大境界采用原版精致胶囊按钮图标，小境界采用灵珠圆圈，间距宽松舒适
 * - 智能边界滚动：当境界推进接近右侧边界时，自动平滑隐藏前方境界、滑出后续境界，同时支持手动左右查看
 */
export const RealmConduitBar: React.FC<RealmConduitBarProps> = React.memo(({ realmIndex }) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Array<HTMLDivElement | null>>([]);

  const [pipeBounds, setPipeBounds] = useState({ left: 28, right: 28, fillWidth: 0 });
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const clampedIdx = Math.max(0, Math.min(REALM_STAGES.length - 1, realmIndex));
  const currentRealm = getRealmByIndex(clampedIdx);

  const updateScrollHints = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    setCanScrollLeft(vp.scrollLeft > 8);
    setCanScrollRight(vp.scrollLeft + vp.clientWidth < vp.scrollWidth - 8);
  }, []);

  const measureAndFocus = useCallback(
    (smooth: boolean) => {
      const track = trackRef.current;
      const vp = viewportRef.current;
      const firstEl = nodeRefs.current[0];
      const lastEl = nodeRefs.current[REALM_STAGES.length - 1];
      const curEl = nodeRefs.current[clampedIdx];
      if (!track || !firstEl || !lastEl || !curEl) return;

      const firstCenter = firstEl.offsetLeft + firstEl.offsetWidth / 2;
      const lastCenter = lastEl.offsetLeft + lastEl.offsetWidth / 2;
      const curCenter = curEl.offsetLeft + curEl.offsetWidth / 2;
      const trackWidth = track.scrollWidth;

      // Liquid gold fills right up to the exact pixel center of the current stage (with a tiny living glow when at stage 0)
      const fillPx = Math.max(clampedIdx === 0 ? 14 : 0, curCenter - firstCenter);
      setPipeBounds({
        left: firstCenter,
        right: Math.max(12, trackWidth - lastCenter),
        fillWidth: fillPx,
      });

      // Boundary-aware auto-sliding window:
      // Keep earlier realms visible until current stage nears the right boundary (~68% of viewport),
      // then slide forward so passed realms tuck away on the left and upcoming realms emerge on the right!
      if (vp) {
        const vpW = vp.clientWidth;
        const maxScroll = Math.max(0, vp.scrollWidth - vpW);
        let desiredScroll = 0;
        if (curCenter > vpW * 0.65) {
          // Place current stage around 32% from the left so upcoming realms have ~68% open view ahead!
          desiredScroll = Math.min(maxScroll, Math.max(0, curCenter - vpW * 0.32));
        }
        vp.scrollTo({ left: desiredScroll, behavior: smooth ? 'smooth' : 'auto' });
        window.setTimeout(updateScrollHints, smooth ? 380 : 30);
      }
    },
    [clampedIdx, updateScrollHints]
  );

  useLayoutEffect(() => {
    measureAndFocus(false);
  }, [measureAndFocus]);

  useEffect(() => {
    const onResize = () => measureAndFocus(false);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [measureAndFocus]);

  // Smoothly pan whenever realmIndex advances
  const prevIdxRef = useRef(clampedIdx);
  useEffect(() => {
    if (prevIdxRef.current !== clampedIdx) {
      prevIdxRef.current = clampedIdx;
      measureAndFocus(true);
    }
  }, [clampedIdx, measureAndFocus]);

  const scrollByStep = (dir: -1 | 1) => {
    const vp = viewportRef.current;
    if (!vp) return;
    vp.scrollBy({ left: dir * Math.max(260, vp.clientWidth * 0.55), behavior: 'smooth' });
  };

  return (
    <div className="relative flex items-center gap-1.5">
      {/* Left Peek Arrow (visible only when earlier realms are hidden off the left edge) */}
      <button
        type="button"
        onClick={() => scrollByStep(-1)}
        aria-label="查看前方境界"
        className={`shrink-0 w-7 h-7 rounded-full border flex items-center justify-center transition ${
          canScrollLeft
            ? 'bg-slate-900/90 hover:bg-slate-800 border-amber-400/50 text-amber-300 cursor-pointer shadow-[0_0_10px_rgba(251,191,36,0.2)]'
            : 'bg-slate-950/40 border-slate-800/60 text-slate-700 cursor-default opacity-45'
        }`}
        disabled={!canScrollLeft}
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {/* Sliding Clipping Viewport with subtle glass edge fade when more realms exist off-screen */}
      <div className="relative flex-1 min-w-0 overflow-hidden">
        {canScrollLeft && (
          <div className="pointer-events-none absolute inset-y-0 left-0 w-10 z-30 bg-gradient-to-r from-[#060913]/95 via-[#060913]/55 to-transparent" />
        )}
        {canScrollRight && (
          <div className="pointer-events-none absolute inset-y-0 right-0 w-12 z-30 bg-gradient-to-l from-[#060913]/95 via-[#060913]/55 to-transparent" />
        )}

        <div
          ref={viewportRef}
          onScroll={updateScrollHints}
          className="overflow-x-auto no-scrollbar py-2"
        >
          <div
            ref={trackRef}
            className="relative inline-flex items-center gap-7 sm:gap-9 px-3 min-w-max"
          >
            {/* ===== 3D TRANSPARENT GLASS CONDUIT PIPE (透明灵脉管道) ===== */}
            <div
              className="absolute top-1/2 -translate-y-1/2 h-3.5 rounded-full bg-slate-900/80 border border-cyan-100/25 shadow-[inset_0_3px_6px_rgba(0,0,0,0.88),inset_0_-1px_3px_rgba(255,255,255,0.2)] overflow-hidden pointer-events-none z-0"
              style={{
                left: `${pipeBounds.left}px`,
                right: `${pipeBounds.right}px`,
              }}
            >
              {/* Flowing Liquid Gold Spirit Qi Column (液态金光流淌填充) */}
              <div
                className="relative h-full rounded-full overflow-hidden transition-[width] duration-700 ease-out"
                style={{
                  width: `${pipeBounds.fillWidth}px`,
                  boxShadow: '0 0 14px rgba(251, 191, 36, 0.85), inset 0 -2px 4px rgba(180, 83, 9, 0.7)',
                }}
              >
                {/* Layer 1: Molten Liquid Gold Shimmering Stream */}
                <div
                  className="absolute inset-0"
                  style={{
                    backgroundImage:
                      'linear-gradient(90deg, #b45309 0%, #f59e0b 18%, #fef08a 38%, #fbbf24 56%, #fde047 76%, #d97706 92%, #b45309 100%)',
                  }}
                />

                {/* Layer 2: Seamless Stripe-Free Molten Gold Light Surge (无栅格纯流金光涌) */}
                <div
                  className="absolute inset-y-0 left-0 w-[200%] anim-liquid-wave opacity-80"
                  style={{
                    backgroundImage:
                      'linear-gradient(90deg, rgba(255,251,235,0) 0%, rgba(254,240,138,0.42) 7%, rgba(255,255,255,0.86) 12.5%, rgba(253,224,71,0.40) 18%, rgba(255,251,235,0) 25%, rgba(254,240,138,0.42) 32%, rgba(255,255,255,0.86) 37.5%, rgba(253,224,71,0.40) 43%, rgba(255,251,235,0) 50%, rgba(254,240,138,0.42) 57%, rgba(255,255,255,0.86) 62.5%, rgba(253,224,71,0.40) 68%, rgba(255,251,235,0) 75%, rgba(254,240,138,0.42) 82%, rgba(255,255,255,0.86) 87.5%, rgba(253,224,71,0.40) 93%, rgba(255,251,235,0) 100%)',
                  }}
                />

                {/* Layer 3: Upper Liquid Specular Gloss */}
                <div className="absolute inset-x-0 top-[1px] h-[4px] bg-gradient-to-b from-white/70 to-transparent rounded-full" />

                {/* Layer 4: Surging Golden Meniscus Tip Glow */}
                <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-yellow-100 blur-[2px] anim-liquid-tip" />
              </div>

              {/* Glass Tube Top Specular Reflection (runs across full transparent conduit!) */}
              <div className="absolute inset-x-1 top-[1px] h-[3px] rounded-full bg-gradient-to-b from-white/30 to-transparent pointer-events-none" />
              {/* Subtle Bottom Inner Glass Rim */}
              <div className="absolute inset-x-1 bottom-[1px] h-[2px] rounded-full bg-gradient-to-t from-cyan-200/15 to-transparent pointer-events-none" />
            </div>

            {/* ===== NODES: ORIGINAL MAJOR REALM PILL BUTTONS + SUB-REALM CIRCLES ===== */}
            {REALM_STAGES.map((stage, idx) => {
              const isMajorStart = stage.subIndex === 1;
              const isReached = idx <= clampedIdx;
              const isCurrent = idx === clampedIdx;
              const isCurrentMajor = stage.majorIndex === currentRealm.majorIndex;

              return (
                <div
                  key={stage.index}
                  ref={(el) => {
                    nodeRefs.current[idx] = el;
                  }}
                  title={`${stage.fullName} · ${stage.title}（${stage.majorName}共 ${stage.subCount} 重）`}
                  className="relative z-10 flex items-center justify-center shrink-0"
                >
                  {isMajorStart ? (
                    /* Original Pill Button Badge for Major Realm (大境界按钮图标) */
                    <div
                      className={`px-3 py-1 rounded-full text-xs font-serif-sc font-bold border transition-all duration-300 whitespace-nowrap select-none ${
                        isCurrentMajor
                          ? 'bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 text-slate-950 border-yellow-100/90 shadow-[0_0_18px_rgba(251,191,36,0.75)] scale-105'
                          : isReached
                            ? 'bg-gradient-to-r from-amber-500/30 to-yellow-500/20 border-amber-400/75 text-amber-200 shadow-[0_0_10px_rgba(251,191,36,0.3)] backdrop-blur-sm'
                            : 'bg-slate-900/95 border-slate-700/90 text-slate-400 hover:border-slate-500'
                      }`}
                    >
                      {stage.majorName}
                      <span className="ml-1 text-[10px] opacity-80">
                        {isCurrentMajor
                          ? `${currentRealm.subIndex}/${stage.subCount}重`
                          : `${stage.subCount}重`}
                      </span>
                    </div>
                  ) : (
                    /* Sub-Realm Circular Ring / Orb (小境界圆圈) */
                    <div
                      className={`relative rounded-full transition-all duration-300 flex items-center justify-center ${
                        isCurrent
                          ? 'w-5 h-5 bg-gradient-to-br from-yellow-100 via-amber-300 to-amber-500 border-2 border-yellow-50 ring-4 ring-amber-400/40 shadow-[0_0_16px_rgba(253,224,71,1)] scale-110'
                          : isReached
                            ? 'w-4 h-4 bg-gradient-to-br from-yellow-200 via-amber-400 to-amber-600 border-2 border-yellow-100/90 shadow-[0_0_10px_rgba(251,191,36,0.9)]'
                            : 'w-4 h-4 bg-slate-950/95 border-2 border-slate-500/80 shadow-[inset_0_1px_3px_rgba(0,0,0,0.9)]'
                      }`}
                    >
                      {!isReached && (
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-700/80" />
                      )}
                      {isCurrent && (
                        <span className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_6px_#ffffff] animate-ping" />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Peek Arrow (visible whenever higher realms lie beyond the right boundary) */}
      <button
        type="button"
        onClick={() => scrollByStep(1)}
        aria-label="查看后方境界"
        className={`shrink-0 w-7 h-7 rounded-full border flex items-center justify-center transition ${
          canScrollRight
            ? 'bg-slate-900/90 hover:bg-slate-800 border-amber-400/50 text-amber-300 cursor-pointer shadow-[0_0_10px_rgba(251,191,36,0.2)]'
            : 'bg-slate-950/40 border-slate-800/60 text-slate-700 cursor-default opacity-45'
        }`}
        disabled={!canScrollRight}
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
});
