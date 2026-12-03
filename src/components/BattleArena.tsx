import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { ARENAS, getRealmByIndex } from '../data/realms';
import { HeroAuraDisplay } from './HeroAuraDisplay';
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
import { soundEngine } from '../engines/soundEngine';
import { ArenaVfxEngine } from '../engines/vfxCanvas';
import { loadVocabBook } from '../engines/vocabLoader';
import { useGameStore } from '../store/useGameStore';
import type {
  ArenaId,
  BattleMode,
  BattleQuestion,
  CampaignStageConfig,
  FighterAnimState,
  FloatingTextItem,
  MatchSummary,
  MathGradeId,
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
  onExit: () => void;
  onFinish: (summary: MatchSummary) => void;
}

const CHOICE_ROUND_SECONDS = 10;
const SPELL_ROUND_SECONDS = 16;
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
  onExit,
  onFinish,
}) => {
  const {
    playerName,
    realmIndex,
    selectedUnit,
    questionPreference,
    equippedCharacterId,
    equippedSkins,
    equippedWeaponId,
    equippedPetId,
    p2CharacterId,
    muted,
    toggleMute,
    wrongWords,
    recordWrongWord,
    recordDemonTrialCorrect,
    saveCampaignCheckpoint,
    clearCampaignUnit,
    applyMatchRewards,
  } = useGameStore();

  const { p1Profile, p2Profile } = useMemo(() => {
    const p1SkinId = equippedSkins[equippedCharacterId] ?? 'lin_t1';
    const left = buildPlayerFighter({
      side: 'left',
      displayName: mode === 'local_pvp' ? '1P · ' + playerName : playerName,
      characterId: equippedCharacterId,
      skinId: p1SkinId,
      weaponId: equippedWeaponId,
      petId: equippedPetId,
      realmIndex,
    });

    let right: FighterProfile;
    if (mode === 'local_pvp') {
      const p2SkinId = equippedSkins[p2CharacterId] ?? 'su_t1';
      right = buildPlayerFighter({
        side: 'right',
        displayName: '2P · 道友',
        characterId: p2CharacterId,
        skinId: p2SkinId,
        weaponId: equippedWeaponId,
        petId: equippedPetId,
        realmIndex,
      });
    } else {
      right = buildAiOpponent({
        mode,
        playerRealmIndex: realmIndex,
        playerCharacterId: equippedCharacterId,
      });
    }
    return { p1Profile: left, p2Profile: right };
  }, [
    equippedCharacterId,
    equippedPetId,
    equippedSkins,
    equippedWeaponId,
    mode,
    p2CharacterId,
    playerName,
    realmIndex,
  ]);

  const arena = useMemo(
    () => ARENAS.find((a) => a.id === (mode === 'tribulation' ? 'thunder' : arenaId)) ?? ARENAS[0],
    [arenaId, mode]
  );

  // Lazy-loaded question provider (full GitHub K-12 JSON)
  const providerRef = useRef<SubjectQuestionProvider | null>(null);
  const [vocabReady, setVocabReady] = useState(false);
  const [loadedWordCount, setLoadedWordCount] = useState(0);
  const usedWordIdsRef = useRef<Set<string>>(new Set());

  // English Unit Campaign ordered word state (1 unit = 1 stage, 100% accuracy to clear, resume on fail!)
  const campaignWordsRef = useRef<VocabWord[]>([]);
  const campaignFullPoolRef = useRef<VocabWord[]>([]);
  const campaignIndexRef = useRef<number>(campaignConfig?.startIndex ?? 0);
  const [campaignProgress, setCampaignProgress] = useState<{ current: number; total: number } | null>(
    null
  );
  const campaignFailRef = useRef<{
    resumeIndex: number;
    failedWord: string;
    failedMeaning: string;
    totalWords: number;
  } | null>(null);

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
  const [roundDurationMs, setRoundDurationMs] = useState(CHOICE_ROUND_SECONDS * 1000);
  const [timeLeftMs, setTimeLeftMs] = useState(CHOICE_ROUND_SECONDS * 1000);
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

  const statsRef = useRef({
    p1Correct: 0,
    p1Wrong: 0,
    p1MaxCombo: 0,
    p1FastestMs: null as number | null,
    wrongWordsThisMatch: [] as VocabWord[],
    wrongReviewsThisMatch: [] as WrongQuestionReview[],
  });

  // Canvas VFX setup
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const vfxRef = useRef<ArenaVfxEngine | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const engine = new ArenaVfxEngine(canvas, arena.particleColor, arena.particleShape);
    if (mode === 'tribulation') {
      const stormLvl = Math.min(9, p1Profile.realm.majorIndex + 1);
      engine.setTribulationStorm(stormLvl, (lvl) => soundEngine.playThunder(lvl));
    }
    engine.start();
    vfxRef.current = engine;

    return () => {
      window.removeEventListener('resize', resize);
      engine.stop();
      vfxRef.current = null;
    };
  }, [arena, mode, p1Profile.realm.majorIndex]);

  useEffect(() => {
    return () => {
      if (aiTimeoutRef.current) window.clearTimeout(aiTimeoutRef.current);
      stageTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  // Load vocab JSON or initialize Primary Math provider on mount
  useEffect(() => {
    let cancelled = false;
    async function initQuestionSource() {
      if (subjectId === 'math' && bookId !== 'wrong_words') {
        providerRef.current = createPrimaryMathQuestionProvider(mathGradeId);
        setLoadedWordCount(0);
        setVocabReady(true);
        return;
      }
      if (campaignConfig && mode === 'ai' && subjectId === 'english') {
        const fullBook = await loadVocabBook(campaignConfig.bookId, 0);
        if (cancelled) return;
        let unitWords = fullBook.filter((w) => w.unit === campaignConfig.unit);
        if (unitWords.length === 0) {
          const sIdx = (campaignConfig.unit - 1) * 50;
          unitWords = fullBook.slice(sIdx, sIdx + 50);
          if (unitWords.length === 0) unitWords = fullBook;
        }
        const safeStart = Math.min(
          Math.max(0, campaignConfig.startIndex),
          Math.max(0, unitWords.length - 1)
        );
        campaignWordsRef.current = unitWords;
        campaignFullPoolRef.current = fullBook;
        campaignIndexRef.current = safeStart;
        setCampaignProgress({ current: safeStart, total: unitWords.length });

        // Scale Stage Guardian HP precisely to total words in this unit (20 HP per word!)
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
      let pool: VocabWord[];
      if (bookId === 'wrong_words') {
        // Filter out math records when doing English vocab demon trial (or keep English ones)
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
  }, [bookId, campaignConfig, mathGradeId, mode, selectedUnit, subjectId, wrongWords]);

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
      let shouldSpell = false;
      if (mode !== 'local_pvp') {
        if (questionPreference === 'pure_spell') {
          shouldSpell = true;
        } else if (questionPreference === 'execute_spell') {
          const oppLowHp = p2Ref.current.hp / p2Ref.current.maxHp <= 0.35;
          const ultReady = p1Ref.current.mp >= 100;
          const periodicTrial = nextRoundNumber > 1 && nextRoundNumber % 4 === 0;
          shouldSpell = oppLowHp || ultReady || periodicTrial;
        }
      }

      const isMathSubject = provider.subjectId === 'math';
      const executeMode = isMathSubject ? 'math_execute' : 'spell_execute';
      let q: BattleQuestion;
      if (campaignConfig && campaignWordsRef.current.length > 0) {
        const idx = Math.min(campaignIndexRef.current, campaignWordsRef.current.length - 1);
        const targetWord = campaignWordsRef.current[idx];
        setCampaignProgress({ current: idx, total: campaignWordsRef.current.length });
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
      const isExecute = q.mode === 'spell_execute' || q.mode === 'math_execute';
      const durMs = (isExecute ? SPELL_ROUND_SECONDS : CHOICE_ROUND_SECONDS) * 1000;

      setRoundNum(nextRoundNumber);
      setQuestion(q);
      setPhase('answering');
      setRoundDurationMs(durMs);
      setTimeLeftMs(durMs);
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
    [campaignConfig, mode, p2Profile, questionPreference]
  );

  // Kick off round 1 as soon as vocab finishes loading
  const startedRef = useRef(false);
  useEffect(() => {
    if (vocabReady && !startedRef.current) {
      startedRef.current = true;
      startNextRound(1);
    }
  }, [startNextRound, vocabReady]);

  const executeRoundResolution = useCallback(
    (q: BattleQuestion, ans1: PlayerAnswer, ans2: PlayerAnswer) => {
      if (resolvedRoundRef.current) return;
      resolvedRoundRef.current = true;
      if (aiTimeoutRef.current) window.clearTimeout(aiTimeoutRef.current);
      setPhase('resolving');

      let campaignTargetBossHp: number | null = null;
      let campaignInstantFail = false;

      if (ans1.isCorrect) {
        statsRef.current.p1Correct += 1;
        if (statsRef.current.p1FastestMs === null || ans1.elapsedMs < statsRef.current.p1FastestMs) {
          statsRef.current.p1FastestMs = ans1.elapsedMs;
        }
        if (campaignConfig && campaignWordsRef.current.length > 0) {
          const nextIdx = campaignIndexRef.current + 1;
          campaignIndexRef.current = nextIdx;
          const totalW = campaignWordsRef.current.length;
          campaignTargetBossHp = Math.max(0, (totalW - nextIdx) * 20);
        }
        if (mode === 'demon_trial') {
          const exorcised = recordDemonTrialCorrect(q.sourceWord.id);
          if (exorcised) {
            setExorcisedNotice(`已斩除心魔：「${q.sourceWord.word}」移出错词剑冢！`);
            const et = window.setTimeout(() => setExorcisedNotice(null), 2200);
            stageTimeoutsRef.current.push(et);
          }
        }
      } else {
        statsRef.current.p1Wrong += 1;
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
        if (campaignConfig && campaignWordsRef.current.length > 0) {
          const curIdx = campaignIndexRef.current;
          const totalW = campaignWordsRef.current.length;
          const cp = {
            resumeIndex: curIdx,
            failedWord: q.sourceWord.word,
            failedMeaning: q.sourceWord.meaning,
            totalWords: totalW,
          };
          campaignFailRef.current = cp;
          saveCampaignCheckpoint(campaignConfig.bookId, campaignConfig.unit, cp);
          campaignInstantFail = true;
        }
        if (mode === 'tribulation') {
          vfxRef.current?.triggerTribulationStrike(0.24);
          triggerShake();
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
          ? '答错失手 · 护体剑气破灭！已记录断点至本题，下次从此题继续！'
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
        if (campaignConfig && campaignWordsRef.current.length > 0) {
          const totalW = campaignWordsRef.current.length;
          if (isWin) {
            const nextUnlocked = clearCampaignUnit(
              campaignConfig.bookId,
              campaignConfig.unit,
              campaignConfig.maxUnits
            );
            campaignInfo = {
              bookId: campaignConfig.bookId,
              unit: campaignConfig.unit,
              maxUnits: campaignConfig.maxUnits,
              totalWords: totalW,
              cleared: true,
              nextUnitUnlocked:
                campaignConfig.unit < campaignConfig.maxUnits ? nextUnlocked : undefined,
            };
          } else {
            const cp = campaignFailRef.current ?? {
              resumeIndex: campaignIndexRef.current,
              failedWord: q.sourceWord.word,
              failedMeaning: q.sourceWord.meaning,
              totalWords: totalW,
            };
            campaignInfo = {
              bookId: campaignConfig.bookId,
              unit: campaignConfig.unit,
              maxUnits: campaignConfig.maxUnits,
              totalWords: totalW,
              cleared: false,
              resumeIndex: cp.resumeIndex,
              failedWord: cp.failedWord,
              failedMeaning: cp.failedMeaning,
            };
          }
        }

        const beforeRealm = getRealmByIndex(useGameStore.getState().realmIndex);
        const baseExp =
          mode === 'local_pvp'
            ? 35
            : isWin
              ? mode === 'tribulation'
                ? 110 + statsRef.current.p1Correct * 8
                : campaignConfig
                  ? 95 + statsRef.current.p1Correct * 5
                  : 65 + statsRef.current.p1Correct * 6
              : 25 + statsRef.current.p1Correct * 3;
        const baseStones =
          mode === 'local_pvp'
            ? 30
            : isWin
              ? mode === 'tribulation'
                ? 90 + statsRef.current.p1MaxCombo * 6
                : campaignConfig
                  ? 80 + statsRef.current.p1MaxCombo * 4
                  : 55 + statsRef.current.p1MaxCombo * 5
              : 20;
        const rewardRes =
          mode === 'local_pvp'
            ? { brokeThroughTo: undefined }
            : applyMatchRewards({
                won: isWin,
                expGained: baseExp,
                stonesGained: baseStones,
                maxCombo: statsRef.current.p1MaxCombo,
                isTribulation: mode === 'tribulation',
              });

        const afterRealm = getRealmByIndex(useGameStore.getState().realmIndex);
        const breakthroughInfo =
          mode === 'tribulation' && isWin
            ? {
                oldRealmName: beforeRealm.fullName,
                newRealmName: afterRealm.fullName,
                oldRealmGradient: beforeRealm.badgeGradient,
                newRealmGradient: afterRealm.badgeGradient,
                oldMaxHp: Math.round(beforeRealm.maxHp * p1Profile.character.hpBonus),
                newMaxHp: Math.round(afterRealm.maxHp * p1Profile.character.hpBonus),
                oldAttack: Math.round(beforeRealm.baseAttack * p1Profile.character.atkBonus),
                newAttack: Math.round(afterRealm.baseAttack * p1Profile.character.atkBonus),
                bonusStones: rewardRes.brokeThroughTo ? baseStones + 120 : baseStones,
                expGained: baseExp,
                unlockNote: afterRealm.unlockNote,
              }
            : undefined;

        const endT = window.setTimeout(() => {
          onFinish({
            mode,
            winner,
            totalRounds: roundNum,
            p1Correct: statsRef.current.p1Correct,
            p1Wrong: statsRef.current.p1Wrong,
            p1MaxCombo: statsRef.current.p1MaxCombo,
            p1FastestMs: statsRef.current.p1FastestMs,
            expGained: baseExp,
            stonesGained: rewardRes.brokeThroughTo ? baseStones + 120 : baseStones,
            brokeThroughTo: rewardRes.brokeThroughTo,
            breakthroughInfo,
            wrongWordsThisMatch: statsRef.current.wrongWordsThisMatch,
            wrongReviewsThisMatch: statsRef.current.wrongReviewsThisMatch,
            opponentName: p2Profile.displayName,
            opponentRealm: p2Profile.realm.fullName,
            campaignInfo,
          });
        }, 1250);
        stageTimeoutsRef.current.push(endT);
      };

      if (resolution.actions.length === 0) {
        soundEngine.playWrong();
        if (campaignInstantFail) {
          triggerShake();
          curP1 = { ...curP1, hp: 0, shield: 0 };
          setP1State(curP1);
          setP2State(curP2);
          pushFloatingText('left', '闯关失手', 'miss', '已存错题断点');
          if (q.speakText) soundEngine.speakWord(q.speakText);
          finishMatch('p2');
          return;
        }
        pushFloatingText('left', '招式落空', 'miss');
        pushFloatingText('right', '招式落空', 'miss');
        setP1State(curP1);
        setP2State(curP2);
        if (q.speakText) soundEngine.speakWord(q.speakText);

        const nextT = window.setTimeout(() => {
          startNextRound(roundNum + 1);
        }, 1650);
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

        const strikeDelay = action.isUltimate || action.isSpellExecute ? 460 : 120;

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
          const ct = window.setTimeout(() => setCutIn(null), 1150);
          stageTimeoutsRef.current.push(ct);
        }

        const t1 = window.setTimeout(() => {
          if (isLeftAtk) setP1Anim(action.isUltimate || action.isSpellExecute ? 'ult' : 'attack');
          else setP2Anim(action.isUltimate ? 'ult' : 'attack');

          if (!action.isUltimate && !action.isSpellExecute) {
            soundEngine.playSlash(action.isCrit);
          }

          vfxRef.current?.triggerAttack(
            action.attacker,
            atkProfile.skin.palette,
            action.isCrit || Boolean(action.isSpellExecute),
            action.isUltimate || Boolean(action.isSpellExecute),
            atkProfile.skin.vfxTier,
            atkProfile.weapon?.effectType ?? 'sword_beam'
          );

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
                : campaignConfig
                  ? Math.max(1, dmgRes.nextHp)
                  : dmgRes.nextHp;
              curP1 = {
                ...curP1,
                hp: nextP1Hp,
                shield: campaignInstantFail ? 0 : dmgRes.nextShield,
              };
              curP2 = {
                ...curP2,
                hp: Math.min(curP2.maxHp, curP2.hp + totalHeal),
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

            // Trigger Spirit Pet visual assist!
            if (action.petAssist) {
              const pa = action.petAssist;
              if (isLeftAtk) {
                setP1PetDash(true);
                stageTimeoutsRef.current.push(window.setTimeout(() => setP1PetDash(false), 580));
              } else {
                setP2PetDash(true);
                stageTimeoutsRef.current.push(window.setTimeout(() => setP2PetDash(false), 580));
              }
              vfxRef.current?.triggerPetAssist(action.attacker, pa.pet);
              if (pa.damage > 0) {
                stageTimeoutsRef.current.push(
                  window.setTimeout(() => {
                    pushFloatingText(
                      action.defender,
                      `-${pa.damage}`,
                      'pet',
                      `🐾 ${pa.pet.name}·${pa.pet.skillName}`
                    );
                  }, 170)
                );
              }
              if (pa.heal > 0) {
                pushFloatingText(action.attacker, `+${pa.heal}`, 'heal', `🐾 ${pa.pet.name}回春`);
              }
              if (pa.shield > 0) {
                pushFloatingText(action.attacker, `护盾 +${pa.shield}`, 'shield', `🐾 ${pa.pet.name}护体`);
              }
            }

            if (action.healAmount > 0) {
              vfxRef.current?.spawnHealAura(action.attacker, '#34d399');
              pushFloatingText(action.attacker, `+${action.healAmount}`, 'heal', '绝学回春');
            }
            if (action.shieldGained > 0) {
              vfxRef.current?.spawnHealAura(action.attacker, '#a78bfa');
              pushFloatingText(action.attacker, `护盾 +${action.shieldGained}`, 'shield', '绝学护体');
            }

            const tRecover = window.setTimeout(() => {
              setP1Anim('idle');
              setP2Anim('idle');
              onDone();
            }, 560);
            stageTimeoutsRef.current.push(tRecover);
          }, 260);
          stageTimeoutsRef.current.push(tHit);
        }, strikeDelay);
        stageTimeoutsRef.current.push(t1);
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
            const nextT = window.setTimeout(() => startNextRound(roundNum + 1), 650);
            stageTimeoutsRef.current.push(nextT);
          });
        } else {
          const nextT = window.setTimeout(() => startNextRound(roundNum + 1), 650);
          stageTimeoutsRef.current.push(nextT);
        }
      });
    },
    [
      applyMatchRewards,
      campaignConfig,
      clearCampaignUnit,
      mode,
      onFinish,
      p1Profile,
      p2Profile,
      pushFloatingText,
      recordDemonTrialCorrect,
      recordWrongWord,
      roundNum,
      saveCampaignCheckpoint,
      startNextRound,
      triggerShake,
    ]
  );

  // Trigger resolution as soon as BOTH answers are locked in
  useEffect(() => {
    if (phase !== 'answering' || !question) return;
    if (p1Ans && p2Ans) {
      executeRoundResolution(question, p1Ans, p2Ans);
    }
  }, [executeRoundResolution, p1Ans, p2Ans, phase, question]);

  // Countdown timer
  useEffect(() => {
    if (phase !== 'answering' || !question) return;
    const interval = window.setInterval(() => {
      const elapsed = Date.now() - roundStartRef.current;
      const remain = Math.max(0, roundDurationMs - elapsed);
      setTimeLeftMs(remain);
      if (remain <= 0) {
        window.clearInterval(interval);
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
      }
    }, 50);
    return () => window.clearInterval(interval);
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

  const timerRatio = timeLeftMs / roundDurationMs;
  const p1HpPct = Math.max(0, Math.min(100, (p1State.hp / p1State.maxHp) * 100));
  const p2HpPct = Math.max(0, Math.min(100, (p2State.hp / p2State.maxHp) * 100));

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#060913] text-slate-100 select-none overflow-hidden">
      {/* ===== TOP HUD BAR ===== */}
      <header className="relative z-30 w-full px-3 md:px-6 pt-3 pb-2 bg-gradient-to-b from-slate-950/95 via-slate-950/80 to-transparent">
        <div className="max-w-6xl mx-auto grid grid-cols-[1fr_auto_1fr] items-center gap-3 md:gap-5">
          {/* LEFT FIGHTER HUD */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`px-2 py-0.5 text-[11px] font-bold rounded-md bg-gradient-to-r ${p1Profile.realm.badgeGradient} text-slate-950 shrink-0 shadow`}
                >
                  {p1Profile.realm.fullName}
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
                {campaignConfig && campaignProgress
                  ? `第 ${campaignConfig.unit} 关 · ${campaignProgress.current + 1}/${campaignProgress.total} 题`
                  : `第 ${roundNum} 回合`}
              </div>
              <button
                onClick={onExit}
                title="退出战斗"
                className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-rose-900/70 text-slate-300 hover:text-rose-200 border border-slate-700/70 transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
            <div
              className={`text-2xl font-mono font-black tracking-tight ${
                timeLeftMs <= 3000 && phase === 'answering'
                  ? 'text-rose-400 animate-pulse'
                  : 'text-cyan-200'
              }`}
            >
              {(timeLeftMs / 1000).toFixed(1)}s
            </div>
            <div className="w-24 h-1.5 rounded-full bg-slate-800 overflow-hidden mt-0.5">
              <div
                className={`h-full transition-all duration-75 ${
                  timerRatio < 0.3 ? 'bg-rose-500' : 'bg-gradient-to-r from-cyan-400 to-amber-300'
                }`}
                style={{ width: `${timerRatio * 100}%` }}
              />
            </div>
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
                  {p2Profile.displayName}
                </span>
                <span
                  className={`px-2 py-0.5 text-[11px] font-bold rounded-md bg-gradient-to-r ${p2Profile.realm.badgeGradient} text-slate-950 shrink-0 shadow`}
                >
                  {p2Profile.realm.fullName}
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
          className="absolute inset-0 w-full h-full object-cover object-center brightness-[0.82]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/15 to-slate-950/55" />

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
            <span>
              第 {p1Profile.realm.majorIndex + 1} 重天劫 ·{' '}
              {[
                '青雷劫',
                '紫霄雷劫',
                '金丹天雷劫',
                '元婴赤霄劫',
                '化神九霄劫',
                '炼虚天罚劫',
                '合体神雷劫',
                '大乘灭世劫',
                '混沌飞升神劫',
              ][p1Profile.realm.majorIndex] ?? '九霄雷劫'}
            </span>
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
              side="left"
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
                <span className="text-amber-300 hidden sm:inline">⚔ {p1Profile.weapon.name}</span>
              )}
            </div>
          </div>

          <div className="relative flex flex-col items-center">
            <HeroAuraDisplay
              skin={p2Profile.skin}
              weapon={p2Profile.weapon}
              showWeapon={Boolean(p2Profile.weapon)}
              side="right"
              animState={p2Anim}
              sizeClass="h-44 sm:h-56 md:h-68"
              shieldActive={p2State.shield > 0}
              pet={p2Profile.pet}
              petDashing={p2PetDash}
              showPet={Boolean(p2Profile.pet)}
            />
            <div className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/75 border border-white/15 text-[11px] font-serif-sc text-rose-200 flex items-center gap-1.5">
              <span>{p2Profile.skin.rarity}·{p2Profile.skin.name}</span>
              {p2Profile.weapon && (
                <span className="text-amber-300 hidden sm:inline">⚔ {p2Profile.weapon.name}</span>
              )}
            </div>
          </div>
        </div>

        <canvas
          ref={canvasRef}
          className="absolute inset-0 z-20 w-full h-full pointer-events-none"
        />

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
