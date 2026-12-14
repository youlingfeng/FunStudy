import React, { useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';
import { getTribulationParamsForStage } from '../data/stageProgress';
import { RETREAT_BOOKS } from '../data/vocab';
import { soundEngine } from '../engines/soundEngine';
import type { SubjectId } from '../types/game';
import { isAppPaused, prefersReducedMotion, subscribeAppPause } from '../utils/renderActivity';

export interface LobbyScenicPortalGridProps {
  selectedSubject: SubjectId;
  activeCurrentStage: number;
  activeTotalStages: number;
  activeClearedStages: number;
  stageProgressPct: number;
  campaignSubtitle: string;
  tribulationPendingStage: number | null;
  canAttemptTribulation: boolean;
  tribulationFailCount: number;
  tribulationCooldownUntil: number | null;
  pendingSubjectWrongCount: number;
  totalWrongCount: number;
  totalRetreatClearedLayers: number;
  totalRetreatCompletedBooks: number;
  localPvpMatches: number;
  onStartCampaign: () => void;
  onStartTribulation: () => void;
  onOpenRetreat: () => void;
  onOpenWrongWords: () => void;
  onOpenOnlinePk: () => void;
  onOpenLocalPvpSetup: () => void;
}

function formatCooldown(ms: number): string {
  const totalSec = Math.ceil(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

/**
 * 首页右侧「无边框透明仙境实景群」入口组件
 * - 彻底摒弃方框/硬边框/厚重卡片外壳，所有入口均以柔边羽化悬浮仙景直接融入大背景天宫云海
 * - 顶层宽景：单人问道闯关（云阶仙山） + 合并渡劫（可渡劫时山巅紫金雷弧游走 + 悬浮闪烁古玉「渡劫令」）
 * - 中层双景：副本闯关（光暗双神守门，点击触发 650ms 3D 双开符文巨门 + 紫金传送阵爆发） + 错词剑冢（古「劍」石碑与锁链剑阵镜湖）
 *   （数学模式下隐藏英语专属副本大门，错词剑冢自动居中宽幅排布）
 * - 底层双景：好友房间约战（云亭飞剑传书） + 同屏双雄论剑（断崖冰火双剑交锋）
 */
export const LobbyScenicPortalGrid: React.FC<LobbyScenicPortalGridProps> = ({
  selectedSubject,
  activeCurrentStage,
  activeTotalStages,
  activeClearedStages,
  stageProgressPct,
  campaignSubtitle,
  tribulationPendingStage,
  canAttemptTribulation,
  tribulationFailCount,
  tribulationCooldownUntil,
  pendingSubjectWrongCount,
  totalWrongCount,
  totalRetreatClearedLayers,
  totalRetreatCompletedBooks,
  localPvpMatches,
  onStartCampaign,
  onStartTribulation,
  onOpenRetreat,
  onOpenWrongWords,
  onOpenOnlinePk,
  onOpenLocalPvpSetup,
}) => {
  const [nowTs, setNowTs] = useState(() => Date.now());
  const [gateOpening, setGateOpening] = useState(false);
  const gateTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (gateTimerRef.current !== null) {
        window.clearTimeout(gateTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!tribulationCooldownUntil || tribulationCooldownUntil <= Date.now()) return;
    let id: number | null = null;
    const sync = () => {
      if (isAppPaused()) {
        if (id !== null) {
          window.clearInterval(id);
          id = null;
        }
        return;
      }
      const now = Date.now();
      setNowTs(now);
      if (now >= tribulationCooldownUntil) {
        if (id !== null) {
          window.clearInterval(id);
          id = null;
        }
        return;
      }
      if (id === null) {
        id = window.setInterval(() => {
          const t = Date.now();
          setNowTs(t);
          if (t >= tribulationCooldownUntil && id !== null) {
            window.clearInterval(id);
            id = null;
          }
        }, 1000);
      }
    };
    const unsub = subscribeAppPause(sync);
    sync();
    return () => {
      unsub();
      if (id !== null) window.clearInterval(id);
    };
  }, [tribulationCooldownUntil]);

  const isEnglish = selectedSubject === 'english';
  const cooldownMs = tribulationCooldownUntil ? Math.max(0, tribulationCooldownUntil - nowTs) : 0;
  const isCooldownActive = cooldownMs > 0;
  const tribulationReady =
    canAttemptTribulation && !isCooldownActive && tribulationPendingStage !== null;
  const nextUnlockStage = tribulationPendingStage
    ? Math.min(activeTotalStages, tribulationPendingStage + 1)
    : null;
  const tribParams = getTribulationParamsForStage(selectedSubject, tribulationPendingStage ?? 1);

  const handleOpenRetreatWithDoors = () => {
    if (gateOpening) return;
    soundEngine.playSlash(true);
    if (prefersReducedMotion()) {
      onOpenRetreat();
      return;
    }
    setGateOpening(true);
    gateTimerRef.current = window.setTimeout(() => {
      gateTimerRef.current = null;
      onOpenRetreat();
      setGateOpening(false);
    }, 660);
  };

  return (
    <div className="relative flex flex-col gap-1.5 sm:gap-2 py-0.5 lg:pr-1 select-none">
      {/* =========================================================================
          TIER 1: HERO WIDE FLOATING DIORAMA — 单人问道闯关 + 合并天劫渡劫
         ========================================================================= */}
      <div
        className="group relative lg:-ml-4 lg:mr-1 anim-scenic-float"
        style={{
          ['--scenic-dur' as string]: '5.8s',
          ['--scenic-delay' as string]: '0s',
        }}
      >
        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            soundEngine.playSlash(false);
            onStartCampaign();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              soundEngine.playSlash(false);
              onStartCampaign();
            }
          }}
          className="relative w-full h-[176px] sm:h-[192px] cursor-pointer focus:outline-none transition-transform duration-500 group-hover:scale-[1.022]"
        >
          {/* Borderless Feathered Celestial Mountain Cloud-Path Diorama */}
          <img
            src="/assets/lobby/scenes/scene_campaign_path.png"
            alt="单人问道闯关仙山"
            decoding="async"
            className="pointer-events-none absolute inset-0 w-full h-full object-contain select-none transition-all duration-500"
            style={{
              filter: isEnglish
                ? 'drop-shadow(0 0 18px rgba(56,189,248,0.28)) drop-shadow(0 10px 20px rgba(2,6,23,0.72))'
                : 'drop-shadow(0 0 18px rgba(251,191,36,0.30)) drop-shadow(0 10px 20px rgba(2,6,23,0.72))',
            }}
          />

          {/* Top-Left Minimal Floating Stage Counter (No heavy card box!) */}
          <div className="pointer-events-none absolute top-2 left-6 sm:left-10 z-20 flex items-center gap-2">
            <span
              className="text-[11px] font-serif-sc font-bold tracking-wider px-2 py-0.5 rounded-full bg-slate-950/50 backdrop-blur-sm text-amber-100"
              style={{ textShadow: '0 1px 6px rgba(0,0,0,0.95)' }}
            >
              第 {activeCurrentStage}/{activeTotalStages} 关 · 已通 {activeClearedStages}
            </span>
          </div>

          {/* Floating Antique Vertical Emerald-Jade「雷劫令」Tablet With Crackling Crimson-Red Lightning! */}
          {tribulationReady ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                soundEngine.playSlash(true);
                onStartTribulation();
              }}
              title={
                nextUnlockStage !== null
                  ? `雷劫令 · 胜出解锁第 ${nextUnlockStage} 关 · ${tribParams.questionCount}题${pendingSubjectWrongCount > 0 ? `(含${pendingSubjectWrongCount}错题)` : ''}`
                  : '点击激活雷劫令踏雷渡劫'
              }
              className="anim-trib-token-pulse absolute -top-2 right-2 sm:right-5 z-30 w-[56px] sm:w-[62px] h-[142px] sm:h-[154px] flex flex-col items-center justify-center cursor-pointer hover:brightness-115 active:scale-95 transition focus:outline-none overflow-visible"
            >
              {/* Soft Pulsing Crimson Thunder Halo Behind Jade Tablet */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-3 rounded-full blur-md opacity-80"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(239,68,68,0.58) 0%, rgba(185,28,28,0.28) 54%, transparent 76%)',
                }}
              />

              {/* Antique Weathered Emerald-Jade Hanging Tablet Sprite (Fig 1 Reference!) */}
              <img
                src="/assets/lobby/scenes/tribulation_token.png"
                alt="雷劫令古玉牌"
                decoding="async"
                className="pointer-events-none absolute inset-0 w-full h-full object-contain select-none"
              />

              {/* Crackling Crimson-Red Lightning Arcs Migrated Directly Onto the Jade「雷劫令」! */}
              <svg
                aria-hidden="true"
                viewBox="0 0 110 210"
                className="pointer-events-none absolute -inset-x-3 -inset-y-2 w-[calc(100%+24px)] h-[calc(100%+16px)] overflow-visible z-20"
              >
                <defs>
                  <filter id="trib-red-bolt-glow" x="-45%" y="-45%" width="190%" height="190%">
                    <feGaussianBlur stdDeviation="3.6" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                {/* Left Rim Crimson-Red Jagged Bolt */}
                <g
                  className="anim-trib-lightning"
                  style={{
                    ['--bolt-dur' as string]: '2.1s',
                    ['--bolt-delay' as string]: '0s',
                  }}
                >
                  <path
                    d="M 46 16 L 26 48 L 42 66 L 18 106 L 38 128 L 22 168 L 44 192"
                    fill="none"
                    stroke="#ef4444"
                    strokeWidth="4.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    filter="url(#trib-red-bolt-glow)"
                  />
                  <path
                    d="M 46 16 L 26 48 L 42 66 L 18 106 L 38 128 L 22 168 L 44 192"
                    fill="none"
                    stroke="#fee2e2"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
                {/* Right Rim Forked Crimson-Red Lightning Arc */}
                <g
                  className="anim-trib-lightning"
                  style={{
                    ['--bolt-dur' as string]: '2.5s',
                    ['--bolt-delay' as string]: '-0.95s',
                  }}
                >
                  <path
                    d="M 64 20 L 86 56 L 68 82 L 94 118 L 72 146 L 88 180 L 62 198"
                    fill="none"
                    stroke="#dc2626"
                    strokeWidth="4.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    filter="url(#trib-red-bolt-glow)"
                  />
                  <path
                    d="M 64 20 L 86 56 L 68 82 L 94 118 L 72 146 L 88 180 L 62 198"
                    fill="none"
                    stroke="#fecaca"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
                {/* Cross-Face Crimson Spark Arc */}
                <g
                  className="anim-trib-lightning"
                  style={{
                    ['--bolt-dur' as string]: '1.8s',
                    ['--bolt-delay' as string]: '-0.45s',
                  }}
                >
                  <path
                    d="M 24 88 L 48 76 L 62 96 L 88 80"
                    fill="none"
                    stroke="#f87171"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    filter="url(#trib-red-bolt-glow)"
                  />
                  <path
                    d="M 24 88 L 48 76 L 62 96 L 88 80"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              </svg>

              {/* Vertical Carved Calligraphy「雷劫令」+ Remaining Attempts */}
              <div className="relative z-10 mt-3 flex flex-col items-center leading-none">
                <span
                  className="font-calligraphy text-[21px] sm:text-[23px] text-amber-50 leading-[1.08] tracking-widest flex flex-col items-center"
                  style={{
                    textShadow:
                      '0 1px 3px rgba(2,24,14,0.98), 0 0 10px rgba(239,68,68,0.95), 0 0 20px rgba(220,38,38,0.85)',
                  }}
                >
                  <span>雷</span>
                  <span>劫</span>
                  <span>令</span>
                </span>
                <span
                  className="mt-1 px-1.5 py-[1px] rounded-full bg-red-950/85 text-[9px] font-mono font-black text-amber-200 leading-tight shadow"
                  style={{ textShadow: '0 1px 2px rgba(0,0,0,0.95)' }}
                >
                  余{Math.max(0, 3 - tribulationFailCount)}/3
                </span>
              </div>
            </button>
          ) : isCooldownActive ? (
            <div
              className="pointer-events-none absolute top-2 right-6 sm:right-9 z-20 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-950/65 backdrop-blur-sm text-rose-200 text-[10px] font-mono font-bold"
              title="天劫连败静修冷却中"
            >
              <Clock className="w-3 h-3 text-rose-300" />
              天劫静修 {formatCooldown(cooldownMs)}
            </div>
          ) : null}

          {/* Bottom Floating Calligraphy Title + Slim Luminous Progress Bar (No Box!) */}
          <div className="pointer-events-none absolute inset-x-8 sm:inset-x-12 bottom-1 z-20 flex flex-col items-center text-center">
            <div
              className="font-calligraphy text-3xl sm:text-[36px] text-white tracking-[0.14em] leading-none transition-transform duration-300 group-hover:scale-105"
              style={{
                textShadow:
                  '0 2px 4px rgba(2,6,23,0.98), 0 0 18px rgba(14,165,233,0.55), 0 0 32px rgba(2,6,23,0.95)',
              }}
            >
              {isEnglish ? '单人问道闯关' : '数学问道闯关'}
            </div>

            {/* Slim Floating Progress Glow Track */}
            <div className="mt-1.5 w-[72%] max-w-[340px] h-1 rounded-full bg-slate-950/65 overflow-hidden shadow-[0_1px_8px_rgba(0,0,0,0.9)]">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${stageProgressPct}%`,
                  backgroundImage: isEnglish
                    ? 'linear-gradient(90deg, #0ea5e9 0%, #67e8f9 55%, #fef08a 100%)'
                    : 'linear-gradient(90deg, #f59e0b 0%, #fde047 65%, #fefce8 100%)',
                  boxShadow: isEnglish
                    ? '0 0 10px rgba(103,232,249,0.9)'
                    : '0 0 10px rgba(253,224,71,0.9)',
                }}
              />
            </div>

            <p
              className="mt-1 text-[11px] text-amber-50/92 max-w-[94%] truncate font-serif-sc"
              style={{ textShadow: '0 1px 6px rgba(0,0,0,0.98), 0 0 12px rgba(0,0,0,0.9)' }}
            >
              {campaignSubtitle}
            </p>
          </div>
        </div>
      </div>

      {/* =========================================================================
          TIER 2: MIDDLE FLOATING DIORAMAS — 副本闯关 (3D Twin Opening Doors) + 错词剑冢
          (Math Mode hides English-only Retreat Gate and centers 错词剑冢 cleanly!)
         ========================================================================= */}
      <div
        className={
          isEnglish
            ? 'grid grid-cols-2 gap-2 sm:gap-3 lg:ml-3'
            : 'flex items-center justify-center lg:ml-2'
        }
      >
        {/* Left (English Only): 副本闯关 — Twin Guardians & 3D Swinging Runic Doors */}
        {isEnglish && (
          <button
            type="button"
            onClick={handleOpenRetreatWithDoors}
            className="group relative w-full h-[146px] sm:h-[160px] cursor-pointer focus:outline-none anim-scenic-float"
            style={{
              ['--scenic-dur' as string]: '5.1s',
              ['--scenic-delay' as string]: '-1.4s',
            }}
            title="点击推开光暗神殿符文巨门，进入高阶副本（四级/六级/考研/雅思/托福）"
          >
            {/* Outer Twin-Guardian Gate Frame (Centered Aspect-Matched Box for Pixel-Perfect Door Alignment!) */}
            <div className="relative mx-auto h-full aspect-[540/340] max-w-full transition-transform duration-500 group-hover:scale-[1.035]">
              {/* Base Open Portal + Twin Silver & Shadow Guardians */}
              <img
                src="/assets/lobby/scenes/scene_retreat_gate_frame.png"
                alt="副本闯关光暗神殿"
                decoding="async"
                className="pointer-events-none absolute inset-0 w-full h-full object-contain select-none"
                style={{
                  filter: gateOpening
                    ? 'brightness(1.18) drop-shadow(0 0 24px rgba(192,132,252,0.85))'
                    : 'drop-shadow(0 8px 18px rgba(2,6,23,0.78))',
                }}
              />

              {/* Blazing Portal Outward Flare Burst When Doors Swing Open! */}
              {gateOpening && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[34%] top-[6%] w-[32%] h-[76%] rounded-full blur-md anim-gate-flare z-10"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(253,224,71,0.82) 34%, rgba(168,85,247,0.68) 65%, transparent 100%)',
                  }}
                />
              )}

              {/* Pixel-Exact 3D Swinging Twin Runic Door Leaves (Aligned to C# Doorway 37.2%..62.8%, 1.8%..85.5%) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute flex overflow-visible z-20"
                style={{
                  left: '37.2%',
                  width: '25.6%',
                  top: '1.8%',
                  height: '83.7%',
                  perspective: '720px',
                }}
              >
                <img
                  src="/assets/lobby/scenes/door_left.png"
                  alt=""
                  decoding="async"
                  className={`w-1/2 h-full object-fill select-none scenic-door-leaf-left ${
                    gateOpening ? 'scenic-door-open-left' : ''
                  }`}
                />
                <img
                  src="/assets/lobby/scenes/door_right.png"
                  alt=""
                  decoding="async"
                  className={`w-1/2 h-full object-fill select-none scenic-door-leaf-right ${
                    gateOpening ? 'scenic-door-open-right' : ''
                  }`}
                />
              </div>
            </div>

            {/* Floating Calligraphy Label & Subtle Progress Caption */}
            <div className="pointer-events-none absolute inset-x-2 bottom-0.5 z-30 flex flex-col items-center text-center">
              <div
                className="font-calligraphy text-2xl sm:text-[28px] text-white tracking-[0.12em] leading-none transition-transform duration-300 group-hover:scale-105"
                style={{
                  textShadow:
                    '0 2px 4px rgba(2,6,23,0.98), 0 0 16px rgba(192,132,252,0.65), 0 0 28px rgba(2,6,23,0.95)',
                }}
              >
                副本闯关
              </div>
              <span
                className="mt-0.5 text-[10px] font-mono text-purple-100/90"
                style={{ textShadow: '0 1px 6px rgba(0,0,0,0.98)' }}
              >
                已通 {totalRetreatClearedLayers} 层 · {totalRetreatCompletedBooks}/
                {RETREAT_BOOKS.length} 卷
              </span>
            </div>
          </button>
        )}

        {/* Right (or Wide Centered in Math Mode): 错词剑冢 — Golden '劍' Stele + Chained Greatswords Mirror Lake */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playSlash(true);
            onOpenWrongWords();
          }}
          className={`group relative h-[146px] sm:h-[160px] cursor-pointer focus:outline-none anim-scenic-float ${
            isEnglish ? 'w-full' : 'w-full max-w-[330px]'
          }`}
          style={{
            ['--scenic-dur' as string]: '5.5s',
            ['--scenic-delay' as string]: '-2.6s',
          }}
          title="进入错词剑冢，斩杀心魔错题"
        >
          <div className="relative mx-auto h-full aspect-[540/340] max-w-full transition-transform duration-500 group-hover:scale-[1.035]">
            <img
              src="/assets/lobby/scenes/scene_wrong_tomb.png"
              alt="错词剑冢"
              decoding="async"
              className="pointer-events-none absolute inset-0 w-full h-full object-contain select-none"
              style={{
                filter:
                  'drop-shadow(0 0 16px rgba(251,191,36,0.24)) drop-shadow(0 8px 18px rgba(2,6,23,0.80))',
              }}
            />

            {/* Floating Crimson Wax-Seal Count Badge When Wrong Words Exist */}
            {totalWrongCount > 0 && (
              <span
                className="pointer-events-none absolute top-2 right-5 z-20 px-2 py-0.5 rounded-full bg-gradient-to-r from-rose-700/92 to-red-800/92 text-amber-100 text-[10px] font-mono font-black shadow-[0_0_14px_rgba(225,29,72,0.72)]"
              >
                待斩 {totalWrongCount} 题
              </span>
            )}
          </div>

          <div className="pointer-events-none absolute inset-x-2 bottom-0.5 z-30 flex flex-col items-center text-center">
            <div
              className="font-calligraphy text-2xl sm:text-[28px] text-amber-50 tracking-[0.12em] leading-none transition-transform duration-300 group-hover:scale-105"
              style={{
                textShadow:
                  '0 2px 4px rgba(2,6,23,0.98), 0 0 16px rgba(251,191,36,0.62), 0 0 28px rgba(2,6,23,0.95)',
              }}
            >
              错词剑冢
            </div>
            <span
              className="mt-0.5 text-[10px] font-serif-sc text-amber-100/88"
              style={{ textShadow: '0 1px 6px rgba(0,0,0,0.98)' }}
            >
              {totalWrongCount > 0 ? '剑斩心魔 · 三胜归宗' : '心境澄明 · 暂无残魔'}
            </span>
          </div>
        </button>
      </div>

      {/* =========================================================================
          TIER 3: BOTTOM FLOATING DIORAMAS — 好友房间约战 + 同屏双雄论剑
         ========================================================================= */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:-ml-1">
        {/* Bottom-Left: 好友房间约战 — Twilight Cloud Pavilion + Orbiting Flying Letter-Swords */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playSlash(true);
            onOpenOnlinePk();
          }}
          className="group relative w-full h-[134px] sm:h-[148px] cursor-pointer focus:outline-none anim-scenic-float"
          style={{
            ['--scenic-dur' as string]: '4.9s',
            ['--scenic-delay' as string]: '-0.8s',
          }}
          title="好友建房或随机匹配联机对战"
        >
          <div className="relative mx-auto h-full aspect-[500/300] max-w-full transition-transform duration-500 group-hover:scale-[1.035]">
            <img
              src="/assets/lobby/scenes/scene_friend_pavilion.png"
              alt="好友房间约战"
              decoding="async"
              className="pointer-events-none absolute inset-0 w-full h-full object-contain select-none"
              style={{
                filter:
                  'drop-shadow(0 0 14px rgba(251,146,60,0.28)) drop-shadow(0 8px 18px rgba(2,6,23,0.78))',
              }}
            />
          </div>

          <div className="pointer-events-none absolute inset-x-2 bottom-0.5 z-30 flex flex-col items-center text-center">
            <div
              className="font-calligraphy text-2xl sm:text-[26px] text-white tracking-[0.12em] leading-none transition-transform duration-300 group-hover:scale-105"
              style={{
                textShadow:
                  '0 2px 4px rgba(2,6,23,0.98), 0 0 16px rgba(251,146,60,0.65), 0 0 28px rgba(2,6,23,0.95)',
              }}
            >
              好友房间约战
            </div>
            <span
              className="mt-0.5 text-[10px] font-serif-sc text-amber-100/88"
              style={{ textShadow: '0 1px 6px rgba(0,0,0,0.98)' }}
            >
              {isEnglish ? '飞剑传书 · 联机 PK' : '邀友建房 · 速算论道'}
            </span>
          </div>
        </button>

        {/* Bottom-Right: 同屏双雄论剑 — Thunder Cliff + Crossed Ice & Flame Immortal Swords */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playSlash(true);
            onOpenLocalPvpSetup();
          }}
          className="group relative w-full h-[134px] sm:h-[148px] cursor-pointer focus:outline-none anim-scenic-float"
          style={{
            ['--scenic-dur' as string]: '5.3s',
            ['--scenic-delay' as string]: '-3.1s',
          }}
          title="同屏双人极速对抗（左 ASDF vs 右 JKL;）"
        >
          <div className="relative mx-auto h-full aspect-[500/300] max-w-full transition-transform duration-500 group-hover:scale-[1.035]">
            <img
              src="/assets/lobby/scenes/scene_local_duel.png"
              alt="同屏双雄论剑"
              decoding="async"
              className="pointer-events-none absolute inset-0 w-full h-full object-contain select-none"
              style={{
                filter:
                  'drop-shadow(0 0 16px rgba(168,85,247,0.34)) drop-shadow(0 8px 18px rgba(2,6,23,0.78))',
              }}
            />
          </div>

          <div className="pointer-events-none absolute inset-x-2 bottom-0.5 z-30 flex flex-col items-center text-center">
            <div
              className="font-calligraphy text-2xl sm:text-[26px] text-white tracking-[0.12em] leading-none transition-transform duration-300 group-hover:scale-105"
              style={{
                textShadow:
                  '0 2px 4px rgba(2,6,23,0.98), 0 0 16px rgba(192,132,252,0.72), 0 0 28px rgba(2,6,23,0.95)',
              }}
            >
              同屏双雄论剑
            </div>
            <span
              className="mt-0.5 text-[10px] font-mono text-fuchsia-100/90"
              style={{ textShadow: '0 1px 6px rgba(0,0,0,0.98)' }}
            >
              ASDF vs JKL; · 已战 {localPvpMatches} 局
            </span>
          </div>
        </button>
      </div>
    </div>
  );
};
