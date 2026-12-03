import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Calculator,
  Cloud,
  Coins,
  Crown,
  Flame,
  Globe,
  Keyboard,
  Pencil,
  Shirt,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { CHARACTERS, getCharacterById } from '../data/characters';
import { getPetById } from '../data/pets';
import { ARENAS, getRealmByIndex, isMajorBreakthroughStage, REALM_STAGES } from '../data/realms';
import { getSkinById, RARITY_STYLE_MAP } from '../data/skins';
import { VOCAB_BOOKS } from '../data/vocab';
import { getWeaponById } from '../data/weapons';
import { MATH_GRADES } from '../engines/mathQuestionEngine';
import { soundEngine } from '../engines/soundEngine';
import { loadVocabManifest } from '../engines/vocabLoader';
import { useGameStore } from '../store/useGameStore';
import type { BattleMode, PvpQuestionCount, QuestionPreference, VocabManifest } from '../types/game';
import { HeroAuraDisplay } from './HeroAuraDisplay';

interface HomeLobbyProps {
  onStartBattle: (mode: BattleMode) => void;
  onOpenOnlinePk: () => void;
  onOpenWardrobe: () => void;
  onOpenWrongWords: () => void;
  onOpenAuth: () => void;
  onOpenLeaderboard: () => void;
}

