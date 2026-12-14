import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  Delete,
  Flame,
  LogOut,
  RotateCcw,
  Send,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { CHARACTERS } from '../data/characters';
import { ARENAS, XINMO_ARENA } from '../data/realms';
import {
  bookUnitToGlobalStage,
  getEnglishTotalStages,
  getEnglishUnlockedGlobalStage,
  getMathUnlockedGlobalStage,
  getTribulationParamsForStage,
  gradeStageToGlobalMath,
  MATH_TOTAL_STAGES,
  WRONG_WORD_MASTER_STREAK,
} from '../data/stageProgress';
import { getRetreatBookMeta } from '../data/vocab';
import { XINMO_PHANTOM_NAME, XINMO_PHANTOM_SKIN } from '../data/xinmoPhantom';
import { BattleVfxCanvas, type BattleVfxHandle } from './BattleVfxCanvas';
import { DemonTrialIntro, DEMON_TRIAL_ART } from './DemonTrialIntro';
import { DomainShaderCanvas } from './DomainShaderCanvas';
import { HeroAuraDisplay } from './HeroAuraDisplay';
import { RoundTimerDisplay } from './RoundTimerDisplay';
import { TribulationStrikeOverlay } from './TribulationStrikeOverlay';
import {
  applyDamageWithShield,
  buildAiOpponent,
  buildPlayerFighter,
  resolveSimultaneousRound,
  rollAiAnswer,
  type FighterProfile,
  type FighterRuntime,
  type PlayerAnswer,
  type StrikeAction,
} from '../engines/battleEngine';
import {
  createPrimaryMathQuestionProvider,
  MATH_GRADES,
} from '../engines/mathQuestionEngine';
import {
  buildEnglishQuestionForWord,
  createEnglishQuestionProvider,
  type SubjectQuestionProvider,
} from '../engines/questionEngine';
import { apiClient, type CloudProfilePayload } from '../engines/apiClient';
import { soundEngine } from '../engines/soundEngine';
import { loadClearedStudyWords, loadVocabBook } from '../engines/vocabLoader';
import { RETREAT_PASS_ACCURACY, useGameStore } from '../store/useGameStore';
import type {
  ArenaId,
  BattleMode,
  BattleQuestion,
  CampaignStageConfig,
  FighterAnimState,
  FloatingTextItem,
  K12BookId,
  MatchSummary,
  MathGradeId,
  RetreatStageConfig,
  SectTaskStartPayload,
  SubjectId,
  VocabBookId,
  VocabWord,
  WrongQuestionReview,
} from '../types/game';

interface BattleArenaProps {
  mode: BattleMode;
  subjectId: SubjectId;
  bookId: VocabBookId;
  mathGradeId: MathGradeId;
  arenaId: ArenaId;
  campaignConfig?: CampaignStageConfig | null;
  retreatConfig?: RetreatStageConfig | null;
  sectTaskConfig?: SectTaskStartPayload | null;
  onExit: () => void;
  onFinish: (summary: MatchSummary) => void;
  onGuestLimitReached?: () => void;
}

const CHOICE_ROUND_SECONDS = 10;
const CAMPAIGN_MAX_WRONG = 4;
const P1_KEYS = ['a', 's', 'd', 'f'];
const P1_NUM_KEYS = ['1', '2', '3', '4'];
const P2_KEYS = ['j', 'k', 'l', ';'];

