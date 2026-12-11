import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { BattleVfxCanvas, type BattleVfxHandle, type BattleSide } from '../components/BattleVfxCanvas';
import { DomainShaderCanvas } from '../components/DomainShaderCanvas';
import { TribulationStrikeOverlay } from '../components/TribulationStrikeOverlay';
import { TribulationAscensionCanvas } from '../components/TribulationAscensionCanvas';
import { GachaCinematicCanvas, type GachaVisualPhase } from '../components/GachaCinematicCanvas';
import { SKINS } from '../data/skins';
import { CHARACTERS } from '../data/characters';
import { DOMAINS } from '../data/domains';
import type { DomainVfxKind } from '../data/domains';
import type { ElementType, ItemRarity } from '../types/game';

type Scene = 'battle' | 'sky' | 'ascension' | 'gacha' | 'domain';
type Tone = 'info' | 'ok' | 'warn';

interface LogEntry {
  id: number;
  time: string;
  title: string;
  lines: string[];
  tone: Tone;
}

const SCENES: { id: Scene; label: string; sub: string }[] = [
  { id: 'battle', label: '战斗攻击', sub: 'BattleVfxCanvas · 4 个触发接口' },
  { id: 'sky', label: '渡劫天空', sub: 'DomainShaderCanvas + StrikeOverlay' },
  { id: 'ascension', label: '渡劫飞升', sub: 'TribulationAscensionCanvas' },
  { id: 'gacha', label: '抽卡演出', sub: 'GachaCinematicCanvas' },
  { id: 'domain', label: '领域着色器', sub: 'DomainShaderCanvas · 6 元素' },
];

/** 与 BattleVfxCanvas.tsx 的 ELEMENT_TO_ULT_CODE 保持一致 */
const ULT_CODE: Record<ElementType, number> = {
  sword: 0, flame: 1, thunder: 2, wind: 3, nature: 4, chaos: 5, ice: 6, ink: 3,
};
const ELEMENT_LABEL: Record<ElementType, string> = {
  sword: '剑', flame: '火', thunder: '雷', ice: '冰', ink: '墨', wind: '风', nature: '木', chaos: '混沌',
};
const ELEMENTS = Object.keys(ULT_CODE) as ElementType[];
const ULT_BRANCH: Record<number, string> = {
  0: '万剑归宗 · 剑雨',
  1: '红莲焚天诀 · 火莲',
  2: '九霄神雷引 · 落雷',
  3: '山河画卷斩 / 水墨风云兜底',
  4: '九转花语阵 · 花阵',
  5: '苍龙裂地斩 · 混沌',
  6: '太阴月华诀 · 月华',
};

const GACHA_PHASES: GachaVisualPhase[] = ['idle', 'vortex', 'wave', 'shatter', 'burst', 'backdrop'];
const RARITIES: ItemRarity[] = ['凡品', '玄品', '地品', '天品', '仙品', '神品'];
const DOMAIN_KINDS = DOMAINS.map((d) => ({ kind: d.vfxKind, name: d.name, label: d.elementLabel }));
const HERO_IMAGES = SKINS.filter((s) => s.imageUrl).map((s) => ({ url: s.imageUrl, name: s.name }));

const BTN =
  'px-3 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ' +
  'bg-slate-800/80 border-slate-700 text-slate-200 hover:border-cyan-400/60 hover:text-white';
const BTN_ON =
  'px-3 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ' +
  'bg-cyan-500/20 border-cyan-400/70 text-cyan-100';

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/50 p-3">
      <div className="text-[11px] font-bold tracking-wider text-amber-200/90 mb-2">{title}</div>
      {children}
    </div>
  );
}

