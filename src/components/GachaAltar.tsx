import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Coins,
  Crown,
  Dices,
  FastForward,
  History,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { DOMAINS, getDomainById, type DomainDef } from '../data/domains';
import { PETS } from '../data/pets';
import { RARITY_ORDER, RARITY_STYLE_MAP, SKINS } from '../data/skins';
import { MYTHIC_ARTIFACTS, SPIRIT_WEAPONS } from '../data/weapons';
import { apiClient, type CloudProfilePayload } from '../engines/apiClient';
import { soundEngine } from '../engines/soundEngine';
import { useGameStore } from '../store/useGameStore';
import type {
  GachaDrawItemResult,
  GachaDrawResponse,
  GachaInfoResponse,
  ItemRarity,
} from '../types/game';
import { DomainShaderCanvas } from './DomainShaderCanvas';
import { GachaCinematicCanvas, type GachaVisualPhase } from './GachaCinematicCanvas';
import { isAppPaused, subscribeAppPause } from '../utils/renderActivity';

interface GachaAltarProps {
  onBack: () => void;
  onOpenAuth: () => void;
}

type FlowStage = 'idle' | 'vortex' | 'wave' | 'shatter' | 'burst' | 'splash' | 'summary';

const RARITY_RANK: Record<ItemRarity, number> = {
  凡品: 1,
  玄品: 2,
  地品: 3,
  天品: 4,
  仙品: 5,
  神品: 6,
};

const RARITY_THEME: Record<
  ItemRarity,
  {
    accent: string;
    secondary: string;
    stripGrad: string;
    slashBg: string;
    glow: string;
    soundTier: 'low' | 'heaven' | 'immortal' | 'mythic';
    sealBg: string;
  }
> = {
  凡品: {
    accent: '#94a3b8',
    secondary: '#e2e8f0',
    stripGrad: 'from-slate-400/35 via-slate-900/90 to-slate-950',
    slashBg: 'from-slate-300/60 via-sky-300/35 to-transparent',
    glow: '0 0 22px rgba(148,163,184,0.45)',
    soundTier: 'low',
    sealBg: 'from-slate-500 to-slate-700 text-white',
  },
  玄品: {
    accent: '#34d399',
    secondary: '#a7f3d0',
    stripGrad: 'from-emerald-400/35 via-slate-900/90 to-slate-950',
    slashBg: 'from-emerald-300/70 via-teal-400/35 to-transparent',
    glow: '0 0 26px rgba(52,211,153,0.52)',
    soundTier: 'low',
    sealBg: 'from-emerald-500 to-teal-700 text-white',
  },
  地品: {
    accent: '#38bdf8',
    secondary: '#bae6fd',
    stripGrad: 'from-sky-400/40 via-slate-900/90 to-slate-950',
    slashBg: 'from-sky-300/75 via-cyan-400/40 to-transparent',
    glow: '0 0 28px rgba(56,189,248,0.58)',
    soundTier: 'low',
    sealBg: 'from-sky-500 to-blue-700 text-white',
  },
  天品: {
    accent: '#c084fc',
    secondary: '#f0abfc',
    stripGrad: 'from-purple-500/55 via-fuchsia-950/75 to-slate-950',
    slashBg: 'from-fuchsia-300/85 via-purple-500/55 to-transparent',
    glow: '0 0 36px rgba(192,132,252,0.82)',
    soundTier: 'heaven',
    sealBg: 'from-purple-500 via-fuchsia-500 to-indigo-600 text-white',
  },
  仙品: {
    accent: '#fbbf24',
    secondary: '#fef08a',
    stripGrad: 'from-amber-400/65 via-amber-950/75 to-slate-950',
    slashBg: 'from-yellow-200/90 via-amber-400/60 to-transparent',
    glow: '0 0 44px rgba(251,191,36,0.9)',
    soundTier: 'immortal',
    sealBg: 'from-amber-300 via-yellow-400 to-orange-500 text-slate-950',
  },
  神品: {
    accent: '#fb7185',
    secondary: '#fde047',
    stripGrad: 'from-rose-500/75 via-amber-500/40 to-slate-950',
    slashBg: 'from-yellow-200/95 via-rose-500/75 to-transparent',
    glow: '0 0 54px rgba(251,113,133,0.95), 0 0 30px rgba(253,224,71,0.82)',
    soundTier: 'mythic',
    sealBg: 'from-rose-500 via-amber-400 to-yellow-300 text-slate-950',
  },
};

interface ShowcaseExhibit {
  id: string;
  name: string;
  subtitle: string;
  tag: string;
  rarity: ItemRarity;
  itemType: 'skin' | 'weapon' | 'artifact' | 'pet' | 'domain';
  img: string;
}

function shuffleList<T>(list: T[]): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickRandomDomain(excludeId?: string | null): DomainDef {
  const pool = DOMAINS.length > 0 ? DOMAINS : [];
  if (pool.length <= 1) return pool[0];
  const candidates = excludeId ? pool.filter((d) => d.id !== excludeId) : pool;
  const source = candidates.length > 0 ? candidates : pool;
  return source[Math.floor(Math.random() * source.length)];
}

/**
 * Dynamic fallback exhibit pool built directly from frontend data modules
 * so any future skins/mounts/artifacts/pets/domains auto-enroll with zero manual editing!
 */
function buildLocalHighRarityExhibits(): ShowcaseExhibit[] {
  const out: ShowcaseExhibit[] = [];
  for (const s of SKINS) {
    if (s.rarity === '神品' || s.rarity === '仙品') {
      out.push({
        id: s.id,
        name: s.name,
        subtitle: s.description || `${s.rarity} · 绝世仙裳`,
        tag: `${s.rarity} · 门派仙裳`,
        rarity: s.rarity,
        itemType: 'skin',
        img: s.imageUrl,
      });
    }
  }
  for (const w of SPIRIT_WEAPONS) {
    if (w.rarity === '神品' || w.rarity === '仙品') {
      out.push({
        id: w.id,
        name: w.name,
        subtitle: w.originMyth || w.effectName,
        tag: `${w.rarity} · 御风仙骑`,
        rarity: w.rarity,
        itemType: 'weapon',
        img: w.imageUrl ?? '',
      });
    }
  }
  for (const a of MYTHIC_ARTIFACTS) {
    if (a.rarity === '神品' || a.rarity === '仙品') {
      out.push({
        id: a.id,
        name: a.name,
        subtitle: a.originMyth || a.effectName,
        tag: `${a.rarity} · 上古法宝`,
        rarity: a.rarity,
        itemType: 'artifact',
        img: a.imageUrl ?? '',
      });
    }
  }
  for (const p of PETS) {
    if (p.rarity === '神品' || p.rarity === '仙品') {
      out.push({
        id: p.id,
        name: `${p.name} · ${p.species}`,
        subtitle: p.skillName,
        tag: `${p.rarity} · 伴随灵宠`,
        rarity: p.rarity,
        itemType: 'pet',
        img: p.imageUrl,
      });
    }
  }
  for (const d of DOMAINS) {
    out.push({
      id: d.id,
      name: d.name,
      subtitle: d.poem || d.description,
      tag: `神品 · ${d.elementLabel}`,
      rarity: '神品',
      itemType: 'domain',
      img: d.textureUrl ?? '',
    });
  }
  return out;
}

