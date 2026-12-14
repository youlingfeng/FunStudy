import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Cat,
  Check,
  Coins,
  Gem,
  Lock,
  Orbit,
  Shirt,
  Sparkles,
  Wind,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { CHARACTERS } from '../data/characters';
import { canPurchaseDomain, DOMAINS, getDomainById } from '../data/domains';
import { PETS } from '../data/pets';
import { getSkinsForCharacter, RARITY_STYLE_MAP } from '../data/skins';
import {
  getArtifactById,
  getSpiritWeaponById,
  MYTHIC_ARTIFACTS,
  SPIRIT_WEAPONS,
} from '../data/weapons';
import { soundEngine } from '../engines/soundEngine';
import { useGameStore } from '../store/useGameStore';
import type { WeaponDef } from '../types/game';
import { DomainThumbnail } from './DomainShaderCanvas';
import { WeaponVisual } from './WeaponVisual';

export type InlineWardrobeTab = 'skins' | 'weapons' | 'artifacts' | 'pets' | 'domains';

export interface WardrobeLivePreview {
  characterId: string;
  skinId: string;
  weaponId: string | null;
  artifactId: string | null;
  petId: string | null;
  domainId: string | null;
  isPreviewingUnowned: boolean;
  previewLabel?: string;
}

interface InlineWardrobePanelProps {
  activeTab: InlineWardrobeTab;
  onTabChange: (tab: InlineWardrobeTab) => void;
  onPreviewChange: (preview: WardrobeLivePreview) => void;
  onTriggerVfx?: (kind: 'mount' | 'artifact' | 'pet') => void;
  onClose: () => void;
  /** Desktop renders the 5 vertical diamond tabs along the far-left rail (Fig 1 Screen 2); hide duplicate top tabs on lg+ */
  hideDesktopTabs?: boolean;
}

