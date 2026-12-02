import React, { useState } from 'react';
import {
  ArrowLeft,
  Cat,
  Check,
  Coins,
  Lock,
  Shield,
  Shirt,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { CHARACTERS } from '../data/characters';
import { PETS } from '../data/pets';
import { getSkinsForCharacter, RARITY_STYLE_MAP } from '../data/skins';
import { getWeaponById, WEAPONS } from '../data/weapons';
import { soundEngine } from '../engines/soundEngine';
import { useGameStore } from '../store/useGameStore';
import type { WeaponDef } from '../types/game';
import { HeroAuraDisplay } from './HeroAuraDisplay';
import { ModularHeroAvatar } from './ModularHeroAvatar';
import { WeaponVisual } from './WeaponVisual';

interface SkinWardrobeProps {
  onBack: () => void;
}

type WardrobeTab = 'skins' | 'weapons' | 'pets';

export const SkinWardrobe: React.FC<SkinWardrobeProps> = ({ onBack }) => {
  const {
    spiritStones,
    ownedCharacters,
    ownedSkins,
    equippedCharacterId,
    equippedSkins,
    ownedWeapons,
    equippedWeaponId,
    ownedPets,
    equippedPetId,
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
    equipPet,
    unlockPet,
  } = useGameStore();

  const [tab, setTab] = useState<WardrobeTab>('skins');
  const [weaponFilter, setWeaponFilter] = useState<'all' | 'flying_sword' | 'artifact'>('all');
  const [selectedCharId, setSelectedCharId] = useState(equippedCharacterId);
  const [previewSkinId, setPreviewSkinId] = useState(
    equippedSkins[equippedCharacterId] ?? 'lin_t1'
  );
  const [previewWeaponId, setPreviewWeaponId] = useState<string | null>(equippedWeaponId);
  const [toast, setToast] = useState<string | null>(null);

  const activeChar = CHARACTERS.find((c) => c.id === selectedCharId) ?? CHARACTERS[0];
  const charSkins = getSkinsForCharacter(activeChar.id);
  const previewSkin = charSkins.find((s) => s.id === previewSkinId) ?? charSkins[0];
  const activeWeapon = getWeaponById(equippedWeaponId);
  const previewWeapon = getWeaponById(previewWeaponId) ?? activeWeapon;
  const activePet = PETS.find((p) => p.id === equippedPetId) ?? null;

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
      showToast(`已卸下【${wp.name}】`);
      return;
    }
    if (owned) {
      soundEngine.playSlash(wp.tier >= 4);
      equipWeapon(wp.id);
      showToast(`已装备神兵法宝【${wp.rarity} · ${wp.name}】！`);
    } else if (unlockWeapon(wp.id)) {
      soundEngine.playVictory();
      showToast(`祭炼成功！已装备【${wp.rarity} · ${wp.name}】！`);
    } else {
      soundEngine.playWrong();
      showToast(`灵石不足，还差 ${wp.price - spiritStones} 灵石！`);
    }
  };

  const handlePetAction = (petId: string, petName: string, rarity: string, price: number) => {
    const owned = ownedPets.includes(petId);
    const equipped = equippedPetId === petId;
    if (equipped) {
      soundEngine.playClick();
      equipPet(null);
      showToast(`已收回灵宠【${petName}】`);
      return;
    }
    if (owned) {
      soundEngine.playCorrect(true);
      equipPet(petId);
      showToast(`灵宠【${rarity} · ${petName}】已伴随出战！`);
    } else if (unlockPet(petId)) {
      soundEngine.playVictory();
      showToast(`购买契约成功！【${rarity} · ${petName}】已伴随出战！`);
    } else {
      soundEngine.playWrong();
      showToast(`灵石不足，还差 ${price - spiritStones} 灵石！`);
    }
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
                霓裳仙阁 · 六派皮肤 · 神兵法宝 · 灵宠契约
              </h1>
              <p className="text-xs text-slate-400">
                十件神话传说飞剑与上古法宝，凡品至神品阶梯进阶，专属战斗特效与光环加持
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
                  { id: 'skins', label: '门派皮肤 (36)', icon: Shirt },
                  { id: 'weapons', label: '神兵法宝 (10)', icon: Swords },
                  { id: 'pets', label: '灵宠仙兽 (6)', icon: Cat },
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

            <div className="relative flex-1 min-h-[400px] rounded-2xl border border-slate-700/70 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 overflow-hidden flex flex-col items-center justify-end p-5">
              <div
                className="absolute inset-0 opacity-45 transition-all duration-500"
                style={{
                  background: `radial-gradient(circle at 50% 45%, ${previewSkin.palette.glow} 0%, transparent 65%)`,
                }}
              />
              <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between z-20">
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                    RARITY_STYLE_MAP[previewSkin.rarity].badge
                  }`}
                >
                  {previewSkin.rarity} · {previewSkin.name}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-slate-950/80 border border-white/10 text-[11px] text-amber-200 font-semibold">
                  特效等级 Lv.{previewSkin.vfxTier}
                </span>
              </div>

              <div className="relative z-10 my-2">
                <HeroAuraDisplay
                  skin={previewSkin}
                  weapon={activeWeapon}
                  showWeapon={Boolean(activeWeapon)}
                  sizeClass="h-68 md:h-76"
                  pet={activePet}
                  showPet={Boolean(activePet)}
                />
              </div>

              <div className="relative z-20 w-full mt-2 text-center">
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

              <div className="grid grid-cols-3 gap-2.5 mb-3">
                <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-[10px] text-slate-400">气血系数</div>
                    <div className="font-mono font-bold text-sm text-white">
                      {Math.round(activeChar.hpBonus * 100)}%
                    </div>
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 flex items-center gap-2">
                  <Swords className="w-4 h-4 text-cyan-400 shrink-0" />
                  <div>
                    <div className="text-[10px] text-slate-400">攻击系数</div>
                    <div className="font-mono font-bold text-sm text-white">
                      {Math.round(activeChar.atkBonus * 100)}%
                    </div>
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                  <div>
                    <div className="text-[10px] text-slate-400">会心加成</div>
                    <div className="font-mono font-bold text-sm text-amber-300">
                      +{Math.round(activeChar.critBonus * 100)}%
                    </div>
                  </div>
                </div>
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
                          {skin.atkBonusPct > 0 ? `攻击+${skin.atkBonusPct}% · ` : ''}Lv.{skin.vfxTier} 光环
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

      {/* ===== TAB 2: 10 MYTHOLOGICAL FLYING SWORDS & ARTIFACTS (神兵法宝) ===== */}
      {tab === 'weapons' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Live Floating/Hand-Grip Artifact Preview Showcase */}
          <div className="lg:col-span-4 lg:sticky lg:top-6 rounded-2xl border border-slate-700/70 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 p-5 flex flex-col items-center justify-between relative overflow-hidden min-h-[440px]">
            <div className="w-full flex items-center justify-between z-20 gap-2">
              <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-xs font-bold text-cyan-200 shrink-0">
                法宝悬护预览
              </span>
              <span className="text-xs text-amber-300 font-bold truncate">
                {previewWeapon ? `${previewWeapon.rarity}·${previewWeapon.name}` : '未佩戴法宝'}
              </span>
            </div>

            <div className="relative z-10 my-4">
              <HeroAuraDisplay
                skin={previewSkin}
                weapon={previewWeapon}
                showWeapon={Boolean(previewWeapon)}
                sizeClass="h-68 md:h-76"
                pet={activePet}
                showPet={Boolean(activePet)}
              />
            </div>

            <div className="w-full rounded-xl bg-slate-900/90 border border-white/10 p-3 text-center z-20 space-y-1">
              <div className="text-xs font-bold text-white">
                {previewWeapon
                  ? `${previewWeapon.category === 'flying_sword' ? '⚔ 神话飞剑' : '✦ 上古法宝'} · ${previewWeapon.originMyth}`
                  : '点击右侧任意神兵法宝，立即预览悬护形态与专属特效！'}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {previewWeapon
                  ? `专属特效【${previewWeapon.effectName}】：${previewWeapon.effectDesc}`
                  : '包含 5 柄神话飞剑与 5 件上古法宝，购得祭炼后即可悬护身侧并在战斗中触发独特攻伐特效。'}
              </p>
            </div>
          </div>

          {/* 10 Mythological Flying Swords & Artifacts Grid */}
          <div className="lg:col-span-8 space-y-4">
            {/* Category Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800">
                {(
                  [
                    { id: 'all', label: `全部神兵法宝 (${WEAPONS.length})` },
                    {
                      id: 'flying_sword',
                      label: `⚔ 神话飞剑 (${WEAPONS.filter((w) => w.category === 'flying_sword').length})`,
                    },
                    {
                      id: 'artifact',
                      label: `✦ 上古法宝 (${WEAPONS.filter((w) => w.category === 'artifact').length})`,
                    },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setWeaponFilter(f.id);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      weaponFilter === f.id
                        ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-slate-400">
                点击卡片预览 · 祭炼后可随时切换悬护
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {WEAPONS.filter(
                (wp) => weaponFilter === 'all' || wp.category === weaponFilter
              ).map((wp) => {
                const owned = ownedWeapons.includes(wp.id);
                const equipped = equippedWeaponId === wp.id;
                const isPreviewing = previewWeapon?.id === wp.id;
                const rStyle = RARITY_STYLE_MAP[wp.rarity];
                const isSword = wp.category === 'flying_sword';
                return (
                  <div
                    key={wp.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setPreviewWeaponId(wp.id);
                    }}
                    className={`rounded-2xl bg-slate-900/85 border p-4 flex flex-col justify-between gap-3 transition cursor-pointer ${
                      isPreviewing
                        ? `${rStyle.border} ring-1 ring-amber-300/70`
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
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                              isSword
                                ? 'bg-sky-500/15 border-sky-400/40 text-sky-200'
                                : 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                            }`}
                          >
                            {isSword ? '飞剑' : '法宝'}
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
                            {wp.price} 灵石
                          </span>
                        )}
                      </div>

                      <div className="h-28 rounded-xl bg-slate-950/80 border border-white/5 flex items-center justify-center relative overflow-hidden mb-2.5">
                        <WeaponVisual weapon={wp} className="w-24 h-24" />
                      </div>

                      <div className="font-serif-sc text-base font-bold text-white">{wp.name}</div>
                      <div className="text-[10px] text-amber-300/80 truncate mt-0.5">
                        {wp.originMyth}
                      </div>
                      <div className="flex items-center gap-3 text-xs font-mono mt-1">
                        <span className="text-cyan-300 font-bold">攻击 +{wp.attackBonus}</span>
                        {wp.critBonus > 0 && (
                          <span className="text-amber-300 font-bold">
                            会心 +{Math.round(wp.critBonus * 100)}%
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 rounded-xl bg-slate-950/75 border border-slate-800 p-2">
                        <div className="text-[11px] font-bold text-amber-200 flex items-center gap-1">
                          <Sparkles className="w-3 h-3" /> 特效：【{wp.effectName}】
                        </div>
                        <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">
                          {wp.effectDesc}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewWeaponId(wp.id);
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
                        ? '✓ 已悬护出战（点击卸下）'
                        : owned
                          ? '立即装备悬护'
                          : `购买祭炼 (${wp.price} 灵石)`}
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
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-8 py-6">
          <div className="mb-4">
            <h2 className="font-serif-sc text-xl font-bold text-white">
              灵宠仙兽阁（六只分品级助战灵宠）
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              灵宠将悬浮伴随在你身旁出战！每次答对单词时，灵宠都会飞身发动专属追击、回春、护盾或真气补给特效。
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {PETS.map((pet) => {
              const owned = ownedPets.includes(pet.id);
              const equipped = equippedPetId === pet.id;
              const rStyle = RARITY_STYLE_MAP[pet.rarity];
              return (
                <div
                  key={pet.id}
                  className={`rounded-2xl bg-slate-900/85 border p-5 flex flex-col justify-between gap-4 transition ${
                    equipped ? rStyle.border : 'border-slate-800 hover:border-slate-600'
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
                        className="relative z-10 h-28 w-auto object-contain anim-pet-left drop-shadow-[0_8px_16px_rgba(0,0,0,0.85)]"
                      />
                    </div>

                    <div className="font-serif-sc text-lg font-bold text-white">
                      {pet.species} · {pet.name}
                    </div>

                    <div className="flex flex-wrap gap-1.5 mt-2 text-[11px] font-mono">
                      {pet.bonusDamageRatio > 0 && (
                        <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-200">
                          追击 +{Math.round(pet.bonusDamageRatio * 100)}%攻
                        </span>
                      )}
                      {pet.healPercent > 0 && (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200">
                          回血 +{Math.round(pet.healPercent * 100)}%
                        </span>
                      )}
                      {pet.shieldFlat > 0 && (
                        <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200">
                          护盾 +{pet.shieldFlat}
                        </span>
                      )}
                      {pet.mpBonus > 0 && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200">
                          真气 +{pet.mpBonus}
                        </span>
                      )}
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
                    onClick={() => handlePetAction(pet.id, pet.name, pet.rarity, pet.price)}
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
        </main>
      )}
    </div>
  );
};