const LOCAL_EXHIBITS = buildLocalHighRarityExhibits();

function formatTime(ts: number): string {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${m}-${day} ${hh}:${mm}`;
}

export const GachaAltar: React.FC<GachaAltarProps> = ({ onBack, onOpenAuth }) => {
  const {
    authToken,
    authUser,
    spiritStones,
    gachaTickets,
    ownedSkins,
    ownedWeapons,
    ownedArtifacts,
    ownedPets,
    ownedDomains,
    setAuthSession,
    equipCharacter,
    equipSkin,
    equipWeapon,
    equipArtifact,
    equipPet,
    equipDomain,
  } = useGameStore(
    useShallow((s) => ({
      authToken: s.authToken,
      authUser: s.authUser,
      spiritStones: s.spiritStones,
      gachaTickets: s.gachaTickets,
      ownedSkins: s.ownedSkins,
      ownedWeapons: s.ownedWeapons,
      ownedArtifacts: s.ownedArtifacts,
      ownedPets: s.ownedPets,
      ownedDomains: s.ownedDomains,
      setAuthSession: s.setAuthSession,
      equipCharacter: s.equipCharacter,
      equipSkin: s.equipSkin,
      equipWeapon: s.equipWeapon,
      equipArtifact: s.equipArtifact,
      equipPet: s.equipPet,
      equipDomain: s.equipDomain,
    }))
  );

  const [info, setInfo] = useState<GachaInfoResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [drawing, setDrawing] = useState(false);
  const [costMode, setCostMode] = useState<'ticket' | 'stones'>(gachaTickets > 0 ? 'ticket' : 'stones');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Dynamic shuffled 6-item exhibit batch & unbound random domain state
  const [exhibitBatch, setExhibitBatch] = useState<ShowcaseExhibit[]>(() =>
    shuffleList(LOCAL_EXHIBITS).slice(0, 6)
  );
  const [bannerIdx, setBannerIdx] = useState(0);
  const [idleDomain, setIdleDomain] = useState<DomainDef>(() => pickRandomDomain());
  const [stageDomain, setStageDomain] = useState<DomainDef>(() => pickRandomDomain());

  // Modals
  const [showPoolModal, setShowPoolModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  // Cinematic flow state
  const [flowStage, setFlowStage] = useState<FlowStage>('idle');
  const [waveColorRarity, setWaveColorRarity] = useState<ItemRarity>('地品');
  const [drawResp, setDrawResp] = useState<GachaDrawResponse | null>(null);
  const [splashQueue, setSplashQueue] = useState<GachaDrawItemResult[]>([]);
  const [splashIdx, setSplashIdx] = useState(0);
  const [inspectItem, setInspectItem] = useState<GachaDrawItemResult | null>(null);
  const [equippedIds, setEquippedIds] = useState<Set<string>>(new Set());
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((cur) => (cur?.text === text ? null : cur));
    }, 3200);
  }, []);

  const fetchInfo = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.getGachaInfo(authToken);
      setInfo(res);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : '读取天机台配置失败');
    } finally {
      setLoading(false);
    }
  }, [authToken, showToast]);

  useEffect(() => {
    fetchInfo();
  }, [fetchInfo]);

  const allHighRarityExhibits = useMemo<ShowcaseExhibit[]>(() => {
    if (!info?.catalog?.length) return LOCAL_EXHIBITS;
    const localMap = new Map(LOCAL_EXHIBITS.map((x) => [x.id, x]));
    const list: ShowcaseExhibit[] = [];
    for (const c of info.catalog) {
      if (c.itemType === 'stones') continue;
      if (c.rarity !== '神品' && c.rarity !== '仙品') continue;
      const local = localMap.get(c.id);
      list.push({
        id: c.id,
        name: c.name,
        subtitle: local?.subtitle || c.subLabel,
        tag: `${c.rarity} · ${c.subLabel}`,
        rarity: c.rarity,
        itemType: c.itemType,
        img: c.imageUrl || local?.img || '',
      });
    }
    return list.length > 0 ? list : LOCAL_EXHIBITS;
  }, [info?.catalog]);

  const reshuffleExhibits = useCallback(() => {
    const shuffled = shuffleList(allHighRarityExhibits);
    setExhibitBatch(shuffled.slice(0, Math.min(6, shuffled.length)));
    setBannerIdx(0);
    setIdleDomain((prev) => pickRandomDomain(prev.id));
  }, [allHighRarityExhibits]);

  // Refresh dynamic exhibit batch when server catalog loads (first time)
  const syncedCatalogRef = useRef(false);
  useEffect(() => {
    if (info?.catalog?.length && !syncedCatalogRef.current) {
      syncedCatalogRef.current = true;
      const shuffled = shuffleList(allHighRarityExhibits);
      setExhibitBatch(shuffled.slice(0, Math.min(6, shuffled.length)));
      setBannerIdx(0);
    }
  }, [allHighRarityExhibits, info?.catalog]);

  // Auto-rotate exhibits every 5s (pauses completely when idle / unfocused / tab hidden!)
  useEffect(() => {
    if (flowStage !== 'idle' || exhibitBatch.length <= 1) return;
    let timerId: number | null = null;
    const arm = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
      if (isAppPaused()) return;
      timerId = window.setTimeout(() => {
        timerId = null;
        if (isAppPaused()) return;
        setBannerIdx((i) => (i + 1) % exhibitBatch.length);
        setIdleDomain((prev) => pickRandomDomain(prev.id));
      }, 5000);
    };
    const unsub = subscribeAppPause(arm);
    arm();
    return () => {
      unsub();
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [exhibitBatch, bannerIdx, flowStage]);

  const ownedSet = useMemo(
    () =>
      new Set([
        ...ownedSkins,
        ...ownedWeapons,
        ...ownedArtifacts,
        ...ownedPets,
        ...ownedDomains,
      ]),
    [ownedArtifacts, ownedDomains, ownedPets, ownedSkins, ownedWeapons]
  );

  const handleEquipDrawnItem = (item: GachaDrawItemResult, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (item.itemType === 'stones') return;
    if (item.itemType === 'skin') {
      if (item.characterId) {
        equipCharacter(item.characterId);
        equipSkin(item.characterId, item.itemId);
      }
    } else if (item.itemType === 'weapon') {
      equipWeapon(item.itemId);
    } else if (item.itemType === 'artifact') {
      equipArtifact(item.itemId);
    } else if (item.itemType === 'pet') {
      equipPet(item.itemId);
    } else if (item.itemType === 'domain') {
      equipDomain(item.itemId);
    }
    soundEngine.playCorrect(true);
    setEquippedIds((prev) => new Set(prev).add(item.drawId));
    showToast('ok', `已穿戴 / 装备【${item.name}】！`);
  };

  const buildSplashQueue = (resp: GachaDrawResponse): GachaDrawItemResult[] => {
    if (resp.count === 1) return resp.results;
    // Ten-draw: collect all 天品 / 仙品 / 神品 sorted ascending so the grandest treasure lands LAST!
    const highs = resp.results
      .filter((r) => RARITY_RANK[r.rarity] >= RARITY_RANK['天品'])
      .sort((a, b) => RARITY_RANK[a.rarity] - RARITY_RANK[b.rarity]);
    if (highs.length > 0) return highs;
    const best = [...resp.results].sort((a, b) => RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity])[0];
    return best ? [best] : [];
  };

  const enterSplashOrSummary = useCallback(
    (_resp: GachaDrawResponse, queue: GachaDrawItemResult[]) => {
      if (queue.length > 0) {
        setSplashIdx(0);
        setStageDomain((prev) => pickRandomDomain(prev.id));
        setFlowStage('splash');
        soundEngine.playWutheringSplash(RARITY_THEME[queue[0].rarity].soundTier);
      } else {
        setStageDomain((prev) => pickRandomDomain(prev.id));
        setFlowStage('summary');
      }
    },
    []
  );

  const handleDraw = async (count: 1 | 10) => {
    if (!authToken || !authUser) {
      onOpenAuth();
      return;
    }
    if (drawing) return;

    let chosenMode = costMode;
    const singleCost = info?.settings.gachaSingleCost ?? 100;
    const tenCost = info?.settings.gachaTenCost ?? 900;
    const neededStones = count === 10 ? tenCost : singleCost;
    if (chosenMode === 'ticket' && gachaTickets < count) {
      if (spiritStones >= neededStones) {
        chosenMode = 'stones';
      } else {
        soundEngine.playWrong();
        showToast(
          'err',
          `天机签不足（需 ${count} 张，现有 ${gachaTickets} 张），灵石亦不足（需 ${neededStones} 灵石）`
        );
        return;
      }
    }

    setDrawing(true);
    clearTimers();
    setInspectItem(null);
    setEquippedIds(new Set());

    try {
      const res = await apiClient.drawGacha(authToken, count, chosenMode);
      const queue = buildSplashQueue(res);
      setDrawResp(res);
      setSplashQueue(queue);
      setSplashIdx(0);

      // Sync cloud profile into store immediately
      setAuthSession(authToken, authUser, res.updatedProfile as unknown as CloudProfilePayload);
      apiClient.getGachaInfo(authToken).then(setInfo).catch(() => {});

      const hi = res.highestRarity;
      const hiRank = RARITY_RANK[hi];

      // === STAGE 1: 引力黑洞星漩 (0.0s ~ 1.15s) ===
      setWaveColorRarity('地品');
      setFlowStage('vortex');
      soundEngine.playWutheringVortex();

      // === STAGE 2: 声痕潮汐共振 + 多阶变色反转（领域随机抽取） ===
      const tWave = window.setTimeout(() => {
        setStageDomain((prev) => pickRandomDomain(prev.id));
        setFlowStage('wave');
        if (hi === '神品') {
          // 神品先伪装成鎏金仙光，制造悬念！
          setWaveColorRarity('仙品');
          soundEngine.playWutheringWave('immortal');
        } else {
          setWaveColorRarity(hi);
          soundEngine.playWutheringWave(RARITY_THEME[hi].soundTier);
        }
      }, 1150);
      timersRef.current.push(tWave);

      if (hi === '神品') {
        // === STAGE 3 (神品专属): 凝滞碎屏裂空 -> 鸿蒙金红反转！（切换新随机领域） ===
        const tShatter = window.setTimeout(() => {
          setStageDomain((prev) => pickRandomDomain(prev.id));
          setWaveColorRarity('神品');
          setFlowStage('shatter');
          soundEngine.playWutheringShatter();
        }, 2300);
        timersRef.current.push(tShatter);

        // === STAGE 4: 体积光爆 (3.15s ~ 4.00s) -> 霸屏特写 ===
        const tBurst = window.setTimeout(() => {
          setFlowStage('burst');
        }, 3150);
        timersRef.current.push(tBurst);

        const tDone = window.setTimeout(() => {
          enterSplashOrSummary(res, queue);
        }, 4000);
        timersRef.current.push(tDone);
      } else {
        const waveDur = hiRank >= 5 ? 1300 : 1100;
        const burstDur = hiRank >= 5 ? 850 : 750;

        const tBurst = window.setTimeout(() => {
          setFlowStage('burst');
          if (hiRank >= 4) {
            soundEngine.playGachaReveal(RARITY_THEME[hi].soundTier);
          }
        }, 1150 + waveDur);
        timersRef.current.push(tBurst);

        const tDone = window.setTimeout(() => {
          enterSplashOrSummary(res, queue);
        }, 1150 + waveDur + burstDur);
        timersRef.current.push(tDone);
      }
    } catch (err) {
      soundEngine.playWrong();
      showToast('err', err instanceof Error ? err.message : '祈愿失败');
    } finally {
      setDrawing(false);
    }
  };

  const skipAllAnimation = () => {
    if (!drawResp) return;
    clearTimers();
    if (drawResp.count === 1) {
      setSplashIdx(0);
      setFlowStage('splash');
      soundEngine.playWutheringSplash(RARITY_THEME[drawResp.results[0].rarity].soundTier);
    } else {
      setFlowStage('summary');
      soundEngine.playClick();
    }
  };

  const advanceSplash = () => {
    if (!drawResp) return;
    if (inspectItem) {
      setInspectItem(null);
      return;
    }
    if (splashIdx + 1 < splashQueue.length) {
      const nextIdx = splashIdx + 1;
      setSplashIdx(nextIdx);
      setStageDomain((prev) => pickRandomDomain(prev.id));
      soundEngine.playWutheringSplash(RARITY_THEME[splashQueue[nextIdx].rarity].soundTier);
    } else if (drawResp.count === 1) {
      closeCinematic();
    } else {
      setStageDomain((prev) => pickRandomDomain(prev.id));
      setFlowStage('summary');
      soundEngine.playGachaReveal(RARITY_THEME[drawResp.highestRarity].soundTier);
    }
  };

  const closeCinematic = () => {
    clearTimers();
    setFlowStage('idle');
    setDrawResp(null);
    setSplashQueue([]);
    setInspectItem(null);
  };

  // Map UI FlowStage to WebGL GachaVisualPhase & active color rarity
  const webglPhase: GachaVisualPhase =
    flowStage === 'idle'
      ? 'idle'
      : flowStage === 'vortex'
        ? 'vortex'
        : flowStage === 'wave'
          ? 'wave'
          : flowStage === 'shatter'
            ? 'shatter'
            : flowStage === 'burst'
              ? 'burst'
              : 'backdrop';

  const featured = exhibitBatch[bannerIdx] ?? exhibitBatch[0] ?? LOCAL_EXHIBITS[0];
  const featuredExactDomain =
    featured.itemType === 'domain' ? getDomainById(featured.id) : null;
  const activeIdleSpotlightDomain = featuredExactDomain ?? idleDomain;

  const activeSplashItem = inspectItem ?? (flowStage === 'splash' ? splashQueue[splashIdx] : null);
  const webglRarity: ItemRarity =
    flowStage === 'idle'
      ? featured.rarity
      : flowStage === 'splash' && activeSplashItem
        ? activeSplashItem.rarity
        : flowStage === 'summary' && drawResp
          ? drawResp.highestRarity
          : waveColorRarity;

  const settings = info?.settings;
  const singleCost = settings?.gachaSingleCost ?? 100;
  const tenCost = settings?.gachaTenCost ?? 900;
  const pity10Max = settings?.gachaPity10 ?? 10;
  const pity50Max = settings?.gachaPity50 ?? 50;
  const pity10Cur = info?.pity10 ?? 0;
  const pity50Cur = info?.pity50 ?? 0;

  const newCosmeticCount = drawResp
    ? drawResp.results.filter((r) => !r.isDuplicate && r.itemType !== 'stones').length
    : 0;
  const totalBonusStones = drawResp
    ? drawResp.results.reduce((acc, r) => acc + r.refundStones + r.stonesGranted, 0)
    : 0;

  // Sort 10-pull summary strips by rarity descending so the most dazzling treasures anchor left!
  const sortedSummaryResults = useMemo(() => {
    if (!drawResp) return [];
    return [...drawResp.results].sort((a, b) => RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity]);
  }, [drawResp]);

  return (
    <div className="min-h-screen w-full relative bg-[#050712] text-slate-100 overflow-hidden select-none flex flex-col">
      <style>{`
        @keyframes wuwaFloat {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-10px) scale(1.015); }
        }
        @keyframes wuwaShakeHard {
          0%, 100% { transform: translate(0, 0) scale(1); }
          15% { transform: translate(-11px, 7px) scale(1.015); }
          30% { transform: translate(11px, -8px) scale(1.02); }
          45% { transform: translate(-9px, -6px) scale(1.01); }
          60% { transform: translate(9px, 7px) scale(1.015); }
          75% { transform: translate(-6px, 4px) scale(1); }
        }
        @keyframes wuwaSilhouetteReveal {
          0% { filter: brightness(0) contrast(2) drop-shadow(0 0 32px currentColor); transform: scale(1.22); opacity: 0; }
          32% { filter: brightness(0) contrast(2) drop-shadow(0 0 42px currentColor); transform: scale(1.08); opacity: 1; }
          58% { filter: brightness(1.85) drop-shadow(0 0 55px currentColor); transform: scale(1.02); opacity: 1; }
          100% { filter: brightness(1) drop-shadow(0 16px 38px rgba(0,0,0,0.9)); transform: scale(1); opacity: 1; }
        }
        @keyframes wuwaStampSlam {
          0% { transform: scale(2.4) rotate(-14deg); opacity: 0; }
          70% { transform: scale(0.92) rotate(-6deg); opacity: 1; }
          100% { transform: scale(1) rotate(-6deg); opacity: 1; }
        }
        @keyframes wuwaPillarDrop {
          0% { transform: translateY(-48px) skewX(-8deg) scaleY(0.88); opacity: 0; }
          100% { transform: translateY(0) skewX(-8deg) scaleY(1); opacity: 1; }
        }
      `}</style>

      {/* ===== FULLSCREEN WEBGL GLSL CINEMATIC ENGINE (pure organic nebula, zero stripes/grids) ===== */}
      <GachaCinematicCanvas phase={webglPhase} rarity={webglRarity} className="z-0" />

      {/* ===== FULLSCREEN ORGANIC DOMAIN LAYER (当前随机仙道领域铺底，彻底移除固定旋转星河) ===== */}
      {(() => {
        if (flowStage === 'idle') {
          return (
            <div
              className={`fixed inset-0 pointer-events-none z-[1] transition-opacity duration-700 ${
                featured.itemType === 'domain' ? 'opacity-82' : 'opacity-60'
              }`}
            >
              <DomainShaderCanvas
                kind={activeIdleSpotlightDomain.vfxKind}
                textureUrl={activeIdleSpotlightDomain.textureUrl}
                fallbackColor={activeIdleSpotlightDomain.color}
                className="w-full h-full"
              />
              {/* 柔和左侧文案压暗与四角暗角，突出展品与标题可读性 */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse at 66% 48%, rgba(5,7,18,0.08) 0%, rgba(5,7,18,0.52) 64%, rgba(5,7,18,0.86) 100%)',
                }}
              />
            </div>
          );
        }
        // If splash item itself is a Domain, showcase that exact domain; otherwise use unbound random stageDomain!
        const splashExactDomain =
          (flowStage === 'splash' || Boolean(inspectItem)) && activeSplashItem
            ? getDomainById(activeSplashItem.itemId)
            : null;
        const activeDom = splashExactDomain ?? stageDomain;
        return (
          <div
            className={`fixed inset-0 pointer-events-none z-[1] transition-opacity duration-500 ${
              flowStage === 'summary'
                ? 'opacity-50'
                : flowStage === 'vortex'
                  ? 'opacity-72'
                  : 'opacity-85'
            }`}
          >
            <DomainShaderCanvas
              kind={activeDom.vfxKind}
              textureUrl={activeDom.textureUrl}
              fallbackColor={activeDom.color}
              className="w-full h-full"
            />
          </div>
        );
      })()}

      {/* =====================================================================
          MODE A: IMMERSIVE WUTHERING-STYLE CONVENE LOBBY (IDLE)
         ===================================================================== */}
      {flowStage === 'idle' && (
        <div className="relative z-10 min-h-screen w-full flex flex-col justify-between">
          {/* Top Floating Glass Bar */}
          <header className="px-4 md:px-10 pt-5 pb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onBack();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-slate-950/65 hover:bg-slate-900/90 border border-white/15 text-slate-100 text-xs sm:text-sm font-bold backdrop-blur-md transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> 返回仙殿
              </button>
              <div className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-950/55 border border-amber-400/35 backdrop-blur-md">
                <span className="w-2 h-2 rounded-full bg-amber-300 animate-pulse" />
                <span className="text-xs font-serif-sc font-bold tracking-widest text-amber-100">
                  天机唤取 · 万象仙缘常驻池
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-950/70 border border-fuchsia-400/50 text-fuchsia-200 text-xs sm:text-sm font-extrabold backdrop-blur-md">
                <Ticket className="w-4 h-4 text-fuchsia-300" />
                <span>{gachaTickets}</span>
                <span className="text-[11px] font-normal text-fuchsia-300/80">天机签</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-950/70 border border-amber-400/45 text-amber-200 text-xs sm:text-sm font-extrabold backdrop-blur-md">
                <Coins className="w-4 h-4 text-amber-300" />
                <span>{spiritStones.toLocaleString()}</span>
                <span className="text-[11px] font-normal text-amber-300/80">灵石</span>
              </div>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setShowPoolModal(true);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-950/65 hover:bg-slate-900/90 border border-white/15 text-slate-200 text-xs font-bold backdrop-blur-md cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-amber-300" /> 图鉴与概率
              </button>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setShowHistoryModal(true);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-950/65 hover:bg-slate-900/90 border border-white/15 text-slate-200 text-xs font-bold backdrop-blur-md cursor-pointer"
              >
                <History className="w-3.5 h-3.5 text-cyan-300" /> 唤取记录
              </button>
            </div>
          </header>

          {/* Toast */}
          {toast && (
            <div className="px-4 md:px-10">
              <div
                className={`max-w-xl mx-auto px-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-bold flex items-center justify-between backdrop-blur-md ${
                  toast.type === 'ok'
                    ? 'bg-emerald-950/85 border-emerald-400/50 text-emerald-200'
                    : 'bg-rose-950/85 border-rose-400/50 text-rose-200'
                }`}
              >
                <span>{toast.text}</span>
                <button onClick={() => setToast(null)} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Center Frameless Hero Spotlight */}
          <main className="flex-1 relative px-4 md:px-12 flex flex-col lg:flex-row items-center justify-center gap-6 lg:gap-12">
            {/* Left Floating Title & Lore (Wuthering Asymmetric Editorial Typography) */}
            <div className="relative z-20 max-w-md space-y-4 text-center lg:text-left order-2 lg:order-1">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-sm bg-gradient-to-r from-rose-500/35 via-amber-400/30 to-transparent border-l-4 border-amber-300 text-amber-100 text-xs font-extrabold tracking-wider">
                <Crown className="w-3.5 h-3.5 text-amber-300" />
                {featured.tag}
              </div>

              <div>
                <h2 className="font-calligraphy text-5xl sm:text-6xl text-transparent bg-clip-text bg-gradient-to-b from-white via-amber-100 to-amber-300 drop-shadow-[0_6px_28px_rgba(251,191,36,0.35)] tracking-wider">
                  {featured.name}
                </h2>
                <p className="text-sm sm:text-base text-slate-200/90 font-serif-sc tracking-widest mt-1.5">
                  {featured.subtitle}
                </p>
              </div>

              <p className="text-xs text-slate-300/80 leading-relaxed">
                神龙、火凤、绝世仙裳、上古法宝与 WebGL 仙道领域全收录。全系纯外观与灵石回馈，绝不破坏答题公平。
              </p>

              {/* Dynamic Shuffled 6-Exhibit Quick Switcher + Shuffle Batch / Domain Button */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-1.5 pt-1">
                {exhibitBatch.map((b, i) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setBannerIdx(i);
                      setIdleDomain((prev) => pickRandomDomain(prev.id));
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                      i === bannerIdx
                        ? 'bg-amber-300 text-slate-950 border-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.5)]'
                        : 'bg-slate-950/60 text-slate-300 border-white/15 hover:border-amber-300/50'
                    }`}
                  >
                    {b.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    reshuffleExhibits();
                  }}
                  title={`从全部 ${allHighRarityExhibits.length} 件仙品/神品展品与 ${DOMAINS.length} 种领域中随机换一批`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border border-cyan-400/45 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 transition cursor-pointer"
                >
                  <Dices className="w-3.5 h-3.5" /> 换一批
                </button>
              </div>
              <div className="text-[11px] text-slate-400">
                当前伴随领域：<span className="text-amber-200/90 font-semibold">{activeIdleSpotlightDomain.name}</span>
                （随机搭配 · 共 {allHighRarityExhibits.length} 件高阶展品 × {DOMAINS.length} 大领域）
              </div>
            </div>

            {/* Right / Center Giant Frameless Levitating Art + Soft Domain Focus Glow */}
            <div className="relative flex items-center justify-center w-80 h-80 sm:w-[440px] sm:h-[440px] lg:w-[500px] lg:h-[500px] order-1 lg:order-2">
              <div
                className="pointer-events-none absolute inset-[-10%] rounded-full transition-all duration-700"
                style={{
                  background: `radial-gradient(circle, ${activeIdleSpotlightDomain.color}40 0%, ${activeIdleSpotlightDomain.color}14 42%, transparent 72%)`,
                }}
              />
              {featured.itemType === 'domain' ? (
                <div className="relative z-10 flex flex-col items-center justify-center text-center pointer-events-none px-6">
                  <div className="px-4 py-1.5 rounded-full bg-slate-950/70 border border-amber-300/60 text-amber-200 text-xs font-extrabold backdrop-blur-md shadow-lg">
                    ✨ 实时 WebGL 仙道领域实景
                  </div>
                </div>
              ) : (
                <img
                  key={featured.id}
                  src={featured.img}
                  alt={featured.name}
                  style={{ animation: 'wuwaFloat 5s ease-in-out infinite' }}
                  className="relative z-10 w-[82%] h-[82%] object-contain drop-shadow-[0_22px_42px_rgba(0,0,0,0.92)]"
                />
              )}
            </div>
          </main>

          {/* Bottom Floating HUD: Pity Bars (Left) + Wuthering Slanted Draw CTAs (Right) */}
          <footer className="relative z-20 px-4 md:px-10 pb-6 pt-3 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-transparent">
            <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-stretch lg:items-end justify-between gap-4">
              {/* Left: Minimalist Pity Bars & Currency Mode */}
              <div className="flex flex-col gap-2.5 max-w-md w-full">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-slate-400 font-medium">唤取消耗：</span>
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-950/80 border border-white/15">
                    <button
                      type="button"
                      onClick={() => setCostMode('ticket')}
                      className={`px-3 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
                        costMode === 'ticket'
                          ? 'bg-fuchsia-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      🎫 天机签（{gachaTickets}）
                    </button>
                    <button
                      type="button"
                      onClick={() => setCostMode('stones')}
                      className={`px-3 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
                        costMode === 'stones'
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      💰 灵石直抽
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-950/65 border border-white/10 px-3.5 py-2.5 backdrop-blur-md">
                  <div>
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="text-purple-200 font-bold">紫霄小保底</span>
                      <span className="font-mono text-purple-300">
                        剩 {Math.max(1, pity10Max - pity10Cur)} 抽
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-purple-500 to-fuchsia-400"
                        style={{ width: `${Math.min(100, (pity10Cur / Math.max(1, pity10Max)) * 100)}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="text-amber-200 font-bold">鸿蒙大保底</span>
                      <span className="font-mono text-amber-300">
                        剩 {Math.max(1, pity50Max - pity50Cur)} 抽
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-400 via-orange-400 to-rose-500"
                        style={{ width: `${Math.min(100, (pity50Cur / Math.max(1, pity50Max)) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Wuthering Waves Signature Slanted Parallelogram CTAs */}
              <div className="flex items-center justify-end gap-3.5 sm:gap-4 pr-1">
                <button
                  type="button"
                  disabled={drawing || loading}
                  onClick={() => handleDraw(1)}
                  className="group relative -skew-x-12 px-6 sm:px-8 py-3 rounded-md border border-cyan-300/65 bg-slate-950/80 hover:bg-cyan-950/80 shadow-[0_0_24px_rgba(56,189,248,0.22)] transition hover:scale-[1.03] cursor-pointer disabled:opacity-50"
                >
                  <div className="skew-x-12 text-center">
                    <div className="font-serif-sc text-base sm:text-lg font-extrabold text-white tracking-wider">
                      唤取 ×1
                    </div>
                    <div className="text-[11px] text-cyan-200 font-bold mt-0.5">
                      {costMode === 'ticket' && gachaTickets >= 1
                        ? '🎫 天机签 ×1'
                        : `💰 ${singleCost} 灵石`}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={drawing || loading}
                  onClick={() => handleDraw(10)}
                  className="group relative -skew-x-12 px-7 sm:px-10 py-3 rounded-md border-2 border-amber-200 bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 hover:brightness-110 shadow-[0_0_38px_rgba(251,191,36,0.52)] transition hover:scale-[1.03] cursor-pointer disabled:opacity-50"
                >
                  <span className="skew-x-12 absolute -top-3 right-2 px-2 py-0.5 rounded bg-slate-950 border border-amber-300 text-amber-200 text-[10px] font-black whitespace-nowrap">
                    必出天品+ · 灵石9折
                  </span>
                  <div className="skew-x-12 text-center">
                    <div className="font-serif-sc text-base sm:text-lg font-black text-slate-950 tracking-wider flex items-center justify-center gap-1">
                      <Sparkles className="w-4 h-4" /> 唤取 ×10
                    </div>
                    <div className="text-[11px] text-slate-950/85 font-extrabold mt-0.5">
                      {costMode === 'ticket' && gachaTickets >= 10
                        ? '🎫 天机签 ×10'
                        : `💰 ${tenCost} 灵石`}
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </footer>
        </div>
      )}

      {/* =====================================================================
          MODE B: CINEMATIC SEQUENCE (VORTEX -> WAVE -> SHATTER -> BURST)
         ===================================================================== */}
      {(flowStage === 'vortex' ||
        flowStage === 'wave' ||
        flowStage === 'shatter' ||
        flowStage === 'burst') &&
        drawResp && (
          <div
            className="fixed inset-0 z-40 flex flex-col items-center justify-center pointer-events-auto"
            style={
              flowStage === 'shatter'
                ? { animation: 'wuwaShakeHard 0.42s ease-in-out 2' }
                : flowStage === 'wave' && RARITY_RANK[waveColorRarity] >= 4
                  ? { animation: 'wuwaShakeHard 0.35s ease-in-out 1' }
                  : undefined
            }
          >
            {/* Skip Button */}
            <button
              type="button"
              onClick={skipAllAnimation}
              className="fixed top-5 right-6 z-50 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-950/75 hover:bg-slate-900 border border-white/25 text-slate-100 text-xs font-bold backdrop-blur-md cursor-pointer"
            >
              跳过演出 <FastForward className="w-3.5 h-3.5" />
            </button>

            {/* Pure Organic Vortex Caption (zero geometric SVG rings!) */}
            {flowStage === 'vortex' && (
              <div className="flex flex-col items-center gap-4 pointer-events-none">
                <div className="w-24 h-24 rounded-full bg-cyan-300/25 blur-2xl animate-pulse" />
                <div className="font-calligraphy text-3xl sm:text-4xl tracking-[0.35em] text-sky-100/95 drop-shadow-[0_0_24px_rgba(56,189,248,0.85)] animate-pulse">
                  星穹坍缩 · 潮汐共鸣
                </div>
              </div>
            )}

            {/* Wave Resonance Caption */}
            {flowStage === 'wave' && (
              <div className="pointer-events-none text-center space-y-2 px-4">
                <div
                  className="font-calligraphy text-4xl sm:text-6xl tracking-[0.26em] text-white"
                  style={{
                    textShadow: `0 0 24px ${RARITY_THEME[waveColorRarity].accent}, 0 0 56px ${RARITY_THEME[waveColorRarity].secondary}`,
                  }}
                >
                  {waveColorRarity === '仙品'
                    ? '鎏金破晓 · 仙缘降临'
                    : waveColorRarity === '天品'
                      ? '紫霄共振 · 天品现世'
                      : '星潮回响 · 剑鸣天机'}
                </div>
              </div>
            )}

            {/* Mythic Shatter Plot Twist Caption */}
            {flowStage === 'shatter' && (
              <div className="pointer-events-none text-center px-4">
                <div
                  className="font-calligraphy text-5xl sm:text-7xl tracking-[0.28em] text-amber-100"
                  style={{
                    textShadow:
                      '0 0 26px rgba(251,113,133,1), 0 0 60px rgba(253,224,71,0.95), 0 4px 20px rgba(0,0,0,0.9)',
                  }}
                >
                  鸿蒙裂空 · 神品降世！
                </div>
              </div>
            )}
          </div>
        )}

      {/* =====================================================================
          MODE C: FULL-SCREEN SILHOUETTE-TO-COLOR SPLASH REVEAL
         ===================================================================== */}
      {(flowStage === 'splash' || inspectItem) && activeSplashItem && (() => {
        const item = activeSplashItem;
        const theme = RARITY_THEME[item.rarity];
        const isEquipped = equippedIds.has(item.drawId);
        return (
          <div
            key={item.drawId}
            onClick={advanceSplash}
            className="fixed inset-0 z-50 flex flex-col justify-between p-5 sm:p-10 cursor-pointer overflow-hidden"
          >
            {/* Soft organic atmospheric glow behind full-screen splash (domain shader renders full-bleed behind!) */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle at 58% 50%, ${theme.accent}30, transparent 58%)`,
              }}
            />

            {/* Top Bar: Progress & Skip */}
            <div className="relative z-20 flex items-center justify-between">
              <div className="text-xs font-mono text-slate-300/90 px-3 py-1 rounded-full bg-slate-950/60 border border-white/15">
                {inspectItem
                  ? '图鉴详情预览'
                  : drawResp?.count === 10
                    ? `高阶特写 ${splashIdx + 1} / ${splashQueue.length}`
                    : '天机唤取结果'}
              </div>
              {!inspectItem && drawResp && drawResp.count === 10 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFlowStage('summary');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-slate-950/75 hover:bg-slate-900 border border-white/20 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  跳过特写 · 直达总览 <FastForward className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Centerpiece: Left Calligraphy Stamp + Center Giant Silhouette-to-Color Artwork */}
            <div className="relative z-10 flex-1 flex flex-col lg:flex-row items-center justify-center gap-6 lg:gap-14 max-w-6xl w-full mx-auto">
              {/* Left Calligraphy Rarity Seal + Item Name */}
              <div className="flex flex-col items-center lg:items-start text-center lg:text-left gap-3 order-2 lg:order-1">
                <div className="flex items-center gap-3">
                  <div
                    style={{ animation: 'wuwaStampSlam 0.48s cubic-bezier(0.22,1,0.36,1) forwards' }}
                    className={`px-4 py-1.5 rounded-sm bg-gradient-to-r ${theme.sealBg} font-calligraphy text-2xl sm:text-3xl tracking-widest shadow-2xl border border-white/40`}
                  >
                    {item.rarity}
                  </div>
                  {item.triggeredGrandPity ? (
                    <span className="px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
                      大保底必出
                    </span>
                  ) : !item.isDuplicate && item.itemType !== 'stones' ? (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-400/20 border border-emerald-400/60 text-emerald-200 text-xs font-black">
                      ✨ NEW 新解锁
                    </span>
                  ) : null}
                </div>

                <h2 className="font-calligraphy text-5xl sm:text-6xl text-white drop-shadow-[0_6px_26px_rgba(0,0,0,0.95)] tracking-wider">
                  {item.name}
                </h2>
                <div className="text-sm sm:text-base text-slate-200/90 font-serif-sc tracking-widest">
                  {item.subLabel}
                </div>

                {item.isDuplicate ? (
                  <div className="mt-1 px-4 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-extrabold">
                    已拥有该外观 · 自动转化为 +{item.refundStones} 灵石
                  </div>
                ) : item.itemType === 'stones' ? (
                  <div className="mt-1 px-4 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-extrabold">
                    灵石已入账 +{item.stonesGranted}
                  </div>
                ) : null}
              </div>

              {/* Center/Right Dramatic Artwork (Silhouette -> Radiant Color!) */}
              <div
                className="relative w-64 h-64 sm:w-96 sm:h-96 flex items-center justify-center order-1 lg:order-2"
                style={{ color: theme.accent }}
              >
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    style={{ animation: 'wuwaSilhouetteReveal 0.85s ease-out forwards' }}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div
                    style={{ animation: 'wuwaSilhouetteReveal 0.85s ease-out forwards' }}
                    className="w-48 h-48 rounded-full border-2 border-amber-300/70 bg-amber-500/15 flex flex-col items-center justify-center gap-2 text-amber-200"
                  >
                    <Coins className="w-16 h-16 text-amber-300" />
                    <span className="font-mono text-2xl font-black">+{item.stonesGranted}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Action Bar */}
            <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 max-w-6xl w-full mx-auto">
              <div className="text-xs sm:text-sm text-slate-300/85 animate-pulse">
                {inspectItem
                  ? '点击任意空白处返回总览墙'
                  : drawResp?.count === 1
                    ? '点击画面任意处返回天机台'
                    : splashIdx + 1 < splashQueue.length
                      ? '点击画面任意处揭晓下一件高阶至宝 →'
                      : '点击画面任意处进入十连星轨总览墙 →'}
              </div>

              <div className="flex items-center gap-2.5">
                {!item.isDuplicate && item.itemType !== 'stones' && (
                  <button
                    type="button"
                    disabled={isEquipped}
                    onClick={(e) => handleEquipDrawnItem(item, e)}
                    className={`-skew-x-12 px-5 py-2 rounded-md text-xs sm:text-sm font-extrabold border transition cursor-pointer ${
                      isEquipped
                        ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200 cursor-default'
                        : 'bg-cyan-400 hover:brightness-110 border-cyan-200 text-slate-950 shadow-lg'
                    }`}
                  >
                    <span className="skew-x-12 inline-block">
                      {isEquipped ? '✓ 已穿戴装备' : '⚡ 立即装备'}
                    </span>
                  </button>
                )}

                {!inspectItem && drawResp?.count === 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDraw(1);
                    }}
                    className="-skew-x-12 px-5 py-2 rounded-md bg-gradient-to-r from-amber-300 to-orange-400 text-slate-950 text-xs sm:text-sm font-black cursor-pointer"
                  >
                    <span className="skew-x-12 inline-block">再唤取 ×1</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* =====================================================================
          MODE D: WUTHERING WAVES 10-PULL SLANTED STARLIGHT SUMMARY WALL
         ===================================================================== */}
      {flowStage === 'summary' && drawResp && !inspectItem && (
        <div className="fixed inset-0 z-40 flex flex-col justify-between px-4 md:px-10 py-6 overflow-y-auto">
          {/* Header */}
          <div className="max-w-7xl w-full mx-auto flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-calligraphy text-3xl sm:text-4xl text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-white to-fuchsia-200 tracking-widest">
                星轨唤取总览
              </h2>
              <p className="text-xs text-slate-300/85 mt-0.5">
                新解锁 <strong className="text-emerald-300">{newCosmeticCount}</strong> 件外观 · 获赠/转化灵石{' '}
                <strong className="text-amber-300">+{totalBonusStones}</strong> · 点击任意星柱可放大特写或一键装备
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="px-3 py-1 rounded-full bg-slate-950/75 border border-fuchsia-400/40 text-fuchsia-200 font-bold">
                🎫 剩余天机签：{gachaTickets}
              </span>
              <span className="px-3 py-1 rounded-full bg-slate-950/75 border border-amber-400/40 text-amber-200 font-bold">
                💰 灵石：{spiritStones.toLocaleString()}
              </span>
            </div>
          </div>

          {/* 10 Slanted Vertical Starlight Pillars */}
          <div className="max-w-7xl w-full mx-auto my-auto py-5">
            <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2.5 sm:gap-3 px-2">
              {sortedSummaryResults.map((item, idx) => {
                const theme = RARITY_THEME[item.rarity];
                const isHigh = RARITY_RANK[item.rarity] >= 4;
                const isEquipped = equippedIds.has(item.drawId);
                return (
                  <div
                    key={item.drawId}
                    onClick={() => {
                      soundEngine.playClick();
                      setStageDomain((prev) => pickRandomDomain(prev.id));
                      setInspectItem(item);
                    }}
                    style={{
                      animation: `wuwaPillarDrop 0.45s cubic-bezier(0.22,1,0.36,1) ${idx * 55}ms both`,
                      boxShadow: isHigh ? theme.glow : undefined,
                      borderColor: theme.accent,
                    }}
                    className={`group relative h-64 sm:h-72 lg:h-[340px] rounded-xl border-2 bg-gradient-to-b ${theme.stripGrad} overflow-hidden flex flex-col justify-between p-2 transition duration-200 hover:-translate-y-2 cursor-pointer`}
                  >
                    {/* Top Glowing Rarity Light Bar */}
                    <div
                      className="absolute top-0 inset-x-0 h-1.5"
                      style={{ backgroundColor: theme.accent, boxShadow: `0 0 14px ${theme.accent}` }}
                    />

                    {/* Un-skewed Top Badges */}
                    <div className="relative z-10 skew-x-[8deg] flex items-center justify-between gap-1 pt-1 px-0.5">
                      <span
                        className="px-1.5 py-0.5 rounded text-[10px] font-black text-slate-950"
                        style={{ backgroundColor: theme.secondary }}
                      >
                        {item.rarity}
                      </span>
                      {!item.isDuplicate && item.itemType !== 'stones' && (
                        <span className="px-1 py-0.5 rounded bg-emerald-400 text-slate-950 text-[9px] font-black">
                          NEW
                        </span>
                      )}
                    </div>

                    {/* Centered Un-skewed Art */}
                    <div className="relative z-10 skew-x-[8deg] flex-1 flex items-center justify-center my-1 overflow-hidden">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-[115%] h-[115%] object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.92)] group-hover:scale-105 transition"
                        />
                      ) : (
                        <div className="flex flex-col items-center text-amber-300">
                          <Coins className="w-10 h-10" />
                          <span className="text-xs font-black mt-1">+{item.stonesGranted}</span>
                        </div>
                      )}
                    </div>

                    {/* Bottom Name + Quick Equip / Refund */}
                    <div className="relative z-10 skew-x-[8deg] text-center space-y-1 bg-slate-950/75 rounded-lg p-1.5 backdrop-blur-sm">
                      <div className="font-serif-sc text-[11px] font-bold text-white truncate">
                        {item.name}
                      </div>
                      {item.isDuplicate ? (
                        <div className="text-[9px] font-bold text-amber-300">
                          返 +{item.refundStones} 灵石
                        </div>
                      ) : item.itemType !== 'stones' ? (
                        <button
                          type="button"
                          disabled={isEquipped}
                          onClick={(e) => handleEquipDrawnItem(item, e)}
                          className={`w-full py-0.5 rounded text-[10px] font-extrabold transition cursor-pointer ${
                            isEquipped
                              ? 'bg-emerald-500/30 text-emerald-200'
                              : 'bg-cyan-400/25 hover:bg-cyan-400 text-cyan-200 hover:text-slate-950'
                          }`}
                        >
                          {isEquipped ? '✓ 已装备' : '装备'}
                        </button>
                      ) : (
                        <div className="text-[9px] font-bold text-amber-200">灵石入账</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Summary Controls */}
          <div className="max-w-7xl w-full mx-auto flex flex-wrap items-center justify-center gap-4 pt-2">
            <button
              type="button"
              onClick={closeCinematic}
              className="-skew-x-12 px-8 py-2.5 rounded-md bg-slate-900/90 hover:bg-slate-800 border border-white/20 text-white text-sm font-bold cursor-pointer"
            >
              <span className="skew-x-12 inline-block">收下返回</span>
            </button>
            <button
              type="button"
              disabled={drawing}
              onClick={() => handleDraw(10)}
              className="-skew-x-12 px-8 py-2.5 rounded-md bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 hover:brightness-110 text-slate-950 text-sm font-black shadow-[0_0_28px_rgba(251,191,36,0.45)] cursor-pointer disabled:opacity-50"
            >
              <span className="skew-x-12 inline-block">再次唤取 ×10</span>
            </button>
          </div>
        </div>
      )}

      {/* ===== POOL & PROBABILITY MODAL ===== */}
      {showPoolModal && info && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
          <div className="w-full max-w-3xl rounded-3xl border border-amber-400/40 bg-slate-900 shadow-2xl overflow-hidden max-h-[88vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/80 flex items-center justify-between">
              <h3 className="font-serif-sc text-lg font-bold text-amber-200">
                万象天机池 · 概率公示与图鉴一览
              </h3>
              <button
                type="button"
                onClick={() => setShowPoolModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {[...RARITY_ORDER].reverse().map((r) => (
                  <div
                    key={r}
                    className={`rounded-xl border p-2.5 text-center ${RARITY_STYLE_MAP[r].badge}`}
                  >
                    <div className="text-xs font-black">{r}</div>
                    <div className="text-base font-mono font-black mt-0.5">
                      {info.probabilities[r]}%
                    </div>
                  </div>
                ))}
              </div>

              {[...RARITY_ORDER].reverse().map((r) => {
                const list = info.catalog.filter((c) => c.rarity === r);
                if (list.length === 0) return null;
                return (
                  <div key={r} className="space-y-1.5">
                    <div className="text-xs font-bold text-slate-300">
                      {r}池（{list.length} 项）
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {list.map((c) => {
                        const owned = ownedSet.has(c.id);
                        return (
                          <span
                            key={c.id}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] border ${
                              owned
                                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                                : 'bg-slate-950 border-slate-800 text-slate-300'
                            }`}
                          >
                            {owned && <Check className="w-3 h-3 text-emerald-300" />}
                            {c.name}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===== RECENT HISTORY MODAL ===== */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
          <div className="w-full max-w-2xl rounded-3xl border border-cyan-400/40 bg-slate-900 shadow-2xl overflow-hidden max-h-[84vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/80 flex items-center justify-between">
              <h3 className="font-serif-sc text-lg font-bold text-cyan-200">
                最近 30 次唤取记录（累计 {info?.totalDraws ?? 0} 抽）
              </h3>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto">
              {!info || info.recentLogs.length === 0 ? (
                <div className="text-center text-xs text-slate-500 py-8">暂无唤取记录</div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 px-3">时间</th>
                      <th className="py-2 px-3">品阶</th>
                      <th className="py-2 px-3">获得物品</th>
                      <th className="py-2 px-3">消耗 / 备注</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {info.recentLogs.map((l) => (
                      <tr key={l.id}>
                        <td className="py-2 px-3 text-slate-400">{formatTime(l.createdAt)}</td>
                        <td className="py-2 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${RARITY_STYLE_MAP[l.rarity].badge}`}
                          >
                            {l.rarity}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-bold text-white">{l.itemName}</td>
                        <td className="py-2 px-3 text-slate-400">
                          {l.costType === 'ticket' ? '天机签' : '灵石'}
                          {l.isDuplicate ? ` · 重复返 +${l.refundStones} 灵石` : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