export const HomeLobby: React.FC<HomeLobbyProps> = ({
  onStartBattle,
  onOpenOnlinePk,
  onOpenWardrobe,
  onOpenWrongWords,
  onOpenAuth,
  onOpenLeaderboard,
}) => {
  const {
    playerName,
    setPlayerName,
    realmIndex,
    exp,
    spiritStones,
    totalWins,
    totalMatches,
    bestCombo,
    selectedSubject,
    setSelectedSubject,
    selectedBook,
    setSelectedBook,
    selectedMathGrade,
    setSelectedMathGrade,
    selectedUnit,
    setSelectedUnit,
    questionPreference,
    setQuestionPreference,
    selectedArena,
    setSelectedArena,
    equippedCharacterId,
    equippedSkins,
    equippedWeaponId,
    equippedPetId,
    p2CharacterId,
    setP2Character,
    pvpQuestionCount,
    setPvpQuestionCount,
    wrongWords,
    englishCampaign,
    authUser,
    muted,
    toggleMute,
    canAttemptTribulation,
  } = useGameStore();

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(playerName);
  const [manifest, setManifest] = useState<VocabManifest | null>(null);

  useEffect(() => {
    loadVocabManifest().then((m) => setManifest(m));
  }, []);

  const realm = getRealmByIndex(realmIndex);
  const hero = getCharacterById(equippedCharacterId);
  const skin = getSkinById(equippedSkins[hero.id] ?? hero.defaultSkinId);
  const weapon = getWeaponById(equippedWeaponId);
  const pet = getPetById(equippedPetId);
  const totalAttack = Math.round(
    (realm.baseAttack * hero.atkBonus + (weapon?.attackBonus ?? 0)) * (1 + skin.atkBonusPct / 100)
  );
  const activeArena = ARENAS.find((a) => a.id === selectedArena) ?? ARENAS[0];
  const wrongCount = Object.keys(wrongWords).length;
  const readyTribulation = canAttemptTribulation();
  const isAtMajorGate = isMajorBreakthroughStage(realmIndex);
  const expPct = Math.min(100, Math.round((exp / realm.requiredExp) * 100));
  const currentBookUnits = manifest?.books?.[selectedBook]?.units ?? 0;

  const majorRealmNames = ['炼气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫'];

  const saveName = () => {
    setPlayerName(nameDraft);
    setEditingName(false);
  };

  return (
    <div className="min-h-screen w-full relative bg-[#060913] text-slate-100 overflow-x-hidden flex flex-col">
      <div className="fixed inset-0 pointer-events-none z-0">
        <img
          src={activeArena.imageUrl}
          alt=""
          className="w-full h-full object-cover opacity-22 blur-[2px] scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#060913]/85 via-[#060913]/75 to-[#060913]" />
      </div>

      {/* ===== TOP NAVIGATION BAR ===== */}
      <header className="relative z-20 px-4 md:px-8 pt-4 pb-3 border-b border-white/10 bg-slate-950/60 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-cyan-400 via-blue-500 to-purple-600 flex items-center justify-center shadow-[0_0_24px_rgba(56,189,248,0.45)]">
              <Swords className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-calligraphy text-3xl md:text-4xl text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-white to-cyan-200 tracking-wider">
                  词剑问仙
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/20 border border-cyan-400/40 text-cyan-200">
                  英语 · 数学 双学科 PK
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                国风仙侠学习竞技 PK · 6282 词卷 + 小学 1~6 年级数学 · 好友联机
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs sm:text-sm font-bold">
              <Coins className="w-4 h-4 text-amber-300" />
              <span>{spiritStones}</span>
              <span className="text-xs font-normal text-amber-300/80">灵石</span>
            </div>

            <button
              onClick={() => {
                soundEngine.playClick();
                onOpenAuth();
              }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
                authUser
                  ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/45 text-emerald-200'
                  : 'bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-400/45 text-cyan-200'
              }`}
            >
              <Cloud className="w-4 h-4" />
              {authUser ? `${authUser.username} · 邀请码` : '登录 / 邀请码'}
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                onOpenLeaderboard();
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-amber-400/40 text-amber-200 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-amber-300" /> 仙榜
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                onOpenWardrobe();
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-purple-400/40 text-purple-200 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <Shirt className="w-4 h-4 text-purple-300" /> 霓裳阁
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                onOpenWrongWords();
              }}
              className="relative flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-rose-400/40 text-rose-200 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <Skull className="w-4 h-4 text-rose-300" /> 错词
              {wrongCount > 0 && (
                <span className="px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold">
                  {wrongCount}
                </span>
              )}
            </button>

            <button
              onClick={toggleMute}
              className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-300 transition cursor-pointer"
              title={muted ? '开启声音' : '静音'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* ===== MAIN TWO-COLUMN CONTENT ===== */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* LEFT COLUMN (5 cols) */}
        <section className="lg:col-span-5 flex flex-col gap-4">
          <div className="rounded-2xl bg-slate-950/75 backdrop-blur-md border border-slate-700/70 p-4 shadow-xl">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                {editingName ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && saveName()}
                      maxLength={12}
                      autoFocus
                      className="px-2.5 py-1 rounded-lg bg-slate-900 border border-cyan-400 text-sm text-white outline-none w-32"
                    />
                    <button
                      onClick={saveName}
                      className="px-2.5 py-1 rounded-lg bg-cyan-500 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      保存
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="font-serif-sc text-lg font-bold text-white">{playerName}</span>
                    <button
                      onClick={() => {
                        setNameDraft(playerName);
                        setEditingName(true);
                      }}
                      className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-cyan-300 cursor-pointer"
                      title="修改道号"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>

              <span
                className={`px-3 py-1 rounded-full text-xs font-extrabold bg-gradient-to-r ${realm.badgeGradient} text-slate-950 shadow`}
              >
                {realm.fullName} · {realm.title}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  {isAtMajorGate
                    ? readyTribulation
                      ? '⚡ 修为圆满！可开启九霄渡劫破境'
                      : '距离破境渡劫修为'
                    : '境界修为进度'}
                </span>
                <span className="font-mono font-bold text-cyan-300">
                  {exp} / {realm.requiredExp} ({expPct}%)
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-900 border border-slate-700/80 overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 ${
                    readyTribulation
                      ? 'bg-gradient-to-r from-amber-300 via-fuchsia-400 to-cyan-300 animate-pulse'
                      : 'bg-gradient-to-r from-cyan-400 to-indigo-400'
                  }`}
                  style={{ width: `${expPct}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 mt-3.5 pt-3 border-t border-slate-800/80 text-center">
              <div>
                <div className="text-[11px] text-slate-400">气血 / 总攻击</div>
                <div className="text-xs font-mono font-bold text-emerald-300 mt-0.5">
                  {Math.round(realm.maxHp * hero.hpBonus)} / {totalAttack}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">战绩胜场</div>
                <div className="text-xs font-mono font-bold text-amber-300 mt-0.5">
                  {totalWins} 胜 / {totalMatches} 场
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">最高连击</div>
                <div className="text-xs font-mono font-bold text-rose-300 mt-0.5">
                  {bestCombo} 连击
                </div>
              </div>
            </div>
          </div>

          <div className="relative flex-1 min-h-[340px] rounded-2xl border border-slate-700/70 bg-slate-950/70 backdrop-blur-sm overflow-hidden flex flex-col items-center justify-end p-5 shadow-2xl">
            <div
              className="absolute inset-0 opacity-40"
              style={{
                background: `radial-gradient(circle at 50% 48%, ${skin.palette.glow} 0%, transparent 65%)`,
              }}
            />

            <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between z-20 gap-2">
              <div className="px-3 py-1 rounded-full bg-slate-950/75 border border-white/15 text-xs font-serif-sc text-cyan-200 truncate">
                {hero.sect} · {hero.name}
              </div>
              <button
                onClick={onOpenWardrobe}
                className={`px-2.5 py-1 rounded-full border text-[11px] font-bold transition cursor-pointer shrink-0 ${
                  RARITY_STYLE_MAP[skin.rarity].badge
                }`}
              >
                {skin.rarity}·{skin.name}
              </button>
            </div>

            <div className="relative z-10 my-2">
              <HeroAuraDisplay
                skin={skin}
                weapon={weapon}
                showWeapon={Boolean(weapon)}
                sizeClass="h-60 md:h-68"
                pet={pet}
                showPet={Boolean(pet)}
              />
            </div>

            <div className="relative z-20 w-full mt-2 rounded-xl bg-slate-950/80 border border-white/10 px-3.5 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-amber-300 flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5" /> 绝学：{hero.ultimate.name}
                </div>
                <span className="text-[11px] text-slate-400 truncate">{hero.ultimate.subtitle}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/10 text-[11px]">
                <button
                  onClick={onOpenWardrobe}
                  className="text-cyan-200 hover:text-cyan-100 cursor-pointer"
                >
                  ⚔ 神兵法宝：
                  {weapon ? (
                    <strong>
                      {weapon.rarity}·{weapon.name}
                    </strong>
                  ) : (
                    <span className="text-slate-400">未装备（点此祭炼）</span>
                  )}
                </button>
                <button
                  onClick={onOpenWardrobe}
                  className="text-emerald-200 hover:text-emerald-100 cursor-pointer"
                >
                  🐾 灵宠：
                  {pet ? (
                    <strong>
                      {pet.rarity}·{pet.name}
                    </strong>
                  ) : (
                    <span className="text-slate-400">未携带（点此契约）</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN (7 cols) */}
        <section className="lg:col-span-7 flex flex-col gap-4">
          {/* 1. Subject & Scroll Selector (English + Primary Math) */}
          <div className="rounded-2xl bg-slate-950/75 backdrop-blur-md border border-slate-700/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h2 className="font-serif-sc text-base md:text-lg font-bold text-white flex items-center gap-2">
                  {selectedSubject === 'math' ? (
                    <Calculator className="w-5 h-5 text-amber-400" />
                  ) : (
                    <BookOpen className="w-5 h-5 text-cyan-400" />
                  )}
                  第一步 · 选择学科与题卷
                </h2>
                <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-900 border border-slate-700/80">
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedSubject('english');
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                      selectedSubject === 'english'
                        ? 'bg-cyan-400 text-slate-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    英语单词
                  </button>
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedSubject('math');
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                      selectedSubject === 'math'
                        ? 'bg-amber-400 text-slate-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    小学数学
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {selectedSubject === 'english' && currentBookUnits > 0 && (
                  <select
                    value={selectedUnit}
                    onChange={(e) => setSelectedUnit(Number(e.target.value))}
                    className="text-xs rounded-lg bg-slate-900 border border-cyan-400/40 px-2.5 py-1.5 text-cyan-200 font-medium outline-none cursor-pointer"
                  >
                    <option value={0}>全卷随机（共 {currentBookUnits} 单元）</option>
                    {Array.from({ length: currentBookUnits }, (_, i) => i + 1).map((u) => (
                      <option key={u} value={u}>
                        第 {u} 单元（50 词精练）
                      </option>
                    ))}
                  </select>
                )}
                {selectedSubject === 'math' && (
                  <span className="text-[11px] text-amber-300/90 font-medium">
                    动态智能出题 · 无限题库
                  </span>
                )}
              </div>
            </div>

            {selectedSubject === 'english' ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {VOCAB_BOOKS.map((book) => {
                  const active = selectedBook === book.id;
                  const fullCount = manifest?.books?.[book.id]?.count ?? book.words.length;
                  return (
                    <button
                      key={book.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedBook(book.id);
                      }}
                      className={`relative rounded-xl border-2 p-3 text-left transition cursor-pointer ${
                        active
                          ? 'bg-slate-900/95 border-cyan-400 shadow-[0_0_24px_rgba(34,211,238,0.22)]'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-gradient-to-r ${book.color} text-slate-950`}
                        >
                          {book.tag}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-cyan-300">
                          {fullCount} 词
                        </span>
                      </div>
                      <div className="font-serif-sc font-bold text-sm text-white">{book.name}</div>
                      <div className="text-[11px] text-amber-300/90 mt-1 font-medium">
                        {book.difficulty}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {MATH_GRADES.map((grade) => {
                  const active = selectedMathGrade === grade.id;
                  return (
                    <button
                      key={grade.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedMathGrade(grade.id);
                      }}
                      className={`relative rounded-xl border-2 p-3 text-left transition cursor-pointer ${
                        active
                          ? 'bg-slate-900/95 border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.24)]'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-gradient-to-r ${grade.color} text-slate-950`}
                        >
                          {grade.tag}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-amber-300">
                          速算卷
                        </span>
                      </div>
                      <div className="font-serif-sc font-bold text-sm text-white">{grade.name}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                        {grade.topics}
                      </div>
                      <div className="text-[11px] text-amber-300/90 mt-1 font-medium">
                        {grade.difficulty}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Question Preference Selector */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
              <span className="text-xs text-slate-300 flex items-center gap-1.5 font-medium">
                <Keyboard className="w-4 h-4 text-amber-300" /> 出题流派：
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {
                      id: 'execute_spell',
                      label: selectedSubject === 'math' ? '⚔ 心算斩杀（推荐）' : '⚔ 拼写斩杀（推荐）',
                    },
                    { id: 'choice_only', label: '标准四选一' },
                    {
                      id: 'pure_spell',
                      label: selectedSubject === 'math' ? '纯心算输入' : '纯拼写历练',
                    },
                  ] as Array<{ id: QuestionPreference; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setQuestionPreference(item.id);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      questionPreference === item.id
                        ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 2. Arena Selector */}
          <div className="rounded-2xl bg-slate-950/75 backdrop-blur-md border border-slate-700/70 p-4">
            <h2 className="font-serif-sc text-base md:text-lg font-bold text-white flex items-center gap-2 mb-2.5">
              <Sparkles className="w-5 h-5 text-amber-400" /> 第二步 · 选择演武秘境
            </h2>
            <div className="grid grid-cols-3 gap-2.5">
              {ARENAS.map((a) => {
                const active = selectedArena === a.id;
                return (
                  <button
                    key={a.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedArena(a.id);
                    }}
                    className={`group relative h-20 rounded-xl overflow-hidden border-2 text-left transition cursor-pointer ${
                      active
                        ? 'border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.3)]'
                        : 'border-slate-800 hover:border-slate-500'
                    }`}
                  >
                    <img
                      src={a.imageUrl}
                      alt={a.name}
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
                    <div className="relative z-10 h-full p-2 flex flex-col justify-end">
                      <div className="font-serif-sc font-bold text-sm text-white">{a.name}</div>
                      <div className="text-[10px] text-slate-300 truncate">{a.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Battle Launchers (AI + Online Room PK + Local 2P) */}
          <div className="rounded-2xl bg-slate-950/75 backdrop-blur-md border border-slate-700/70 p-4 flex-1 flex flex-col justify-between gap-3">
            <h2 className="font-serif-sc text-base md:text-lg font-bold text-white flex items-center gap-2">
              <Flame className="w-5 h-5 text-rose-400" /> 第三步 · 拔剑论道
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Single Player AI Duel / English Unit Campaign */}
              <button
                onClick={() => {
                  soundEngine.playSlash(false);
                  onStartBattle('ai');
                }}
                className="rounded-2xl p-4 bg-gradient-to-br from-cyan-500 via-blue-600 to-indigo-700 hover:brightness-110 text-left shadow-lg transition cursor-pointer flex flex-col justify-between overflow-hidden min-w-0"
              >
                <div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-bold mb-1.5 whitespace-nowrap">
                    <Swords className="w-3 h-3 shrink-0" />
                    {selectedSubject === 'english' ? '单元闯关 · 全对通关' : '修炼升级'}
                  </span>
                  <div className="font-calligraphy text-2xl text-white tracking-wider">
                    单人问道闯关
                  </div>
                  {selectedSubject === 'english' ? (
                    (() => {
                      const prog = englishCampaign?.[selectedBook] ?? {
                        unlockedUnit: 1,
                        clearedUnits: [],
                        checkpoints: {},
                      };
                      const cp = prog.checkpoints[prog.unlockedUnit];
                      return (
                        <p className="text-[11px] text-cyan-100/90 mt-1 leading-relaxed">
                          {cp
                            ? `当前第 ${prog.unlockedUnit} 关（断点：第 ${cp.resumeIndex + 1}/${cp.totalWords} 题「${cp.failedWord}」），答错自动续闯！`
                            : `一单元一关由低到高，当前已解锁第 ${prog.unlockedUnit} 关（已通关 ${prog.clearedUnits.length} 关）。`}
                        </p>
                      );
                    })()
                  ) : (
                    <p className="text-[11px] text-cyan-100/90 mt-1 leading-relaxed">
                      人机 AI 实战 + 心算斩杀，快速积累修为与灵石。
                    </p>
                  )}
                </div>
                <div className="mt-3 text-xs font-extrabold text-white/95">
                  {selectedSubject === 'english' ? '选择关卡出剑 →' : '立即出剑 →'}
                </div>
              </button>

              {/* Online Room Invite PK */}
              <button
                onClick={() => {
                  soundEngine.playSlash(true);
                  onOpenOnlinePk();
                }}
                className="rounded-2xl p-4 bg-gradient-to-br from-amber-500 via-orange-600 to-rose-600 hover:brightness-110 text-left shadow-[0_10px_28px_rgba(249,115,22,0.28)] transition cursor-pointer flex flex-col justify-between overflow-hidden min-w-0"
              >
                <div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/30 text-amber-100 text-[10px] font-bold mb-1.5 whitespace-nowrap">
                    <Globe className="w-3 h-3 shrink-0" /> 联机真人 PK
                  </span>
                  <div className="font-calligraphy text-2xl text-white tracking-wider">
                    好友房间约战
                  </div>
                  <p className="text-[11px] text-amber-50/95 mt-1 leading-relaxed">
                    发房间邀请码或链接邀好友在线 PK，也支持随机匹配！
                  </p>
                </div>
                <div className="mt-3 text-xs font-extrabold text-white">进入联机厅 →</div>
              </button>

              {/* Local 2P Split PK with Question Count Selector (Clean Non-Overflow Layout!) */}
              <div className="rounded-2xl p-4 bg-gradient-to-br from-purple-700/90 via-fuchsia-800/80 to-slate-900 border border-purple-400/40 flex flex-col justify-between overflow-hidden min-w-0">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-purple-100 text-[10px] font-bold mb-1.5 whitespace-nowrap">
                    <Users className="w-3 h-3 shrink-0" /> 极速同屏
                  </span>
                  <div className="font-calligraphy text-2xl text-white tracking-wider">
                    同屏双雄论剑
                  </div>
                  <p className="text-[10px] text-purple-100/85 mt-1 leading-snug">
                    独立随机零等待 · 6连击爆2x大招！1P(ASDF) vs 2P(JKL;)
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 mt-2">
                    <select
                      value={pvpQuestionCount}
                      onChange={(e) => setPvpQuestionCount(Number(e.target.value) as PvpQuestionCount)}
                      title="选择本局题量（自动分配血量）"
                      className="w-full min-w-0 truncate text-[10px] rounded-lg bg-slate-950/85 border border-amber-300/40 px-1.5 py-1 text-amber-200 font-bold outline-none cursor-pointer"
                    >
                      <option value={10}>10题(200血)</option>
                      <option value={15}>15题(300血)</option>
                      <option value={20}>20题(400血)</option>
                      <option value={30}>30题(600血)</option>
                    </select>
                    <select
                      value={p2CharacterId}
                      onChange={(e) => setP2Character(e.target.value)}
                      title="选择 2P 出战门派"
                      className="w-full min-w-0 truncate text-[10px] rounded-lg bg-slate-950/80 border border-white/20 px-1.5 py-1 text-purple-100 outline-none cursor-pointer"
                    >
                      {CHARACTERS.map((c) => (
                        <option key={c.id} value={c.id}>
                          2P:{c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <button
                  onClick={() => {
                    soundEngine.playSlash(true);
                    onStartBattle('local_pvp');
                  }}
                  className="mt-2.5 w-full py-1.5 rounded-xl bg-white/95 hover:bg-white text-purple-800 font-extrabold text-xs transition cursor-pointer"
                >
                  开启 {pvpQuestionCount} 题极速 PK →
                </button>
              </div>
            </div>

            {/* Tribulation Breakthrough Bar */}
            <div
              className={`rounded-xl p-3 border flex flex-wrap items-center justify-between gap-3 ${
                readyTribulation
                  ? 'bg-gradient-to-r from-purple-900/75 via-fuchsia-900/55 to-amber-900/55 border-amber-400/80 shadow-[0_0_24px_rgba(251,191,36,0.28)]'
                  : 'bg-gradient-to-r from-slate-900/85 via-purple-950/40 to-slate-900/85 border-purple-500/35'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Crown
                  className={`w-5 h-5 shrink-0 ${
                    readyTribulation ? 'text-amber-300 animate-bounce' : 'text-purple-300'
                  }`}
                />
                <div>
                  <div className="font-serif-sc font-bold text-xs sm:text-sm text-white">
                    {readyTribulation
                      ? `第 ${realm.majorIndex + 1} 重九霄天劫已至！胜出即突破至【${getRealmByIndex(realmIndex + 1).fullName}】`
                      : `九霄雷劫 · 当前境界第 ${realm.majorIndex + 1} 重天雷（境界越高雷劫越壮观）`}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {readyTribulation
                      ? '正式破境渡劫：成功后触发修为暴涨动效并获赠 +120 灵石'
                      : '可提前挑战雷劫试炼淬体涨修为；后期圆满后触发正式破境飞升'}
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  soundEngine.playThunder(realm.majorIndex + 1);
                  onStartBattle('tribulation');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer shadow-lg ${
                  readyTribulation
                    ? 'bg-gradient-to-r from-amber-300 to-fuchsia-400 text-slate-950 hover:brightness-110'
                    : 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white hover:brightness-110'
                }`}
              >
                {readyTribulation ? '⚡ 立即渡劫破境' : '🌩 开启雷劫试炼'}
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* BOTTOM REALM ROADMAP */}
      <footer className="relative z-10 px-4 md:px-8 pb-4 pt-1">
        <div className="max-w-7xl mx-auto rounded-2xl bg-slate-950/70 border border-slate-800/80 px-4 py-2.5">
          <div className="flex items-center justify-between gap-2 overflow-x-auto pb-0.5">
            {majorRealmNames.map((name, idx) => {
              const currentMajor = realm.majorIndex;
              const passed = idx < currentMajor;
              const isCurrent = idx === currentMajor;
              const stageInfo = REALM_STAGES[idx * 3];
              return (
                <div key={name} className="flex items-center gap-2 shrink-0">
                  <div
                    className={`px-3 py-1 rounded-full text-xs font-serif-sc font-bold border transition ${
                      isCurrent
                        ? `bg-gradient-to-r ${stageInfo.badgeGradient} text-slate-950 border-white/40 shadow`
                        : passed
                          ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                          : 'bg-slate-900 border-slate-800 text-slate-500'
                    }`}
                  >
                    {name}
                  </div>
                  {idx < majorRealmNames.length - 1 && (
                    <span className="text-slate-700 text-xs">→</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </footer>
    </div>
  );
};
