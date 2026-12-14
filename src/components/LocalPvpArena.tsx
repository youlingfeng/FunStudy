import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, LogOut, Sparkles, Swords, Volume2, VolumeX, Zap } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { CHARACTERS, getCharacterById } from '../data/characters';
import { getPetById } from '../data/pets';
import { ARENAS } from '../data/realms';
import { getSkinById, getSkinsForCharacter } from '../data/skins';
import {
  getEnglishTotalStages,
  getEnglishUnlockedGlobalStage,
  getMathUnlockedGlobalStage,
  MATH_TOTAL_STAGES,
} from '../data/stageProgress';
import { getArtifactById, getSpiritWeaponById } from '../data/weapons';
import { createPrimaryMathQuestionProvider, MATH_GRADES } from '../engines/mathQuestionEngine';
import {
  createEnglishQuestionProvider,
  type SubjectQuestionProvider,
} from '../engines/questionEngine';
import { soundEngine } from '../engines/soundEngine';
import { loadVocabBook } from '../engines/vocabLoader';
import { useGameStore } from '../store/useGameStore';
import type {
  ArenaId,
  BattleQuestion,
  FighterAnimState,
  FloatingTextItem,
  MatchSummary,
  MathGradeId,
  PvpQuestionCount,
  SubjectId,
  VocabBookId,
  VocabWord,
  WrongQuestionReview,
} from '../types/game';
import { BattleVfxCanvas, type BattleVfxHandle } from './BattleVfxCanvas';
import { HeroAuraDisplay } from './HeroAuraDisplay';

interface LocalPvpArenaProps {
  subjectId: SubjectId;
  bookId: Exclude<VocabBookId, 'wrong_words'>;
  unitOverride?: number;
  mathGradeId: MathGradeId;
  arenaId: ArenaId;
  questionCount: PvpQuestionCount;
  onExit: () => void;
  onFinish: (summary: MatchSummary) => void;
  onGuestLimitReached?: () => void;
}

const P1_KEYS = ['a', 's', 'd', 'f'];
const P2_KEYS = ['j', 'k', 'l', ';'];
const COMBO_FOR_ULT = 6;

interface SideStats {
  correct: number;
  wrong: number;
  maxCombo: number;
  ultTriggers: number;
  totalDamage: number;
  answerTimes: number[];
  correctTimes: number[];
  wrongWords: VocabWord[];
  wrongReviews: WrongQuestionReview[];
}

function createEmptySideStats(): SideStats {
  return {
    correct: 0,
    wrong: 0,
    maxCombo: 0,
    ultTriggers: 0,
    totalDamage: 0,
    answerTimes: [],
    correctTimes: [],
    wrongWords: [],
    wrongReviews: [],
  };
}