export const InlineWardrobePanel: React.FC<InlineWardrobePanelProps> = ({
  activeTab: tab,
  onTabChange: setTab,
  onPreviewChange,
  onTriggerVfx,
  onClose,
  hideDesktopTabs = false,
}) => {
  const {
    spiritStones,
    ownedCharacters,
    ownedSkins,
    equippedCharacterId,
    equippedSkins,
    ownedWeapons,
    equippedWeaponId,
    ownedArtifacts,
    equippedArtifactId,
    ownedPets,
    equippedPetId,
    ownedDomains,
    equippedDomainId,
    equipCharacter,
    unlockCharacter,
    equipSkin,
    unlockSkin,
    equipWeapon,
    unlockWeapon,
    equipArtifact,
    unlockArtifact,
    equipPet,
    unlockPet,
    equipDomain,
    unlockDomain,
  } = useGameStore(
    useShallow((s) => ({
      spiritStones: s.spiritStones,
      ownedCharacters: s.ownedCharacters,
      ownedSkins: s.ownedSkins,
      equippedCharacterId: s.equippedCharacterId,
      equippedSkins: s.equippedSkins,
      ownedWeapons: s.ownedWeapons,
      equippedWeaponId: s.equippedWeaponId,
      ownedArtifacts: s.ownedArtifacts,
      equippedArtifactId: s.equippedArtifactId,
      ownedPets: s.ownedPets,
      equippedPetId: s.equippedPetId,
      ownedDomains: s.ownedDomains,
      equippedDomainId: s.equippedDomainId,
      equipCharacter: s.equipCharacter,
      unlockCharacter: s.unlockCharacter,
      equipSkin: s.equipSkin,
      unlockSkin: s.unlockSkin,
      equipWeapon: s.equipWeapon,
      unlockWeapon: s.unlockWeapon,
      equipArtifact: s.equipArtifact,
      unlockArtifact: s.unlockArtifact,
      equipPet: s.equipPet,
      unlockPet: s.unlockPet,
      equipDomain: s.equipDomain,
      unlockDomain: s.unlockDomain,
    }))
  );

  const [selectedCharId, setSelectedCharId] = useState(equippedCharacterId);
  const [previewSkinId, setPreviewSkinId] = useState(
    equippedSkins[equippedCharacterId] ?? 'lin_t1'
  );
  const [previewWeaponId, setPreviewWeaponId] = useState<string | null>(equippedWeaponId);
  const [previewArtifactId, setPreviewArtifactId] = useState<string | null>(equippedArtifactId);
  const [previewPetId, setPreviewPetId] = useState<string | null>(equippedPetId);
  const [previewDomainId, setPreviewDomainId] = useState<string | null>(equippedDomainId);
  const [toast, setToast] = useState<string | null>(null);

  const activeChar = CHARACTERS.find((c) => c.id === selectedCharId) ?? CHARACTERS[0];
  const charSkins = getSkinsForCharacter(activeChar.id);
  const previewSkin = charSkins.find((s) => s.id === previewSkinId) ?? charSkins[0];
  const isCharOwned = ownedCharacters.includes(activeChar.id);
  const isSkinOwned = ownedSkins.includes(previewSkin.id);
  const isSkinEquipped =
    equippedCharacterId === activeChar.id && equippedSkins[activeChar.id] === previewSkin.id;

  // Sync live preview to left shared Hero Card whenever selection changes
  useEffect(() => {
    const unownedChar = !ownedCharacters.includes(activeChar.id);
    const unownedSkin = !ownedSkins.includes(previewSkin.id);
    const unownedWp = Boolean(previewWeaponId && !ownedWeapons.includes(previewWeaponId));
    const unownedArt = Boolean(previewArtifactId && !ownedArtifacts.includes(previewArtifactId));
    const unownedPet = Boolean(previewPetId && !ownedPets.includes(previewPetId));
    const unownedDom = Boolean(previewDomainId && !ownedDomains.includes(previewDomainId));

    const isUnowned =
      unownedChar || unownedSkin || unownedWp || unownedArt || unownedPet || unownedDom;
    const labelParts: string[] = [];
    if (unownedChar) labelParts.push(activeChar.name);
    else if (unownedSkin) labelParts.push(previewSkin.name);
    if (unownedWp) labelParts.push(getSpiritWeaponById(previewWeaponId)?.name ?? '御风');
    if (unownedArt) labelParts.push(getArtifactById(previewArtifactId)?.name ?? '法宝');
    if (unownedPet) labelParts.push(PETS.find((p) => p.id === previewPetId)?.name ?? '灵宠');
    if (unownedDom) labelParts.push(getDomainById(previewDomainId)?.name ?? '领域');

    onPreviewChange({
      characterId: activeChar.id,
      skinId: previewSkin.id,
      weaponId: previewWeaponId,
      artifactId: previewArtifactId,
      petId: previewPetId,
      domainId: previewDomainId,
      isPreviewingUnowned: isUnowned,
      previewLabel: labelParts.length > 0 ? `试穿中：${labelParts.join(' · ')}` : undefined,
    });
  }, [
    activeChar.id,
    activeChar.name,
    onPreviewChange,
    ownedArtifacts,
    ownedCharacters,
    ownedDomains,
    ownedPets,
    ownedSkins,
    ownedWeapons,
    previewArtifactId,
    previewDomainId,
    previewPetId,
    previewSkin.id,
    previewSkin.name,
    previewWeaponId,
  ]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2200);
  };

  const handleSelectHeroTab = (charId: string) => {
    soundEngine.playClick();
    setSelectedCharId(charId);
    const skins = getSkinsForCharacter(charId);
    setPreviewSkinId(equippedSkins[charId] ?? skins[0]?.id ?? 'lin_t1');
  };

  const handleUnlockChar = () => {
    if (unlockCharacter(activeChar.id)) {
      soundEngine.playVictory();
      showToast(`已迎请【${activeChar.sect} · ${activeChar.name}】出战！`);
    } else {
      soundEngine.playWrong();
      showToast(`灵石不足，还差 ${activeChar.unlockCost - spiritStones} 灵石！`);
    }
  };

  const handleSkinAction = () => {
    if (!isCharOwned) {
      showToast('请先迎请解锁该门派人物！');
      return;
    }
    if (isSkinOwned) {
      soundEngine.playCorrect(false);
      equipSkin(activeChar.id, previewSkin.id);
      equipCharacter(activeChar.id);
      showToast(`已换装【${previewSkin.rarity} · ${previewSkin.name}】！`);
    } else if (unlockSkin(previewSkin.id)) {
      soundEngine.playVictory();
      equipCharacter(activeChar.id);
      showToast(`成功兑换并穿戴【${previewSkin.rarity} · ${previewSkin.name}】！`);
    } else {
      soundEngine.playWrong();
      showToast(`灵石不足，还差 ${previewSkin.price - spiritStones} 灵石！`);
    }
  };

  const handleWeaponAction = (wp: WeaponDef) => {
    const owned = ownedWeapons.includes(wp.id);
    const equipped = equippedWeaponId === wp.id;
    if (equipped) {
      soundEngine.playClick();
      equipWeapon(null);
      setPreviewWeaponId(null);
      showToast(`已收起御风飞行器【${wp.name}】`);
      return;
    }
    if (owned) {
      soundEngine.playSlash(wp.tier >= 4);
      equipWeapon(wp.id);
      setPreviewWeaponId(wp.id);
      onTriggerVfx?.('mount');
      showToast(`已踏上御风飞行器【${wp.rarity} · ${wp.name}】！`);
    } else if (unlockWeapon(wp.id)) {
      soundEngine.playVictory();
      setPreviewWeaponId(wp.id);
      onTriggerVfx?.('mount');
      showToast(`祭炼成功！已驾驭【${wp.rarity} · ${wp.name}】！`);
    } else {
      soundEngine.playWrong();
      showToast(`灵石不足，还差 ${wp.price - spiritStones} 灵石！`);
    }
  };

  const handleArtifactAction = (art: WeaponDef) => {
    const owned = ownedArtifacts.includes(art.id);
    const equipped = equippedArtifactId === art.id;
    if (equipped) {
      soundEngine.playClick();
      equipArtifact(null);
      setPreviewArtifactId(null);
      showToast(`已收回护体法宝【${art.name}】`);
      return;
    }
    if (owned) {
      soundEngine.playCorrect(true);
      equipArtifact(art.id);
      setPreviewArtifactId(art.id);
      onTriggerVfx?.('artifact');
      showToast(`已悬护上古法宝【${art.rarity} · ${art.name}】！`);
    } else if (unlockArtifact(art.id)) {
      soundEngine.playVictory();
      setPreviewArtifactId(art.id);
      onTriggerVfx?.('artifact');
      showToast(`祭炼成功！法宝【${art.rarity} · ${art.name}】已悬护肩侧！`);
    } else {
      soundEngine.playWrong();
      showToast(`灵石不足，还差 ${art.price - spiritStones} 灵石！`);
    }
  };

  const handlePetAction = (petId: string, petName: string, rarity: string, price: number) => {
    const owned = ownedPets.includes(petId);
    const equipped = equippedPetId === petId;
    if (equipped) {
      soundEngine.playClick();
      equipPet(null);
      setPreviewPetId(null);
      showToast(`已收回灵宠【${petName}】`);
      return;
    }
    if (owned) {
      soundEngine.playCorrect(true);
      equipPet(petId);
      setPreviewPetId(petId);
      onTriggerVfx?.('pet');
      showToast(`灵宠【${rarity} · ${petName}】已伴随出战！`);
    } else if (unlockPet(petId)) {
      soundEngine.playVictory();
      setPreviewPetId(petId);
      onTriggerVfx?.('pet');
      showToast(`契约成功！【${rarity} · ${petName}】已伴随出战！`);
    } else {
      soundEngine.playWrong();
      showToast(`灵石不足，还差 ${price - spiritStones} 灵石！`);
    }
  };

  const TABS: Array<{ id: InlineWardrobeTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'skins', label: '门派仙裳', icon: Shirt },
    { id: 'weapons', label: '御风飞行', icon: Wind },
    { id: 'artifacts', label: '上古法宝', icon: Gem },
    { id: 'pets', label: '灵宠仙兽', icon: Cat },
    { id: 'domains', label: '仙道领域', icon: Orbit },
  ];

  const activeTabMeta = TABS.find((t) => t.id === tab) ?? TABS[0];

  return (
    <div className="relative h-full rounded-2xl bg-[#071220]/76 backdrop-blur-xl border border-amber-300/35 p-4 flex-1 flex flex-col gap-3 shadow-[0_12px_48px_rgba(3,10,22,0.72),inset_0_1px_0_rgba(253,230,138,0.2)] min-h-0 overflow-hidden">
      {/* Subtle Gilded Cloud Corner Accents (Fig 3 Guofeng motif) */}
      <span className="pointer-events-none absolute top-1.5 left-1.5 w-3.5 h-3.5 border-t-2 border-l-2 border-amber-300/60 rounded-tl-sm" />
      <span className="pointer-events-none absolute top-1.5 right-1.5 w-3.5 h-3.5 border-t-2 border-r-2 border-amber-300/60 rounded-tr-sm" />
      <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-3.5 h-3.5 border-b-2 border-l-2 border-amber-300/60 rounded-bl-sm" />
      <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-3.5 h-3.5 border-b-2 border-r-2 border-amber-300/60 rounded-br-sm" />

      {/* Header */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-amber-200/15">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-block w-1.5 h-4 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 shadow-[0_0_8px_rgba(251,191,36,0.8)]" />
              <h2 className="font-calligraphy text-2xl text-amber-100 tracking-widest leading-none">
                {activeTabMeta.label}
              </h2>
              <span className="px-1.5 py-0.5 rounded bg-red-800/75 border border-amber-300/40 text-[10px] font-serif-sc font-bold text-amber-100">
                万宝仙阁
              </span>
            </div>
            <p className="text-[11px] text-slate-300/80 mt-1 truncate">
              点击任意装扮即可在左侧云海仙宫舞台实时试穿预览
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {toast && (
            <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-300/60 text-amber-100 text-[11px] font-bold">
              ✨ {toast}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-amber-300/40 text-xs font-bold text-amber-100 transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-amber-300" /> 返回论道
          </button>
        </div>
      </div>

      {/* 5 Category Tabs (shown on mobile when desktop uses far-left Fig-1 diamond rail) */}
      <div className={`relative z-10 flex flex-wrap items-center gap-1.5 ${hideDesktopTabs ? 'lg:hidden' : ''}`}>
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setTab(t.id);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-amber-400/25 to-cyan-500/20 border-amber-300 text-amber-100 shadow-[0_0_14px_rgba(251,191,36,0.22)]'
                  : 'bg-slate-900/75 border-slate-700/70 text-slate-300 hover:border-amber-300/45 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable Body */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto pr-1 space-y-3.5 max-h-[65vh] lg:max-h-none">
        {/* === TAB 1: CHARACTERS & SKINS === */}
        {tab === 'skins' && (
          <>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {CHARACTERS.map((c) => {
                const owned = ownedCharacters.includes(c.id);
                const selected = c.id === activeChar.id;
                const equipped = equippedCharacterId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectHeroTab(c.id)}
                    className={`rounded-xl px-2 py-2 border text-center transition cursor-pointer ${
                      selected
                        ? 'bg-cyan-500/20 border-cyan-400 text-white shadow'
                        : 'bg-slate-900/85 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="font-serif-sc text-xs font-bold truncate">{c.name}</div>
                    <div className="text-[10px] mt-0.5 truncate">
                      {equipped ? (
                        <span className="text-emerald-300 font-bold">出战中</span>
                      ) : owned ? (
                        <span className="text-cyan-300">已迎请</span>
                      ) : (
                        <span className="text-amber-300 font-mono">{c.unlockCost}石</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Character & Skin Action Bar */}
            <div className="rounded-xl p-3 bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-serif-sc text-sm font-bold text-white">
                    {activeChar.sect} · {activeChar.name}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      RARITY_STYLE_MAP[previewSkin.rarity].badge
                    }`}
                  >
                    {previewSkin.rarity} · {previewSkin.name}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  绝学：{activeChar.ultimate.name}（{activeChar.ultimate.subtitle}）
                </p>
              </div>

              {!isCharOwned ? (
                <button
                  type="button"
                  onClick={handleUnlockChar}
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Coins className="w-3.5 h-3.5" /> 迎请出战（{activeChar.unlockCost} 灵石）
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isSkinEquipped}
                  onClick={handleSkinAction}
                  className={`px-4 py-1.5 rounded-xl font-black text-xs flex items-center gap-1 transition ${
                    isSkinEquipped
                      ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 cursor-default'
                      : isSkinOwned
                        ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 cursor-pointer'
                        : 'bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950 cursor-pointer'
                  }`}
                >
                  {isSkinEquipped ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> 当前已穿戴
                    </>
                  ) : isSkinOwned ? (
                    '立即换装出战'
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" /> 兑换仙裳（{previewSkin.price} 灵石）
                    </>
                  )}
                </button>
              )}
            </div>

            {/* 6 Skins Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {charSkins.map((sk) => {
                const owned = ownedSkins.includes(sk.id);
                const equipped =
                  equippedCharacterId === activeChar.id && equippedSkins[activeChar.id] === sk.id;
                const selected = previewSkin.id === sk.id;
                return (
                  <button
                    key={sk.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setPreviewSkinId(sk.id);
                    }}
                    className={`rounded-xl p-2.5 border text-left transition cursor-pointer flex flex-col justify-between gap-2 ${
                      selected
                        ? 'bg-amber-500/15 border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.2)]'
                        : 'bg-slate-900/85 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          RARITY_STYLE_MAP[sk.rarity].badge
                        }`}
                      >
                        {sk.rarity}
                      </span>
                      {equipped ? (
                        <span className="text-[10px] font-bold text-emerald-300">已穿戴</span>
                      ) : owned ? (
                        <span className="text-[10px] text-cyan-300">已拥有</span>
                      ) : (
                        <span className="text-[10px] font-mono font-bold text-amber-300">
                          {sk.price}石
                        </span>
                      )}
                    </div>
                    <div className="h-24 rounded-lg bg-slate-950/75 border border-white/5 flex items-center justify-center overflow-hidden">
                      <img
                        src={sk.imageUrl}
                        alt={sk.name}
                        className="h-22 object-contain"
                        style={{ filter: sk.imageFilter }}
                      />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white truncate">{sk.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{sk.vfxDesc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* === TAB 2: FLYING MOUNTS === */}
        {tab === 'weapons' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SPIRIT_WEAPONS.map((wp) => {
              const owned = ownedWeapons.includes(wp.id);
              const equipped = equippedWeaponId === wp.id;
              const selected = previewWeaponId === wp.id;
              return (
                <div
                  key={wp.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setPreviewWeaponId(wp.id);
                    onTriggerVfx?.('mount');
                  }}
                  className={`rounded-2xl bg-slate-900/85 border p-3.5 flex flex-col justify-between gap-2.5 transition cursor-pointer ${
                    selected
                      ? 'border-cyan-400 ring-1 ring-cyan-400/50'
                      : equipped
                        ? 'border-emerald-400/50'
                        : 'border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          RARITY_STYLE_MAP[wp.rarity].badge
                        }`}
                      >
                        {wp.rarity}
                      </span>
                      {equipped ? (
                        <span className="text-[11px] font-bold text-emerald-300">已御风</span>
                      ) : owned ? (
                        <span className="text-[11px] text-cyan-300">已祭炼</span>
                      ) : (
                        <span className="text-[11px] font-mono font-bold text-amber-300">
                          {wp.price} 灵石
                        </span>
                      )}
                    </div>
                    <div className="h-20 rounded-xl bg-slate-950/80 border border-white/5 flex items-center justify-center overflow-hidden mb-2">
                      <WeaponVisual weapon={wp} className="w-28 h-16" />
                    </div>
                    <div className="font-serif-sc text-sm font-bold text-white">{wp.name}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{wp.effectDesc}</div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleWeaponAction(wp);
                    }}
                    className={`w-full py-1.5 rounded-xl font-bold text-xs transition cursor-pointer ${
                      equipped
                        ? 'bg-emerald-500/20 hover:bg-rose-500/20 border border-emerald-400/50 text-emerald-200 hover:text-rose-200'
                        : owned
                          ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                          : 'bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950'
                    }`}
                  >
                    {equipped ? '✓ 驾驭中（点此收起）' : owned ? '踏剑御风' : `祭炼 (${wp.price} 灵石)`}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* === TAB 3: MYTHIC ARTIFACTS === */}
        {tab === 'artifacts' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MYTHIC_ARTIFACTS.map((art) => {
              const owned = ownedArtifacts.includes(art.id);
              const equipped = equippedArtifactId === art.id;
              const selected = previewArtifactId === art.id;
              return (
                <div
                  key={art.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setPreviewArtifactId(art.id);
                    onTriggerVfx?.('artifact');
                  }}
                  className={`rounded-2xl bg-slate-900/85 border p-3.5 flex flex-col justify-between gap-2.5 transition cursor-pointer ${
                    selected
                      ? 'border-amber-400 ring-1 ring-amber-400/50'
                      : equipped
                        ? 'border-emerald-400/50'
                        : 'border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          RARITY_STYLE_MAP[art.rarity].badge
                        }`}
                      >
                        {art.rarity}
                      </span>
                      {equipped ? (
                        <span className="text-[11px] font-bold text-emerald-300">已悬护</span>
                      ) : owned ? (
                        <span className="text-[11px] text-cyan-300">已祭炼</span>
                      ) : (
                        <span className="text-[11px] font-mono font-bold text-amber-300">
                          {art.price} 灵石
                        </span>
                      )}
                    </div>
                    <div className="h-20 rounded-xl bg-slate-950/80 border border-white/5 flex items-center justify-center overflow-hidden mb-2">
                      <WeaponVisual weapon={art} className="w-16 h-16" />
                    </div>
                    <div className="font-serif-sc text-sm font-bold text-white">{art.name}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{art.effectDesc}</div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleArtifactAction(art);
                    }}
                    className={`w-full py-1.5 rounded-xl font-bold text-xs transition cursor-pointer ${
                      equipped
                        ? 'bg-emerald-500/20 hover:bg-rose-500/20 border border-emerald-400/50 text-emerald-200 hover:text-rose-200'
                        : owned
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                          : 'bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950'
                    }`}
                  >
                    {equipped ? '✓ 悬护中（点此收回）' : owned ? '悬护肩侧' : `祭炼 (${art.price} 灵石)`}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* === TAB 4: SPIRIT PETS === */}
        {tab === 'pets' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {PETS.map((p) => {
              const owned = ownedPets.includes(p.id);
              const equipped = equippedPetId === p.id;
              const selected = previewPetId === p.id;
              return (
                <div
                  key={p.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setPreviewPetId(p.id);
                    onTriggerVfx?.('pet');
                  }}
                  className={`rounded-2xl bg-slate-900/85 border p-3.5 flex flex-col justify-between gap-2.5 transition cursor-pointer ${
                    selected
                      ? 'border-emerald-400 ring-1 ring-emerald-400/50'
                      : equipped
                        ? 'border-emerald-400/50'
                        : 'border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          RARITY_STYLE_MAP[p.rarity].badge
                        }`}
                      >
                        {p.rarity} · {p.species}
                      </span>
                      {equipped ? (
                        <span className="text-[11px] font-bold text-emerald-300">随行中</span>
                      ) : owned ? (
                        <span className="text-[11px] text-cyan-300">已契约</span>
                      ) : (
                        <span className="text-[11px] font-mono font-bold text-amber-300">
                          {p.price} 灵石
                        </span>
                      )}
                    </div>
                    <div className="h-24 rounded-xl bg-slate-950/80 border border-white/5 flex items-center justify-center overflow-hidden mb-2">
                      <img src={p.imageUrl} alt={p.name} className="h-20 object-contain" />
                    </div>
                    <div className="font-serif-sc text-sm font-bold text-white">{p.name}</div>
                    <div className="text-[11px] text-emerald-300/90 font-medium">{p.skillName}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5 line-clamp-2">{p.skillDesc}</div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePetAction(p.id, p.name, p.rarity, p.price);
                    }}
                    className={`w-full py-1.5 rounded-xl font-bold text-xs transition cursor-pointer ${
                      equipped
                        ? 'bg-emerald-500/20 hover:bg-rose-500/20 border border-emerald-400/50 text-emerald-200 hover:text-rose-200'
                        : owned
                          ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                          : 'bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950'
                    }`}
                  >
                    {equipped ? '✓ 随行中（点此收回）' : owned ? '伴随出战' : `缔结契约 (${p.price} 灵石)`}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* === TAB 5: IMMORTAL DOMAINS === */}
        {tab === 'domains' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {DOMAINS.map((domain) => {
              const owned = ownedDomains.includes(domain.id);
              const equipped = equippedDomainId === domain.id;
              const purchasable = canPurchaseDomain(domain);
              const affordable = spiritStones >= domain.price;
              const selected = previewDomainId === domain.id;
              return (
                <div
                  key={domain.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setPreviewDomainId(domain.id);
                  }}
                  className={`rounded-2xl bg-slate-900/85 border p-3.5 flex flex-col justify-between gap-2.5 transition cursor-pointer ${
                    selected
                      ? 'ring-1 ring-cyan-300/80 border-cyan-400/70'
                      : equipped
                        ? 'border-cyan-400/50'
                        : 'border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-2">
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold border"
                        style={{
                          color: domain.secondaryColor,
                          backgroundColor: `${domain.color}22`,
                          borderColor: `${domain.color}66`,
                        }}
                      >
                        {domain.elementLabel}
                      </span>
                      {equipped ? (
                        <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-0.5">
                          <Check className="w-3 h-3" /> 已开启
                        </span>
                      ) : owned ? (
                        <span className="text-[11px] text-cyan-300">已拥有</span>
                      ) : purchasable ? (
                        <span className="text-[11px] font-mono font-bold text-amber-300">
                          {domain.price} 灵石
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-fuchsia-300 flex items-center gap-0.5">
                          <Lock className="w-3 h-3" /> 天机抽卡限定
                        </span>
                      )}
                    </div>

                    <div
                      className="h-24 rounded-xl border border-white/5 flex items-center justify-center relative overflow-hidden mb-2"
                      style={{
                        background: `radial-gradient(ellipse at 50% 60%, ${domain.color}2e 0%, #020617 78%)`,
                      }}
                    >
                      <DomainThumbnail
                        kind={domain.vfxKind}
                        textureUrl={domain.textureUrl}
                        fallbackColor={domain.color}
                        alt={domain.name}
                      />
                    </div>

                    <div className="font-serif-sc text-sm font-bold text-white">{domain.name}</div>
                    <div className="text-[10px] font-medium mt-0.5 truncate" style={{ color: domain.secondaryColor }}>
                      {domain.poem}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!owned && !purchasable}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (equipped) {
                        soundEngine.playClick();
                        equipDomain(null);
                        setPreviewDomainId(null);
                        showToast(`已关闭领域【${domain.name}】`);
                      } else if (owned) {
                        soundEngine.playVictory();
                        equipDomain(domain.id);
                        setPreviewDomainId(domain.id);
                        showToast(`已开启领域【${domain.name}】`);
                      } else if (!purchasable) {
                        showToast('该仙道领域需通过「天机抽卡」获得');
                      } else if (!affordable) {
                        soundEngine.playWrong();
                        showToast(`灵石不足，还差 ${domain.price - spiritStones} 灵石`);
                      } else if (unlockDomain(domain.id)) {
                        soundEngine.playVictory();
                        setPreviewDomainId(domain.id);
                        showToast(`购得领域【${domain.name}】，已开启！`);
                      }
                    }}
                    className={`w-full py-1.5 rounded-xl font-bold text-xs transition ${
                      !owned && !purchasable
                        ? 'bg-slate-800/80 text-slate-500 border border-slate-700 cursor-not-allowed'
                        : equipped
                          ? 'bg-emerald-500/20 hover:bg-rose-500/20 border border-emerald-400/50 text-emerald-200 hover:text-rose-200 cursor-pointer'
                          : owned
                            ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 cursor-pointer'
                            : 'bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950 cursor-pointer'
                    }`}
                  >
                    {equipped
                      ? '✓ 领域已开启（点击关闭）'
                      : owned
                        ? '开启领域'
                        : purchasable
                          ? `购买领域 (${domain.price} 灵石)`
                          : '天机抽卡专属'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
