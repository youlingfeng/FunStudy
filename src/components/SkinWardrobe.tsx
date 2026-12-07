import React, { useState } from 'react';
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
import { CHARACTERS } from '../data/characters';
import { DOMAINS, getDomainById } from '../data/domains';
import { PETS } from '../data/pets';
import { getSkinsForCharacter, RARITY_STYLE_MAP } from '../data/skins';
import {
  getArtifactById,
  getSpiritWeaponById,
  MYTHIC_ARTIFACTS,
  SPIRIT_WEAPONS,
} from '../data/weapons';
import { useShallow } from 'zustand/react/shallow';
import { soundEngine } from '../engines/soundEngine';
import { useGameStore } from '../store/useGameStore';
import type { WeaponDef } from '../types/game';
import { DomainThumbnail } from './DomainShaderCanvas';
import { HeroAuraDisplay } from './HeroAuraDisplay';
import { HeroCardVfxOverlay } from './HeroCardVfxOverlay';
import { ModularHeroAvatar } from './ModularHeroAvatar';
import { WeaponVisual } from './WeaponVisual';
import { useHeroCardShowcase } from '../hooks/useHeroCardShowcase';

interface SkinWardrobeProps {
  onBack: () => void;
}

type WardrobeTab = 'skins' | 'weapons' | 'artifacts' | 'pets' | 'domains';