export const LocalPvpArena: React.FC<LocalPvpArenaProps> = ({
  subjectId,
  bookId,
  unitOverride,
  mathGradeId,
  arenaId,
  questionCount,
  onExit,
  onFinish,
  onGuestLimitReached,
}) => {
  const {
    playerName,
    selectedUnit,
    englishCampaign,
    mathCampaign,
    equippedCharacterId,
    equippedSkins,
    equippedWeaponId,
    equippedArtifactId,
    equippedPetId,
    muted,
    toggleMute,
    recordWrongWord,
    recordLocalPvpResult,
    authUser,
    guestTrialMinutes,
    guestTrialStartedAt,
    ensureGuestTrialStarted,
    getGuestRemainingMs,
  } = useGameStore(
    useShallow((s) => ({
      playerName: s.playerName,
      selectedUnit: s.selectedUnit,
      englishCampaign: s.englishCampaign,
      mathCampaign: s.mathCampaign,
      equippedCharacterId: s.equippedCharacterId,
      equippedSkins: s.equippedSkins,
      equippedWeaponId: s.equippedWeaponId,
      equippedArtifactId: s.equippedArtifactId,
      equippedPetId: s.equippedPetId,
      muted: s.muted,
      toggleMute: s.toggleMute,
      recordWrongWord: s.recordWrongWord,
      recordLocalPvpResult: s.recordLocalPvpResult,
      authUser: s.authUser,
      guestTrialMinutes: s.guestTrialMinutes,
      guestTrialStartedAt: s.guestTrialStartedAt,
      ensureGuestTrialStarted: s.ensureGuestTrialStarted,
      getGuestRemainingMs: s.getGuestRemainingMs,
    }))
  );
  const effectiveUnit = unitOverride ?? selectedUnit;
  const stageBadgeLabel =
    subjectId === 'math'
      ? `数学 第${getMathUnlockedGlobalStage(mathCampaign)}/${MATH_TOTAL_STAGES}关`
      : `英语 第${getEnglishUnlockedGlobalStage(englishCampaign)}/${getEnglishTotalStages()}关`;

  // Dynamic fair HP & Attack based on chosen Question Count (N)
  const baseDamage = 20;
  const maxHp = questionCount * baseDamage; // 10->200, 15->300, 20->400, 30->600

  const p1Char = useMemo(() => getCharacterById(equippedCharacterId), [equippedCharacterId]);
  // 双屏对战不再区分 1P/2P 预设，每次开局直接随机抽取一位不同门派角色与随机仙裳作为对手！
  const { p2Char, p2Skin } = useMemo(() => {
    const pool = CHARACTERS.filter((c) => c.id !== equippedCharacterId);
    const chosenChar = pool[Math.floor(Math.random() * pool.length)] ?? CHARACTERS[0];
    const charSkins = getSkinsForCharacter(chosenChar.id);
    const chosenSkin =
      charSkins[Math.floor(Math.random() * charSkins.length)] ?? getSkinById(chosenChar.defaultSkinId);
    return { p2Char: chosenChar, p2Skin: chosenSkin };
  }, [equippedCharacterId]);
  const p1Skin = useMemo(
    () => getSkinById(equippedSkins[p1Char.id] ?? p1Char.defaultSkinId),
    [equippedSkins, p1Char]
  );
  const p1Weapon = useMemo(() => getSpiritWeaponById(equippedWeaponId), [equippedWeaponId]);
  const p2Weapon = useMemo(() => getSpiritWeaponById(equippedWeaponId), [equippedWeaponId]);
  const p1Artifact = useMemo(() => getArtifactById(equippedArtifactId), [equippedArtifactId]);
  const p2Artifact = useMemo(() => getArtifactById(equippedArtifactId), [equippedArtifactId]);
  const p1Pet = useMemo(() => getPetById(equippedPetId), [equippedPetId]);
  const p2Pet = useMemo(() => getPetById(equippedPetId), [equippedPetId]);
  // Subject-isolated stage progress replaces legacy realm display
  const arena = useMemo(() => ARENAS.find((a) => a.id === arenaId) ?? ARENAS[0], [arenaId]);

  const p1Name = `1P · ${playerName}`;
  const p2Name = `2P · ${p2Char.name}`;

  // Independent question provider (shared difficulty pool, independent draw per player!)
  const providerRef = useRef<SubjectQuestionProvider | null>(null);
  const p1UsedIdsRef = useRef<Set<string>>(new Set());
  const p2UsedIdsRef = useRef<Set<string>>(new Set());
  const [ready, setReady] = useState(false);

  // Independent live question & brief feedback lock per player
  const [p1Q, setP1Q] = useState<BattleQuestion | null>(null);
  const [p2Q, setP2Q] = useState<BattleQuestion | null>(null);
  const [p1Feedback, setP1Feedback] = useState<{ picked: number; correct: boolean } | null>(null);
  const [p2Feedback, setP2Feedback] = useState<{ picked: number; correct: boolean } | null>(null);

  const p1QStartRef = useRef<number>(Date.now());
  const p2QStartRef = useRef<number>(Date.now());
  const matchStartRef = useRef<number>(Date.now());

  // Runtime HP & Combo
  const [p1Hp, setP1Hp] = useState(maxHp);
  const [p2Hp, setP2Hp] = useState(maxHp);
  const [p1Combo, setP1Combo] = useState(0);
  const [p2Combo, setP2Combo] = useState(0);
  const [ended, setEnded] = useState(false);

  const p1HpRef = useRef(maxHp);
  const p2HpRef = useRef(maxHp);
  const p1ComboRef = useRef(0);
  const p2ComboRef = useRef(0);
  const endedRef = useRef(false);
  const p1LockRef = useRef(false);
  const p2LockRef = useRef(false);

  const p1StatsRef = useRef<SideStats>(createEmptySideStats());
  const p2StatsRef = useRef<SideStats>(createEmptySideStats());

  // Visual states
  const [p1Anim, setP1Anim] = useState<FighterAnimState>('idle');
  const [p2Anim, setP2Anim] = useState<FighterAnimState>('idle');
  const [p1PetDash, setP1PetDash] = useState(false);
  const [p2PetDash, setP2PetDash] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [floatingTexts, setFloatingTexts] = useState<FloatingTextItem[]>([]);
  const [cutIn, setCutIn] = useState<{
    skillName: string;
    subtitle: string;
    heroImage: string;
    color: string;
  } | null>(null);

  const timeoutsRef = useRef<number[]>([]);
  const battleVfxRef = useRef<BattleVfxHandle | null>(null);

  useEffect(() => {
    return () => {
      timeoutsRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  useEffect(() => {
    if (authUser) return;
    ensureGuestTrialStarted();
    if (!onGuestLimitReached) return;
    const remMs = getGuestRemainingMs();
    if (remMs <= 0) {
      endedRef.current = true;
      onGuestLimitReached();
      return;
    }
    const t = window.setTimeout(() => {
      if (endedRef.current) return;
      endedRef.current = true;
      onGuestLimitReached();
    }, remMs + 50);
    return () => window.clearTimeout(t);
  }, [
    authUser,
    ensureGuestTrialStarted,
    getGuestRemainingMs,
    guestTrialMinutes,
    guestTrialStartedAt,
    onGuestLimitReached,
  ]);

  const drawQuestionForSide = useCallback((side: 'p1' | 'p2'): BattleQuestion | null => {
    const provider = providerRef.current;
    if (!provider) return null;
    const used = side === 'p1' ? p1UsedIdsRef.current : p2UsedIdsRef.current;
    // Use clean 4-choice modes (en_to_zh / zh_to_en / math_choice) for fast zero-wait dual PK
    const preferredMode =
      provider.subjectId === 'math'
        ? 'math_choice'
        : Math.random() < 0.72
          ? 'en_to_zh'
          : 'zh_to_en';
    return provider.generateQuestion(used, preferredMode);
  }, []);

  // Init subject provider & draw independent initial questions
  useEffect(() => {
    let cancelled = false;
    async function init() {
      if (subjectId === 'math') {
        providerRef.current = createPrimaryMathQuestionProvider(mathGradeId);
      } else {
        const pool = await loadVocabBook(bookId, effectiveUnit);
        if (cancelled) return;
        providerRef.current = createEnglishQuestionProvider(bookId, pool);
      }
      if (cancelled) return;
      setP1Q(drawQuestionForSide('p1'));
      setP2Q(drawQuestionForSide('p2'));
      p1QStartRef.current = Date.now();
      p2QStartRef.current = Date.now();
      matchStartRef.current = Date.now();
      setReady(true);
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [bookId, drawQuestionForSide, effectiveUnit, mathGradeId, subjectId]);

  const pushFloatingText = useCallback(
    (side: 'left' | 'right', text: string, tone: FloatingTextItem['tone'], subText?: string) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setFloatingTexts((prev) => [...prev, { id, side, text, subText, tone }]);
      const t = window.setTimeout(() => {
        setFloatingTexts((prev) => prev.filter((item) => item.id !== id));
      }, 1050);
      timeoutsRef.current.push(t);
    },
    []
  );

  const triggerShake = useCallback(() => {
    setShaking(false);
    requestAnimationFrame(() => setShaking(true));
    const t = window.setTimeout(() => setShaking(false), 380);
    timeoutsRef.current.push(t);
  }, []);

  const finishMatch = useCallback(
    (winner: 'p1' | 'p2') => {
      if (endedRef.current) return;
      endedRef.current = true;
      setEnded(true);
      if (winner === 'p1') {
        setP2Anim('defeat');
      } else {
        setP1Anim('defeat');
      }
      soundEngine.playVictory();
      recordLocalPvpResult(subjectId, winner);

      const durationSec = Math.max(1, Math.round((Date.now() - matchStartRef.current) / 1000));
      const calcAvg = (arr: number[]) =>
        arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null;
      const calcMin = (arr: number[]) => (arr.length > 0 ? Math.min(...arr) : null);

      const s1 = p1StatsRef.current;
      const s2 = p2StatsRef.current;

      const t = window.setTimeout(() => {
        onFinish({
          mode: 'local_pvp',
          winner,
          totalRounds: s1.correct + s1.wrong + s2.correct + s2.wrong,
          p1Correct: s1.correct,
          p1Wrong: s1.wrong,
          p1MaxCombo: s1.maxCombo,
          p1FastestMs: calcMin(s1.correctTimes),
          expGained: 0,
          stonesGained: winner === 'p1' ? 40 : 0,
          wrongWordsThisMatch: s1.wrongWords,
          wrongReviewsThisMatch: s1.wrongReviews,
          opponentName: p2Name,
          opponentRealm: stageBadgeLabel,
          localPvpDetails: {
            questionCount,
            durationSec,
            p1: {
              displayName: p1Name,
              characterId: p1Char.id,
              skinId: p1Skin.id,
              weaponName: p1Weapon?.name ?? null,
              remainingHp: p1HpRef.current,
              maxHp,
              correct: s1.correct,
              wrong: s1.wrong,
              maxCombo: s1.maxCombo,
              ultTriggers: s1.ultTriggers,
              totalDamage: s1.totalDamage,
              avgAnswerMs: calcAvg(s1.answerTimes),
              fastestMs: calcMin(s1.correctTimes),
              wrongWords: s1.wrongWords,
              wrongReviews: s1.wrongReviews,
            },
            p2: {
              displayName: p2Name,
              characterId: p2Char.id,
              skinId: p2Skin.id,
              weaponName: p2Weapon?.name ?? null,
              remainingHp: p2HpRef.current,
              maxHp,
              correct: s2.correct,
              wrong: s2.wrong,
              maxCombo: s2.maxCombo,
              ultTriggers: s2.ultTriggers,
              totalDamage: s2.totalDamage,
              avgAnswerMs: calcAvg(s2.answerTimes),
              fastestMs: calcMin(s2.correctTimes),
              wrongWords: s2.wrongWords,
              wrongReviews: s2.wrongReviews,
            },
          },
        });
      }, 950);
      timeoutsRef.current.push(t);
    },
    [
      maxHp,
      onFinish,
      p1Char.id,
      p1Name,
      p1Skin.id,
      p1Weapon,
      p2Char.id,
      p2Name,
      p2Skin.id,
      p2Weapon,
      questionCount,
      recordLocalPvpResult,
      stageBadgeLabel,
      subjectId,
    ]
  );

  const handleSideAnswer = useCallback(
    (side: 'p1' | 'p2', optionIndex: number) => {
      if (endedRef.current) return;
      const isP1 = side === 'p1';
      if (isP1 ? p1LockRef.current : p2LockRef.current) return;

      const currentQ = isP1 ? p1Q : p2Q;
      if (!currentQ) return;

      const elapsedMs = Date.now() - (isP1 ? p1QStartRef.current : p2QStartRef.current);
      const isCorrect = optionIndex === currentQ.correctIndex;
      const stats = isP1 ? p1StatsRef.current : p2StatsRef.current;

      if (isP1) {
        p1LockRef.current = true;
        setP1Feedback({ picked: optionIndex, correct: isCorrect });
      } else {
        p2LockRef.current = true;
        setP2Feedback({ picked: optionIndex, correct: isCorrect });
      }

      stats.answerTimes.push(elapsedMs);

      if (isCorrect) {
        stats.correct += 1;
        stats.correctTimes.push(elapsedMs);

        const nextCombo = (isP1 ? p1ComboRef.current : p2ComboRef.current) + 1;
        if (isP1) {
          p1ComboRef.current = nextCombo;
          setP1Combo(nextCombo);
        } else {
          p2ComboRef.current = nextCombo;
          setP2Combo(nextCombo);
        }
        stats.maxCombo = Math.max(stats.maxCombo, nextCombo);

        // Every 6 consecutive hits triggers 2x DOUBLE DAMAGE ULTIMATE!
        const isUltimate = nextCombo % COMBO_FOR_ULT === 0;
        const dmg = isUltimate ? baseDamage * 2 : baseDamage;
        stats.totalDamage += dmg;
        if (isUltimate) stats.ultTriggers += 1;

        const atkChar = isP1 ? p1Char : p2Char;
        const atkSkin = isP1 ? p1Skin : p2Skin;
        const atkPet = isP1 ? p1Pet : p2Pet;
        const defSide: 'left' | 'right' = isP1 ? 'right' : 'left';

        if (isUltimate) {
          soundEngine.playUltimate();
          triggerShake();
          setCutIn({
            skillName: atkChar.ultimate.name,
            subtitle: `${isP1 ? '1P' : '2P'} · ${nextCombo}连击双倍绝学！`,
            heroImage: atkSkin.imageUrl,
            color: atkSkin.palette.primary,
          });
          timeoutsRef.current.push(window.setTimeout(() => setCutIn(null), 1050));
        } else {
          soundEngine.playSlash(nextCombo >= 3);
        }

        if (isP1) setP1Anim(isUltimate ? 'ult' : 'attack');
        else setP2Anim(isUltimate ? 'ult' : 'attack');

        const atkSide: 'left' | 'right' = isP1 ? 'left' : 'right';
        if (isUltimate) {
          battleVfxRef.current?.triggerUltimate(atkSide, atkChar.ultimate.vfxType);
        } else {
          battleVfxRef.current?.triggerSwordAttack(atkSide, {
            combo: nextCombo,
            isCrit: nextCombo >= 3,
          });
        }

        if (atkPet) {
          if (isP1) {
            setP1PetDash(true);
            timeoutsRef.current.push(window.setTimeout(() => setP1PetDash(false), 500));
          } else {
            setP2PetDash(true);
            timeoutsRef.current.push(window.setTimeout(() => setP2PetDash(false), 500));
          }
        }

        // Apply instant damage on defender
        const nextDefHp = Math.max(0, (isP1 ? p2HpRef.current : p1HpRef.current) - dmg);
        if (isP1) {
          p2HpRef.current = nextDefHp;
          setP2Hp(nextDefHp);
          setP2Anim('hit');
        } else {
          p1HpRef.current = nextDefHp;
          setP1Hp(nextDefHp);
          setP1Anim('hit');
        }

        pushFloatingText(
          defSide,
          `-${dmg}`,
          isUltimate ? 'ult' : nextCombo >= 3 ? 'crit' : 'damage',
          isUltimate
            ? `⚡ ${nextCombo}连击 · 绝学双倍!`
            : `🔥 ${nextCombo}连击`
        );

        timeoutsRef.current.push(
          window.setTimeout(() => {
            if (!endedRef.current) {
              setP1Anim('idle');
              setP2Anim('idle');
            }
          }, 420)
        );

        if (nextDefHp <= 0) {
          finishMatch(isP1 ? 'p1' : 'p2');
          return;
        }
      } else {
        stats.wrong += 1;
        const chosenText = currentQ.options[optionIndex] ?? '未作答';
        const correctText = currentQ.options[currentQ.correctIndex] ?? currentQ.sourceWord.meaning;
        stats.wrongReviews.push({
          id: `${side}_${stats.wrong}_${currentQ.id}`,
          word: currentQ.sourceWord,
          prompt: currentQ.prompt,
          subPrompt: currentQ.subPrompt,
          userAnswer: chosenText,
          correctAnswer: correctText,
          explanation: currentQ.explanation,
        });
        if (!stats.wrongWords.some((w) => w.id === currentQ.sourceWord.id)) {
          stats.wrongWords.push(currentQ.sourceWord);
        }
        if (isP1) {
          recordWrongWord(currentQ.sourceWord, chosenText);
          p1ComboRef.current = 0;
          setP1Combo(0);
        } else {
          p2ComboRef.current = 0;
          setP2Combo(0);
        }
        soundEngine.playWrong();
        pushFloatingText(isP1 ? 'left' : 'right', '连击中断', 'miss');
      }

      // Immediately serve NEXT question to THIS player only (zero waiting for opponent!)
      const nextDelay = isCorrect ? 260 : 420;
      const t = window.setTimeout(() => {
        if (endedRef.current) return;
        if (useGameStore.getState().isGuestLocked() && onGuestLimitReached) {
          endedRef.current = true;
          onGuestLimitReached();
          return;
        }
        const nextQ = drawQuestionForSide(side);
        if (isP1) {
          setP1Q(nextQ);
          setP1Feedback(null);
          p1QStartRef.current = Date.now();
          p1LockRef.current = false;
        } else {
          setP2Q(nextQ);
          setP2Feedback(null);
          p2QStartRef.current = Date.now();
          p2LockRef.current = false;
        }
      }, nextDelay);
      timeoutsRef.current.push(t);
    },
    [
      drawQuestionForSide,
      finishMatch,
      p1Char,
      p1Pet,
      p1Q,
      p1Skin,
      p1Weapon,
      p2Char,
      p2Pet,
      p2Q,
      p2Skin,
      p2Weapon,
      pushFloatingText,
      recordWrongWord,
      triggerShake,
    ]
  );

  // Simultaneous non-blocking keyboard listener for 1P (ASDF) and 2P (JKL;)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (endedRef.current) return;
      const k = e.key.toLowerCase();
      const i1 = P1_KEYS.indexOf(k);
      if (i1 !== -1) {
        e.preventDefault();
        handleSideAnswer('p1', i1);
        return;
      }
      const i2 = P2_KEYS.indexOf(k);
      if (i2 !== -1) {
        e.preventDefault();
        handleSideAnswer('p2', i2);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSideAnswer]);

  const p1HpPct = Math.max(0, Math.min(100, (p1Hp / maxHp) * 100));
  const p2HpPct = Math.max(0, Math.min(100, (p2Hp / maxHp) * 100));
  const p1UltPip = p1Combo % COMBO_FOR_ULT;
  const p2UltPip = p2Combo % COMBO_FOR_ULT;

  const renderComboMeter = (combo: number, pip: number, side: 'left' | 'right') => (
    <div className={`flex items-center gap-2 ${side === 'right' ? 'flex-row-reverse' : ''}`}>
      <div className="flex items-center gap-1 flex-1">
        {Array.from({ length: COMBO_FOR_ULT }, (_, idx) => {
          const filled = idx < (combo > 0 && pip === 0 ? COMBO_FOR_ULT : pip);
          return (
            <div
              key={idx}
              className={`h-2.5 flex-1 rounded-full border transition-all duration-200 ${
                filled
                  ? side === 'left'
                    ? 'bg-gradient-to-r from-cyan-400 to-amber-300 border-amber-200 shadow-[0_0_8px_rgba(251,191,36,0.7)]'
                    : 'bg-gradient-to-r from-rose-400 to-amber-300 border-amber-200 shadow-[0_0_8px_rgba(251,191,36,0.7)]'
                  : 'bg-slate-900 border-slate-700'
              }`}
            />
          );
        })}
      </div>
      <span
        className={`text-[11px] font-bold shrink-0 flex items-center gap-1 ${
          pip === COMBO_FOR_ULT - 1
            ? 'text-amber-300 animate-pulse'
            : side === 'left'
              ? 'text-cyan-300'
              : 'text-rose-300'
        }`}
      >
        <Zap className="w-3 h-3" />
        {pip === COMBO_FOR_ULT - 1 ? '下题触发2x大招!' : `连击大招 ${pip}/${COMBO_FOR_ULT}`}
      </span>
    </div>
  );

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#060913] text-slate-100 select-none overflow-hidden">
      {/* ===== TOP HUD ===== */}
      <header className="relative z-30 w-full px-3 md:px-6 pt-3 pb-2 bg-gradient-to-b from-slate-950/95 via-slate-950/80 to-transparent">
        <div className="max-w-7xl mx-auto grid grid-cols-[1fr_auto_1fr] items-center gap-3 md:gap-5">
          {/* 1P HUD */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 text-[11px] font-extrabold rounded-md bg-cyan-400 text-slate-950 shrink-0">
                  1P
                </span>
                <span className="font-serif-sc font-bold text-sm md:text-base truncate text-white">
                  {playerName}
                </span>
                {p1Combo >= 1 && (
                  <span className="flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/60 text-amber-300 text-xs font-black">
                    <Flame className="w-3.5 h-3.5" /> {p1Combo}连击
                  </span>
                )}
              </div>
              <span className="text-xs font-mono font-bold text-emerald-300 shrink-0">
                {p1Hp} / {maxHp}
              </span>
            </div>

            <div className="h-4 w-full rounded-full bg-slate-900 border border-slate-700/80 overflow-hidden shadow-inner">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-300 transition-all duration-200"
                style={{ width: `${p1HpPct}%` }}
              />
            </div>

            {renderComboMeter(p1Combo, p1UltPip, 'left')}
          </div>

          {/* CENTER BADGE */}
          <div className="flex flex-col items-center justify-center px-2">
            <div className="flex items-center gap-1.5 mb-1">
              <button
                onClick={toggleMute}
                className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
                title={muted ? '开启音效' : '静音'}
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <div className="px-3 py-1 rounded-full bg-gradient-to-r from-cyan-500/25 via-amber-500/25 to-rose-500/25 border border-amber-400/50 text-xs font-serif-sc font-bold text-amber-200">
                极速同屏 · {questionCount}题制
              </div>
              <button
                onClick={onExit}
                className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-rose-900/70 text-slate-300 border border-slate-700 cursor-pointer"
                title="退出对战"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="text-[11px] text-slate-300 font-medium">
              普攻 {baseDamage} · 6连大招 {baseDamage * 2}
            </div>
          </div>

          {/* 2P HUD */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono font-bold text-rose-300 shrink-0">
                {p2Hp} / {maxHp}
              </span>
              <div className="flex items-center gap-2 min-w-0 justify-end">
                {p2Combo >= 1 && (
                  <span className="flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/60 text-rose-300 text-xs font-black">
                    <Flame className="w-3.5 h-3.5" /> {p2Combo}连击
                  </span>
                )}
                <span className="font-serif-sc font-bold text-sm md:text-base truncate text-white">
                  {p2Char.name}
                </span>
                <span className="px-2 py-0.5 text-[11px] font-extrabold rounded-md bg-rose-400 text-slate-950 shrink-0">
                  2P
                </span>
              </div>
            </div>

            <div className="h-4 w-full rounded-full bg-slate-900 border border-slate-700/80 overflow-hidden shadow-inner">
              <div
                className="h-full ml-auto bg-gradient-to-l from-rose-500 via-orange-400 to-amber-300 transition-all duration-200"
                style={{ width: `${p2HpPct}%` }}
              />
            </div>

            {renderComboMeter(p2Combo, p2UltPip, 'right')}
          </div>
        </div>
      </header>

      {/* ===== CENTER ANIME XIANXIA STAGE ===== */}
      <main
        className={`relative flex-1 min-h-[250px] md:min-h-[300px] w-full max-w-7xl mx-auto my-1 rounded-2xl overflow-hidden border border-slate-700/60 shadow-[0_0_50px_rgba(14,165,233,0.16)] ${
          shaking ? 'anim-arena-shake' : ''
        }`}
      >
        <img
          src={arena.imageUrl}
          alt={arena.name}
          className="absolute inset-0 w-full h-full object-cover brightness-[0.82]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/15 to-slate-950/50" />

        <div className="absolute top-3 left-4 z-10 flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/70 border border-white/10 text-xs text-slate-200">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span className="font-serif-sc font-bold">{arena.name}</span>
          <span className="text-[11px] text-cyan-300">
            · {subjectId === 'math' ? MATH_GRADES.find((g) => g.id === mathGradeId)?.name : '英语单词极速对决'}
          </span>
        </div>

        <div className="absolute top-3 right-4 z-10 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-[11px] font-bold text-amber-200">
          独立出题 · 零等待 · 6连击触发2x大招
        </div>

        {/* FIGHTERS */}
        <div className="absolute inset-x-0 bottom-2 md:bottom-4 z-10 flex items-end justify-between px-12 sm:px-20 md:px-28 pointer-events-none">
          <div className="relative flex flex-col items-center">
            <HeroAuraDisplay
              skin={p1Skin}
              weapon={p1Weapon}
              showWeapon={Boolean(p1Weapon)}
              artifact={p1Artifact}
              showArtifact={Boolean(p1Artifact)}
              side="left"
              faceEnemy
              animState={p1Anim}
              sizeClass="h-40 sm:h-48 md:h-56"
              pet={p1Pet}
              petDashing={p1PetDash}
              showPet={Boolean(p1Pet)}
            />
            <div className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/75 border border-cyan-400/40 text-[11px] font-serif-sc text-cyan-200">
              {p1Name} · {p1Skin.name}
            </div>
          </div>

          <div className="relative flex flex-col items-center">
            <HeroAuraDisplay
              skin={p2Skin}
              weapon={p2Weapon}
              showWeapon={Boolean(p2Weapon)}
              artifact={p2Artifact}
              showArtifact={Boolean(p2Artifact)}
              side="right"
              faceEnemy
              animState={p2Anim}
              sizeClass="h-40 sm:h-48 md:h-56"
              pet={p2Pet}
              petDashing={p2PetDash}
              showPet={Boolean(p2Pet)}
            />
            <div className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/75 border border-rose-400/40 text-[11px] font-serif-sc text-rose-200">
              {p2Name} · {p2Skin.name}
            </div>
          </div>
        </div>

        {/* 战斗纯有机 WebGL 特效层 */}
        <div className="absolute inset-0 z-[22] pointer-events-none">
          <BattleVfxCanvas ref={battleVfxRef} />
        </div>

        {/* FLOATING DAMAGE & COMBO */}
        <div className="absolute inset-0 z-30 pointer-events-none">
          {floatingTexts.map((ft) => (
            <div
              key={ft.id}
              className={`absolute top-[36%] anim-float-damage text-center ${
                ft.side === 'left' ? 'left-[24%]' : 'left-[76%]'
              }`}
            >
              {ft.subText && (
                <div className="text-xs md:text-sm font-serif-sc font-extrabold text-amber-200 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
                  {ft.subText}
                </div>
              )}
              <div
                className={`font-black drop-shadow-[0_3px_8px_rgba(0,0,0,0.95)] ${
                  ft.tone === 'ult'
                    ? 'text-4xl md:text-5xl text-amber-300'
                    : ft.tone === 'crit'
                      ? 'text-3xl md:text-4xl text-yellow-300'
                      : ft.tone === 'miss'
                        ? 'text-xl text-slate-300'
                        : 'text-3xl text-rose-400'
                }`}
              >
                {ft.text}
              </div>
            </div>
          ))}
        </div>

        {/* 6-COMBO ULTIMATE CUT-IN */}
        {cutIn && (
          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 z-40 pointer-events-none overflow-hidden py-2">
            <div
              className="anim-cutin mx-auto w-[92%] max-w-3xl h-26 md:h-30 rounded-xl border-y-2 border-amber-300/90 flex items-center justify-between px-8 shadow-[0_0_50px_rgba(251,191,36,0.55)] overflow-hidden"
              style={{
                background: `linear-gradient(90deg, rgba(15,23,42,0.95) 0%, ${cutIn.color}55 50%, rgba(15,23,42,0.95) 100%)`,
              }}
            >
              <div>
                <div className="text-xs font-bold tracking-widest text-amber-200">
                  {cutIn.subtitle}
                </div>
                <div className="font-calligraphy text-4xl md:text-5xl text-white">
                  {cutIn.skillName}
                </div>
              </div>
              <img src={cutIn.heroImage} alt="ult" className="h-40 w-auto object-contain" />
            </div>
          </div>
        )}
      </main>

      {/* ===== BOTTOM INDEPENDENT DUAL QUESTION & ANSWER DECKS ===== */}
      <section className="relative z-30 w-full max-w-7xl mx-auto px-3 md:px-6 pb-4 pt-2">
        {!ready ? (
          <div className="py-8 text-center text-cyan-200 font-bold animate-pulse">
            正在为双方分配同等难度随机题库...
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* ===== 1P INDEPENDENT QUESTION DECK ===== */}
            <div
              className={`rounded-2xl bg-slate-900/92 border-2 p-3.5 space-y-2.5 transition ${
                p1UltPip === COMBO_FOR_ULT - 1
                  ? 'border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.28)]'
                  : 'border-cyan-500/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5" /> {p1Name}（键位 A S D F）
                </span>
                <span className="text-xs font-mono text-slate-400">
                  已答对 <strong className="text-emerald-300">{p1StatsRef.current.correct}</strong> 题
                </span>
              </div>

              {p1Q && (
                <>
                  <div className="rounded-xl bg-slate-950/90 border border-white/10 px-4 py-3 text-center">
                    <div className="text-xl md:text-2xl font-extrabold text-white tracking-wide">
                      {p1Q.prompt}
                    </div>
                    {p1Q.subPrompt && (
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                        {p1Q.subPrompt}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {p1Q.options.map((opt, idx) => {
                      let cls =
                        'bg-slate-950/85 hover:bg-cyan-950/70 border-slate-700 hover:border-cyan-400 text-slate-100';
                      if (p1Feedback) {
                        if (idx === p1Q.correctIndex) {
                          cls = 'bg-emerald-600/40 border-emerald-400 text-emerald-100';
                        } else if (idx === p1Feedback.picked && !p1Feedback.correct) {
                          cls = 'bg-rose-600/40 border-rose-400 text-rose-100';
                        } else {
                          cls = 'bg-slate-950/40 border-slate-800 text-slate-500';
                        }
                      }
                      return (
                        <button
                          key={idx}
                          disabled={ended || p1Feedback !== null}
                          onClick={() => handleSideAnswer('p1', idx)}
                          className={`flex items-center gap-2 px-3 py-3 rounded-xl border-2 text-left text-sm md:text-base font-bold transition cursor-pointer ${cls}`}
                        >
                          <span className="w-6 h-6 rounded bg-slate-800 text-cyan-300 text-xs font-mono flex items-center justify-center shrink-0">
                            {P1_KEYS[idx].toUpperCase()}
                          </span>
                          <span className="truncate">{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* ===== 2P INDEPENDENT QUESTION DECK ===== */}
            <div
              className={`rounded-2xl bg-slate-900/92 border-2 p-3.5 space-y-2.5 transition ${
                p2UltPip === COMBO_FOR_ULT - 1
                  ? 'border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.28)]'
                  : 'border-rose-500/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5" /> {p2Name}（键位 J K L ;）
                </span>
                <span className="text-xs font-mono text-slate-400">
                  已答对 <strong className="text-emerald-300">{p2StatsRef.current.correct}</strong> 题
                </span>
              </div>

              {p2Q && (
                <>
                  <div className="rounded-xl bg-slate-950/90 border border-white/10 px-4 py-3 text-center">
                    <div className="text-xl md:text-2xl font-extrabold text-white tracking-wide">
                      {p2Q.prompt}
                    </div>
                    {p2Q.subPrompt && (
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                        {p2Q.subPrompt}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {p2Q.options.map((opt, idx) => {
                      let cls =
                        'bg-slate-950/85 hover:bg-rose-950/70 border-slate-700 hover:border-rose-400 text-slate-100';
                      if (p2Feedback) {
                        if (idx === p2Q.correctIndex) {
                          cls = 'bg-emerald-600/40 border-emerald-400 text-emerald-100';
                        } else if (idx === p2Feedback.picked && !p2Feedback.correct) {
                          cls = 'bg-rose-600/40 border-rose-400 text-rose-100';
                        } else {
                          cls = 'bg-slate-950/40 border-slate-800 text-slate-500';
                        }
                      }
                      return (
                        <button
                          key={idx}
                          disabled={ended || p2Feedback !== null}
                          onClick={() => handleSideAnswer('p2', idx)}
                          className={`flex items-center gap-2 px-3 py-3 rounded-xl border-2 text-left text-sm md:text-base font-bold transition cursor-pointer ${cls}`}
                        >
                          <span className="w-6 h-6 rounded bg-slate-800 text-rose-300 text-xs font-mono flex items-center justify-center shrink-0">
                            {P2_KEYS[idx].toUpperCase()}
                          </span>
                          <span className="truncate">{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