export const BattleArena: React.FC<BattleArenaProps> = ({
  mode,
  subjectId,
  bookId,
  mathGradeId,
  arenaId,
  campaignConfig = null,
  retreatConfig = null,
  sectTaskConfig = null,
  onExit,
  onFinish,
  onGuestLimitReached,
}) => {
  const {
    playerName,
    realmIndex,
    selectedUnit,
    questionPreference,
    equippedCharacterId,
    equippedSkins,
    equippedWeaponId,
    equippedArtifactId,
    equippedPetId,
    muted,
    toggleMute,
    englishCampaign,
    mathCampaign,
    recordWrongWord,
    recordWordCorrect,
    saveCampaignCheckpoint,
    saveRetreatCheckpoint,
    saveMathCheckpoint,
    resetMathCheckpoint,
    clearCampaignUnit,
    clearRetreatUnit,
    clearMathStage,
    applyMatchRewards,
    authUser,
    guestTrialMinutes,
    guestTrialStartedAt,
    ensureGuestTrialStarted,
    getGuestRemainingMs,
    isGuestLocked,
  } = useGameStore(
    useShallow((s) => ({
      playerName: s.playerName,
      realmIndex: s.realmIndex,
      selectedUnit: s.selectedUnit,
      questionPreference: s.questionPreference,
      equippedCharacterId: s.equippedCharacterId,
      equippedSkins: s.equippedSkins,
      equippedWeaponId: s.equippedWeaponId,
      equippedArtifactId: s.equippedArtifactId,
      equippedPetId: s.equippedPetId,
      muted: s.muted,
      toggleMute: s.toggleMute,
      englishCampaign: s.englishCampaign,
      mathCampaign: s.mathCampaign,
      recordWrongWord: s.recordWrongWord,
      recordWordCorrect: s.recordWordCorrect,
      saveCampaignCheckpoint: s.saveCampaignCheckpoint,
      saveRetreatCheckpoint: s.saveRetreatCheckpoint,
      saveMathCheckpoint: s.saveMathCheckpoint,
      resetMathCheckpoint: s.resetMathCheckpoint,
      clearCampaignUnit: s.clearCampaignUnit,
      clearRetreatUnit: s.clearRetreatUnit,
      clearMathStage: s.clearMathStage,
      applyMatchRewards: s.applyMatchRewards,
      authUser: s.authUser,
      guestTrialMinutes: s.guestTrialMinutes,
      guestTrialStartedAt: s.guestTrialStartedAt,
      ensureGuestTrialStarted: s.ensureGuestTrialStarted,
      getGuestRemainingMs: s.getGuestRemainingMs,
      isGuestLocked: s.isGuestLocked,
    }))
  );

  const currentMathStage =
    campaignConfig && subjectId === 'math'
      ? campaignConfig.unit
      : Math.max(1, mathCampaign?.[mathGradeId]?.unlockedStage ?? 1);
  const playerStageBadge =
    subjectId === 'math'
      ? `数学 第${getMathUnlockedGlobalStage(mathCampaign)}/${MATH_TOTAL_STAGES}关`
      : `英语 第${getEnglishUnlockedGlobalStage(englishCampaign)}/${getEnglishTotalStages()}关`;

  const { p1Profile, p2Profile } = useMemo(() => {
    const p1SkinId = equippedSkins[equippedCharacterId] ?? 'lin_t1';
    const left = buildPlayerFighter({
      side: 'left',
      displayName: mode === 'local_pvp' ? '1P · ' + playerName : playerName,
      characterId: equippedCharacterId,
      skinId: p1SkinId,
      weaponId: equippedWeaponId,
      artifactId: equippedArtifactId,
      petId: equippedPetId,
      realmIndex,
    });

    let right: FighterProfile;
    if (mode === 'local_pvp') {
      const pool = CHARACTERS.filter((c) => c.id !== equippedCharacterId);
      const randChar = pool[Math.floor(Math.random() * pool.length)] ?? CHARACTERS[0];
      right = buildPlayerFighter({
        side: 'right',
        displayName: `2P · ${randChar.name}`,
        characterId: randChar.id,
        skinId: equippedSkins[randChar.id] ?? randChar.defaultSkinId,
        weaponId: equippedWeaponId,
        artifactId: equippedArtifactId,
        petId: equippedPetId,
        realmIndex,
      });
    } else {
      right = buildAiOpponent({
        mode,
        playerRealmIndex: realmIndex,
        playerCharacterId: equippedCharacterId,
        subjectId,
        campaignConfig,
        retreatConfig,
        mathGradeId,
        mathStage: currentMathStage,
      });
    }
    return { p1Profile: left, p2Profile: right };
  }, [
    campaignConfig,
    retreatConfig,
    currentMathStage,
    equippedCharacterId,
    equippedPetId,
    equippedSkins,
    equippedWeaponId,
    equippedArtifactId,
    mathGradeId,
    mode,
    playerName,
    realmIndex,
    subjectId,
  ]);

  const arena = useMemo(
    () =>
      mode === 'demon_trial'
        ? XINMO_ARENA
        : (ARENAS.find((a) => a.id === (mode === 'tribulation' ? 'thunder' : arenaId)) ?? ARENAS[0]),
    [arenaId, mode]
  );

  // Lazy-loaded question provider (full GitHub K-12 JSON)
  const providerRef = useRef<SubjectQuestionProvider | null>(null);
  const [vocabReady, setVocabReady] = useState(false);
  const [loadedWordCount, setLoadedWordCount] = useState(0);
  const usedWordIdsRef = useRef<Set<string>>(new Set());

  // 心魔试炼：先播完全屏入场，再放行首回合（避免开场动画盖住答题倒计时）
  const [introDone, setIntroDone] = useState(mode !== 'demon_trial');
  useEffect(() => {
    if (mode !== 'demon_trial') return;
    const img = new Image();
    img.src = DEMON_TRIAL_ART;
  }, [mode]);

  // English Unit Campaign ordered word state (1 unit = 1 stage, 100% accuracy to clear, resume on fail!)
  const campaignWordsRef = useRef<VocabWord[]>([]);
  const campaignFullPoolRef = useRef<VocabWord[]>([]);
  const campaignIndexRef = useRef<number>(campaignConfig?.startIndex ?? 0);
  const [campaignProgress, setCampaignProgress] = useState<{ current: number; total: number } | null>(
    null
  );
  const [campaignWrongCount, setCampaignWrongCount] = useState<number>(0);
  const campaignFailRef = useRef<{
    resumeIndex: number;
    failedWord: string;
    failedMeaning: string;
    totalWords: number;
  } | null>(null);

  // 应劫而升 (Tribulation) ordered queue: wrong questions first, padded to >= 20 (or realm requirement), zero tolerance!
  const tribulationWordsRef = useRef<VocabWord[]>([]);
  const tribulationIndexRef = useRef<number>(0);
  const tribulationMetaRef = useRef<{
    total: number;
    wrongIncludedCount: number;
    isMath: boolean;
  } | null>(null);
  const [tribulationProgress, setTribulationProgress] = useState<{
    current: number;
    total: number;
    wrongIncluded: number;
  } | null>(null);

  // Primary Math single-player stage state (15 questions per stage, 0-error required to clear stage & unlock 应劫而升)
  const mathCampaignRef = useRef<{
    stage: number;
    total: number;
    current: number;
  } | null>(null);
  const mathRetryQuestionsRef = useRef<BattleQuestion[]>([]);
  const mathWrongQuestionsRef = useRef<BattleQuestion[]>([]);
  const [mathCampaignProgress, setMathCampaignProgress] = useState<{
    stage: number;
    current: number;
    total: number;
  } | null>(null);

  // Sect Task Challenge state (fixed N questions, accuracy >= passAccuracy earns stones & gacha tickets!)
  const sectWordsRef = useRef<VocabWord[]>([]);
  const sectIndexRef = useRef<number>(0);
  const sectMetaRef = useRef<{ total: number; isMath: boolean } | null>(null);
  const [sectProgress, setSectProgress] = useState<{ current: number; total: number } | null>(null);

  // 洞府闭关 (Retreat) state (50 words per layer, mid-exit checkpoint supported, >=85% clears layer & awards stones/medal)
  const retreatWordsRef = useRef<VocabWord[]>([]);
  const retreatIndexRef = useRef<number>(0);
  const [retreatProgressState, setRetreatProgressState] = useState<{ current: number; total: number } | null>(null);

  // Runtime HP / MP / Shield / Combo
  const [p1State, setP1State] = useState<FighterRuntime>({
    hp: p1Profile.maxHp,
    maxHp: p1Profile.maxHp,
    mp: 0,
    shield: 0,
    combo: 0,
  });
  const [p2State, setP2State] = useState<FighterRuntime>({
    hp: p2Profile.maxHp,
    maxHp: p2Profile.maxHp,
    mp: 0,
    shield: 0,
    combo: 0,
  });

  const p1Ref = useRef(p1State);
  const p2Ref = useRef(p2State);
  p1Ref.current = p1State;
  p2Ref.current = p2State;

  // Round & Question state
  const [roundNum, setRoundNum] = useState(1);
  const [question, setQuestion] = useState<BattleQuestion | null>(null);
  const [phase, setPhase] = useState<'answering' | 'resolving' | 'ended'>('answering');
  const phaseRef = useRef<'answering' | 'resolving' | 'ended'>('answering');
  phaseRef.current = phase;
  const hasAnsweredInSessionRef = useRef(false);
  const savedMidExitRef = useRef(false);
  const [roundDurationMs, setRoundDurationMs] = useState(CHOICE_ROUND_SECONDS * 1000);
  const [p1Ans, setP1Ans] = useState<PlayerAnswer | null>(null);
  const [p2Ans, setP2Ans] = useState<PlayerAnswer | null>(null);
  const [bannerText, setBannerText] = useState<string>('正在展开词卷...');
  const [exorcisedNotice, setExorcisedNotice] = useState<string | null>(null);

  // Spelling / Math Numeric Execution state
  const [spellTyped, setSpellTyped] = useState<string[]>([]);
  const [usedTileIndices, setUsedTileIndices] = useState<number[]>([]);
  const [mathInput, setMathInput] = useState<string>('');

  // Visual states
  const [p1Anim, setP1Anim] = useState<FighterAnimState>('idle');
  const [p2Anim, setP2Anim] = useState<FighterAnimState>('idle');
  const [p1PetDash, setP1PetDash] = useState(false);
  const [p2PetDash, setP2PetDash] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [floatingTexts, setFloatingTexts] = useState<FloatingTextItem[]>([]);
  const [cutIn, setCutIn] = useState<{
    side: 'left' | 'right';
    skillName: string;
    subtitle: string;
    heroImage: string;
    color: string;
  } | null>(null);

  const roundStartRef = useRef<number>(Date.now());
  const p1AnsRef = useRef<PlayerAnswer | null>(null);
  const p2AnsRef = useRef<PlayerAnswer | null>(null);
  const resolvedRoundRef = useRef<boolean>(false);
  const aiTimeoutRef = useRef<number | null>(null);
  const stageTimeoutsRef = useRef<number[]>([]);
  const battleVfxRef = useRef<BattleVfxHandle | null>(null);

  // 应劫而升：答过一半后，应劫邪魔被心魔虚影顶替（只触发一次）
  const [phantomShown, setPhantomShown] = useState(false);
  const [phantomFlash, setPhantomFlash] = useState(false);
  // 应劫答错：触发图一同款赤金天雷劈落 + 劫云红灼
  const [tribulationStrikeKey, setTribulationStrikeKey] = useState(0);
  const [tribulationStrikeActive, setTribulationStrikeActive] = useState(false);
  useEffect(() => {
    if (mode !== 'tribulation' || phantomShown) return;
    const p = tribulationProgress;
    if (!p || p.total < 2) return;
    if (p.current > p.total / 2) {
      setPhantomShown(true);
      setPhantomFlash(true);
      setBannerText('心魔现形 · 道心失守');
      const t = window.setTimeout(() => setPhantomFlash(false), 1200);
      stageTimeoutsRef.current.push(t);
    }
  }, [mode, phantomShown, tribulationProgress]);

  const statsRef = useRef({
    p1Correct: 0,
    p1Wrong: 0,
    p1MaxCombo: 0,
    p1FastestMs: null as number | null,
    wrongWordsThisMatch: [] as VocabWord[],
    wrongReviewsThisMatch: [] as WrongQuestionReview[],
  });

  useEffect(() => {
    return () => {
      if (aiTimeoutRef.current) window.clearTimeout(aiTimeoutRef.current);
      stageTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  // Load vocab JSON or initialize Primary Math / 应劫而升 question queue ONCE on battle mount
  useEffect(() => {
    let cancelled = false;
    async function initQuestionSource() {
      const storeSnap = useGameStore.getState();
      const wrongWords = storeSnap.wrongWords;
      const tribulationWrongQueue = storeSnap.tribulationWrongQueue;
      // 0. 宗门答题挑战任务 (Sect Task Challenge)
      if (mode === 'sect_task' && sectTaskConfig) {
        const isMath = sectTaskConfig.subjectId === 'math';
        const totalQ = Math.max(
          1,
          isMath ? sectTaskConfig.questionCount : sectTaskConfig.words.length || sectTaskConfig.questionCount
        );
        sectIndexRef.current = 0;
        sectMetaRef.current = { total: totalQ, isMath };
        setSectProgress({ current: 0, total: totalQ });
        setP2State({
          hp: totalQ * 20,
          maxHp: totalQ * 20,
          mp: 0,
          shield: 0,
          combo: 0,
        });
        setP1State((prev) => ({
          ...prev,
          hp: Math.max(200, totalQ * 20),
          maxHp: Math.max(200, totalQ * 20),
        }));

        if (isMath) {
          sectWordsRef.current = [];
          providerRef.current = createPrimaryMathQuestionProvider(sectTaskConfig.mathGradeId);
        } else {
          const fullBook = await loadVocabBook(sectTaskConfig.bookId, 0);
          if (cancelled) return;
          campaignFullPoolRef.current = fullBook;
          sectWordsRef.current =
            sectTaskConfig.words.length > 0 ? [...sectTaskConfig.words] : fullBook.slice(0, totalQ);
          providerRef.current = createEnglishQuestionProvider(sectTaskConfig.bookId, sectWordsRef.current);
        }
        setLoadedWordCount(totalQ);
        setVocabReady(true);
        return;
      }

      // 0.5 洞府闭关 (High-Tier Retreat Secret: full or delta, 50 words/layer, >= 85% accuracy to pass)
      if (mode === 'retreat' && retreatConfig) {
        const fullBook = await loadVocabBook(retreatConfig.bookId, 0, retreatConfig.scope);
        const distractorBook = await loadVocabBook(retreatConfig.bookId, 0, 'full');
        if (cancelled) return;

        let unitWords = fullBook.filter((w) => w.unit === retreatConfig.unit);
        if (unitWords.length === 0) {
          const sIdx = (retreatConfig.unit - 1) * 50;
          unitWords = fullBook.slice(sIdx, sIdx + 50);
          if (unitWords.length === 0) unitWords = fullBook;
        }

        const savedCp =
          storeSnap.retreatProgress?.[retreatConfig.bookId]?.[retreatConfig.scope]?.checkpoints?.[
            retreatConfig.unit
          ];
        const safeStart = Math.min(
          Math.max(0, retreatConfig.startIndex || savedCp?.resumeIndex || 0),
          Math.max(0, unitWords.length - 1)
        );
        if (savedCp && safeStart > 0) {
          statsRef.current.p1Correct = Math.max(0, savedCp.correctSoFar || 0);
          statsRef.current.p1Wrong = Math.max(0, savedCp.wrongSoFar || 0);
          statsRef.current.wrongWordsThisMatch = [...(savedCp.wrongWordsSoFar ?? [])];
        }

        retreatWordsRef.current = unitWords;
        retreatIndexRef.current = safeStart;
        campaignFullPoolRef.current = distractorBook;
        setRetreatProgressState({ current: safeStart, total: unitWords.length });

        const totalBossHp = Math.max(20, unitWords.length * 20);
        const remainingBossHp = Math.max(20, (unitWords.length - safeStart) * 20);
        setP2State({
          hp: remainingBossHp,
          maxHp: totalBossHp,
          mp: 0,
          shield: 0,
          combo: 0,
        });

        providerRef.current = createEnglishQuestionProvider(retreatConfig.bookId, distractorBook);
        setLoadedWordCount(unitWords.length);
        setVocabReady(true);
        return;
      }

      // 1. 应劫而升 (Tribulation): include all campaign mistakes first, pad ONLY from cleared campaign + retreat units!
      if (mode === 'tribulation') {
        const curFrontierStage =
          subjectId === 'math'
            ? getMathUnlockedGlobalStage(storeSnap.mathCampaign)
            : getEnglishUnlockedGlobalStage(storeSnap.englishCampaign);
        const tribParams = getTribulationParamsForStage(subjectId, curFrontierStage);
        const minCount = Math.max(20, tribParams.questionCount);

        if (subjectId === 'math') {
          const seenIds = new Set<string>();
          const mathWrongs: VocabWord[] = [];
          for (const w of tribulationWrongQueue ?? []) {
            if (w.id.startsWith('math_') && !seenIds.has(w.id)) {
              seenIds.add(w.id);
              mathWrongs.push(w);
            }
          }
          for (const rec of Object.values(wrongWords)) {
            if (rec.word.id.startsWith('math_') && !seenIds.has(rec.word.id)) {
              seenIds.add(rec.word.id);
              mathWrongs.push(rec.word);
            }
          }
          const totalQ = Math.max(minCount, mathWrongs.length);
          tribulationWordsRef.current = mathWrongs;
          tribulationIndexRef.current = 0;
          tribulationMetaRef.current = {
            total: totalQ,
            wrongIncludedCount: mathWrongs.length,
            isMath: true,
          };
          setTribulationProgress({ current: 0, total: totalQ, wrongIncluded: mathWrongs.length });
          setP2State({
            hp: totalQ * 20,
            maxHp: totalQ * 20,
            mp: 0,
            shield: 0,
            combo: 0,
          });
          providerRef.current = createPrimaryMathQuestionProvider(mathGradeId);
          setLoadedWordCount(totalQ);
          setVocabReady(true);
          return;
        }

        const coreBook: Exclude<VocabBookId, 'wrong_words'> =
          bookId === 'wrong_words' ? 'primary' : bookId;
        const [fullBook, clearedStudyWords] = await Promise.all([
          loadVocabBook(coreBook, 0),
          loadClearedStudyWords(storeSnap.englishCampaign, storeSnap.retreatProgress),
        ]);
        if (cancelled) return;

        // Deduplicated wrong words from campaign/battles first!
        const seenIds = new Set<string>();
        const wrongPool: VocabWord[] = [];
        for (const w of tribulationWrongQueue ?? []) {
          if (!w.id.startsWith('math_') && !seenIds.has(w.id)) {
            seenIds.add(w.id);
            wrongPool.push(w);
          }
        }
        for (const rec of Object.values(wrongWords)) {
          if (!rec.word.id.startsWith('math_') && !seenIds.has(rec.word.id)) {
            seenIds.add(rec.word.id);
            wrongPool.push(rec.word);
          }
        }

        // Shuffle wrongPool, then pad strictly from cleared K-12 units + cleared Retreat units!
        const shuffledWrong = [...wrongPool].sort(() => Math.random() - 0.5);
        const targetTotal = Math.max(minCount, shuffledWrong.length);
        const queue: VocabWord[] = [...shuffledWrong];
        const clearedPadCandidates = clearedStudyWords
          .filter((w) => !seenIds.has(w.id))
          .sort(() => Math.random() - 0.5);
        for (const w of clearedPadCandidates) {
          if (queue.length >= targetTotal) break;
          seenIds.add(w.id);
          queue.push(w);
        }
        // Extreme fallback ONLY when player has 0 cleared units (e.g., dev quick-test): use Unit 1 of selected book
        if (queue.length < targetTotal) {
          const unit1Fallback = fullBook
            .filter((w) => (w.unit ?? 1) === 1 && !seenIds.has(w.id))
            .sort(() => Math.random() - 0.5);
          for (const w of unit1Fallback) {
            if (queue.length >= targetTotal) break;
            seenIds.add(w.id);
            queue.push(w);
          }
        }
        // Loop over already-chosen studied words if still shorter than targetTotal (never pull unstudied higher units!)
        let loopIdx = 0;
        const repeatBase = queue.length > 0 ? [...queue] : fullBook.slice(0, 50);
        while (queue.length < targetTotal && repeatBase.length > 0) {
          queue.push(repeatBase[loopIdx % repeatBase.length]);
          loopIdx++;
        }

        tribulationWordsRef.current = queue;
        campaignFullPoolRef.current = fullBook;
        tribulationIndexRef.current = 0;
        tribulationMetaRef.current = {
          total: queue.length,
          wrongIncludedCount: shuffledWrong.length,
          isMath: false,
        };
        setTribulationProgress({
          current: 0,
          total: queue.length,
          wrongIncluded: shuffledWrong.length,
        });
        setP2State({
          hp: queue.length * 20,
          maxHp: queue.length * 20,
          mp: 0,
          shield: 0,
          combo: 0,
        });
        providerRef.current = createEnglishQuestionProvider(coreBook, fullBook);
        setLoadedWordCount(queue.length);
        setVocabReady(true);
        return;
      }

      // 2. Primary Math Single-Player Campaign (15 questions per stage, wrong-question retry, or mid-exit resume!)
      if (subjectId === 'math' && bookId !== 'wrong_words') {
        providerRef.current = createPrimaryMathQuestionProvider(mathGradeId);
        if (mode === 'ai') {
          const savedMathCp = storeSnap.mathCampaign?.[mathGradeId]?.checkpoint;
          const retryQs =
            campaignConfig?.retryMathQuestions?.length
              ? campaignConfig.retryMathQuestions
              : savedMathCp && savedMathCp.stage === currentMathStage && savedMathCp.retryMathQuestions?.length
                ? savedMathCp.retryMathQuestions
                : [];
          if (retryQs.length > 0) {
            mathRetryQuestionsRef.current = [...retryQs];
            mathWrongQuestionsRef.current = [];
            const stageNum =
              campaignConfig?.retryMathQuestions?.length && campaignConfig
                ? campaignConfig.unit
                : currentMathStage;
            const totalQ = retryQs.length;
            mathCampaignRef.current = { stage: stageNum, total: totalQ, current: 0 };
            setMathCampaignProgress({ stage: stageNum, current: 0, total: totalQ });
            setP2State({
              hp: totalQ * 20,
              maxHp: totalQ * 20,
              mp: 0,
              shield: 0,
              combo: 0,
            });
          } else if (
            savedMathCp &&
            savedMathCp.stage === currentMathStage &&
            (savedMathCp.resumeIndex > 0 || savedMathCp.wrongCount > 0)
          ) {
            const totalQ = Math.max(1, savedMathCp.totalQuestions || 15);
            const safeStart = Math.min(Math.max(0, savedMathCp.resumeIndex), totalQ - 1);
            const restoredWrong = Math.min(CAMPAIGN_MAX_WRONG - 1, Math.max(0, savedMathCp.wrongCount || 0));
            mathRetryQuestionsRef.current = [];
            mathWrongQuestionsRef.current = [...(savedMathCp.wrongQuestionsSoFar ?? [])];
            statsRef.current.p1Wrong = restoredWrong;
            setCampaignWrongCount(restoredWrong);
            mathCampaignRef.current = { stage: currentMathStage, total: totalQ, current: safeStart };
            setMathCampaignProgress({ stage: currentMathStage, current: safeStart, total: totalQ });
            setP2State({
              hp: Math.max(20, (totalQ - safeStart) * 20),
              maxHp: totalQ * 20,
              mp: 0,
              shield: 0,
              combo: 0,
            });
            if (restoredWrong > 0) {
              setP1State((prev) => ({
                ...prev,
                hp: Math.max(50, (CAMPAIGN_MAX_WRONG - restoredWrong) * 50),
              }));
            }
          } else {
            mathRetryQuestionsRef.current = [];
            mathWrongQuestionsRef.current = [];
            const totalQ = 15;
            mathCampaignRef.current = { stage: currentMathStage, total: totalQ, current: 0 };
            setMathCampaignProgress({ stage: currentMathStage, current: 0, total: totalQ });
            setP2State({
              hp: totalQ * 20,
              maxHp: totalQ * 20,
              mp: 0,
              shield: 0,
              combo: 0,
            });
          }
        }
        setLoadedWordCount(0);
        setVocabReady(true);
        return;
      }

      // 3. English Unit Campaign (1 unit = 1 stage; 0 mistakes clears immediately, 1~3 mistakes requires wrong-word retry!)
      if (campaignConfig && mode === 'ai' && subjectId === 'english') {
        const fullBook = await loadVocabBook(campaignConfig.bookId, 0);
        if (cancelled) return;
        let unitWords: VocabWord[];
        if (campaignConfig.retryWrongWords && campaignConfig.retryWrongWords.length > 0) {
          unitWords = [...campaignConfig.retryWrongWords];
        } else {
          unitWords = fullBook.filter((w) => w.unit === campaignConfig.unit);
          if (unitWords.length === 0) {
            const sIdx = (campaignConfig.unit - 1) * 50;
            unitWords = fullBook.slice(sIdx, sIdx + 50);
            if (unitWords.length === 0) unitWords = fullBook;
          }
        }
        const safeStart = campaignConfig.retryWrongWords?.length
          ? 0
          : Math.min(Math.max(0, campaignConfig.startIndex), Math.max(0, unitWords.length - 1));
        campaignWordsRef.current = unitWords;
        campaignFullPoolRef.current = fullBook;
        campaignIndexRef.current = safeStart;
        setCampaignProgress({ current: safeStart, total: unitWords.length });

        const savedCp =
          storeSnap.englishCampaign?.[campaignConfig.bookId as K12BookId]?.checkpoints?.[
            campaignConfig.unit
          ];
        if (!campaignConfig.retryWrongWords?.length && savedCp?.isManualExit) {
          const restoredWrong = Math.min(CAMPAIGN_MAX_WRONG - 1, Math.max(0, savedCp.wrongCount ?? 0));
          statsRef.current.p1Wrong = restoredWrong;
          statsRef.current.wrongWordsThisMatch = [...(savedCp.wrongWordsSoFar ?? [])];
          setCampaignWrongCount(restoredWrong);
          if (restoredWrong > 0) {
            setP1State((prev) => ({
              ...prev,
              hp: Math.max(50, (CAMPAIGN_MAX_WRONG - restoredWrong) * 50),
            }));
          }
        }

        const stageMaxHp = Math.max(20, unitWords.length * 20);
        const stageStartHp = Math.max(20, (unitWords.length - safeStart) * 20);
        setP2State({
          hp: stageStartHp,
          maxHp: stageMaxHp,
          mp: 0,
          shield: 0,
          combo: 0,
        });

        providerRef.current = createEnglishQuestionProvider(campaignConfig.bookId, unitWords);
        setLoadedWordCount(unitWords.length);
        setVocabReady(true);
        return;
      }

      // 4. Demon Trial / Standard practice
      let pool: VocabWord[];
      if (bookId === 'wrong_words') {
        const allWrong = Object.values(wrongWords).map((r) => r.word);
        const englishWrong = allWrong.filter((w) => !w.id.startsWith('math_'));
        pool = englishWrong.length > 0 ? englishWrong : allWrong;
      } else {
        pool = await loadVocabBook(bookId, selectedUnit);
      }
      if (cancelled) return;
      providerRef.current = createEnglishQuestionProvider(bookId, pool);
      setLoadedWordCount(pool.length);
      setVocabReady(true);
    }
    initQuestionSource();
    return () => {
      cancelled = true;
    };
  }, [
    bookId,
    campaignConfig,
    currentMathStage,
    mathGradeId,
    mode,
    realmIndex,
    retreatConfig,
    sectTaskConfig,
    selectedUnit,
    subjectId,
  ]);

  const saveMidCampaignProgress = useCallback(() => {
    if (phaseRef.current === 'ended' || savedMidExitRef.current) return;

    // 洞府闭关中途退出断点保存
    if (mode === 'retreat' && retreatConfig && retreatWordsRef.current.length > 0) {
      const curIdx = retreatIndexRef.current;
      const totalW = retreatWordsRef.current.length;
      if (curIdx > 0 || statsRef.current.p1Wrong > 0 || statsRef.current.p1Correct > 0) {
        const clampedIdx = Math.min(curIdx, totalW - 1);
        const curWord = retreatWordsRef.current[clampedIdx];
        savedMidExitRef.current = true;
        saveRetreatCheckpoint(retreatConfig.bookId, retreatConfig.scope, retreatConfig.unit, {
          resumeIndex: clampedIdx,
          totalWords: totalW,
          correctSoFar: statsRef.current.p1Correct,
          wrongSoFar: statsRef.current.p1Wrong,
          wrongWordsSoFar: [...statsRef.current.wrongWordsThisMatch],
          lastWord: curWord?.word,
          lastMeaning: curWord?.meaning,
        });
      }
      return;
    }

    // English single-player campaign mid-exit checkpoint
    if (campaignConfig && mode === 'ai' && subjectId === 'english' && campaignWordsRef.current.length > 0) {
      if (campaignConfig.retryWrongWords && campaignConfig.retryWrongWords.length > 0) {
        const curIdx = campaignIndexRef.current;
        const remaining: VocabWord[] = [];
        const seen = new Set<string>();
        for (const w of campaignWordsRef.current.slice(curIdx)) {
          if (!seen.has(w.id)) {
            seen.add(w.id);
            remaining.push(w);
          }
        }
        for (const w of statsRef.current.wrongWordsThisMatch) {
          if (!seen.has(w.id)) {
            seen.add(w.id);
            remaining.push(w);
          }
        }
        if (remaining.length > 0) {
          savedMidExitRef.current = true;
          saveCampaignCheckpoint(campaignConfig.bookId as K12BookId, campaignConfig.unit, {
            resumeIndex: 0,
            failedWord: remaining[0].word,
            failedMeaning: remaining[0].meaning,
            totalWords: remaining.length,
            retryWrongWords: remaining,
            isManualExit: true,
          });
        }
        return;
      }

      const curIdx = campaignIndexRef.current;
      const totalW = campaignWordsRef.current.length;
      if (curIdx > 0 || statsRef.current.p1Wrong > 0) {
        const clampedIdx = Math.min(curIdx, totalW - 1);
        const curWord = campaignWordsRef.current[clampedIdx];
        savedMidExitRef.current = true;
        saveCampaignCheckpoint(campaignConfig.bookId as K12BookId, campaignConfig.unit, {
          resumeIndex: clampedIdx,
          failedWord: curWord.word,
          failedMeaning: curWord.meaning,
          totalWords: totalW,
          isManualExit: true,
          wrongCount: statsRef.current.p1Wrong,
          wrongWordsSoFar: [...statsRef.current.wrongWordsThisMatch],
        });
      }
      return;
    }

    // Primary Math single-player campaign mid-exit checkpoint
    if (mathCampaignRef.current && mode === 'ai' && subjectId === 'math') {
      const mc = mathCampaignRef.current;
      if (mathRetryQuestionsRef.current.length > 0) {
        const remainingQs: BattleQuestion[] = [];
        const seen = new Set<string>();
        for (const qItem of mathRetryQuestionsRef.current.slice(mc.current)) {
          if (!seen.has(qItem.id)) {
            seen.add(qItem.id);
            remainingQs.push(qItem);
          }
        }
        for (const qItem of mathWrongQuestionsRef.current) {
          if (!seen.has(qItem.id)) {
            seen.add(qItem.id);
            remainingQs.push(qItem);
          }
        }
        if (remainingQs.length > 0) {
          savedMidExitRef.current = true;
          saveMathCheckpoint(mathGradeId, {
            stage: mc.stage,
            resumeIndex: 0,
            totalQuestions: remainingQs.length,
            wrongCount: 0,
            retryMathQuestions: remainingQs,
            isManualExit: true,
          });
        }
        return;
      }

      if (mc.current > 0 || statsRef.current.p1Wrong > 0) {
        const clampedIdx = Math.min(mc.current, mc.total - 1);
        savedMidExitRef.current = true;
        saveMathCheckpoint(mathGradeId, {
          stage: mc.stage,
          resumeIndex: clampedIdx,
          totalQuestions: mc.total,
          wrongCount: statsRef.current.p1Wrong,
          wrongQuestionsSoFar: [...mathWrongQuestionsRef.current],
          isManualExit: true,
        });
      }
    }
  }, [
    campaignConfig,
    mathGradeId,
    mode,
    retreatConfig,
    saveCampaignCheckpoint,
    saveMathCheckpoint,
    saveRetreatCheckpoint,
    subjectId,
  ]);

  const handleExitBattle = useCallback(() => {
    saveMidCampaignProgress();
    onExit();
  }, [onExit, saveMidCampaignProgress]);

  // Preserve mid-campaign progress on browser refresh/close if player answered at least one question
  useEffect(() => {
    const onBeforeUnload = () => {
      if (hasAnsweredInSessionRef.current) {
        saveMidCampaignProgress();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      if (hasAnsweredInSessionRef.current) {
        saveMidCampaignProgress();
      }
    };
  }, [saveMidCampaignProgress]);

  // Start guest trial timer & enforce time-based guest expiry during battle
  useEffect(() => {
    if (authUser) return;
    ensureGuestTrialStarted();
    if (!onGuestLimitReached) return;
    const remMs = getGuestRemainingMs();
    if (remMs <= 0) {
      saveMidCampaignProgress();
      onGuestLimitReached();
      return;
    }
    const t = window.setTimeout(() => {
      if (phaseRef.current === 'ended') return;
      saveMidCampaignProgress();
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
    saveMidCampaignProgress,
  ]);

  const pushFloatingText = useCallback(
    (side: 'left' | 'right', text: string, tone: FloatingTextItem['tone'], subText?: string) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setFloatingTexts((prev) => [...prev, { id, side, text, subText, tone }]);
      const t = window.setTimeout(() => {
        setFloatingTexts((prev) => prev.filter((item) => item.id !== id));
      }, 1150);
      stageTimeoutsRef.current.push(t);
    },
    []
  );

  const triggerShake = useCallback(() => {
    setShaking(false);
    requestAnimationFrame(() => setShaking(true));
    const t = window.setTimeout(() => setShaking(false), 400);
    stageTimeoutsRef.current.push(t);
  }, []);

  const startNextRound = useCallback(
    (nextRoundNumber: number) => {
      const provider = providerRef.current;
      if (!provider) return;

      // Determine whether this round should trigger "单词拼写斩杀"
      const effectivePref =
        mode === 'sect_task' && sectTaskConfig && sectTaskConfig.questionPref !== 'follow_player'
          ? sectTaskConfig.questionPref
          : questionPreference;
      let shouldSpell = false;
      if (mode !== 'local_pvp') {
        if (effectivePref === 'pure_spell') {
          shouldSpell = true;
        } else if (effectivePref === 'execute_spell') {
          const oppLowHp = p2Ref.current.hp / p2Ref.current.maxHp <= 0.35;
          const ultReady = p1Ref.current.mp >= 100;
          const periodicTrial = nextRoundNumber > 1 && nextRoundNumber % 4 === 0;
          shouldSpell = oppLowHp || ultReady || periodicTrial;
        }
      }

      const isMathSubject = provider.subjectId === 'math';
      const executeMode = isMathSubject ? 'math_execute' : 'spell_execute';
      let q: BattleQuestion;
      if (mode === 'retreat' && retreatConfig && retreatWordsRef.current.length > 0) {
        const idx = Math.min(retreatIndexRef.current, retreatWordsRef.current.length - 1);
        const targetWord = retreatWordsRef.current[idx];
        setRetreatProgressState({ current: idx, total: retreatWordsRef.current.length });
        q = buildEnglishQuestionForWord(
          targetWord,
          campaignFullPoolRef.current,
          shouldSpell ? 'spell_execute' : undefined
        );
      } else if (mode === 'sect_task' && sectMetaRef.current) {
        const meta = sectMetaRef.current;
        const idx = sectIndexRef.current;
        setSectProgress({ current: Math.min(idx, meta.total - 1), total: meta.total });
        if (!meta.isMath && sectWordsRef.current.length > 0) {
          const targetWord = sectWordsRef.current[Math.min(idx, sectWordsRef.current.length - 1)];
          q = buildEnglishQuestionForWord(
            targetWord,
            campaignFullPoolRef.current,
            shouldSpell ? 'spell_execute' : undefined
          );
        } else {
          q = provider.generateQuestion(
            usedWordIdsRef.current,
            shouldSpell ? executeMode : undefined
          );
        }
      } else if (mode === 'tribulation' && tribulationMetaRef.current) {
        const meta = tribulationMetaRef.current;
        const idx = tribulationIndexRef.current;
        setTribulationProgress({
          current: Math.min(idx, meta.total - 1),
          total: meta.total,
          wrongIncluded: meta.wrongIncludedCount,
        });
        if (!meta.isMath && tribulationWordsRef.current.length > 0) {
          const targetWord =
            tribulationWordsRef.current[Math.min(idx, tribulationWordsRef.current.length - 1)];
          q = buildEnglishQuestionForWord(
            targetWord,
            campaignFullPoolRef.current,
            shouldSpell ? 'spell_execute' : undefined
          );
        } else {
          q = provider.generateQuestion(
            usedWordIdsRef.current,
            shouldSpell ? executeMode : undefined
          );
        }
      } else if (campaignConfig && campaignWordsRef.current.length > 0) {
        const idx = Math.min(campaignIndexRef.current, campaignWordsRef.current.length - 1);
        const targetWord = campaignWordsRef.current[idx];
        setCampaignProgress({ current: idx, total: campaignWordsRef.current.length });
        q = buildEnglishQuestionForWord(
          targetWord,
          campaignFullPoolRef.current,
          shouldSpell ? 'spell_execute' : undefined
        );
      } else {
        if (mathCampaignRef.current) {
          setMathCampaignProgress({ ...mathCampaignRef.current });
        }
        if (mathCampaignRef.current && mathRetryQuestionsRef.current.length > 0) {
          const rIdx = Math.min(
            mathCampaignRef.current.current,
            mathRetryQuestionsRef.current.length - 1
          );
          q = mathRetryQuestionsRef.current[rIdx];
        } else {
          q = provider.generateQuestion(
            usedWordIdsRef.current,
            shouldSpell ? executeMode : undefined
          );
        }
      }
      const isExecute = q.mode === 'spell_execute' || q.mode === 'math_execute';
      const baseSec =
        mode === 'tribulation'
          ? p1Profile.realm.tribulationTimeLimitSec
          : CHOICE_ROUND_SECONDS;
      const durMs = (isExecute ? baseSec + 5 : baseSec) * 1000;

      setRoundNum(nextRoundNumber);
      setQuestion(q);
      setPhase('answering');
      setRoundDurationMs(durMs);
      setP1Ans(null);
      setP2Ans(null);
      setSpellTyped([]);
      setUsedTileIndices([]);
      setMathInput('');
      p1AnsRef.current = null;
      p2AnsRef.current = null;
      resolvedRoundRef.current = false;
      roundStartRef.current = Date.now();

      setBannerText(
        q.mode === 'math_execute'
          ? '⚔ 算诀心算斩杀！输入准确得数触发 1.55x 破防暴击！'
          : q.mode === 'spell_execute'
            ? '⚔ 剑诀拼写斩杀！拼出完整单词触发 1.55x 破防暴击！'
            : q.mode === 'math_choice'
              ? mode === 'local_pvp'
                ? '双雄同题速算 · 先手暴击！'
                : '凝神速算 · 一剑破题！'
              : q.mode === 'listen_to_zh'
                ? '听音辨词 · 速断真意！'
                : mode === 'local_pvp'
                  ? '双雄同题抢攻 · 先手暴击！'
                  : '凝神听剑 · 速答破招！'
      );

      if (
        q.speakText &&
        (q.mode === 'en_to_zh' || q.mode === 'listen_to_zh' || q.mode === 'spell_execute')
      ) {
        soundEngine.speakWord(q.speakText);
      }

      if (aiTimeoutRef.current) window.clearTimeout(aiTimeoutRef.current);
      if (p2Profile.isAi) {
        const aiPick = rollAiAnswer(p2Profile, q.correctIndex, isExecute);
        aiTimeoutRef.current = window.setTimeout(() => {
          if (resolvedRoundRef.current || p2AnsRef.current) return;
          const answer: PlayerAnswer = {
            optionIndex: aiPick.optionIndex,
            elapsedMs: aiPick.delayMs,
            isCorrect: aiPick.optionIndex === q.correctIndex,
          };
          p2AnsRef.current = answer;
          setP2Ans(answer);
        }, aiPick.delayMs);
      }
    },
    [campaignConfig, mode, p2Profile, questionPreference, retreatConfig, sectTaskConfig]
  );

  // Kick off round 1 as soon as vocab finishes loading
  const startedRef = useRef(false);
  useEffect(() => {
    if (vocabReady && introDone && !startedRef.current) {
      startedRef.current = true;
      startNextRound(1);
    }
  }, [introDone, startNextRound, vocabReady]);

  const executeRoundResolution = useCallback(
    (q: BattleQuestion, ans1: PlayerAnswer, ans2: PlayerAnswer) => {
      if (resolvedRoundRef.current) return;
      resolvedRoundRef.current = true;
      if (aiTimeoutRef.current) window.clearTimeout(aiTimeoutRef.current);
      setPhase('resolving');

      const isCampaignMode = Boolean(
        (campaignConfig && campaignWordsRef.current.length > 0) || mathCampaignRef.current
      );
      hasAnsweredInSessionRef.current = true;
      const hitGuestLimit = isGuestLocked();
      let campaignTargetBossHp: number | null = null;
      let campaignTargetP1Hp: number | null = null;
      let campaignInstantFail = false;

      if (ans1.isCorrect) {
        statsRef.current.p1Correct += 1;
        if (statsRef.current.p1FastestMs === null || ans1.elapsedMs < statsRef.current.p1FastestMs) {
          statsRef.current.p1FastestMs = ans1.elapsedMs;
        }
        if (mode === 'retreat' && retreatWordsRef.current.length > 0) {
          const nextIdx = retreatIndexRef.current + 1;
          retreatIndexRef.current = nextIdx;
          campaignTargetBossHp = Math.max(0, (retreatWordsRef.current.length - nextIdx) * 20);
        } else if (mode === 'sect_task' && sectMetaRef.current) {
          const nextIdx = sectIndexRef.current + 1;
          sectIndexRef.current = nextIdx;
          campaignTargetBossHp = Math.max(0, (sectMetaRef.current.total - nextIdx) * 20);
        } else if (mode === 'tribulation' && tribulationMetaRef.current) {
          const nextIdx = tribulationIndexRef.current + 1;
          tribulationIndexRef.current = nextIdx;
          campaignTargetBossHp = Math.max(0, (tribulationMetaRef.current.total - nextIdx) * 20);
        } else if (campaignConfig && campaignWordsRef.current.length > 0) {
          const nextIdx = campaignIndexRef.current + 1;
          campaignIndexRef.current = nextIdx;
          const totalW = campaignWordsRef.current.length;
          campaignTargetBossHp = Math.max(0, (totalW - nextIdx) * 20);
          campaignTargetP1Hp = Math.max(
            50,
            (CAMPAIGN_MAX_WRONG - statsRef.current.p1Wrong) * 50
          );
        } else if (mathCampaignRef.current) {
          const nextIdx = mathCampaignRef.current.current + 1;
          mathCampaignRef.current.current = nextIdx;
          campaignTargetBossHp = Math.max(0, (mathCampaignRef.current.total - nextIdx) * 20);
          campaignTargetP1Hp = Math.max(
            50,
            (CAMPAIGN_MAX_WRONG - statsRef.current.p1Wrong) * 50
          );
        }
        // 全场景答对错题计次（渡劫、心魔试炼、单人闯关、副本闯关答对均 +1，连续 3 次自动移入「已斩错题列表」）
        if (mode !== 'local_pvp') {
          const archived = recordWordCorrect(q.sourceWord.id);
          if (archived) {
            setExorcisedNotice(
              `已连对 ${WRONG_WORD_MASTER_STREAK} 次：「${q.sourceWord.word}」移入已斩错题列表！`
            );
            const et = window.setTimeout(() => setExorcisedNotice(null), 2400);
            stageTimeoutsRef.current.push(et);
          }
        }
      } else {
        statsRef.current.p1Wrong += 1;
        const wrongNow = statsRef.current.p1Wrong;
        if (isCampaignMode) {
          setCampaignWrongCount(wrongNow);
        }
        const isTimeout = ans1.optionIndex === null && !ans1.rawAnswer;
        const userAnswerText = isTimeout
          ? '超时未作答'
          : (ans1.rawAnswer ??
            (ans1.optionIndex !== null && ans1.optionIndex >= 0
              ? (q.options[ans1.optionIndex] ?? '未作答')
              : '未作答'));
        const correctAnswerText =
          q.mode === 'spell_execute' || q.mode === 'math_execute'
            ? (q.spellAnswer ?? q.sourceWord.word)
            : (q.options[q.correctIndex] ?? q.sourceWord.meaning);
        const promptText =
          q.mode === 'listen_to_zh' ? `🎧 ${q.sourceWord.word}` : q.prompt;

        statsRef.current.wrongReviewsThisMatch.push({
          id: `r${roundNum}_${q.id}`,
          word: q.sourceWord,
          prompt: promptText,
          subPrompt: q.subPrompt,
          userAnswer: userAnswerText,
          correctAnswer: correctAnswerText,
          isTimeout,
          explanation: q.explanation,
        });
        if (!statsRef.current.wrongWordsThisMatch.some((w) => w.id === q.sourceWord.id)) {
          statsRef.current.wrongWordsThisMatch.push(q.sourceWord);
        }
        recordWrongWord(q.sourceWord, userAnswerText);
        if (mode === 'retreat' && retreatWordsRef.current.length > 0) {
          const nextIdx = retreatIndexRef.current + 1;
          retreatIndexRef.current = nextIdx;
          campaignTargetBossHp = Math.max(0, (retreatWordsRef.current.length - nextIdx) * 20);
          campaignTargetP1Hp = Math.max(20, p1Ref.current.hp - 10);
        } else if (mode === 'sect_task' && sectMetaRef.current) {
          const nextIdx = sectIndexRef.current + 1;
          sectIndexRef.current = nextIdx;
          campaignTargetBossHp = Math.max(0, (sectMetaRef.current.total - nextIdx) * 20);
          campaignTargetP1Hp = Math.max(20, p1Ref.current.hp - 15);
        } else if (mode === 'tribulation') {
          soundEngine.playThunder(Math.min(9, p1Profile.realm.majorIndex + 1));
          triggerShake();
          setTribulationStrikeKey((k) => k + 1);
          setTribulationStrikeActive(true);
          stageTimeoutsRef.current.push(
            window.setTimeout(() => {
              triggerShake();
            }, 430)
          );
          stageTimeoutsRef.current.push(
            window.setTimeout(() => {
              setTribulationStrikeActive(false);
            }, 1420)
          );
          campaignInstantFail = true;
        } else if (campaignConfig && campaignWordsRef.current.length > 0) {
          const curIdx = campaignIndexRef.current;
          const totalW = campaignWordsRef.current.length;
          if (wrongNow >= CAMPAIGN_MAX_WRONG) {
            const cp = {
              resumeIndex: curIdx,
              failedWord: q.sourceWord.word,
              failedMeaning: q.sourceWord.meaning,
              totalWords: totalW,
            };
            campaignFailRef.current = cp;
            saveCampaignCheckpoint(campaignConfig.bookId as K12BookId, campaignConfig.unit, cp);
            campaignTargetP1Hp = 0;
            campaignInstantFail = true;
          } else {
            // 问道闯关允许最多答错 3 题，第 4 题答错才失败！错题已自动收录至应劫题库
            const nextIdx = curIdx + 1;
            campaignIndexRef.current = nextIdx;
            campaignTargetBossHp = Math.max(0, (totalW - nextIdx) * 20);
            campaignTargetP1Hp = Math.max(50, (CAMPAIGN_MAX_WRONG - wrongNow) * 50);
          }
        } else if (mathCampaignRef.current) {
          if (!mathWrongQuestionsRef.current.some((wq) => wq.id === q.id)) {
            mathWrongQuestionsRef.current.push(q);
          }
          if (wrongNow >= CAMPAIGN_MAX_WRONG) {
            campaignTargetP1Hp = 0;
            campaignInstantFail = true;
          } else {
            const nextIdx = mathCampaignRef.current.current + 1;
            mathCampaignRef.current.current = nextIdx;
            campaignTargetBossHp = Math.max(0, (mathCampaignRef.current.total - nextIdx) * 20);
            campaignTargetP1Hp = Math.max(50, (CAMPAIGN_MAX_WRONG - wrongNow) * 50);
          }
        }
      }

      const resolution = resolveSimultaneousRound({
        p1Profile,
        p2Profile,
        p1Runtime: p1Ref.current,
        p2Runtime: p2Ref.current,
        p1Answer: ans1,
        p2Answer: ans2,
      });

      setBannerText(
        campaignInstantFail
          ? mode === 'tribulation'
            ? '⚡ 应劫失手！天雷破体，本题答错即应劫失败！'
            : campaignConfig
              ? `已累计答错 ${CAMPAIGN_MAX_WRONG} 题 · 闯关失败！已记录断点至本题，下次从此题继续！`
              : `已累计答错 ${CAMPAIGN_MAX_WRONG} 题 · 闯关失败！复盘错题后再战山海邪魔！`
          : !ans1.isCorrect && isCampaignMode
            ? `答错失手（已错 ${statsRef.current.p1Wrong}/${CAMPAIGN_MAX_WRONG} 题 · 错满 4 题失败，本题已收录应劫错题）`
            : resolution.bannerText
      );

      let curP1 = { ...p1Ref.current, combo: resolution.p1ResetCombo ? 0 : p1Ref.current.combo };
      let curP2 = { ...p2Ref.current, combo: resolution.p2ResetCombo ? 0 : p2Ref.current.combo };

      const finishMatch = (winner: 'p1' | 'p2') => {
        setPhase('ended');
        if (winner === 'p1') {
          setP2Anim('defeat');
          soundEngine.playVictory();
        } else {
          setP1Anim('defeat');
          soundEngine.playDefeat();
        }

        const isWin = winner === 'p1';
        let campaignInfo: MatchSummary['campaignInfo'] = undefined;
        let stageNeedsWrongRetry = false;
        if (campaignConfig && subjectId === 'english' && campaignWordsRef.current.length > 0) {
          const totalW = campaignWordsRef.current.length;
          if (isWin) {
            const remainingWrong = [...statsRef.current.wrongWordsThisMatch];
            if (remainingWrong.length > 0) {
              // 本轮虽未触发 4 错失败，但仍有错题：不通关，保存待清错题并要求复闯清剿！
              stageNeedsWrongRetry = true;
              saveCampaignCheckpoint(campaignConfig.bookId as K12BookId, campaignConfig.unit, {
                resumeIndex: 0,
                failedWord: remainingWrong[0].word,
                failedMeaning: remainingWrong[0].meaning,
                totalWords: remainingWrong.length,
                retryWrongWords: remainingWrong,
              });
              campaignInfo = {
                subjectId: 'english',
                bookId: campaignConfig.bookId,
                unit: campaignConfig.unit,
                maxUnits: campaignConfig.maxUnits,
                totalWords: totalW,
                cleared: false,
                needsWrongRetry: true,
                pendingWrongCount: remainingWrong.length,
                retryWrongWords: remainingWrong,
                bossName: p2Profile.boss?.name,
              };
            } else {
              const { isFirstClear, globalStage } = clearCampaignUnit(
                campaignConfig.bookId as K12BookId,
                campaignConfig.unit,
                campaignConfig.maxUnits
              );
              campaignInfo = {
                subjectId: 'english',
                bookId: campaignConfig.bookId,
                unit: campaignConfig.unit,
                globalStage,
                maxUnits: campaignConfig.maxUnits,
                totalWords: totalW,
                cleared: true,
                unlockedTribulation: isFirstClear,
                bossName: p2Profile.boss?.name,
              };
            }
          } else {
            const cp = campaignFailRef.current ?? {
              resumeIndex: campaignIndexRef.current,
              failedWord: q.sourceWord.word,
              failedMeaning: q.sourceWord.meaning,
              totalWords: totalW,
            };
            campaignInfo = {
              subjectId: 'english',
              bookId: campaignConfig.bookId,
              unit: campaignConfig.unit,
              globalStage:
                campaignConfig.globalStage ??
                bookUnitToGlobalStage(campaignConfig.bookId as K12BookId, campaignConfig.unit),
              maxUnits: campaignConfig.maxUnits,
              totalWords: totalW,
              cleared: false,
              resumeIndex: cp.resumeIndex,
              failedWord: cp.failedWord,
              failedMeaning: cp.failedMeaning,
              bossName: p2Profile.boss?.name,
            };
          }
        } else if (mathCampaignRef.current && mode === 'ai') {
          const mc = mathCampaignRef.current;
          const mathGlobalStage = gradeStageToGlobalMath(mathGradeId, mc.stage);
          if (isWin) {
            const remainingWrongQs = [...mathWrongQuestionsRef.current];
            if (remainingWrongQs.length > 0) {
              // 小学数学闯关同理：有错题须复闯把错题全部答对才能正式通关！
              stageNeedsWrongRetry = true;
              saveMathCheckpoint(mathGradeId, {
                stage: mc.stage,
                resumeIndex: 0,
                totalQuestions: remainingWrongQs.length,
                wrongCount: 0,
                retryMathQuestions: remainingWrongQs,
                isManualExit: false,
              });
              campaignInfo = {
                subjectId: 'math',
                bookId: 'primary',
                mathGradeId,
                unit: mc.stage,
                globalStage: mathGlobalStage,
                maxUnits: 10,
                totalWords: mc.total,
                cleared: false,
                needsWrongRetry: true,
                pendingWrongCount: remainingWrongQs.length,
                retryMathQuestions: remainingWrongQs,
                bossName: p2Profile.boss?.name,
              };
            } else {
              const { isFirstClear, globalStage } = clearMathStage(mathGradeId, mc.stage, 10);
              campaignInfo = {
                subjectId: 'math',
                bookId: 'primary',
                mathGradeId,
                unit: mc.stage,
                globalStage,
                maxUnits: 10,
                totalWords: mc.total,
                cleared: true,
                unlockedTribulation: isFirstClear,
                bossName: p2Profile.boss?.name,
              };
            }
          } else {
            resetMathCheckpoint(mathGradeId);
            campaignInfo = {
              subjectId: 'math',
              bookId: 'primary',
              mathGradeId,
              unit: mc.stage,
              globalStage: mathGlobalStage,
              maxUnits: 10,
              totalWords: mc.total,
              cleared: false,
              bossName: p2Profile.boss?.name,
            };
          }
        }

        let retreatInfo: MatchSummary['retreatInfo'] = undefined;
        let retreatPassed = false;
        let retreatStones = 0;
        if (mode === 'retreat' && retreatConfig && retreatWordsRef.current.length > 0) {
          const totalW = retreatWordsRef.current.length;
          const totalAnswered = Math.max(1, statsRef.current.p1Correct + statsRef.current.p1Wrong);
          const acc = Math.round((statsRef.current.p1Correct / totalAnswered) * 100);
          const meta = getRetreatBookMeta(retreatConfig.bookId);
          const res = clearRetreatUnit(
            retreatConfig.bookId,
            retreatConfig.scope,
            retreatConfig.unit,
            retreatConfig.maxUnits,
            acc
          );
          retreatPassed = res.passed;
          retreatStones = res.stonesAwarded;
          retreatInfo = {
            bookId: retreatConfig.bookId,
            bookName: meta.name,
            scope: retreatConfig.scope,
            unit: retreatConfig.unit,
            maxUnits: retreatConfig.maxUnits,
            totalWords: totalW,
            accuracy: acc,
            passAccuracy: RETREAT_PASS_ACCURACY,
            passed: res.passed,
            isFirstClear: res.isFirstClear,
            stonesAwarded: res.stonesAwarded,
            ticketsAwarded: res.ticketsAwarded,
            nextUnitUnlocked:
              res.passed && retreatConfig.unit < retreatConfig.maxUnits
                ? res.nextUnlocked
                : undefined,
            unlockedMedalNow: res.unlockedMedalNow,
          };
        }

        const effectiveWin = mode === 'retreat' ? retreatPassed : isWin && !stageNeedsWrongRetry;
        // Winning awards ONLY Spirit Stones (NO EXP); losing or incomplete wrong-retry awards 0 stones!
        const baseStones = !effectiveWin
          ? 0
          : mode === 'retreat'
            ? retreatStones
            : mode === 'local_pvp'
              ? 30
              : mode === 'tribulation'
                ? 80 + statsRef.current.p1MaxCombo * 5
                : campaignConfig || mathCampaignRef.current
                  ? 80 + statsRef.current.p1MaxCombo * 4
                  : 55 + statsRef.current.p1MaxCombo * 4;

        const rewardRes =
          mode === 'local_pvp' || mode === 'sect_task' || mode === 'retreat'
            ? {
                brokeThroughTo: undefined,
                failCountAfter: 0,
                cooldownUntil: null,
                unlockedGlobalStage: undefined,
                clearedGlobalStage: undefined,
                bonusTickets: 0,
              }
            : applyMatchRewards({
                won: effectiveWin,
                stonesGained: baseStones,
                maxCombo: statsRef.current.p1MaxCombo,
                isTribulation: mode === 'tribulation',
                subjectId,
              });

        const totalTribStones = rewardRes.brokeThroughTo ? baseStones + 120 : baseStones;
        const totalSubjStages = subjectId === 'math' ? MATH_TOTAL_STAGES : getEnglishTotalStages();
        const subjPrefix = subjectId === 'math' ? '小学数学' : '英语';
        const clearedGlobal = rewardRes.clearedGlobalStage ?? 1;
        const unlockedGlobal = rewardRes.unlockedGlobalStage ?? Math.min(totalSubjStages, clearedGlobal + 1);
        const crossedMajorTier =
          (subjectId === 'english' && (clearedGlobal === 35 || clearedGlobal === 98)) ||
          (subjectId === 'math' && (clearedGlobal === 10 || clearedGlobal === 20));

        const tribulationInfo =
          mode === 'tribulation'
            ? {
                subjectId,
                passed: isWin,
                totalQuestions: tribulationMetaRef.current?.total ?? 20,
                wrongIncludedCount: tribulationMetaRef.current?.wrongIncludedCount ?? 0,
                failCountAfter: rewardRes.failCountAfter ?? 0,
                cooldownUntil: rewardRes.cooldownUntil ?? null,
                newRealmName: rewardRes.brokeThroughTo,
                unlockedGlobalStage: unlockedGlobal,
              }
            : undefined;

        const breakthroughInfo =
          mode === 'tribulation' && isWin && rewardRes.brokeThroughTo
            ? {
                oldRealmName: `${subjPrefix} · 第 ${clearedGlobal} 关`,
                newRealmName: `${subjPrefix} · 第 ${unlockedGlobal} 关`,
                oldRealmGradient: 'from-cyan-400 to-blue-400',
                newRealmGradient: 'from-amber-300 via-yellow-300 to-fuchsia-400',
                newRealmTitle: crossedMajorTier ? '跨越新学段 · 启封新篇' : '渡劫大捷 · 解锁新关',
                subjectId,
                clearedGlobalStage: clearedGlobal,
                unlockedGlobalStage: unlockedGlobal,
                totalSubjectStages: totalSubjStages,
                isMajorAscend: crossedMajorTier,
                realmStep: unlockedGlobal,
                totalRealmSteps: totalSubjStages,
                tribulationQuestionsCleared: tribulationMetaRef.current?.total ?? 20,
                bonusStones: totalTribStones,
                bonusTickets: rewardRes.bonusTickets ?? 0,
                unlockNote:
                  (rewardRes.bonusTickets ?? 0) > 0
                    ? `恭喜额外获赠 +${rewardRes.bonusTickets} 张天机签！现可继续挑战【${subjPrefix} 第 ${unlockedGlobal} 关】`
                    : `已正式解锁【${subjPrefix} 第 ${unlockedGlobal} 关】，剑指更高试炼！`,
              }
            : undefined;

        const endT = window.setTimeout(async () => {
          if (mode === 'sect_task' && sectTaskConfig) {
            const totalQ = sectMetaRef.current?.total ?? sectTaskConfig.questionCount;
            const curStore = useGameStore.getState();
            let sectTaskInfo: MatchSummary['sectTaskInfo'] = {
              taskId: sectTaskConfig.taskId,
              sectName: sectTaskConfig.sectName,
              title: sectTaskConfig.title,
              levelSummary: sectTaskConfig.levelSummary,
              passed:
                Math.round((statsRef.current.p1Correct / Math.max(1, totalQ)) * 100) >=
                sectTaskConfig.passAccuracy,
              accuracy: Math.round((statsRef.current.p1Correct / Math.max(1, totalQ)) * 100),
              passAccuracy: sectTaskConfig.passAccuracy,
              stonesAwarded: 0,
              ticketsAwarded: 0,
              rewardClaimedNow: false,
            };
            if (curStore.authToken && curStore.authUser) {
              try {
                const subRes = await apiClient.submitSectTask(
                  curStore.authToken,
                  sectTaskConfig.taskId,
                  {
                    correctCount: statsRef.current.p1Correct,
                    totalCount: totalQ,
                    subjectId: sectTaskConfig.subjectId,
                    levelSummary: sectTaskConfig.levelSummary,
                  }
                );
                sectTaskInfo = {
                  taskId: sectTaskConfig.taskId,
                  sectName: sectTaskConfig.sectName,
                  title: sectTaskConfig.title,
                  levelSummary: sectTaskConfig.levelSummary,
                  passed: subRes.passed,
                  accuracy: subRes.accuracy,
                  passAccuracy: subRes.passAccuracy,
                  stonesAwarded: subRes.stonesAwarded,
                  ticketsAwarded: subRes.ticketsAwarded,
                  rewardClaimedNow: subRes.rewardClaimedNow,
                  alreadyClaimedBefore: subRes.alreadyClaimedBefore,
                  dailyLimitReached: subRes.dailyLimitReached,
                  dailyLimit: subRes.dailyLimit,
                };
                if (subRes.updatedProfile) {
                  curStore.setAuthSession(
                    curStore.authToken,
                    curStore.authUser,
                    subRes.updatedProfile as unknown as CloudProfilePayload
                  );
                }
              } catch {
                // Keep local accuracy summary if network fails
              }
            }
            onFinish({
              mode,
              winner: sectTaskInfo.passed ? 'p1' : 'p2',
              totalRounds: roundNum,
              p1Correct: statsRef.current.p1Correct,
              p1Wrong: statsRef.current.p1Wrong,
              p1MaxCombo: statsRef.current.p1MaxCombo,
              p1FastestMs: statsRef.current.p1FastestMs,
              expGained: 0,
              stonesGained: sectTaskInfo.stonesAwarded,
              wrongWordsThisMatch: statsRef.current.wrongWordsThisMatch,
              wrongReviewsThisMatch: statsRef.current.wrongReviewsThisMatch,
              opponentName: `${sectTaskConfig.sectName} · 演武傀儡`,
              opponentRealm: sectTaskConfig.levelSummary,
              sectTaskInfo,
            });
            return;
          }

          onFinish({
            mode,
            winner: mode === 'retreat' ? (retreatPassed ? 'p1' : 'p2') : winner,
            totalRounds: roundNum,
            p1Correct: statsRef.current.p1Correct,
            p1Wrong: statsRef.current.p1Wrong,
            p1MaxCombo: statsRef.current.p1MaxCombo,
            p1FastestMs: statsRef.current.p1FastestMs,
            expGained: 0,
            stonesGained: totalTribStones,
            brokeThroughTo: rewardRes.brokeThroughTo,
            breakthroughInfo,
            wrongWordsThisMatch: statsRef.current.wrongWordsThisMatch,
            wrongReviewsThisMatch: statsRef.current.wrongReviewsThisMatch,
            opponentName: p2Profile.displayName,
            opponentRealm: p2Profile.boss ? p2Profile.boss.difficultyLabel : p2Profile.realm.fullName,
            campaignInfo,
            tribulationInfo,
            retreatInfo,
          });
        }, mode === 'tribulation' && winner === 'p2' ? 1420 : 1250);
        stageTimeoutsRef.current.push(endT);
      };

      if (resolution.actions.length === 0) {
        soundEngine.playWrong();
        if (campaignInstantFail) {
          triggerShake();
          curP1 = { ...curP1, hp: 0, shield: 0 };
          setP1State(curP1);
          setP2State(curP2);
          pushFloatingText(
            'left',
            mode === 'tribulation' ? '应劫失败' : '闯关失败',
            'miss',
            mode === 'tribulation' ? '天雷破体' : campaignConfig ? '错满4题·已存断点' : '错满4题'
          );
          if (q.speakText) soundEngine.speakWord(q.speakText);
          finishMatch('p2');
          return;
        }
        if (isCampaignMode && !ans1.isCorrect) {
          triggerShake();
          if (campaignTargetP1Hp !== null) {
            curP1 = { ...curP1, hp: campaignTargetP1Hp };
          }
          if (campaignTargetBossHp !== null) {
            curP2 = { ...curP2, hp: campaignTargetBossHp };
          }
          setP1State(curP1);
          setP2State(curP2);
          pushFloatingText(
            'left',
            '-50',
            'miss',
            `失误 ${statsRef.current.p1Wrong}/${CAMPAIGN_MAX_WRONG}`
          );
          if (q.speakText) soundEngine.speakWord(q.speakText);
          if (campaignTargetBossHp === 0) {
            finishMatch('p1');
            return;
          }
          const nextT = window.setTimeout(() => {
            startNextRound(roundNum + 1);
          }, 1650);
          stageTimeoutsRef.current.push(nextT);
          return;
        }
        if ((mode === 'sect_task' || mode === 'retreat') && campaignTargetBossHp === 0) {
          curP2 = { ...curP2, hp: 0 };
          setP1State(curP1);
          setP2State(curP2);
          if (q.speakText) soundEngine.speakWord(q.speakText);
          finishMatch('p1');
          return;
        }
        pushFloatingText('left', '招式落空', 'miss');
        pushFloatingText('right', '招式落空', 'miss');
        setP1State(curP1);
        setP2State(curP2);
        if (q.speakText) soundEngine.speakWord(q.speakText);

        const nextT = window.setTimeout(() => {
          if (hitGuestLimit && onGuestLimitReached) {
            saveMidCampaignProgress();
            onGuestLimitReached();
            return;
          }
          startNextRound(roundNum + 1);
        }, 1250);
        stageTimeoutsRef.current.push(nextT);
        return;
      }

      const runStrike = (action: StrikeAction, onDone: () => void) => {
        const isLeftAtk = action.attacker === 'left';
        const atkProfile = isLeftAtk ? p1Profile : p2Profile;

        if ((isLeftAtk ? curP1.hp : curP2.hp) <= 0) {
          onDone();
          return;
        }

        const strikeDelay = action.isUltimate || action.isSpellExecute ? 240 : 0;

        if (action.isUltimate || action.isSpellExecute) {
          soundEngine.playUltimate();
          setCutIn({
            side: action.attacker,
            skillName: action.isUltimate
              ? atkProfile.character.ultimate.name
              : q.mode === 'math_execute'
                ? '算诀·心算斩杀'
                : '剑诀·拼写斩杀',
            subtitle: action.isUltimate
              ? atkProfile.character.ultimate.subtitle
              : q.mode === 'math_execute'
                ? '神算破阵 · 伤害 1.55x'
                : '词意贯通 · 伤害 1.55x',
            heroImage: atkProfile.skin.imageUrl,
            color: action.isSpellExecute ? '#f43f5e' : atkProfile.skin.palette.primary,
          });
          const ct = window.setTimeout(() => setCutIn(null), 1050);
          stageTimeoutsRef.current.push(ct);
        }

        const launchStrike = () => {
          if (isLeftAtk) setP1Anim(action.isUltimate || action.isSpellExecute ? 'ult' : 'attack');
          else setP2Anim(action.isUltimate ? 'ult' : 'attack');

          if (!action.isUltimate && !action.isSpellExecute) {
            soundEngine.playSlash(action.isCrit);
          }

          if (action.isUltimate) {
            const ultEl = atkProfile.boss
              ? atkProfile.boss.palette.vfxType
              : atkProfile.character.ultimate.vfxType;
            battleVfxRef.current?.triggerUltimate(action.attacker, ultEl);
          } else if (action.isSpellExecute) {
            battleVfxRef.current?.triggerSpellExecute(action.attacker);
          } else if (atkProfile.boss) {
            battleVfxRef.current?.triggerBossAttack(action.attacker, action.isCrit);
          } else {
            battleVfxRef.current?.triggerSwordAttack(action.attacker, {
              combo: action.comboAfter,
              isCrit: action.isCrit,
            });
          }

          const tHit = window.setTimeout(() => {
            if (isLeftAtk) setP2Anim('hit');
            else setP1Anim('hit');

            if (action.isCrit || action.isUltimate || action.isSpellExecute) {
              triggerShake();
            }

            const totalDmg = action.damage + (action.petAssist?.damage ?? 0);
            const totalHeal = action.healAmount + (action.petAssist?.heal ?? 0);
            const totalShield = action.shieldGained + (action.petAssist?.shield ?? 0);

            if (isLeftAtk) {
              const dmgRes = applyDamageWithShield(
                curP2,
                totalDmg,
                (action.isUltimate && atkProfile.character.ultimate.armorBreak) ||
                  action.isSpellExecute
              );
              curP2 = {
                ...curP2,
                hp: campaignTargetBossHp !== null ? campaignTargetBossHp : dmgRes.nextHp,
                shield: campaignTargetBossHp !== null ? 0 : dmgRes.nextShield,
              };
              curP1 = {
                ...curP1,
                hp: Math.min(curP1.maxHp, curP1.hp + totalHeal),
                mp: Math.min(100, Math.max(0, curP1.mp - action.mpSpent + action.mpGain)),
                shield: curP1.shield + totalShield,
                combo: action.comboAfter,
              };
              statsRef.current.p1MaxCombo = Math.max(statsRef.current.p1MaxCombo, curP1.combo);
            } else {
              const dmgRes = applyDamageWithShield(
                curP1,
                totalDmg,
                action.isUltimate && atkProfile.character.ultimate.armorBreak
              );
              const nextP1Hp = campaignInstantFail
                ? 0
                : campaignTargetP1Hp !== null
                  ? campaignTargetP1Hp
                  : mode === 'tribulation'
                    ? Math.max(1, dmgRes.nextHp)
                    : dmgRes.nextHp;
              curP1 = {
                ...curP1,
                hp: nextP1Hp,
                shield: campaignInstantFail ? 0 : dmgRes.nextShield,
              };
              curP2 = {
                ...curP2,
                hp:
                  isCampaignMode && !ans1.isCorrect && campaignTargetBossHp !== null
                    ? campaignTargetBossHp
                    : Math.min(curP2.maxHp, curP2.hp + totalHeal),
                mp: Math.min(100, Math.max(0, curP2.mp - action.mpSpent + action.mpGain)),
                shield: curP2.shield + totalShield,
                combo: action.comboAfter,
              };
            }

            setP1State({ ...curP1 });
            setP2State({ ...curP2 });

            pushFloatingText(
              action.defender,
              `-${action.damage}`,
              action.isUltimate || action.isSpellExecute
                ? 'ult'
                : action.isCrit
                  ? 'crit'
                  : action.isCounter
                    ? 'counter'
                    : 'damage',
              action.isUltimate
                ? `绝学·${action.skillName}`
                : action.isSpellExecute
                  ? q.mode === 'math_execute'
                    ? '⚔ 心算斩杀!'
                    : '⚔ 拼写斩杀!'
                  : action.isCrit
                    ? `${atkProfile.weapon?.effectName ?? '灵气剑诀'}·暴击!`
                    : action.isCounter
                      ? '化解反击'
                      : `${atkProfile.weapon?.effectName ?? '灵气剑诀'}`
            );

            // Trigger Spirit Pet visual dash!
            if (action.petAssist) {
              if (isLeftAtk) {
                setP1PetDash(true);
                stageTimeoutsRef.current.push(window.setTimeout(() => setP1PetDash(false), 580));
              } else {
                setP2PetDash(true);
                stageTimeoutsRef.current.push(window.setTimeout(() => setP2PetDash(false), 580));
              }
            }

            const tRecover = window.setTimeout(() => {
              setP1Anim('idle');
              setP2Anim('idle');
              onDone();
            }, 460);
            stageTimeoutsRef.current.push(tRecover);
          }, 220);
          stageTimeoutsRef.current.push(tHit);
        };

        if (strikeDelay === 0) {
          launchStrike();
        } else {
          const t1 = window.setTimeout(launchStrike, strikeDelay);
          stageTimeoutsRef.current.push(t1);
        }
      };

      const scheduleNextOrGate = () => {
        const nextT = window.setTimeout(() => {
          if (hitGuestLimit && onGuestLimitReached) {
            saveMidCampaignProgress();
            onGuestLimitReached();
            return;
          }
          startNextRound(roundNum + 1);
        }, 380);
        stageTimeoutsRef.current.push(nextT);
      };

      runStrike(resolution.actions[0], () => {
        if (curP2.hp <= 0) {
          finishMatch('p1');
          return;
        }
        if (curP1.hp <= 0) {
          finishMatch('p2');
          return;
        }
        if (resolution.actions[1]) {
          runStrike(resolution.actions[1], () => {
            if (curP2.hp <= 0) {
              finishMatch('p1');
              return;
            }
            if (curP1.hp <= 0) {
              finishMatch('p2');
              return;
            }
            scheduleNextOrGate();
          });
        } else {
          scheduleNextOrGate();
        }
      });
    },
    [
      applyMatchRewards,
      campaignConfig,
      clearCampaignUnit,
      clearRetreatUnit,
      clearMathStage,
      isGuestLocked,
      mathGradeId,
      mode,
      onFinish,
      onGuestLimitReached,
      p1Profile,
      p2Profile,
      pushFloatingText,
      recordWordCorrect,
      recordWrongWord,
      resetMathCheckpoint,
      retreatConfig,
      roundNum,
      saveCampaignCheckpoint,
      saveMathCheckpoint,
      saveMidCampaignProgress,
      sectTaskConfig,
      startNextRound,
      subjectId,
      triggerShake,
    ]
  );

  // Trigger attack IMMEDIATELY when player answers in AI/single-player modes (zero wait for AI!),
  // or as soon as BOTH answers are locked in for local_pvp.
  useEffect(() => {
    if (phase !== 'answering' || !question) return;
    if (p2Profile.isAi && p1Ans) {
      if (aiTimeoutRef.current) window.clearTimeout(aiTimeoutRef.current);
      const resolvedP2: PlayerAnswer = p1Ans.isCorrect
        ? { optionIndex: null, elapsedMs: roundDurationMs, isCorrect: false }
        : { optionIndex: question.correctIndex, elapsedMs: p1Ans.elapsedMs, isCorrect: true };
      p2AnsRef.current = resolvedP2;
      setP2Ans(resolvedP2);
      executeRoundResolution(question, p1Ans, resolvedP2);
      return;
    }
    if (p1Ans?.isCorrect || p2Ans?.isCorrect || (p1Ans && p2Ans)) {
      const resolvedP1: PlayerAnswer = p1Ans ?? {
        optionIndex: null,
        elapsedMs: roundDurationMs,
        isCorrect: false,
      };
      const resolvedP2: PlayerAnswer = p2Ans ?? {
        optionIndex: null,
        elapsedMs: roundDurationMs,
        isCorrect: false,
      };
      executeRoundResolution(question, resolvedP1, resolvedP2);
    }
  }, [executeRoundResolution, p1Ans, p2Ans, p2Profile.isAi, phase, question, roundDurationMs]);

  // Single one-shot timeout for round expiration (UI countdown is isolated inside RoundTimerDisplay)
  useEffect(() => {
    if (phase !== 'answering' || !question) return;
    const timeoutId = window.setTimeout(() => {
      const finalP1: PlayerAnswer = p1AnsRef.current ?? {
        optionIndex: null,
        elapsedMs: roundDurationMs,
        isCorrect: false,
      };
      const finalP2: PlayerAnswer = p2AnsRef.current ?? {
        optionIndex: null,
        elapsedMs: roundDurationMs,
        isCorrect: false,
      };
      setP1Ans(finalP1);
      setP2Ans(finalP2);
      executeRoundResolution(question, finalP1, finalP2);
    }, roundDurationMs);
    return () => window.clearTimeout(timeoutId);
  }, [executeRoundResolution, phase, question, roundDurationMs]);

  const handleP1Pick = useCallback(
    (optionIndex: number) => {
      if (phase !== 'answering' || !question || p1AnsRef.current) return;
      const elapsedMs = Date.now() - roundStartRef.current;
      const isCorrect = optionIndex === question.correctIndex;
      const ans: PlayerAnswer = {
        optionIndex,
        elapsedMs,
        isCorrect,
        rawAnswer: question.options[optionIndex],
      };
      p1AnsRef.current = ans;
      setP1Ans(ans);
      if (mode === 'local_pvp') {
        soundEngine.playClick();
      } else if (isCorrect) {
        soundEngine.playCorrect(elapsedMs <= p1Profile.critWindowMs);
      } else {
        soundEngine.playWrong();
      }
    },
    [mode, p1Profile.critWindowMs, phase, question]
  );

  // Spelling helpers
  const missingSlotsCount = useMemo(() => {
    if (!question || question.mode !== 'spell_execute' || !question.spellAnswer) return 0;
    const hints = new Set(question.spellHintIndices ?? []);
    return question.spellAnswer.length - hints.size;
  }, [question]);

  const submitSpelling = useCallback(
    (typedLetters: string[]) => {
      if (
        phase !== 'answering' ||
        !question ||
        question.mode !== 'spell_execute' ||
        !question.spellAnswer ||
        p1AnsRef.current
      ) {
        return;
      }
      const hints = new Set(question.spellHintIndices ?? []);
      let ptr = 0;
      const assembled = question.spellAnswer
        .split('')
        .map((ch, idx) => (hints.has(idx) ? ch : (typedLetters[ptr++] ?? '')))
        .join('')
        .toLowerCase();

      const elapsedMs = Date.now() - roundStartRef.current;
      const isCorrect = assembled === question.spellAnswer.toLowerCase();
      const ans: PlayerAnswer = {
        optionIndex: isCorrect ? 0 : -1,
        elapsedMs,
        isCorrect,
        isSpellExecute: isCorrect,
        rawAnswer: assembled,
      };
      p1AnsRef.current = ans;
      setP1Ans(ans);
      if (isCorrect) {
        soundEngine.playCorrect(true);
      } else {
        soundEngine.playWrong();
      }
    },
    [phase, question]
  );

  const pushSpellChar = useCallback(
    (ch: string, tileIndex?: number) => {
      if (phase !== 'answering' || !question || question.mode !== 'spell_execute' || p1AnsRef.current)
        return;
      if (spellTyped.length >= missingSlotsCount) return;
      soundEngine.playClick();
      const next = [...spellTyped, ch.toLowerCase()];
      setSpellTyped(next);
      if (tileIndex !== undefined) {
        setUsedTileIndices((prev) => [...prev, tileIndex]);
      }
      if (next.length === missingSlotsCount) {
        submitSpelling(next);
      }
    },
    [missingSlotsCount, phase, question, spellTyped, submitSpelling]
  );

  const popSpellChar = useCallback(() => {
    if (phase !== 'answering' || p1AnsRef.current || spellTyped.length === 0) return;
    soundEngine.playClick();
    setSpellTyped((prev) => prev.slice(0, -1));
    setUsedTileIndices((prev) => prev.slice(0, -1));
  }, [phase, spellTyped.length]);

  const clearSpell = useCallback(() => {
    if (phase !== 'answering' || p1AnsRef.current) return;
    setSpellTyped([]);
    setUsedTileIndices([]);
  }, [phase]);

  const submitMathExecute = useCallback(
    (rawVal: string) => {
      if (
        phase !== 'answering' ||
        !question ||
        question.mode !== 'math_execute' ||
        !question.spellAnswer ||
        p1AnsRef.current
      ) {
        return;
      }
      const trimmed = rawVal.trim();
      if (!trimmed) return;
      const expectedNum = Number(question.spellAnswer);
      const userNum = Number(trimmed);
      const isCorrect =
        !Number.isNaN(userNum) &&
        !Number.isNaN(expectedNum) &&
        Math.abs(userNum - expectedNum) < 0.0001;

      const elapsedMs = Date.now() - roundStartRef.current;
      const ans: PlayerAnswer = {
        optionIndex: isCorrect ? 0 : -1,
        elapsedMs,
        isCorrect,
        isSpellExecute: isCorrect,
        rawAnswer: trimmed,
      };
      p1AnsRef.current = ans;
      setP1Ans(ans);
      if (isCorrect) {
        soundEngine.playCorrect(true);
      } else {
        soundEngine.playWrong();
      }
    },
    [phase, question]
  );

  const pushMathChar = useCallback(
    (ch: string) => {
      if (phase !== 'answering' || p1AnsRef.current) return;
      soundEngine.playClick();
      setMathInput((prev) => {
        if (prev.length >= 10) return prev;
        if (ch === '.' && prev.includes('.')) return prev;
        return prev + ch;
      });
    },
    [phase]
  );

  const handleP2Pick = useCallback(
    (optionIndex: number) => {
      if (mode !== 'local_pvp' || phase !== 'answering' || !question || p2AnsRef.current) return;
      const elapsedMs = Date.now() - roundStartRef.current;
      const isCorrect = optionIndex === question.correctIndex;
      const ans: PlayerAnswer = {
        optionIndex,
        elapsedMs,
        isCorrect,
        rawAnswer: question.options[optionIndex],
      };
      p2AnsRef.current = ans;
      setP2Ans(ans);
      soundEngine.playClick();
    },
    [mode, phase, question]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'answering' || !question) return;

      // Math numeric execution keyboard handling
      if (question.mode === 'math_execute') {
        if (e.key === 'Backspace') {
          e.preventDefault();
          setMathInput((prev) => prev.slice(0, -1));
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          submitMathExecute(mathInput);
          return;
        }
        if (/^[0-9.]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          pushMathChar(e.key);
          return;
        }
        return;
      }

      // Spelling mode keyboard handling
      if (question.mode === 'spell_execute') {
        if (e.key === 'Backspace') {
          e.preventDefault();
          popSpellChar();
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          submitSpelling(spellTyped);
          return;
        }
        if (/^[a-zA-Z]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          pushSpellChar(e.key.toLowerCase());
          return;
        }
        return;
      }

      const key = e.key.toLowerCase();
      const idx1 = P1_KEYS.indexOf(key);
      if (idx1 !== -1) {
        handleP1Pick(idx1);
        return;
      }
      const idx1Num = P1_NUM_KEYS.indexOf(key);
      if (idx1Num !== -1) {
        handleP1Pick(idx1Num);
        return;
      }
      if (mode === 'local_pvp') {
        const idx2 = P2_KEYS.indexOf(key);
        if (idx2 !== -1) {
          handleP2Pick(idx2);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleP1Pick,
    handleP2Pick,
    mathInput,
    mode,
    phase,
    popSpellChar,
    pushMathChar,
    pushSpellChar,
    question,
    spellTyped,
    submitMathExecute,
    submitSpelling,
  ]);

  const isLocalDev =
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname);

  const handleDevSkipToLast = useCallback(() => {
    if (!isLocalDev || phase !== 'answering') return;
    if (aiTimeoutRef.current) window.clearTimeout(aiTimeoutRef.current);

    if (mode === 'tribulation' && tribulationMetaRef.current) {
      tribulationIndexRef.current = Math.max(0, tribulationMetaRef.current.total - 1);
    } else if (campaignConfig && campaignWordsRef.current.length > 0) {
      campaignIndexRef.current = Math.max(0, campaignWordsRef.current.length - 1);
    } else if (mathCampaignRef.current) {
      mathCampaignRef.current.current = Math.max(0, mathCampaignRef.current.total - 1);
    }

    const lowHp = { ...p2Ref.current, hp: Math.min(p2Ref.current.hp, 20) };
    p2Ref.current = lowHp;
    setP2State(lowHp);
    startNextRound(roundNum + 1);
  }, [campaignConfig, isLocalDev, mode, phase, roundNum, startNextRound]);

  const handleDevAutoCorrect = useCallback(() => {
    if (!isLocalDev || phase !== 'answering' || !question || p1AnsRef.current) return;
    if (question.mode === 'spell_execute' && question.spellAnswer) {
      const hints = new Set(question.spellHintIndices ?? []);
      const missing = question.spellAnswer
        .split('')
        .filter((_, idx) => !hints.has(idx))
        .map((c) => c.toLowerCase());
      setSpellTyped(missing);
      submitSpelling(missing);
    } else if (question.mode === 'math_execute' && question.spellAnswer) {
      setMathInput(question.spellAnswer);
      submitMathExecute(question.spellAnswer);
    } else {
      handleP1Pick(question.correctIndex);
    }
  }, [handleP1Pick, isLocalDev, phase, question, submitMathExecute, submitSpelling]);

  const handleDevTriggerFail = useCallback(() => {
    if (!isLocalDev || phase !== 'answering' || !question || p1AnsRef.current) return;
    const isCampaign = Boolean(
      (campaignConfig && campaignWordsRef.current.length > 0) || mathCampaignRef.current
    );
    if (isCampaign) {
      statsRef.current.p1Wrong = Math.max(statsRef.current.p1Wrong, CAMPAIGN_MAX_WRONG - 1);
      setCampaignWrongCount(statsRef.current.p1Wrong);
    } else if (mode !== 'tribulation') {
      const lowP1 = { ...p1Ref.current, hp: 1, shield: 0 };
      p1Ref.current = lowP1;
      setP1State(lowP1);
    }

    if (question.mode === 'spell_execute' && question.spellAnswer) {
      submitSpelling(['!']);
    } else if (question.mode === 'math_execute') {
      submitMathExecute('9999999');
    } else {
      const wrongIdx = (question.correctIndex + 1) % Math.max(2, question.options.length);
      handleP1Pick(wrongIdx);
    }
  }, [campaignConfig, handleP1Pick, isLocalDev, mode, phase, question, submitMathExecute, submitSpelling]);

  const p2DisplayName =
    phantomShown && mode === 'tribulation' ? XINMO_PHANTOM_NAME : p2Profile.displayName;
  const p2Skin = phantomShown && mode === 'tribulation' ? XINMO_PHANTOM_SKIN : p2Profile.skin;
  const p1HpPct = Math.max(0, Math.min(100, (p1State.hp / p1State.maxHp) * 100));
  const p2HpPct = Math.max(0, Math.min(100, (p2State.hp / p2State.maxHp) * 100));

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#060913] text-slate-100 select-none overflow-hidden">
      {/* ===== 心魔试炼 · 全屏入场（铺满屏幕，非卡片） ===== */}
      {mode === 'demon_trial' && !introDone && (
        <DemonTrialIntro onDone={() => setIntroDone(true)} />
      )}

      {/* ===== 应劫过半 · 心魔现形 ===== */}
      {phantomFlash && (
        <>
          <div className="xm-flash pointer-events-none fixed inset-0 z-[70]" />
          <div className="pointer-events-none fixed inset-0 z-[71] flex items-center justify-center">
            <div
              className="xm-reveal font-serif-sc text-4xl md:text-6xl font-black tracking-[0.28em] text-red-50"
              style={{
                textShadow:
                  '0 0 16px rgba(239,68,68,0.95), 0 0 46px rgba(153,27,27,0.95), 0 6px 28px rgba(0,0,0,0.95)',
              }}
            >
              心魔现形
            </div>
          </div>
        </>
      )}

      {/* ===== TOP HUD BAR ===== */}
      <header className="relative z-30 w-full px-3 md:px-6 pt-3 pb-2 bg-gradient-to-b from-slate-950/95 via-slate-950/80 to-transparent">
        <div className="max-w-6xl mx-auto grid grid-cols-[1fr_auto_1fr] items-center gap-3 md:gap-5">
          {/* LEFT FIGHTER HUD */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-gradient-to-r from-cyan-400 to-sky-300 text-slate-950 shrink-0 shadow"
                >
                  {playerStageBadge}
                </span>
                <span className="font-serif-sc font-bold text-sm md:text-base truncate text-white">
                  {p1Profile.displayName}
                </span>
                {p1State.combo >= 2 && (
                  <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-extrabold animate-pulse">
                    <Flame className="w-3 h-3" /> {p1State.combo}连击
                  </span>
                )}
              </div>
              <span className="text-xs font-mono font-bold text-emerald-300 shrink-0">
                {p1State.hp} / {p1State.maxHp}
                {p1State.shield > 0 && (
                  <span className="ml-1 text-violet-300">(+{p1State.shield}盾)</span>
                )}
              </span>
            </div>

            <div className="relative h-4 w-full rounded-full bg-slate-900/90 border border-slate-700/80 overflow-hidden shadow-inner">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-300 transition-all duration-300"
                style={{ width: `${p1HpPct}%` }}
              />
              {p1State.shield > 0 && (
                <div
                  className="absolute inset-y-0 right-0 bg-violet-400/55 border-l-2 border-violet-200 transition-all duration-300"
                  style={{ width: `${Math.min(45, (p1State.shield / p1State.maxHp) * 100)}%` }}
                />
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative h-2.5 flex-1 rounded-full bg-slate-900/90 border border-slate-700/70 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    p1State.mp >= 100
                      ? 'bg-gradient-to-r from-amber-300 via-yellow-300 to-orange-400 animate-pulse'
                      : 'bg-gradient-to-r from-sky-500 to-indigo-400'
                  }`}
                  style={{ width: `${p1State.mp}%` }}
                />
              </div>
              <span
                className={`text-[11px] font-bold flex items-center gap-1 ${
                  p1State.mp >= 100 ? 'text-amber-300 animate-bounce' : 'text-sky-300'
                }`}
              >
                <Zap className="w-3 h-3" />
                {p1State.mp >= 100
                  ? `绝学就绪·${p1Profile.character.ultimate.name}`
                  : `真气 ${p1State.mp}%`}
              </span>
            </div>
          </div>

          {/* CENTER ROUND & TIMER */}
          <div className="flex flex-col items-center justify-center px-2">
            <div className="flex items-center gap-1.5 mb-1">
              <button
                onClick={toggleMute}
                title={muted ? '开启音效' : '静音'}
                className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700/70 transition cursor-pointer"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <div className="px-3 py-1 rounded-full bg-slate-900/90 border border-amber-400/40 text-xs font-serif-sc font-bold text-amber-300 shadow whitespace-nowrap">
                {mode === 'retreat' && retreatConfig && retreatProgressState
                  ? `🔥 ${getRetreatBookMeta(retreatConfig.bookId).tag}副本(${retreatConfig.scope === 'delta' ? '仅新增' : '全量'}) · 第${retreatConfig.unit}层 · ${retreatProgressState.current + 1}/${retreatProgressState.total} 题 · ≥${RETREAT_PASS_ACCURACY}%过关`
                  : mode === 'sect_task' && sectTaskConfig && sectProgress
                    ? `🏛 ${sectTaskConfig.title} · ${sectProgress.current + 1}/${sectProgress.total} 题 · 达标 ≥${sectTaskConfig.passAccuracy}%`
                  : mode === 'tribulation' && tribulationProgress
                  ? `⚡ ${subjectId === 'math' ? '数学' : '英语'}渡劫 · ${tribulationProgress.current + 1}/${tribulationProgress.total} 题${tribulationProgress.wrongIncluded > 0 ? `（含${tribulationProgress.wrongIncluded}错题）` : ''}`
                  : campaignConfig && subjectId === 'english' && campaignProgress
                    ? `第 ${campaignConfig.globalStage ?? bookUnitToGlobalStage(campaignConfig.bookId as K12BookId, campaignConfig.unit)} 关${campaignConfig.retryWrongWords?.length ? ' · 错题清剿' : ''} · ${campaignProgress.current + 1}/${campaignProgress.total} 题 · 失误 ${campaignWrongCount}/${CAMPAIGN_MAX_WRONG}`
                    : mathCampaignProgress
                      ? `第 ${gradeStageToGlobalMath(mathGradeId, mathCampaignProgress.stage)} 关${campaignConfig?.retryMathQuestions?.length ? ' · 错题清剿' : ''} · ${mathCampaignProgress.current + 1}/${mathCampaignProgress.total} 题 · 失误 ${campaignWrongCount}/${CAMPAIGN_MAX_WRONG}`
                      : `第 ${roundNum} 回合`}
              </div>
              <button
                onClick={handleExitBattle}
                title={
                  (campaignConfig && subjectId === 'english') || mathCampaignProgress || mode === 'retreat'
                    ? '退出战斗（自动保存当前进度）'
                    : '退出战斗'
                }
                className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-rose-900/70 text-slate-300 hover:text-rose-200 border border-slate-700/70 transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
            <RoundTimerDisplay
              active={phase === 'answering' && Boolean(question)}
              durationMs={roundDurationMs}
              roundKey={question?.id ?? roundNum}
            />
          </div>

          {/* RIGHT FIGHTER HUD */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono font-bold text-rose-300 shrink-0">
                {p2State.shield > 0 && (
                  <span className="mr-1 text-violet-300">(+{p2State.shield}盾)</span>
                )}
                {p2State.hp} / {p2State.maxHp}
              </span>
              <div className="flex items-center gap-2 min-w-0 justify-end">
                {p2State.combo >= 2 && (
                  <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/50 text-rose-300 text-xs font-extrabold animate-pulse">
                    <Flame className="w-3 h-3" /> {p2State.combo}连击
                  </span>
                )}
                <span className="font-serif-sc font-bold text-sm md:text-base truncate text-white">
                  {p2DisplayName}
                </span>
                <span
                  className={`px-2 py-0.5 text-[11px] font-bold rounded-md bg-gradient-to-r ${p2Profile.realm.badgeGradient} text-slate-950 shrink-0 shadow`}
                >
                  {p2Profile.boss ? p2Profile.boss.difficultyLabel : p2Profile.realm.fullName}
                </span>
              </div>
            </div>

            <div className="relative h-4 w-full rounded-full bg-slate-900/90 border border-slate-700/80 overflow-hidden shadow-inner">
              <div
                className="h-full ml-auto bg-gradient-to-l from-rose-500 via-orange-400 to-amber-300 transition-all duration-300"
                style={{ width: `${p2HpPct}%` }}
              />
              {p2State.shield > 0 && (
                <div
                  className="absolute inset-y-0 left-0 bg-violet-400/55 border-r-2 border-violet-200 transition-all duration-300"
                  style={{ width: `${Math.min(45, (p2State.shield / p2State.maxHp) * 100)}%` }}
                />
              )}
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`text-[11px] font-bold flex items-center gap-1 ${
                  p2State.mp >= 100 ? 'text-amber-300 animate-bounce' : 'text-rose-300'
                }`}
              >
                {p2State.mp >= 100
                  ? `绝学就绪·${p2Profile.character.ultimate.name}`
                  : `真气 ${p2State.mp}%`}
                <Zap className="w-3 h-3" />
              </span>
              <div className="relative h-2.5 flex-1 rounded-full bg-slate-900/90 border border-slate-700/70 overflow-hidden">
                <div
                  className={`h-full ml-auto transition-all duration-300 ${
                    p2State.mp >= 100
                      ? 'bg-gradient-to-l from-amber-300 via-yellow-300 to-orange-400 animate-pulse'
                      : 'bg-gradient-to-l from-rose-500 to-purple-500'
                  }`}
                  style={{ width: `${p2State.mp}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Local-only Dev Quick-Test Bar (localhost / DEV only, stripped from prod) */}
        {isLocalDev && mode !== 'local_pvp' && (
          <div className="max-w-6xl mx-auto mt-1.5 flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 font-bold">
              🛠 本地快测
            </span>
            <button
              disabled={phase !== 'answering'}
              onClick={handleDevSkipToLast}
              className="px-2.5 py-0.5 rounded-md bg-amber-500/20 hover:bg-amber-500/35 disabled:opacity-40 border border-amber-400/50 text-amber-200 font-bold transition cursor-pointer"
              title="直接跳到本关最后 1 题并将 BOSS 血量降至 20（答完即走完整结算与破境流程）"
            >
              ⚡ 跳至最后1题
            </button>
            <button
              disabled={phase !== 'answering' || !question}
              onClick={handleDevAutoCorrect}
              className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/35 disabled:opacity-40 border border-emerald-400/50 text-emerald-200 font-bold transition cursor-pointer"
              title="自动提交本题正确答案（含拼写/心算斩杀）"
            >
              ✅ 秒答本题
            </button>
            <button
              disabled={phase !== 'answering' || !question}
              onClick={handleDevTriggerFail}
              className="px-2.5 py-0.5 rounded-md bg-rose-500/20 hover:bg-rose-500/35 disabled:opacity-40 border border-rose-400/50 text-rose-200 font-bold transition cursor-pointer"
              title="直接触发本关第 4 次失误保存断点 / 或应劫失败（测 1 小时冷却）"
            >
              💥 测失败/断点
            </button>
          </div>
        )}
      </header>

      {/* ===== CENTER ANIME XIANXIA STAGE ===== */}
      <main
        className={`relative flex-1 min-h-[300px] md:min-h-[370px] w-full max-w-6xl mx-auto my-1 rounded-2xl overflow-hidden border border-slate-700/60 shadow-[0_0_50px_rgba(14,165,233,0.16)] ${
          shaking ? 'anim-arena-shake' : ''
        }`}
      >
        <img
          src={arena.imageUrl}
          alt={arena.name}
          className={`absolute inset-0 w-full h-full object-cover object-center ${
            mode === 'tribulation' ? 'brightness-[0.52]' : 'brightness-[0.82]'
          }`}
        />
        {/* 渡劫高空 · 图二同款 3D 螺旋深蓝劫云漩涡（答错瞬间转为红暗灼亮） */}
        {mode === 'tribulation' && (
          <div className="absolute inset-0 z-[2] pointer-events-none">
            <DomainShaderCanvas
              kind="thunder"
              variant="tribulation_sky"
              strikeIntensity={tribulationStrikeActive ? 1 : 0}
              className="w-full h-full"
            />
          </div>
        )}
        <div className="absolute inset-0 z-[3] bg-gradient-to-t from-slate-950/90 via-slate-950/15 to-slate-950/45 pointer-events-none" />
        {/* 渡劫答错 · 图一同款炽白赤金主雷柱 + 红灼雷云壁 + 分叉电弧直劈主角 */}
        {mode === 'tribulation' && tribulationStrikeActive && (
          <div className="absolute inset-0 z-[25] pointer-events-none">
            <TribulationStrikeOverlay
              key={tribulationStrikeKey}
              targetX={0.22}
              durationMs={1350}
            />
          </div>
        )}

        {/* Arena Name Badge */}
        <div className="absolute top-3 left-4 z-10 flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/65 backdrop-blur-md border border-white/10 text-xs text-slate-200">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span className="font-serif-sc font-bold">{arena.name}</span>
          {subjectId === 'math' && bookId !== 'wrong_words' ? (
            <span className="text-[11px] text-amber-300 hidden xl:inline">
              · {MATH_GRADES.find((g) => g.id === mathGradeId)?.name ?? '小学数学'}
            </span>
          ) : (
            loadedWordCount > 0 && (
              <span className="text-[11px] text-cyan-300 hidden xl:inline">
                · {selectedUnit > 0 ? `第${selectedUnit}单元` : '全词卷'} ({loadedWordCount}词)
              </span>
            )
          )}
        </div>

        {/* Tribulation Storm Intensity Badge */}
        {mode === 'tribulation' && (
          <div className="absolute top-3 right-4 z-20 flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-950/85 border border-amber-400/70 text-xs font-extrabold text-amber-200 shadow-[0_0_20px_rgba(192,132,252,0.5)] animate-pulse">
            <Zap className="w-3.5 h-3.5 text-amber-300" />
            <span>应劫而升 · 零容错天劫（错一题即失败）</span>
          </div>
        )}

        {exorcisedNotice && (
          <div className="absolute top-3 right-4 z-30 px-3.5 py-1.5 rounded-full bg-emerald-500/90 text-slate-950 font-bold text-xs shadow-lg animate-bounce">
            {exorcisedNotice}
          </div>
        )}

        {/* ===== QUESTION SCROLL ===== */}
        {!vocabReady ? (
          <div className="relative z-20 flex justify-center pt-10">
            <div className="px-6 py-3 rounded-2xl bg-slate-950/80 border border-cyan-400/40 text-cyan-200 text-sm font-bold animate-pulse">
              正在御剑载入中小学大词库...
            </div>
          </div>
        ) : (
          question && (
            <div className="relative z-20 flex flex-col items-center pt-4 md:pt-5 px-4">
              <div
                className={`w-full max-w-xl rounded-2xl backdrop-blur-md px-5 py-3.5 shadow-[0_12px_36px_rgba(0,0,0,0.65)] text-center border ${
                  question.mode === 'spell_execute' || question.mode === 'math_execute'
                    ? 'bg-gradient-to-b from-rose-950/90 via-slate-950/90 to-slate-950/90 border-amber-400/75 shadow-[0_0_32px_rgba(244,63,94,0.35)]'
                    : 'bg-slate-950/78 border-amber-300/35'
                }`}
              >
                <div className="flex items-center justify-center gap-2 mb-1">
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                      question.mode === 'spell_execute' || question.mode === 'math_execute'
                        ? 'bg-gradient-to-r from-rose-500/30 to-amber-500/30 border-amber-300/70 text-amber-200 animate-pulse'
                        : question.subjectId === 'math'
                          ? 'bg-amber-500/20 border-amber-400/45 text-amber-200'
                          : 'bg-cyan-500/20 border-cyan-400/40 text-cyan-200'
                    }`}
                  >
                    {question.mode === 'math_execute'
                      ? '⚔ 算诀心算斩杀 · 1.55x'
                      : question.mode === 'math_choice'
                        ? '小学数学速算'
                        : question.mode === 'spell_execute'
                          ? '⚔ 剑诀拼写斩杀 · 1.55x'
                          : question.mode === 'en_to_zh'
                            ? '英译汉'
                            : question.mode === 'zh_to_en'
                              ? '汉译英'
                              : '听音辨词'}
                  </span>
                  <span className="text-xs text-amber-200/90 font-medium">{bannerText}</span>
                </div>

                <div className="flex items-center justify-center gap-3">
                  <h2
                    className={`font-extrabold tracking-wide text-white drop-shadow-[0_2px_10px_rgba(56,189,248,0.45)] ${
                      question.prompt.length > 16 ? 'text-xl md:text-2xl' : 'text-2xl md:text-4xl'
                    }`}
                  >
                    {question.prompt}
                  </h2>
                  {question.speakText && (
                    <button
                      onClick={() => soundEngine.speakWord(question.speakText!)}
                      className="p-2 rounded-full bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-200 transition cursor-pointer"
                      title="朗读单词"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  )}
                </div>

                {question.subPrompt && (
                  <p className="text-xs md:text-sm text-slate-300 mt-1 font-mono">
                    {question.subPrompt}
                  </p>
                )}

                {phase === 'resolving' && (
                  <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-bold">
                    {question.subjectId === 'math' ? (
                      <span>正解：{question.explanation ?? question.sourceWord.meaning}</span>
                    ) : (
                      <>
                        <span>正解：{question.sourceWord.word}</span>
                        <span className="text-slate-300">{question.sourceWord.phonetic}</span>
                        <span>{question.sourceWord.meaning}</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          )
        )}

        {/* ===== FIGHTERS ON ARENA FLOOR ===== */}
        <div className="absolute inset-x-0 bottom-2 md:bottom-4 z-10 flex items-end justify-between px-12 sm:px-20 md:px-28 pointer-events-none">
          <div className="relative flex flex-col items-center">
            <HeroAuraDisplay
              skin={p1Profile.skin}
              weapon={p1Profile.weapon}
              showWeapon={Boolean(p1Profile.weapon)}
              artifact={p1Profile.artifact}
              showArtifact={Boolean(p1Profile.artifact)}
              side="left"
              faceEnemy
              animState={p1Anim}
              sizeClass="h-44 sm:h-56 md:h-68"
              shieldActive={p1State.shield > 0}
              pet={p1Profile.pet}
              petDashing={p1PetDash}
              showPet={Boolean(p1Profile.pet)}
            />
            <div className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/75 border border-white/15 text-[11px] font-serif-sc text-cyan-200 flex items-center gap-1.5">
              <span>{p1Profile.skin.rarity}·{p1Profile.skin.name}</span>
              {p1Profile.weapon && (
                <span className="text-sky-300 hidden sm:inline">☁ {p1Profile.weapon.name}</span>
              )}
              {p1Profile.artifact && (
                <span className="text-amber-300 hidden md:inline">✦ {p1Profile.artifact.name}</span>
              )}
            </div>
          </div>

          <div className="relative flex flex-col items-center">
            <HeroAuraDisplay
              skin={p2Skin}
              weapon={p2Profile.weapon}
              showWeapon={Boolean(p2Profile.weapon)}
              artifact={p2Profile.artifact}
              showArtifact={Boolean(p2Profile.artifact)}
              side="right"
              faceEnemy
              isBoss={Boolean(p2Profile.boss)}
              animState={p2Anim}
              sizeClass={
                mode === 'demon_trial'
                  ? 'h-56 sm:h-72 md:h-96'
                  : p2Profile.boss
                    ? 'h-48 sm:h-60 md:h-72'
                    : 'h-44 sm:h-56 md:h-68'
              }
              shieldActive={p2State.shield > 0}
              pet={p2Profile.pet}
              petDashing={p2PetDash}
              showPet={Boolean(p2Profile.pet)}
            />
            <div className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/75 border border-white/15 text-[11px] font-serif-sc text-rose-200 flex items-center gap-1.5">
              {phantomShown && mode === 'tribulation' ? (
                <>
                  <span className="text-amber-300 font-bold">心魔现形</span>
                  <span>· {XINMO_PHANTOM_NAME}</span>
                </>
              ) : p2Profile.boss ? (
                <>
                  <span className="text-amber-300 font-bold">{p2Profile.boss.source}</span>
                  <span>· {p2Profile.boss.name}（{p2Profile.boss.title}）</span>
                </>
              ) : (
                <>
                  <span>{p2Profile.skin.rarity}·{p2Profile.skin.name}</span>
                  {p2Profile.weapon && (
                    <span className="text-sky-300 hidden sm:inline">⚔ {p2Profile.weapon.name}</span>
                  )}
                  {p2Profile.artifact && (
                    <span className="text-amber-300 hidden md:inline">✦ {p2Profile.artifact.name}</span>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* 战斗纯有机 WebGL 特效层：五彩琉璃发光飞剑 / 连击多剑 / 拼写心算巨剑斩杀 / 7 大门派绝学奥义 / BOSS 妖焰 */}
        <div className="absolute inset-0 z-[22] pointer-events-none">
          <BattleVfxCanvas ref={battleVfxRef} />
        </div>

        {/* FLOATING DAMAGE POPUPS */}
        <div className="absolute inset-0 z-30 pointer-events-none">
          {floatingTexts.map((ft) => (
            <div
              key={ft.id}
              className={`absolute top-[42%] anim-float-damage text-center ${
                ft.side === 'left' ? 'left-[24%]' : 'left-[76%]'
              }`}
            >
              {ft.subText && (
                <div className="text-xs font-serif-sc font-extrabold tracking-wider text-amber-200 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                  {ft.subText}
                </div>
              )}
              <div
                className={`font-black drop-shadow-[0_3px_8px_rgba(0,0,0,0.95)] ${
                  ft.tone === 'ult'
                    ? 'text-4xl md:text-5xl text-amber-300'
                    : ft.tone === 'crit'
                      ? 'text-3xl md:text-4xl text-yellow-300'
                      : ft.tone === 'heal'
                        ? 'text-2xl md:text-3xl text-emerald-300'
                        : ft.tone === 'shield'
                          ? 'text-xl md:text-2xl text-violet-300'
                          : ft.tone === 'miss'
                            ? 'text-xl text-slate-300'
                            : ft.tone === 'counter'
                              ? 'text-2xl text-sky-300'
                              : ft.tone === 'pet'
                                ? 'text-2xl text-cyan-200'
                                : 'text-3xl text-rose-400'
                }`}
              >
                {ft.text}
              </div>
            </div>
          ))}
        </div>

        {/* ANIME ULTIMATE / SPELL EXECUTE CUT-IN */}
        {cutIn && (
          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 z-40 pointer-events-none overflow-hidden py-2">
            <div
              className="anim-cutin mx-auto w-[92%] max-w-3xl h-28 md:h-32 rounded-xl border-y-2 border-amber-300/90 flex items-center justify-between px-8 shadow-[0_0_50px_rgba(251,191,36,0.55)] overflow-hidden relative"
              style={{
                background: `linear-gradient(90deg, rgba(15,23,42,0.95) 0%, ${cutIn.color}55 50%, rgba(15,23,42,0.95) 100%)`,
              }}
            >
              <div className="relative z-10">
                <div className="text-xs font-bold tracking-widest text-amber-200 uppercase">
                  {cutIn.subtitle}
                </div>
                <div className="font-calligraphy text-4xl md:text-5xl text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)] mt-0.5">
                  {cutIn.skillName}
                </div>
              </div>
              <img
                src={cutIn.heroImage}
                alt="Ultimate"
                className="h-44 w-auto object-contain object-top translate-y-4 drop-shadow-[0_0_24px_rgba(255,255,255,0.65)]"
              />
            </div>
          </div>
        )}
      </main>

      {/* ===== BOTTOM INTERACTIVE ANSWER DECK ===== */}
      <section className="relative z-30 w-full max-w-6xl mx-auto px-3 md:px-6 pb-4 pt-2">
        {/* MATH NUMERIC EXECUTION DECK */}
        {question && question.mode === 'math_execute' && (
          <div className="rounded-2xl bg-slate-900/92 border-2 border-amber-400/55 p-4 shadow-[0_0_30px_rgba(244,63,94,0.2)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-amber-300 font-bold flex items-center gap-1.5">
                <Swords className="w-4 h-4" />
                直接键盘输入数字后按 Enter，或点击下方仙侠数字算盘出剑斩杀！
              </span>
              <span className="text-slate-400">
                {p2Ans ? '⚡ 对手已锁定答案，速算！' : '对手凝神心算中...'}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <div
                className={`min-w-[180px] h-14 px-5 rounded-xl border-2 flex items-center justify-center text-3xl font-mono font-black tracking-wider ${
                  phase === 'resolving' || p1Ans
                    ? p1Ans?.isCorrect
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
                      : 'bg-rose-500/25 border-rose-400 text-rose-100'
                    : 'bg-slate-950 border-cyan-400/80 text-cyan-200'
                }`}
              >
                {mathInput || <span className="text-slate-600 text-lg">输入得数</span>}
              </div>

              <button
                disabled={phase !== 'answering' || p1Ans !== null || !mathInput}
                onClick={() => submitMathExecute(mathInput)}
                className="h-14 px-6 rounded-xl bg-gradient-to-r from-amber-400 to-rose-500 hover:brightness-110 text-slate-950 font-extrabold text-sm flex items-center gap-1.5 disabled:opacity-40 cursor-pointer shadow-lg"
              >
                <Send className="w-4 h-4" /> 斩杀出剑 (Enter)
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '.'].map((k) => (
                <button
                  key={k}
                  disabled={phase !== 'answering' || p1Ans !== null}
                  onClick={() => pushMathChar(k)}
                  className="w-11 h-11 rounded-lg bg-slate-800 hover:bg-cyan-500/30 border border-slate-600 hover:border-cyan-300 text-white font-mono font-extrabold text-lg transition cursor-pointer disabled:opacity-40"
                >
                  {k}
                </button>
              ))}
              <button
                disabled={phase !== 'answering' || p1Ans !== null || !mathInput}
                onClick={() => setMathInput((prev) => prev.slice(0, -1))}
                className="px-3.5 h-11 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                <Delete className="w-3.5 h-3.5" /> 退格
              </button>
              <button
                disabled={phase !== 'answering' || p1Ans !== null || !mathInput}
                onClick={() => setMathInput('')}
                className="px-3.5 h-11 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> 清空
              </button>
            </div>
          </div>
        )}

        {/* SPELLING EXECUTION DECK */}
        {question && question.mode === 'spell_execute' && question.spellAnswer && (
          <div className="rounded-2xl bg-slate-900/92 border-2 border-amber-400/50 p-4 shadow-[0_0_30px_rgba(244,63,94,0.2)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-amber-300 font-bold flex items-center gap-1.5">
                <Swords className="w-4 h-4" />
                直接键盘输入字母，或点击下方符文补全单词（填满自动出剑斩杀！）
              </span>
              <span className="text-slate-400">
                {p2Ans ? '⚡ 对手已锁定出招，快拼！' : '对手凝神破译中...'}
              </span>
            </div>

            {/* Letter Slots */}
            <div className="flex flex-wrap items-center justify-center gap-2 py-1">
              {(() => {
                const hints = new Set(question.spellHintIndices ?? []);
                let typedPtr = 0;
                return question.spellAnswer.split('').map((ch, idx) => {
                  const isHint = hints.has(idx);
                  const val = isHint ? ch : (spellTyped[typedPtr++] ?? '');
                  const isNextCursor = !isHint && !val && typedPtr - 1 === spellTyped.length;
                  let slotCls =
                    'bg-slate-950/90 border-slate-600 text-cyan-200';
                  if (isHint) {
                    slotCls = 'bg-amber-500/20 border-amber-400/70 text-amber-200';
                  } else if (phase === 'resolving' || p1Ans) {
                    const match = val.toLowerCase() === ch.toLowerCase();
                    slotCls = match
                      ? 'bg-emerald-500/30 border-emerald-400 text-emerald-100'
                      : 'bg-rose-500/30 border-rose-400 text-rose-100';
                  } else if (val) {
                    slotCls = 'bg-cyan-500/25 border-cyan-300 text-white shadow-[0_0_12px_rgba(34,211,238,0.35)]';
                  } else if (isNextCursor) {
                    slotCls = 'bg-slate-900 border-amber-300 animate-pulse text-amber-200';
                  }
                  return (
                    <div
                      key={idx}
                      className={`w-10 h-12 md:w-12 md:h-14 rounded-xl border-2 flex items-center justify-center text-xl md:text-2xl font-mono font-black uppercase transition ${slotCls}`}
                    >
                      {val || (phase === 'resolving' ? ch : '')}
                    </div>
                  );
                });
              })()}
            </div>

            {/* Clickable Rune Letter Tiles + Controls */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {(question.spellTileLetters ?? []).map((letter, idx) => {
                const used = usedTileIndices.includes(idx);
                return (
                  <button
                    key={idx}
                    disabled={used || phase !== 'answering' || p1Ans !== null}
                    onClick={() => pushSpellChar(letter, idx)}
                    className={`w-10 h-10 rounded-lg border font-mono font-extrabold text-base uppercase transition cursor-pointer ${
                      used
                        ? 'bg-slate-900/40 border-slate-800 text-slate-600 cursor-default'
                        : 'bg-slate-800 hover:bg-cyan-500/30 border-slate-600 hover:border-cyan-300 text-white shadow'
                    }`}
                  >
                    {letter}
                  </button>
                );
              })}

              <div className="flex items-center gap-1.5 ml-2">
                <button
                  disabled={phase !== 'answering' || p1Ans !== null || spellTyped.length === 0}
                  onClick={popSpellChar}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <Delete className="w-3.5 h-3.5" /> 退格
                </button>
                <button
                  disabled={phase !== 'answering' || p1Ans !== null || spellTyped.length === 0}
                  onClick={clearSpell}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> 清空
                </button>
                <button
                  disabled={phase !== 'answering' || p1Ans !== null}
                  onClick={() => submitSpelling(spellTyped)}
                  className="px-4 py-2 rounded-lg bg-gradient-to-r from-amber-400 to-rose-500 hover:brightness-110 text-slate-950 text-xs font-extrabold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> 斩杀出剑
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STANDARD 4-CHOICE DECK */}
        {question &&
          question.mode !== 'spell_execute' &&
          question.mode !== 'math_execute' &&
          mode !== 'local_pvp' && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs text-slate-400 px-1">
              <span className="flex items-center gap-1.5">
                <Swords className="w-3.5 h-3.5 text-cyan-400" />
                快捷键：<kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">1-4</kbd>{' '}
                或 <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">A S D F</kbd>
                {p1State.mp >= 100 && (
                  <span className="ml-2 text-amber-300 font-bold">
                    ✨ 真气已满！本题答对自动释放绝学【{p1Profile.character.ultimate.name}】
                  </span>
                )}
              </span>
              <span className="font-medium">
                {p2Ans
                  ? phase === 'resolving'
                    ? p2Ans.isCorrect
                      ? `对手答对 (${(p2Ans.elapsedMs / 1000).toFixed(2)}s)`
                      : '对手招式出错！'
                    : '⚡ 对手已锁定出招，速答！'
                  : '对手凝神思索中...'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 md:gap-3">
              {question.options.map((opt, idx) => {
                const picked = p1Ans?.optionIndex === idx;
                const showResult = phase === 'resolving' || p1Ans !== null;
                const isCorrectOpt = idx === question.correctIndex;

                let btnStyle =
                  'bg-slate-900/90 hover:bg-slate-800/95 border-slate-700/80 hover:border-cyan-400/70 text-slate-100';
                if (p1State.mp >= 100 && !showResult) {
                  btnStyle =
                    'bg-slate-900/90 hover:bg-amber-950/60 border-amber-400/55 hover:border-amber-300 text-amber-50 shadow-[0_0_15px_rgba(251,191,36,0.16)]';
                }
                if (showResult) {
                  if (isCorrectOpt) {
                    btnStyle =
                      'bg-emerald-600/35 border-emerald-400 text-emerald-100 shadow-[0_0_18px_rgba(52,211,153,0.35)]';
                  } else if (picked && !isCorrectOpt) {
                    btnStyle = 'bg-rose-600/35 border-rose-400 text-rose-100';
                  } else {
                    btnStyle = 'bg-slate-900/50 border-slate-800 text-slate-500';
                  }
                }

                return (
                  <button
                    key={idx}
                    disabled={phase !== 'answering' || p1Ans !== null}
                    onClick={() => handleP1Pick(idx)}
                    className={`group relative flex items-center gap-3 px-4 py-3.5 md:py-4 rounded-xl border-2 text-left transition-all duration-150 cursor-pointer disabled:cursor-default ${btnStyle}`}
                  >
                    <span className="w-7 h-7 rounded-lg bg-slate-950/70 border border-white/15 flex items-center justify-center text-xs font-mono font-bold text-cyan-300 shrink-0">
                      {P1_KEYS[idx].toUpperCase()}
                    </span>
                    <span className="text-sm md:text-lg font-bold leading-snug">{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* LOCAL 2P SPLIT ANSWER DECK */}
        {question && mode === 'local_pvp' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-900/85 border border-cyan-500/40 p-3">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-bold text-cyan-300">
                  {p1Profile.displayName}（键位 A / S / D / F）
                </span>
                <span className="text-amber-300 font-semibold">
                  {p1Ans
                    ? phase === 'answering'
                      ? '✓ 已锁定出招！'
                      : p1Ans.isCorrect
                        ? '✓ 命中'
                        : '✗ 落空'
                    : '等待作答...'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {question.options.map((opt, idx) => {
                  const isReveal = phase === 'resolving';
                  const picked = p1Ans?.optionIndex === idx;
                  const isCorrectOpt = idx === question.correctIndex;
                  let cls = 'bg-slate-950/80 hover:bg-cyan-950/60 border-slate-700 text-slate-100';
                  if (picked && !isReveal) cls = 'bg-cyan-500/30 border-cyan-300 text-white';
                  if (isReveal) {
                    if (isCorrectOpt)
                      cls = 'bg-emerald-600/35 border-emerald-400 text-emerald-100';
                    else if (picked) cls = 'bg-rose-600/35 border-rose-400 text-rose-100';
                    else cls = 'bg-slate-950/40 border-slate-800 text-slate-500';
                  }
                  return (
                    <button
                      key={idx}
                      disabled={phase !== 'answering' || p1Ans !== null}
                      onClick={() => handleP1Pick(idx)}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-left text-sm font-bold transition cursor-pointer ${cls}`}
                    >
                      <span className="w-6 h-6 rounded bg-slate-800 text-cyan-300 text-xs font-mono flex items-center justify-center shrink-0">
                        {P1_KEYS[idx].toUpperCase()}
                      </span>
                      <span className="truncate">{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl bg-slate-900/85 border border-rose-500/40 p-3">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-bold text-rose-300">
                  {p2Profile.displayName}（键位 J / K / L / ;）
                </span>
                <span className="text-amber-300 font-semibold">
                  {p2Ans
                    ? phase === 'answering'
                      ? '✓ 已锁定出招！'
                      : p2Ans.isCorrect
                        ? '✓ 命中'
                        : '✗ 落空'
                    : '等待作答...'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {question.options.map((opt, idx) => {
                  const isReveal = phase === 'resolving';
                  const picked = p2Ans?.optionIndex === idx;
                  const isCorrectOpt = idx === question.correctIndex;
                  let cls = 'bg-slate-950/80 hover:bg-rose-950/60 border-slate-700 text-slate-100';
                  if (picked && !isReveal) cls = 'bg-rose-500/30 border-rose-300 text-white';
                  if (isReveal) {
                    if (isCorrectOpt)
                      cls = 'bg-emerald-600/35 border-emerald-400 text-emerald-100';
                    else if (picked) cls = 'bg-rose-600/35 border-rose-400 text-rose-100';
                    else cls = 'bg-slate-950/40 border-slate-800 text-slate-500';
                  }
                  return (
                    <button
                      key={idx}
                      disabled={phase !== 'answering' || p2Ans !== null}
                      onClick={() => handleP2Pick(idx)}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-left text-sm font-bold transition cursor-pointer ${cls}`}
                    >
                      <span className="w-6 h-6 rounded bg-slate-800 text-rose-300 text-xs font-mono flex items-center justify-center shrink-0">
                        {P2_KEYS[idx].toUpperCase()}
                      </span>
                      <span className="truncate">{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