export const VfxLab = () => {
  const battleRef = useRef<BattleVfxHandle>(null);
  const logBoxRef = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<Scene>('battle');
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const [side, setSide] = useState<BattleSide>('left');
  const [combo, setCombo] = useState(1);
  const [isCrit, setIsCrit] = useState(false);
  const [element, setElement] = useState<ElementType>('sword');
  const [autoPlay, setAutoPlay] = useState(false);
  const [autoKind, setAutoKind] = useState<'sword' | 'execute' | 'boss' | 'ultimate'>('sword');

  const [strikeIntensity, setStrikeIntensity] = useState(0);
  const [targetX, setTargetX] = useState(0.22);
  const [strikeActive, setStrikeActive] = useState(false);
  const [strikeKey, setStrikeKey] = useState(0);

  const [ascensionKey, setAscensionKey] = useState(0);
  const [fastForward, setFastForward] = useState(false);
  const [heroUrl, setHeroUrl] = useState(HERO_IMAGES[0]?.url ?? '/assets/hero_lin_t1.webp');

  const [phase, setPhase] = useState<GachaVisualPhase>('idle');
  const [rarity, setRarity] = useState<ItemRarity>('神品');
  const [domainKind, setDomainKind] = useState<DomainVfxKind>('bagua');

  const pushLog = useCallback((title: string, lines: string[], tone: Tone = 'info') => {
    setLogs((prev) =>
      [
        {
          id: Date.now() + Math.random(),
          time: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
          title,
          lines,
          tone,
        },
        ...prev,
      ].slice(0, 40)
    );
  }, []);

  useEffect(() => {
    logBoxRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [logs.length]);

  useEffect(() => {
    if (!autoPlay || scene !== 'battle') return;
    const fire = () => {
      const h = battleRef.current;
      if (!h) return;
      if (autoKind === 'sword') h.triggerSwordAttack(side, { combo, isCrit });
      else if (autoKind === 'execute') h.triggerSpellExecute(side);
      else if (autoKind === 'boss') h.triggerBossAttack(side, isCrit);
      else h.triggerUltimate(side, element);
    };
    fire();
    const id = window.setInterval(fire, 1200);
    return () => window.clearInterval(id);
  }, [autoPlay, autoKind, scene, side, combo, isCrit, element]);

  const switchScene = (next: Scene) => {
    setStrikeActive(false);
    setAutoPlay(false);
    setScene(next);
    const s = SCENES.find((x) => x.id === next);
    pushLog(`切换场景 · ${s?.label}`, [`挂载组件：${s?.sub}`, '同一时刻只保留一个 WebGL 上下文，避免 context 争用'], 'info');
  };

  const fireSword = () => {
    battleRef.current?.triggerSwordAttack(side, { combo, isCrit });
    const count = combo >= 5 ? 3 : combo >= 3 ? 2 : 1;
    const dur = count === 3 ? 760 : count === 2 ? 700 : 620;
    pushLog('普攻 · 五彩琉璃飞剑', [
      `triggerSwordAttack(side='${side}', combo=${combo}, isCrit=${isCrit})`,
      `→ program='strike', kind=0, count=${count}, isCrit=${isCrit ? 1 : 0}, durationMs=${dur}`,
      `连击分档：1~2 连单剑 / 3~4 连双剑 / 5+ 连三剑（当前 ${count} 剑）`,
    ]);
  };

  const fireExecute = () => {
    battleRef.current?.triggerSpellExecute(side);
    pushLog('拼写 / 心算斩杀', [
      `triggerSpellExecute(side='${side}')`,
      "→ program='strike', kind=1, count=1, isCrit=1, durationMs=840",
      '高空斜贯巨型炽金琉璃重剑，与普攻共用 strike 着色器但 scale=1.55',
    ]);
  };

  const fireBoss = () => {
    battleRef.current?.triggerBossAttack(side, isCrit);
    pushLog('BOSS / 心魔妖焰', [
      `triggerBossAttack(side='${side}', isCrit=${isCrit})`,
      "→ program='strike', kind=2, durationMs=640",
      'renderBossFlame() 黑紫暗红魔煞，与人物剑气完全不同的绘制分支',
    ]);
  };

  const fireUltimate = (el: ElementType, charName?: string) => {
    battleRef.current?.triggerUltimate(side, el);
    const code = ULT_CODE[el];
    const char = CHARACTERS.find((c) => c.ultimate.vfxType === el);
    pushLog(
      `绝学 · ${charName ?? char?.ultimate.name ?? ELEMENT_LABEL[el]}`,
      [
        `triggerUltimate(side='${side}', element='${el}')`,
        `→ ELEMENT_TO_ULT_CODE['${el}'] = ${code} → program='ult', kind=${code}, durationMs=1180`,
        `命中分支：${ULT_BRANCH[code] ?? '未知'}`,
        el === 'ink' ? "⚠ 'ink' 无专属分支，兜底映射到 3（水墨风云，与 wind 同支）" : '',
        `绑定来源：character.ultimate.vfxType（角色绝学定义），不是 skin.palette.vfxType`,
      ].filter(Boolean),
      'ok'
    );
  };

  const fireStrike = () => {
    setStrikeActive(false);
    window.setTimeout(() => {
      setStrikeKey((k) => k + 1);
      setStrikeActive(true);
      pushLog('渡劫答错 · 赤金天雷', [
        `TribulationStrikeOverlay key=${strikeKey + 1}, targetX=${targetX.toFixed(2)}, durationMs=1350`,
        '时间轴：0.00-0.09 先导撕裂 / 0.09-0.28 主击爆闪 / 0.28-0.46 二次回击 / 余烬',
        '游戏里对应：渡劫模式答错一道题，targetX=0.22 落在 P1 身上',
      ]);
      window.setTimeout(() => setStrikeActive(false), 1400);
    }, 20);
  };

  const replayAscension = () => {
    setAscensionKey((k) => k + 1);
    pushLog('渡劫成功 · 神石开裂 + 法天象地', [
      `TribulationAscensionCanvas key=${ascensionKey + 1}, fastForward=${fastForward}`,
      `heroImageUrl=${heroUrl}`,
      '时间轴：0-0.95s 神石蓄力 / 0.75-2.05s 岩脉+Voronoi 裂纹膨胀、360° 金光 / 1.05s+ 法天象地巨像多波次浮现',
      'fastForward=true 直接跳到巨像清晰态（游戏里对应"跳过/查看详情"）',
    ]);
  };

  const activeScene = SCENES.find((s) => s.id === scene)!;

  return (
    <div className="min-h-screen bg-[#080b14] text-slate-100">
      <style>{`
        .lab-grid { display: grid; grid-template-columns: 1fr; gap: 1rem; }
        @media (min-width: 1280px) { .lab-grid { grid-template-columns: 360px minmax(0, 1fr); } }
        .lab-aside { max-height: none; }
        @media (min-width: 1280px) { .lab-aside { max-height: calc(100vh - 90px); overflow-y: auto; } }
        .lab-stage { position: relative; width: 100%; aspect-ratio: 16 / 9; }
      `}</style>
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#080b14]/95 backdrop-blur px-6 py-3 flex flex-wrap items-baseline gap-3">
        <h1 className="font-serif-sc text-lg font-bold text-amber-100 tracking-wider">动效验证台</h1>
        <span className="text-xs text-slate-400">
          按当前 WebGL 引擎重建 · 逐项触发并记录「传了什么 → 命中哪条分支」
        </span>
        <span className="ml-auto text-[11px] rounded-full border border-emerald-400/40 bg-emerald-500/10 px-2.5 py-1 text-emerald-200">
          引擎已换：BattleVfxCanvas（纯 WebGL）
        </span>
      </header>

      <main className="lab-grid p-4 max-w-[1700px] mx-auto">
        {/* ---------- 左：控制台 ---------- */}
        <aside className="lab-aside space-y-3 pr-1">
          <Panel title="场景（一次只挂一个 WebGL 组件）">
            <div className="grid grid-cols-2 gap-2">
              {SCENES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => switchScene(s.id)}
                  className={scene === s.id ? BTN_ON : BTN}
                >
                  <div>{s.label}</div>
                  <div className="text-[10px] opacity-60 mt-0.5 font-normal truncate">{s.sub.split(' · ')[0]}</div>
                </button>
              ))}
            </div>
          </Panel>

          {scene === 'battle' && (
            <>
              <Panel title="公共参数">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs text-slate-400 w-16 shrink-0">出手方</span>
                  {(['left', 'right'] as BattleSide[]).map((s) => (
                    <button key={s} onClick={() => setSide(s)} className={side === s ? BTN_ON : BTN}>
                      {s === 'left' ? '左 P1' : '右 P2'}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-400 mb-2">
                  <span className="w-16 shrink-0">连击 combo</span>
                  <input
                    type="range" min={1} max={6} value={combo}
                    onChange={(e) => setCombo(Number(e.target.value))}
                    className="flex-1 accent-cyan-400"
                  />
                  <span className="w-6 text-right text-cyan-200 font-mono">{combo}</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer">
                  <input type="checkbox" checked={isCrit} onChange={(e) => setIsCrit(e.target.checked)} className="accent-amber-400" />
                  isCrit（会心爆闪）
                </label>
              </Panel>

              <Panel title="攻击特效 · 4 个触发接口">
                <div className="grid grid-cols-1 gap-2">
                  <button onClick={fireSword} className={BTN}>普攻 · 琉璃飞剑（随连击 1/2/3 剑）</button>
                  <button onClick={fireExecute} className={BTN}>拼写斩杀 · 炽金巨剑</button>
                  <button onClick={fireBoss} className={BTN}>BOSS / 心魔 · 妖焰魔煞</button>
                  <button onClick={() => fireUltimate(element)} className={BTN}>绝学 · 按当前元素触发</button>
                </div>
                <div className="mt-3 text-[10px] text-slate-500 leading-relaxed">
                  绝学现在按 <code className="text-cyan-300">character.ultimate.vfxType</code> 分派，
                  不再读皮肤 palette —— 换皮肤不会再把「万剑归宗」播成落雷。
                </div>
                <div className="mt-3 pt-2 border-t border-white/10">
                  <label className="flex items-center gap-2 text-[11px] text-slate-400 mb-2 cursor-pointer">
                    <input type="checkbox" checked={autoPlay} onChange={(e) => setAutoPlay(e.target.checked)} className="accent-cyan-400" />
                    连播演示（每 1.2s 自动重放，方便观察瞬时特效）
                  </label>
                  <div className="flex flex-wrap gap-1">
                    {([
                      ['sword', '普攻'], ['execute', '斩杀'], ['boss', '妖焰'], ['ultimate', '绝学'],
                    ] as const).map(([k, label]) => (
                      <button key={k} onClick={() => setAutoKind(k)}
                        className={`px-2 py-1 rounded text-[10px] border cursor-pointer ${
                          autoKind === k ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100' : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}>{label}</button>
                    ))}
                  </div>
                </div>
              </Panel>

              <Panel title="绝学矩阵 · 按角色触发（验证绑定对象）">
                <div className="grid grid-cols-1 gap-1.5">
                  {CHARACTERS.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => { setElement(c.ultimate.vfxType); fireUltimate(c.ultimate.vfxType, c.ultimate.name); }}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-800/60 border border-slate-700/70 hover:border-amber-400/60 cursor-pointer text-xs"
                    >
                      <span className="text-slate-200">{c.name} · {c.ultimate.name}</span>
                      <span className="text-[10px] font-mono text-amber-200 shrink-0 ml-2">
                        {c.ultimate.vfxType} → {ULT_CODE[c.ultimate.vfxType]}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {ELEMENTS.map((el) => (
                    <button
                      key={el}
                      onClick={() => { setElement(el); fireUltimate(el); }}
                      className={`px-2 py-1 rounded text-[10px] border cursor-pointer ${
                        element === el
                          ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      {el}
                    </button>
                  ))}
                </div>
              </Panel>
            </>
          )}

          {scene === 'sky' && (
            <>
              <Panel title="渡劫高空 · 雷云漩涡">
                <label className="flex items-center gap-2 text-xs text-slate-400 mb-2">
                  <span className="w-20 shrink-0">strikeIntensity</span>
                  <input type="range" min={0} max={1} step={0.05} value={strikeIntensity}
                    onChange={(e) => setStrikeIntensity(Number(e.target.value))} className="flex-1 accent-amber-400" />
                  <span className="w-8 text-right font-mono text-amber-200">{strikeIntensity.toFixed(2)}</span>
                </label>
                <div className="text-[10px] text-slate-500 leading-relaxed mb-3">
                  kind="thunder" + variant="tribulation_sky"。0 = 深蓝劫云漩涡；1 = 答错瞬间转赤金灼亮。
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-400 mb-3">
                  <span className="w-20 shrink-0">落点 targetX</span>
                  <input type="range" min={0} max={1} step={0.02} value={targetX}
                    onChange={(e) => setTargetX(Number(e.target.value))} className="flex-1 accent-red-400" />
                  <span className="w-8 text-right font-mono text-red-200">{targetX.toFixed(2)}</span>
                </label>
                <button onClick={fireStrike} className={BTN + ' w-full'}>触发答错天雷（1350ms 一次性演出）</button>
              </Panel>
              <Panel title="天空层说明">
                <div className="text-[11px] text-slate-400 leading-relaxed space-y-1">
                  <p>旧版 2D 画的两个虚线圆 + 八芒星已删除，现在是 THUNDER_SHADER 的 skyMode 分支。</p>
                  <p>答错天雷由独立的 TribulationStrikeOverlay 叠加，靠 key 重挂重播。</p>
                </div>
              </Panel>
            </>
          )}

          {scene === 'ascension' && (
            <>
              <Panel title="渡劫成功 · 神石开裂 + 法天象地">
                <label className="block text-xs text-slate-400 mb-2">
                  <span className="block mb-1">人物立绘（法天象地巨像源图）</span>
                  <select value={heroUrl} onChange={(e) => setHeroUrl(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-2 text-xs text-slate-200">
                    {HERO_IMAGES.map((h) => <option key={h.url} value={h.url}>{h.name}</option>)}
                  </select>
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-400 mb-3 cursor-pointer">
                  <input type="checkbox" checked={fastForward} onChange={(e) => setFastForward(e.target.checked)} className="accent-amber-400" />
                  fastForward（直接跳到巨像清晰态）
                </label>
                <button onClick={replayAscension} className={BTN + ' w-full'}>重播完整演出</button>
              </Panel>
              <Panel title="演出时间轴">
                <div className="text-[11px] text-slate-400 leading-relaxed space-y-1 font-mono">
                  <p>0.00-0.95s　神石悬浮 · 符文蓄力</p>
                  <p>0.75-2.05s　Voronoi 裂纹膨胀 · 360° 金光</p>
                  <p>1.05s+　　　法天象地多波次浮現（先模糊后清晰）</p>
                </div>
              </Panel>
            </>
          )}

          {scene === 'gacha' && (
            <Panel title="抽卡演出 · 阶段与稀有度">
              <div className="text-[11px] text-slate-400 mb-2">阶段 phase</div>
              <div className="grid grid-cols-3 gap-1.5 mb-3">
                {GACHA_PHASES.map((p) => (
                  <button key={p} onClick={() => setPhase(p)} className={phase === p ? BTN_ON : BTN}>{p}</button>
                ))}
              </div>
              <div className="text-[11px] text-slate-400 mb-2">稀有度 rarity（驱动配色与神话级碎裂）</div>
              <div className="grid grid-cols-3 gap-1.5">
                {RARITIES.map((r) => (
                  <button key={r} onClick={() => setRarity(r)} className={rarity === r ? BTN_ON : BTN}>{r}</button>
                ))}
              </div>
              <div className="mt-3 text-[10px] text-slate-500 leading-relaxed">
                切换参数会重挂组件（key = phase + rarity），确保着色器从该阶段起点开始播。
              </div>
            </Panel>
          )}

          {scene === 'domain' && (
            <Panel title="仙道领域 · 6 个 GLSL 着色器">
              <div className="grid grid-cols-2 gap-2">
                {DOMAIN_KINDS.map((d) => (
                  <button key={d.kind} onClick={() => setDomainKind(d.kind)} className={domainKind === d.kind ? BTN_ON : BTN}>
                    <div>{d.name}</div>
                    <div className="text-[10px] opacity-60 font-mono mt-0.5">{d.kind}</div>
                  </button>
                ))}
              </div>
              <div className="mt-3 text-[10px] text-slate-500 leading-relaxed">
                这些是常驻背景着色器，不与战斗特效叠加；皮肤/法宝/灵宠/坐骑均无属性加成。
              </div>
            </Panel>
          )}

          <details className="rounded-xl border border-white/10 bg-slate-900/50 p-3">
            <summary className="text-[11px] font-bold tracking-wider text-amber-200/90 cursor-pointer">
              本次引擎变更核对（点开）
            </summary>
            <div className="mt-2 text-[11px] leading-relaxed space-y-1.5 text-slate-400">
              <p className="text-emerald-300">新增</p>
              <p>· BattleVfxCanvas（928 行，4 个触发接口，纯 WebGL 有机特效）</p>
              <p>· TribulationAscensionCanvas / TribulationStrikeOverlay / GachaCinematicCanvas</p>
              <p>· DomainShaderCanvas 增加 variant='tribulation_sky' 与 strikeIntensity</p>
              <p className="text-rose-300 pt-1">删除（冗余动效）</p>
              <p>· src/engines/vfxCanvas.ts（旧 2D 引擎 1122 行）整份移除</p>
              <p>· index.css 里 hero-attack / ult / hit / defeat 等 CSS 关键帧全删</p>
              <p>· ModularHeroAvatar.tsx、data/avatarModels.ts 移除</p>
              <p>· 随之消失：10 种 2D 弹道、triggerPetAssist、spawnHealAura、setTribulationStorm、2D 法阵与分叉闪电</p>
              <p className="text-cyan-300 pt-1">旧问题状态</p>
              <p>· 「绝学绑错对象」已修：三个战斗组件统一传 character.ultimate.vfxType</p>
              <p>· 「三份复制」已收敛：三个组件共用同一个 BattleVfxCanvas 组件</p>
            </div>
          </details>
        </aside>

        {/* ---------- 右：舞台 + 日志 ---------- */}
        <section className="space-y-3 min-w-0">
          <div className="lab-stage overflow-hidden rounded-2xl border border-white/10 bg-[#05070d]">
            <div className="absolute inset-0" style={{ background: 'radial-gradient(70% 60% at 50% 35%, rgba(56,189,248,.06), transparent 70%)' }} />

            {scene === 'battle' && (
              <div className="absolute inset-0">
                <BattleVfxCanvas ref={battleRef} className="w-full h-full" />
              </div>
            )}

            {scene === 'sky' && (
              <>
                <div className="absolute inset-0">
                  <DomainShaderCanvas kind="thunder" variant="tribulation_sky" strikeIntensity={strikeIntensity} className="w-full h-full" />
                </div>
                {strikeActive && (
                  <div className="absolute inset-0">
                    <TribulationStrikeOverlay key={strikeKey} targetX={targetX} durationMs={1350} className="w-full h-full" />
                  </div>
                )}
              </>
            )}

            {scene === 'ascension' && (
              <div className="absolute inset-0">
                <TribulationAscensionCanvas
                  key={`${ascensionKey}-${heroUrl}-${fastForward}`}
                  heroImageUrl={heroUrl}
                  fastForward={fastForward}
                  className="absolute inset-0 h-full w-full"
                />
              </div>
            )}

            {scene === 'gacha' && (
              <div className="absolute inset-0" style={{ transform: 'translateZ(0)' }}>
                <GachaCinematicCanvas key={`${phase}-${rarity}`} phase={phase} rarity={rarity} className="w-full h-full" />
              </div>
            )}

            {scene === 'domain' && (
              <div className="absolute inset-0">
                <DomainShaderCanvas kind={domainKind} className="w-full h-full" />
              </div>
            )}

            <div className="absolute top-3 left-4 z-10 px-3 py-1 rounded-full bg-slate-950/75 border border-white/10 text-[11px] text-slate-200 backdrop-blur">
              {activeScene.label} · {activeScene.sub}
            </div>

            {scene === 'battle' && (
              <>
                <div className="absolute bottom-4 left-6 z-10 text-[11px] text-cyan-200/80">◀ P1 · {side === 'left' ? '出手' : '受击'}</div>
                <div className="absolute bottom-4 right-6 z-10 text-[11px] text-amber-200/80">{side === 'right' ? '出手' : '受击'} · P2 ▶</div>
              </>
            )}

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 text-[10px] text-slate-500 whitespace-nowrap">
              特效生命期 620–1350ms · 请在浏览器内直接观看；自动化截图常抓不到瞬时 WebGL 帧
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-900/50">
            <div className="flex items-center justify-between px-4 py-2 border-b border-white/10">
              <span className="text-[11px] font-bold tracking-wider text-amber-200/90">触发日志 · 参数 → 引擎分支</span>
              <button onClick={() => setLogs([])} className="text-[11px] text-slate-500 hover:text-slate-200 cursor-pointer">清空</button>
            </div>
            <div ref={logBoxRef} className="max-h-[290px] overflow-y-auto p-3 space-y-2">
              {logs.length === 0 && (
                <div className="text-xs text-slate-500 py-6 text-center">
                  还没有触发记录。切到「战斗攻击」点一个按钮开始。
                </div>
              )}
              {logs.map((l) => (
                <div key={l.id} className={`rounded-lg border px-3 py-2 ${
                  l.tone === 'ok' ? 'border-emerald-400/25 bg-emerald-500/5' :
                  l.tone === 'warn' ? 'border-amber-400/30 bg-amber-500/5' :
                  'border-white/10 bg-slate-950/40'
                }`}>
                  <div className="flex items-baseline gap-2">
                    <span className="text-[10px] font-mono text-slate-500">{l.time}</span>
                    <span className={`text-xs font-bold ${
                      l.tone === 'ok' ? 'text-emerald-200' : l.tone === 'warn' ? 'text-amber-200' : 'text-cyan-200'
                    }`}>{l.title}</span>
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {l.lines.map((line, i) => (
                      <div key={i} className="text-[11px] font-mono text-slate-400 leading-relaxed break-all">{line}</div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