export const SkinWardrobe: React.FC<SkinWardrobeProps> = ({ onBack }) => {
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
    equipDomain,
    unlockDomain,
    avatarStyle,
    setAvatarStyle,
    p2CharacterId,
    equipCharacter,
    setP2Character,
    unlockCharacter,
    equipSkin,
    unlockSkin,
    equipWeapon,
    unlockWeapon,
    equipArtifact,
    unlockArtifact,
    equipPet,
    unlockPet,
    addDevTestStones,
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
      equipDomain: s.equipDomain,
      unlockDomain: s.unlockDomain,
      avatarStyle: s.avatarStyle,
      setAvatarStyle: s.setAvatarStyle,
      p2CharacterId: s.p2CharacterId,
      equipCharacter: s.equipCharacter,
      setP2Character: s.setP2Character,
      unlockCharacter: s.unlockCharacter,
      equipSkin: s.equipSkin,
      unlockSkin: s.unlockSkin,
      equipWeapon: s.equipWeapon,
      unlockWeapon: s.unlockWeapon,
      equipArtifact: s.equipArtifact,
      unlockArtifact: s.unlockArtifact,
      equipPet: s.equipPet,
      unlockPet: s.unlockPet,
      addDevTestStones: s.addDevTestStones,
    }))
  );

  const isLocalDev =
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname);

  const [tab, setTab] = useState<WardrobeTab>('skins');
  const [selectedCharId, setSelectedCharId] = useState(equippedCharacterId);
  const [previewSkinId, setPreviewSkinId] = useState(
    equippedSkins[equippedCharacterId] ?? 'lin_t1'
  );
  const [previewWeaponId, setPreviewWeaponId] = useState<string | null | undefined>(undefined);
  const [previewDomainId, setPreviewDomainId] = useState<string | null>(equippedDomainId);
  const [previewArtifactId, setPreviewArtifactId] = useState<string | null | undefined>(undefined);
  const [previewPetId, setPreviewPetId] = useState<string | null>(equippedPetId);
  const [toast, setToast] = useState<string | null>(null);

  const activeChar = CHARACTERS.find((c) => c.id === selectedCharId) ?? CHARACTERS[0];
  const charSkins = getSkinsForCharacter(activeChar.id);
  const previewSkin = charSkins.find((s) => s.id === previewSkinId) ?? charSkins[0];
  const activeWeapon = getSpiritWeaponById(equippedWeaponId);
  const previewWeapon =
    previewWeaponId === undefined ? activeWeapon : getSpiritWeaponById(previewWeaponId);
  const activeArtifact = getArtifactById(equippedArtifactId);
  const previewArtifact =
    previewArtifactId === undefined ? activeArtifact : getArtifactById(previewArtifactId);
  const activePet = PETS.find((p) => p.id === equippedPetId) ?? null;
  const previewPet = PETS.find((p) => p.id === previewPetId) ?? null;
  const equippedDomain = getDomainById(equippedDomainId);
  const previewDomain = getDomainById(previewDomainId);

  const showcaseWeapon = tab === 'skins' ? activeWeapon : previewWeapon;
  const showcaseArtifact = tab === 'skins' ? activeArtifact : previewArtifact;
  const showcasePet = tab === 'pets' ? previewPet : activePet;
  const wardrobeShowcase = useHeroCardShowcase({
    weapon: showcaseWeapon,
    artifact: showcaseArtifact,
    pet: showcasePet,
    autoSchedule: false,
    triggerOnChange: true,
  });

  const isCharOwned = ownedCharacters.includes(activeChar.id);
  const isCharEquipped = equippedCharacterId === activeChar.id;
  const isSkinOwned = ownedSkins.includes(previewSkin.id);
  const isSkinEquipped = equippedSkins[activeChar.id] === previewSkin.id;

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2400);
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
      const alreadyPreviewing = previewWeapon?.id === wp.id;
      equipWeapon(wp.id);
      setPreviewWeaponId(wp.id);
      if (alreadyPreviewing) wardrobeShowcase.triggerMount(false);
      showToast(`已踏上御风飞行器【${wp.rarity} · ${wp.name}】！`);
    } else if (unlockWeapon(wp.id)) {
      soundEngine.playVictory();
      const alreadyPreviewing = previewWeapon?.id === wp.id;
      setPreviewWeaponId(wp.id);
      if (alreadyPreviewing) wardrobeShowcase.triggerMount(false);
      showToast(`祭炼成功！已御风驾驭【${wp.rarity} · ${wp.name}】！`);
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
      const alreadyPreviewing = previewArtifact?.id === art.id;
      equipArtifact(art.id);
      setPreviewArtifactId(art.id);
      if (alreadyPreviewing) wardrobeShowcase.triggerArtifact(false);
      showToast(`已悬护上古法宝【${art.rarity} · ${art.name}】！`);
    } else if (unlockArtifact(art.id)) {
      soundEngine.playVictory();
      const alreadyPreviewing = previewArtifact?.id === art.id;
      setPreviewArtifactId(art.id);
      if (alreadyPreviewing) wardrobeShowcase.triggerArtifact(false);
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
      showToast(`灵宠【${rarity} · ${petName}】已伴随出战！`);
    } else if (unlockPet(petId)) {
      soundEngine.playVictory();
      setPreviewPetId(petId);
      showToast(`购买契约成功！【${rarity} · ${petName}】已伴随出战！`);
    } else {
      soundEngine.playWrong();
      showToast(`灵石不足，还差 ${price - spiritStones} 灵石！`);
    }
  };

  const handlePreviewPet = (petId: string) => {
    soundEngine.playClick();
    setPreviewPetId(petId);
    if (previewPetId === petId) wardrobeShowcase.triggerPet(true);
  };

  return (
    <div className="min-h-screen w-full bg-[#070b16] text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="px-4 md:px-8 py-4 border-b border-slate-800/80 bg-slate-950/75 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-sm font-medium transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> 返回仙殿
            </button>
            <div>
              <h1 className="font-calligraphy text-2xl md:text-3xl text-amber-200 tracking-wider">
                万宝仙阁 · 仙裳 · 御风 · 法宝 · 灵宠 · 领域
              </h1>
              <p className="text-xs text-slate-400">
                仙裳、脚底御风飞行器、左上角法宝、右下角灵宠均为纯外观与炫酷特效装饰，全门派通用、无属性加成！
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Avatar Model Style Toggle (Default Portrait vs Modular 2D Paper-Doll) */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-cyan-500/40 text-[11px]">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setAvatarStyle('portrait');
                }}
                className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                  avatarStyle === 'portrait'
                    ? 'bg-purple-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                原版立绘
              </button>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setAvatarStyle('modular');
                }}
                className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                  avatarStyle === 'modular'
                    ? 'bg-cyan-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                2D分层换装
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
              {(
                [
                  { id: 'skins', label: '门派仙裳 (36)', icon: Shirt },
                  { id: 'weapons', label: `御风飞行 (${SPIRIT_WEAPONS.length})`, icon: Wind },
                  { id: 'artifacts', label: `上古法宝 (${MYTHIC_ARTIFACTS.length})`, icon: Gem },
                  { id: 'pets', label: `灵宠仙兽 (${PETS.length})`, icon: Cat },
                  { id: 'domains', label: `仙道领域 (${DOMAINS.length})`, icon: Orbit },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setTab(t.id);
                    }}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      tab === t.id
                        ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-200 font-bold text-sm">
              <Coins className="w-4 h-4 text-amber-300" />
              <span>{spiritStones} 灵石</span>
              {isLocalDev && (
                <button
                  onClick={() => {
                    soundEngine.playVictory();
                    addDevTestStones(100000);
                    showToast('已发放 +100,000 本地测试灵石！');
                  }}
                  title="仅本地 localhost 开发环境可见，线上生产包自动剔除"
                  className="ml-1 px-2 py-0.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black transition cursor-pointer"
                >
                  +10万测试
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-2.5 rounded-full bg-amber-400 text-slate-950 font-bold text-sm shadow-2xl">
          {toast}
        </div>
      )}

      {/* ===== TAB 1: 6 SECTS x 6 SKINS ===== */}
      {tab === 'skins' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT: 6 Sect Selector & Live Tier Aura Showcase */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-2">
              {CHARACTERS.map((char) => {
                const selected = char.id === activeChar.id;
                const owned = ownedCharacters.includes(char.id);
                return (
                  <button
                    key={char.id}
                    onClick={() => handleSelectHeroTab(char.id)}
                    className={`relative px-2.5 py-2 rounded-xl border text-left transition cursor-pointer ${
                      selected
                        ? 'bg-cyan-500/20 border-cyan-400 text-white shadow-[0_0_20px_rgba(34,211,238,0.2)]'
                        : 'bg-slate-900/80 border-slate-800 hover:border-slate-600 text-slate-300'
                    }`}
                  >
                    <div className="text-[10px] text-cyan-300 font-medium truncate">
                      {char.sect}
                    </div>
                    <div className="font-serif-sc font-bold text-sm flex items-center justify-between">
                      <span>{char.name}</span>
                      {!owned && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="relative flex-1 min-h-[430px] rounded-2xl border border-slate-700/70 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 overflow-hidden flex flex-col items-center justify-between pt-12 pb-4 px-5">
              <div
                className="absolute inset-0 transition-all duration-500"
                style={{
                  background: equippedDomain
                    ? `radial-gradient(circle at 50% 45%, ${equippedDomain.cardGlow} 0%, transparent 68%)`
                    : 'radial-gradient(circle at 50% 45%, rgba(148,163,184,0.12) 0%, transparent 62%)',
                }}
              />
              <div className="absolute top-3 left-4 right-4 flex items-center justify-between z-20">
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                    RARITY_STYLE_MAP[previewSkin.rarity].badge
                  }`}
                >
                  {previewSkin.rarity} · {previewSkin.name}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-slate-950/80 border border-white/10 text-[11px] text-amber-200 font-semibold">
                  出招特效 Lv.{previewSkin.vfxTier}
                </span>
              </div>

              <div className="relative z-10 my-auto pt-7 sm:pt-9 pb-1 flex items-center justify-center">
                <HeroAuraDisplay
                  skin={previewSkin}
                  weapon={activeWeapon}
                  showWeapon={Boolean(activeWeapon)}
                  artifact={activeArtifact}
                  showArtifact={Boolean(activeArtifact)}
                  sizeClass="h-72 md:h-80"
                  pet={activePet}
                  showPet={Boolean(activePet)}
                  artifactPulseKey={wardrobeShowcase.artifactPulseKey}
                  petOrbitKey={wardrobeShowcase.petOrbitKey}
                  mountFlyInKey={wardrobeShowcase.mountFlyInKey}
                  onArtifactClick={() => wardrobeShowcase.triggerArtifact(true)}
                  onPetClick={() => wardrobeShowcase.triggerPet(true)}
                  onMountClick={() => wardrobeShowcase.triggerMount(true)}
                />
              </div>

              <HeroCardVfxOverlay
                event={wardrobeShowcase.vfxEvent}
                className="absolute inset-0 w-full h-full z-[24]"
              />

              <div className="relative z-20 w-full text-center">
                <div className="font-serif-sc text-lg font-bold text-white">
                  {activeChar.title} · {activeChar.name}
                </div>
                <p className="text-xs text-amber-200/90 mt-1">{previewSkin.vfxDesc}</p>
              </div>
            </div>
          </div>

          {/* RIGHT: Hero Attributes + 6-Tier Skin Grid */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div>
                  <div className="text-xs text-cyan-400 font-semibold">{activeChar.sect}</div>
                  <h2 className="font-serif-sc text-lg font-bold text-white">
                    {activeChar.name} · 门派特性与绝学
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  {!isCharOwned ? (
                    <button
                      onClick={handleUnlockChar}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg transition cursor-pointer"
                    >
                      <Coins className="w-4 h-4" /> 消耗 {activeChar.unlockCost} 灵石迎请
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={() => {
                          soundEngine.playClick();
                          equipCharacter(activeChar.id);
                          showToast(`1P 已切换为 ${activeChar.name}`);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          isCharEquipped
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                            : 'bg-cyan-500/20 hover:bg-cyan-500/30 border-cyan-400/60 text-cyan-200'
                        }`}
                      >
                        {isCharEquipped ? '✓ 当前 1P 出战' : '设为 1P 出战'}
                      </button>
                      <button
                        onClick={() => {
                          soundEngine.playClick();
                          setP2Character(activeChar.id);
                          showToast(`同屏 2P 已设为 ${activeChar.name}`);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          p2CharacterId === activeChar.id
                            ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                            : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
                        }`}
                      >
                        {p2CharacterId === activeChar.id ? '✓ 当前 2P' : '设为双人 2P'}
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="mb-3 rounded-xl bg-slate-950/70 border border-slate-800 px-3.5 py-2.5 text-xs text-slate-300 leading-relaxed flex flex-wrap items-center justify-between gap-2">
                <span>{activeChar.bio}</span>
                <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 text-[10px] font-bold shrink-0">
                  纯外观特效 · 零属性加成
                </span>
              </div>

              <div className="rounded-xl bg-gradient-to-r from-amber-500/10 via-purple-500/10 to-cyan-500/10 border border-amber-400/30 px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-amber-300 font-bold text-xs">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>门派绝学 · 【{activeChar.ultimate.name}】</span>
                  <span className="font-normal text-amber-200/80">
                    ({activeChar.ultimate.subtitle})
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 mt-1">{activeChar.ultimate.description}</p>
              </div>
            </div>

            {/* 6 Skins Grid */}
            <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 flex-1 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-serif-sc text-base font-bold text-white">
                  {activeChar.name} · 六品专属皮肤（共 6 套）
                </h3>
                <span className="text-xs text-slate-400">点击预览光环与特效</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-4">
                {charSkins.map((skin) => {
                  const owned = ownedSkins.includes(skin.id);
                  const equipped = equippedSkins[activeChar.id] === skin.id;
                  const active = previewSkin.id === skin.id;
                  const rStyle = RARITY_STYLE_MAP[skin.rarity];
                  return (
                    <button
                      key={skin.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setPreviewSkinId(skin.id);
                      }}
                      className={`relative rounded-xl border p-2.5 text-left transition flex flex-col justify-between cursor-pointer ${
                        active
                          ? `bg-slate-800/95 ${rStyle.border} ring-1 ring-amber-300/60`
                          : 'bg-slate-950/75 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${rStyle.badge}`}>
                          {skin.rarity}
                        </span>
                        {equipped ? (
                          <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-0.5">
                            <Check className="w-3 h-3" /> 已穿戴
                          </span>
                        ) : owned ? (
                          <span className="text-[10px] text-cyan-300">已拥有</span>
                        ) : (
                          <span className="text-[10px] text-amber-300 font-mono font-bold">
                            {skin.price} 灵石
                          </span>
                        )}
                      </div>

                      <div className="h-24 flex items-center justify-center my-1 relative">
                        <div
                          className="absolute inset-2 rounded-full blur-md opacity-35"
                          style={{ backgroundColor: skin.palette.primary }}
                        />
                        {avatarStyle === 'modular' ? (
                          <ModularHeroAvatar
                            skin={skin}
                            weapon={activeWeapon}
                            className="relative h-full w-auto"
                          />
                        ) : (
                          <img
                            src={skin.imageUrl}
                            alt={skin.name}
                            loading="lazy"
                            decoding="async"
                            style={{ filter: skin.imageFilter }}
                            className="relative h-full w-auto object-contain drop-shadow"
                          />
                        )}
                      </div>

                      <div>
                        <div className="font-serif-sc font-bold text-xs text-white truncate">
                          {skin.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate mt-0.5">
                          纯外观 · 出招特效 Lv.{skin.vfxTier}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
                <div className="text-xs text-slate-300">
                  当前预览：<strong className="text-amber-200">{previewSkin.rarity}·{previewSkin.name}</strong>
                </div>
                <button
                  onClick={handleSkinAction}
                  disabled={isSkinEquipped && isCharOwned}
                  className={`px-5 py-2 rounded-xl font-bold text-sm transition cursor-pointer disabled:opacity-60 disabled:cursor-default ${
                    isSkinEquipped
                      ? 'bg-emerald-600/30 border border-emerald-400/50 text-emerald-200'
                      : isSkinOwned
                        ? 'bg-gradient-to-r from-cyan-500 to-blue-500 hover:brightness-110 text-slate-950 shadow-lg'
                        : 'bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950 shadow-lg'
                  }`}
                >
                  {isSkinEquipped
                    ? '已穿戴该皮肤'
                    : isSkinOwned
                      ? '立即穿戴并出战'
                      : `兑换皮肤 (${previewSkin.price} 灵石)`}
                </button>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* ===== TAB 2: 5 UNDERFOOT WIND-RIDING FLYING SWORD MOUNTS (御风飞行) ===== */}
      {tab === 'weapons' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Live Underfoot Flying Mount Showcase */}
          <div className="lg:col-span-5 lg:sticky lg:top-6 rounded-2xl border border-cyan-500/40 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 p-5 flex flex-col items-center justify-between relative overflow-hidden min-h-[500px]">
            <div className="w-full flex items-center justify-between z-20 gap-2">
              <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-xs font-bold text-cyan-200 shrink-0">
                脚底御风实装预览
              </span>
              <span className="text-xs text-amber-300 font-bold truncate">
                {previewWeapon ? `${previewWeapon.rarity}·${previewWeapon.name}` : '落地步履状态'}
              </span>
            </div>

            {/* Quick All-6-Sects & Skin Switcher for Live Flying Mount Preview */}
            <div className="w-full space-y-1.5 mt-2 z-20">
              <div className="flex flex-wrap items-center justify-center gap-1">
                {CHARACTERS.map((c) => {
                  const active = activeChar.id === c.id;
                  return (
                    <button
                      key={c.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedCharId(c.id);
                        const skins = getSkinsForCharacter(c.id);
                        setPreviewSkinId(equippedSkins[c.id] ?? skins[0]?.id ?? c.defaultSkinId);
                      }}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                        active
                          ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                          : 'bg-slate-900/90 text-slate-300 border-slate-700 hover:border-cyan-400/60'
                      }`}
                    >
                      {c.name}
                    </button>
                  );
                })}
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setPreviewWeaponId(null);
                  }}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    !previewWeapon
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-900/90 text-slate-300 border-slate-700 hover:border-amber-400/60'
                  }`}
                >
                  落地预览
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-1">
                {charSkins.map((sk) => {
                  const isCurrent = previewSkin.id === sk.id;
                  return (
                    <button
                      key={sk.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setPreviewSkinId(sk.id);
                      }}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-medium border transition cursor-pointer ${
                        isCurrent
                          ? 'bg-purple-500/35 text-amber-200 border-amber-400/60'
                          : 'bg-slate-900/80 text-slate-300 border-slate-700 hover:border-cyan-400/50'
                      }`}
                    >
                      {sk.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="relative z-10 mt-6 mb-1 flex items-center justify-center">
              <HeroAuraDisplay
                skin={previewSkin}
                weapon={previewWeapon}
                showWeapon={Boolean(previewWeapon)}
                artifact={previewArtifact}
                showArtifact={Boolean(previewArtifact)}
                sizeClass="h-68 md:h-76"
                pet={activePet}
                showPet={Boolean(activePet)}
                artifactPulseKey={wardrobeShowcase.artifactPulseKey}
                petOrbitKey={wardrobeShowcase.petOrbitKey}
                mountFlyInKey={wardrobeShowcase.mountFlyInKey}
                onArtifactClick={() => wardrobeShowcase.triggerArtifact(true)}
                onPetClick={() => wardrobeShowcase.triggerPet(true)}
                onMountClick={() => wardrobeShowcase.triggerMount(true)}
              />
            </div>

            <HeroCardVfxOverlay
              event={wardrobeShowcase.vfxEvent}
              className="absolute inset-0 w-full h-full z-[24]"
            />

            <div className="w-full rounded-xl bg-slate-900/90 border border-white/10 p-3 text-center z-20 space-y-1">
              <div className="text-xs font-bold text-white">
                {previewWeapon
                  ? `☁ 御风飞行 · ${previewWeapon.originMyth}`
                  : '当前未踏御风飞行器，点击右侧飞剑即刻踏剑凌空！'}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {previewWeapon
                  ? `御风特效【${previewWeapon.effectName}】：${previewWeapon.effectDesc}`
                  : '全部 6 大门派、36 套仙裳均支持脚踏御风飞行器，与左上角法宝、右下角灵宠同装凌空！'}
              </p>
            </div>
          </div>

          {/* 5 High-Res Underfoot Flying Mounts Grid */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif-sc text-lg font-bold text-white flex items-center gap-2">
                  <Wind className="w-5 h-5 text-cyan-300" /> 御风飞行阁（{SPIRIT_WEAPONS.length} 件神话脚底飞行器）
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  纯外观与御风流云特效装饰：装备后悬浮于人物脚底踏剑凌空，全门派 36 套立绘通用，可与左上角法宝、右下角灵宠同时佩戴！
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {SPIRIT_WEAPONS.map((wp) => {
                const owned = ownedWeapons.includes(wp.id);
                const equipped = equippedWeaponId === wp.id;
                const isPreviewing = previewWeapon?.id === wp.id;
                const rStyle = RARITY_STYLE_MAP[wp.rarity];
                return (
                  <div
                    key={wp.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setPreviewWeaponId(wp.id);
                    }}
                    className={`rounded-2xl bg-slate-900/85 border p-4 flex flex-col justify-between gap-3 transition cursor-pointer ${
                      isPreviewing
                        ? `${rStyle.border} ring-1 ring-cyan-300/80`
                        : equipped
                          ? rStyle.border
                          : 'border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-2">
                        <div className="flex items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${rStyle.badge}`}>
                            {wp.rarity}·T{wp.tier}
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold border bg-sky-500/15 border-sky-400/40 text-sky-200">
                            脚底飞行器
                          </span>
                        </div>
                        {equipped ? (
                          <span className="text-xs font-bold text-emerald-300 flex items-center gap-0.5 shrink-0">
                            <Check className="w-3.5 h-3.5" /> 御风中
                          </span>
                        ) : owned ? (
                          <span className="text-xs text-cyan-300 shrink-0">已祭炼</span>
                        ) : (
                          <span className="text-xs font-mono font-bold text-amber-300 shrink-0">
                            {wp.price} 灵石
                          </span>
                        )}
                      </div>

                      <div className="h-32 rounded-xl bg-slate-950/80 border border-white/5 flex items-center justify-center relative overflow-hidden mb-2.5 px-3">
                        <WeaponVisual weapon={wp} className="w-44 h-28" />
                      </div>

                      <div className="font-serif-sc text-base font-bold text-white">{wp.name}</div>
                      <div className="text-[10px] text-cyan-300/85 truncate mt-0.5">
                        {wp.originMyth}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] mt-1">
                        <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 font-semibold">
                          脚底御风飞行 · 专属特效
                        </span>
                      </div>

                      <div className="mt-2.5 rounded-xl bg-slate-950/75 border border-slate-800 p-2">
                        <div className="text-[11px] font-bold text-cyan-200 flex items-center gap-1">
                          <Sparkles className="w-3 h-3" /> 御风特效：【{wp.effectName}】
                        </div>
                        <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">
                          {wp.effectDesc}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleWeaponAction(wp);
                      }}
                      className={`w-full py-2 rounded-xl font-bold text-xs transition cursor-pointer ${
                        equipped
                          ? 'bg-emerald-500/20 hover:bg-rose-500/20 border border-emerald-400/50 hover:border-rose-400/50 text-emerald-200 hover:text-rose-200'
                          : owned
                            ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                            : 'bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950'
                      }`}
                    >
                      {equipped
                        ? '✓ 已御风出战（点击收起）'
                        : owned
                          ? '立即踏剑御风'
                          : `购买祭炼 (${wp.price} 灵石)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </main>
      )}

      {/* ===== TAB 3: 5 INDEPENDENT SHOULDER-FLOATING MYTHIC ARTIFACTS (上古法宝) ===== */}
      {tab === 'artifacts' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Live Top-Left Artifact Preview (Simultaneous with Underfoot Flying Mount + Bottom-Right Pet!) */}
          <div className="lg:col-span-5 lg:sticky lg:top-6 rounded-2xl border border-amber-400/40 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 p-5 flex flex-col items-center justify-between relative overflow-hidden min-h-[480px]">
            <div className="w-full flex items-center justify-between z-20 gap-2">
              <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-xs font-bold text-amber-200 shrink-0">
                左上角法宝三件套预览
              </span>
              <span className="text-xs text-amber-300 font-bold truncate">
                {previewArtifact ? `${previewArtifact.rarity}·${previewArtifact.name}` : '未悬护法宝'}
              </span>
            </div>

            <div className="relative z-10 mt-6 mb-1 flex items-center justify-center">
              <HeroAuraDisplay
                skin={previewSkin}
                weapon={previewWeapon}
                showWeapon={Boolean(previewWeapon)}
                artifact={previewArtifact}
                showArtifact={Boolean(previewArtifact)}
                sizeClass="h-68 md:h-76"
                pet={activePet}
                showPet={Boolean(activePet)}
                artifactPulseKey={wardrobeShowcase.artifactPulseKey}
                petOrbitKey={wardrobeShowcase.petOrbitKey}
                mountFlyInKey={wardrobeShowcase.mountFlyInKey}
                onArtifactClick={() => wardrobeShowcase.triggerArtifact(true)}
                onPetClick={() => wardrobeShowcase.triggerPet(true)}
                onMountClick={() => wardrobeShowcase.triggerMount(true)}
              />
            </div>

            <HeroCardVfxOverlay
              event={wardrobeShowcase.vfxEvent}
              className="absolute inset-0 w-full h-full z-[24]"
            />

            <div className="w-full rounded-xl bg-slate-900/90 border border-white/10 p-3 text-center z-20 space-y-1">
              <div className="text-xs font-bold text-white">
                {previewArtifact
                  ? `✦ 上古法宝 · ${previewArtifact.originMyth}`
                  : '点击右侧任意上古法宝，实时预览左上角悬护与三件套同装效果！'}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {previewArtifact
                  ? `法宝神通【${previewArtifact.effectName}】：${previewArtifact.effectDesc}`
                  : '上古法宝拥有独立装备槽，可与「御风飞行」「灵宠仙兽」同时佩戴，战斗中双特效齐发！'}
              </p>
            </div>
          </div>

          {/* 5 Mythic Artifacts Grid */}
          <div className="lg:col-span-7 space-y-4">
            <div>
              <h2 className="font-serif-sc text-lg font-bold text-white flex items-center gap-2">
                <Gem className="w-5 h-5 text-amber-300" /> 上古法宝殿（5 件神话镇世法宝）
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                纯外观悬护装饰：悬浮护持于人物左上角，可与脚底御风飞行器、右下角灵宠同时佩戴，进攻时绽放专属神通视觉特效！
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {MYTHIC_ARTIFACTS.map((art) => {
                const owned = ownedArtifacts.includes(art.id);
                const equipped = equippedArtifactId === art.id;
                const isPreviewing = previewArtifact?.id === art.id;
                const rStyle = RARITY_STYLE_MAP[art.rarity];
                return (
                  <div
                    key={art.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setPreviewArtifactId(art.id);
                    }}
                    className={`rounded-2xl bg-slate-900/85 border p-4 flex flex-col justify-between gap-3 transition cursor-pointer ${
                      isPreviewing
                        ? `${rStyle.border} ring-1 ring-amber-300/80`
                        : equipped
                          ? rStyle.border
                          : 'border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-2">
                        <div className="flex items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${rStyle.badge}`}>
                            {art.rarity}·T{art.tier}
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold border bg-amber-500/15 border-amber-400/40 text-amber-200">
                            肩悬法宝
                          </span>
                        </div>
                        {equipped ? (
                          <span className="text-xs font-bold text-emerald-300 flex items-center gap-0.5 shrink-0">
                            <Check className="w-3.5 h-3.5" /> 已悬护
                          </span>
                        ) : owned ? (
                          <span className="text-xs text-cyan-300 shrink-0">已祭炼</span>
                        ) : (
                          <span className="text-xs font-mono font-bold text-amber-300 shrink-0">
                            {art.price} 灵石
                          </span>
                        )}
                      </div>

                      <div className="h-32 rounded-xl bg-slate-950/80 border border-white/5 flex items-center justify-center relative overflow-hidden mb-2.5">
                        <WeaponVisual weapon={art} className="w-28 h-28" />
                      </div>

                      <div className="font-serif-sc text-base font-bold text-white">{art.name}</div>
                      <div className="text-[10px] text-amber-300/85 truncate mt-0.5">
                        {art.originMyth}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] mt-1">
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-200 font-semibold">
                          左上角悬护 · 视觉特效
                        </span>
                      </div>

                      <div className="mt-2.5 rounded-xl bg-slate-950/75 border border-slate-800 p-2">
                        <div className="text-[11px] font-bold text-amber-200 flex items-center gap-1">
                          <Sparkles className="w-3 h-3" /> 法宝神通：【{art.effectName}】
                        </div>
                        <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">
                          {art.effectDesc}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleArtifactAction(art);
                      }}
                      className={`w-full py-2 rounded-xl font-bold text-xs transition cursor-pointer ${
                        equipped
                          ? 'bg-emerald-500/20 hover:bg-rose-500/20 border border-emerald-400/50 hover:border-rose-400/50 text-emerald-200 hover:text-rose-200'
                          : owned
                            ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                            : 'bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950'
                      }`}
                    >
                      {equipped
                        ? '✓ 已悬护出战（点击收回）'
                        : owned
                          ? '立即装备悬护'
                          : `购买祭炼 (${art.price} 灵石)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </main>
      )}

      {/* ===== TAB 3: 6 SPIRIT PETS ===== */}
      {tab === 'pets' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Live hero card with pet companion preview */}
          <div className="lg:col-span-5 lg:sticky lg:top-6 rounded-2xl border border-cyan-400/40 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 p-5 flex flex-col items-center justify-between relative overflow-hidden min-h-[480px]">
            <div
              className="absolute inset-0 transition-all duration-500 pointer-events-none"
              style={{
                background: previewPet
                  ? `radial-gradient(circle at 50% 46%, ${previewPet.vfxColor}33 0%, transparent 68%)`
                  : 'radial-gradient(circle at 50% 46%, rgba(148,163,184,0.1) 0%, transparent 60%)',
              }}
            />
            <div className="w-full flex items-center justify-between z-20 gap-2">
              <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-xs font-bold text-cyan-200 shrink-0">
                灵宠伴随实时预览
              </span>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setPreviewPetId(null);
                }}
                className="px-2.5 py-1 rounded-full text-[11px] font-bold border border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-400/60 cursor-pointer"
              >
                无灵宠对比
              </button>
            </div>

            <div className="relative z-10 mt-6 mb-1 flex items-center justify-center">
              <HeroAuraDisplay
                skin={previewSkin}
                weapon={activeWeapon}
                showWeapon={Boolean(activeWeapon)}
                artifact={activeArtifact}
                showArtifact={Boolean(activeArtifact)}
                sizeClass="h-72 md:h-80"
                pet={previewPet}
                showPet={Boolean(previewPet)}
                artifactPulseKey={wardrobeShowcase.artifactPulseKey}
                petOrbitKey={wardrobeShowcase.petOrbitKey}
                mountFlyInKey={wardrobeShowcase.mountFlyInKey}
                onArtifactClick={() => wardrobeShowcase.triggerArtifact(true)}
                onPetClick={() => wardrobeShowcase.triggerPet(true)}
                onMountClick={() => wardrobeShowcase.triggerMount(true)}
              />
              <HeroCardVfxOverlay
                event={wardrobeShowcase.vfxEvent}
                className="absolute inset-0 w-full h-full z-[24]"
              />
            </div>

            <div className="w-full rounded-xl bg-slate-900/90 border border-white/10 p-3 text-center z-20 space-y-1">
              <div className="text-xs font-bold text-white flex items-center justify-center gap-1.5">
                {previewPet ? (
                  <>
                    <span style={{ color: previewPet.vfxColor }}>◆</span>
                    {previewPet.rarity} · {previewPet.name}（{previewPet.species}）
                    {equippedPetId === previewPet.id && (
                      <span className="text-emerald-300">· 伴随出战中</span>
                    )}
                  </>
                ) : (
                  '当前无灵宠随行 · 点击右侧灵宠卡片预览'
                )}
              </div>
              <p className="text-[11px] text-amber-200/85 leading-relaxed">
                {previewPet
                  ? `「${previewPet.skillName}」— ${previewPet.skillDesc}`
                  : '六只灵宠均为纯外观伴随装饰，悬浮于人物右下角，无属性加成。'}
              </p>
            </div>
          </div>

          {/* RIGHT: pet cards */}
          <div className="lg:col-span-7">
            <div className="mb-4">
              <h2 className="font-serif-sc text-xl font-bold text-white">
                灵宠仙兽阁（六只纯外观伴随灵宠）
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                点击卡片在左侧人物身上实时预览伴随效果！灵宠悬浮于人物右下角出战，纯外观与炫酷特效装饰（无属性加成），每次答对时灵宠都会飞身绽放专属灵光特效。
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {PETS.map((pet) => {
                const owned = ownedPets.includes(pet.id);
                const equipped = equippedPetId === pet.id;
                const previewing = previewPetId === pet.id;
                const rStyle = RARITY_STYLE_MAP[pet.rarity];
                return (
                  <div
                    key={pet.id}
                    onClick={() => handlePreviewPet(pet.id)}
                    className={`rounded-2xl bg-slate-900/85 border p-5 flex flex-col justify-between gap-4 transition cursor-pointer ${
                      previewing
                        ? 'ring-1 ring-cyan-300/80 border-cyan-400/60'
                        : equipped
                          ? rStyle.border
                          : 'border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${rStyle.badge}`}>
                          {pet.rarity} · {pet.species}
                        </span>
                        {equipped ? (
                          <span className="text-xs font-bold text-emerald-300 flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" /> 伴随出战
                          </span>
                        ) : owned ? (
                          <span className="text-xs text-cyan-300">已契约</span>
                        ) : (
                          <span className="text-xs font-mono font-bold text-amber-300">
                            {pet.price} 灵石
                          </span>
                        )}
                      </div>

                      <div className="h-36 rounded-xl bg-slate-950/80 border border-white/5 flex items-center justify-center relative overflow-hidden mb-3">
                        <div
                          className="absolute inset-4 rounded-full blur-xl opacity-35"
                          style={{ backgroundColor: pet.vfxColor }}
                        />
                        <img
                          src={pet.imageUrl}
                          alt={pet.name}
                          loading="lazy"
                          decoding="async"
                          className="relative z-10 h-28 w-auto object-contain anim-pet-left drop-shadow-[0_8px_16px_rgba(0,0,0,0.85)]"
                        />
                      </div>

                      <div className="font-serif-sc text-lg font-bold text-white">
                        {pet.species} · {pet.name}
                      </div>

                      <div className="flex flex-wrap gap-1.5 mt-2 text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 font-semibold">
                          人物右下角伴随 · 纯外观特效
                        </span>
                      </div>

                      <div className="mt-3 rounded-xl bg-slate-950/75 border border-slate-800 p-2.5">
                        <div className="text-xs font-bold text-cyan-200 flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5" /> 灵宠神通：【{pet.skillName}】
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                          {pet.skillDesc}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePetAction(pet.id, pet.name, pet.rarity, pet.price);
                      }}
                      className={`w-full py-2.5 rounded-xl font-bold text-sm transition cursor-pointer ${
                        equipped
                          ? 'bg-emerald-500/20 hover:bg-rose-500/20 border border-emerald-400/50 hover:border-rose-400/50 text-emerald-200 hover:text-rose-200'
                          : owned
                            ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                            : 'bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950'
                      }`}
                    >
                      {equipped
                        ? '✓ 伴随出战（点击收回）'
                        : owned
                          ? '召唤伴随出战'
                          : `购买契约 (${pet.price} 灵石)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </main>
      )}

      {/* ===== TAB 5: REALM DOMAINS ===== */}
      {tab === 'domains' && (
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-6 rounded-2xl border border-cyan-400/40 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 p-5 flex flex-col items-center justify-between relative overflow-hidden min-h-[480px]">
            <div
              className="absolute inset-0 transition-all duration-500 pointer-events-none"
              style={{
                background: previewDomain
                  ? `radial-gradient(circle at 50% 46%, ${previewDomain.cardGlow} 0%, transparent 68%)`
                  : 'radial-gradient(circle at 50% 46%, rgba(148,163,184,0.1) 0%, transparent 60%)',
              }}
            />
            <div className="w-full flex items-center justify-between z-20 gap-2">
              <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-xs font-bold text-cyan-200 shrink-0">
                领域背景实时预览
              </span>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setPreviewDomainId(null);
                }}
                className="px-2.5 py-1 rounded-full text-[11px] font-bold border border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-400/60 cursor-pointer"
              >
                无领域对比
              </button>
            </div>

            <div className="relative z-10 mt-6 mb-1 flex items-center justify-center">
              <HeroAuraDisplay
                skin={previewSkin}
                weapon={previewWeapon}
                showWeapon={Boolean(previewWeapon)}
                artifact={previewArtifact}
                showArtifact={Boolean(previewArtifact)}
                sizeClass="h-68 md:h-76"
                pet={activePet}
                showPet={Boolean(activePet)}
                domain={previewDomain}
              />
            </div>

            <div className="w-full rounded-xl bg-slate-900/90 border border-white/10 p-3 text-center z-20 space-y-1">
              <div className="text-xs font-bold text-white">
                {previewDomain
                  ? `${previewDomain.elementLabel} · ${previewDomain.name}`
                  : '当前无领域（纯默认暗底）· 点击右侧卡片实时预览 WebGL 领域'}
              </div>
              <p className="text-[11px] text-amber-200/85 leading-relaxed">
                {previewDomain
                  ? `「${previewDomain.poem}」`
                  : '六大古典仙道领域全部由原生 WebGL 着色器实时演算，全境界通用，无属性加成。'}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div>
              <h2 className="font-serif-sc text-lg font-bold text-white flex items-center gap-2">
                <Orbit className="w-5 h-5 text-cyan-300" /> 仙道领域阁（原生 WebGL 实时演算 · 全境界通用）
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                火、水、雷电、八卦、时空、修罗六大古典领域，纯外观背景与护体神光特效，开启后常驻大厅、仙阁与战斗全部场景。
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {DOMAINS.map((domain) => {
                const owned = ownedDomains.includes(domain.id);
                const equipped = equippedDomainId === domain.id;
                const affordable = spiritStones >= domain.price;
                return (
                  <div
                    key={domain.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setPreviewDomainId(domain.id);
                    }}
                    className={`rounded-2xl bg-slate-900/85 border p-4 flex flex-col justify-between gap-3 transition cursor-pointer ${
                      previewDomainId === domain.id
                        ? 'ring-1 ring-cyan-300/80 border-cyan-400/60'
                        : equipped
                          ? 'border-cyan-400/60'
                          : 'border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-2">
                        <span
                          className="px-2 py-0.5 rounded-full text-[11px] font-bold border"
                          style={{
                            color: domain.secondaryColor,
                            backgroundColor: `${domain.color}22`,
                            borderColor: `${domain.color}66`,
                          }}
                        >
                          {domain.elementLabel}
                        </span>
                        {equipped ? (
                          <span className="text-xs font-bold text-emerald-300 flex items-center gap-0.5 shrink-0">
                            <Check className="w-3.5 h-3.5" /> 已开启
                          </span>
                        ) : owned ? (
                          <span className="text-xs text-cyan-300 shrink-0">已购入</span>
                        ) : (
                          <span className="text-xs font-mono font-bold text-amber-300 shrink-0">
                            {domain.price} 灵石
                          </span>
                        )}
                      </div>

                      <div
                        className="h-32 rounded-xl border border-white/5 flex items-center justify-center relative overflow-hidden mb-2.5"
                        style={{
                          background: `radial-gradient(ellipse at 50% 60%, ${domain.color}2e 0%, #020617 78%)`,
                        }}
                      >
                        <span className="absolute top-2 right-2 z-20 px-1.5 py-0.5 rounded bg-slate-950/75 border border-white/15 text-[9px] font-bold text-slate-300">
                          WebGL
                        </span>
                        <DomainThumbnail
                          kind={domain.vfxKind}
                          textureUrl={domain.textureUrl}
                          fallbackColor={domain.color}
                          alt={domain.name}
                        />
                      </div>

                      <div className="font-serif-sc text-base font-bold text-white">{domain.name}</div>
                      <div className="text-[11px] font-medium mt-0.5" style={{ color: domain.secondaryColor }}>
                        {domain.poem}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                        {domain.description}
                      </p>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (equipped) {
                          soundEngine.playClick();
                          equipDomain(null);
                          showToast(`已关闭领域【${domain.name}】`);
                        } else if (owned) {
                          soundEngine.playVictory();
                          equipDomain(domain.id);
                          showToast(`已开启领域【${domain.name}】`);
                        } else if (!affordable) {
                          soundEngine.playWrong();
                          showToast(`灵石不足，还差 ${domain.price - spiritStones} 灵石`);
                        } else if (unlockDomain(domain.id)) {
                          soundEngine.playVictory();
                          showToast(`购得领域【${domain.name}】，已开启！`);
                        }
                      }}
                      className={`w-full py-2 rounded-xl font-bold text-xs transition cursor-pointer ${
                        equipped
                          ? 'bg-emerald-500/20 hover:bg-rose-500/20 border border-emerald-400/50 hover:border-rose-400/50 text-emerald-200 hover:text-rose-200'
                          : owned
                            ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                            : 'bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950'
                      }`}
                    >
                      {equipped
                        ? '✓ 领域已开启（点击关闭）'
                        : owned
                          ? '开启领域'
                          : `购买领域 (${domain.price} 灵石)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </main>
      )}
    </div>
  );
};
