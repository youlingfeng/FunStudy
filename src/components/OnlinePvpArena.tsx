import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { io, type Socket } from 'socket.io-client';
import {
  BookOpen,
  Check,
  Copy,
  Flame,
  Loader2,
  LogOut,
  Radio,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { getCharacterById } from '../data/characters';
import { getPetById } from '../data/pets';
import { ARENAS } from '../data/realms';
import { pickRandomArenaId } from '../data/stageProgress';
import { getSkinById } from '../data/skins';
import { getArtifactById, getSpiritWeaponById, getWeaponById } from '../data/weapons';
import { BattleVfxCanvas, type BattleVfxHandle } from './BattleVfxCanvas';
import { HeroAuraDisplay } from './HeroAuraDisplay';
import { RoundTimerDisplay } from './RoundTimerDisplay';
import { ALL_CORE_BOOK_IDS, isK12BookId } from '../data/vocab';
import { soundEngine } from '../engines/soundEngine';
import { useGameStore } from '../store/useGameStore';
import type {
  ArenaId,
  FighterAnimState,
  FloatingTextItem,
  MatchSummary,
  MathGradeId,
  SubjectId,
  VocabBookId,
  VocabWord,
  WrongQuestionReview,
} from '../types/game';

type CoreBookId = Exclude<VocabBookId, 'wrong_words'>;
type UnitScope = 'cumulative' | 'single' | 'all';
type OnlineQuestionCount = 10 | 15 | 20 | 30;

const ONLINE_QUESTION_COUNTS: OnlineQuestionCount[] = [10, 15, 20, 30];

const BOOK_UNIT_META: Record<CoreBookId, { label: string; short: string; units: number }> = {
  primary: { label: '小学英语', short: '小学', units: 35 },
  middle: { label: '初中英语', short: '初中', units: 63 },
  high: { label: '高中英语', short: '高中', units: 130 },
  cet4: { label: '四级英语', short: '四级', units: 53 },
  cet6: { label: '六级英语', short: '六级', units: 59 },
  kaoyan: { label: '考研英语', short: '考研', units: 96 },
  ielts: { label: '雅思英语', short: '雅思', units: 72 },
  toefl: { label: '托福英语', short: '托福', units: 86 },
};

const MATH_GRADE_META: Record<MathGradeId, { label: string; desc: string }> = {
  math_low: { label: '数学低段', desc: '1-2年级' },
  math_mid: { label: '数学中段', desc: '3-4年级' },
  math_high: { label: '数学高段', desc: '5-6年级' },
};

interface OnlineRoomPlayer {
  socketId: string;
  displayName: string;
  characterId: string;
  skinId: string;
  weaponId?: string;
  artifactId?: string;
  petId?: string;
  realmIndex: number;
  hp: number;
  maxHp: number;
  mp: number;
  shield: number;
  combo: number;
}

interface SerializedRoom {
  roomCode: string;
  subjectId?: SubjectId;
  bookId: CoreBookId;
  mathGradeId?: MathGradeId;
  unitScope?: UnitScope;
  maxUnit?: number;
  questionCount?: number;
  ruleLabel?: string;
  arenaId: ArenaId;
  status: 'waiting' | 'playing' | 'ended';
  roundNum: number;
  p1: OnlineRoomPlayer | null;
  p2: OnlineRoomPlayer | null;
}

interface OnlineQuestionPayload {
  id: string;
  mode: 'en_to_zh' | 'zh_to_en' | 'math_choice';
  prompt: string;
  subPrompt?: string;
  speakText?: string;
  options: string[];
}

interface OnlineStrikeAction {
  attacker: 'p1' | 'p2';
  defender: 'p1' | 'p2';
  damage: number;
  isCrit: boolean;
  isUltimate: boolean;
  isCounter: boolean;
  healAmount: number;
  shieldGained: number;
  skillName: string;
  ultSubtitle?: string;
}

interface OnlinePvpArenaProps {
  initialRoomCode?: string;
  initialSubject?: SubjectId;
  onExit: () => void;
  onFinish: (summary: MatchSummary) => void;
}

const P1_KEYS = ['a', 's', 'd', 'f'];
const P1_NUM_KEYS = ['1', '2', '3', '4'];

export const OnlinePvpArena: React.FC<OnlinePvpArenaProps> = ({
  initialRoomCode = '',
  initialSubject = 'english',
  onExit,
  onFinish,
}) => {
  const {
    playerName,
    realmIndex,
    selectedBook,
    selectedMathGrade,
    selectedArena,
    englishCampaign,
    retreatProgress,
    equippedCharacterId,
    equippedSkins,
    equippedWeaponId,
    equippedArtifactId,
    equippedPetId,
    muted,
    toggleMute,
    recordWrongWord,
    applyMatchRewards,
  } = useGameStore(
    useShallow((s) => ({
      playerName: s.playerName,
      realmIndex: s.realmIndex,
      selectedBook: s.selectedBook,
      selectedMathGrade: s.selectedMathGrade,
      selectedArena: s.selectedArena,
      englishCampaign: s.englishCampaign,
      retreatProgress: s.retreatProgress,
      equippedCharacterId: s.equippedCharacterId,
      equippedSkins: s.equippedSkins,
      equippedWeaponId: s.equippedWeaponId,
      equippedArtifactId: s.equippedArtifactId,
      equippedPetId: s.equippedPetId,
      muted: s.muted,
      toggleMute: s.toggleMute,
      recordWrongWord: s.recordWrongWord,
      applyMatchRewards: s.applyMatchRewards,
    }))
  );

  // Sequential progressive Online PK Rule Selector: 1. Subject -> 2. Level -> 3. Unit (English) -> 4. Question Count
  const [ruleSubject, setRuleSubject] = useState<SubjectId | null>(initialSubject);
  const [ruleBook, setRuleBook] = useState<CoreBookId | null>(null);
  const [ruleMathGrade, setRuleMathGrade] = useState<MathGradeId | null>(null);
  const [ruleUnitScope, setRuleUnitScope] = useState<UnitScope | null>(null);
  const [ruleMaxUnit, setRuleMaxUnit] = useState<number>(() => {
    const maxU = BOOK_UNIT_META[selectedBook]?.units ?? 14;
    const unlocked = englishCampaign[selectedBook]?.unlockedUnit ?? 1;
    return Math.max(1, Math.min(maxU, unlocked));
  });
  const [ruleQuestionCount, setRuleQuestionCount] = useState<OnlineQuestionCount | null>(null);
  const [queuedRuleLabel, setQueuedRuleLabel] = useState<string>('');

  const handleSelectRuleSubject = (subj: SubjectId) => {
    setRuleSubject(subj);
    setRuleBook(null);
    setRuleMathGrade(null);
    setRuleUnitScope(null);
    setRuleQuestionCount(null);
    soundEngine.playClick();
  };

  const handleSelectRuleBook = (nextBook: CoreBookId) => {
    setRuleBook(nextBook);
    const maxU = BOOK_UNIT_META[nextBook].units;
    const unlocked = isK12BookId(nextBook)
      ? (englishCampaign[nextBook]?.unlockedUnit ?? 1)
      : (retreatProgress?.[nextBook]?.full?.unlockedUnit ?? 1);
    setRuleMaxUnit(Math.max(1, Math.min(maxU, unlocked)));
    setRuleUnitScope(null);
    setRuleQuestionCount(null);
    soundEngine.playClick();
  };

  const handleSelectRuleMathGrade = (gId: MathGradeId) => {
    setRuleMathGrade(gId);
    setRuleQuestionCount(null);
    soundEngine.playClick();
  };

  const handleChangeRuleUnit = (nextUnit: number) => {
    const maxU = BOOK_UNIT_META[ruleBook ?? selectedBook].units;
    setRuleMaxUnit(Math.max(1, Math.min(maxU, nextUnit)));
    if (!ruleUnitScope || ruleUnitScope === 'all') {
      setRuleUnitScope('cumulative');
    }
    soundEngine.playClick();
  };

  const maxUnitsForRuleBook = BOOK_UNIT_META[ruleBook ?? selectedBook].units;

  const isLevelSelected =
    ruleSubject === 'english' ? ruleBook !== null : ruleSubject === 'math' ? ruleMathGrade !== null : false;
  const isUnitSelected = ruleSubject === 'math' ? isLevelSelected : isLevelSelected && ruleUnitScope !== null;
  const isRuleComplete = Boolean(ruleSubject && isLevelSelected && isUnitSelected && ruleQuestionCount !== null);

  const currentRulePreview = useMemo(() => {
    if (!ruleSubject) return '请先按顺序选择：学科 → 级别 → 单元 → 题量';
    if (ruleSubject === 'math') {
      if (!ruleMathGrade) return '小学数学 · 请选择年级段';
      if (!ruleQuestionCount) return `${MATH_GRADE_META[ruleMathGrade].label} · 请选择题量`;
      return `${MATH_GRADE_META[ruleMathGrade].label} · ${ruleQuestionCount}题 · ${ruleQuestionCount * 20}血`;
    }
    if (!ruleBook) return '英语词汇 · 请选择学段级别';
    const bookName = BOOK_UNIT_META[ruleBook].label;
    if (!ruleUnitScope) return `${bookName} · 请选择单元范围`;
    let scopeText = '全卷随机';
    if (ruleUnitScope === 'single') {
      scopeText = `仅第${ruleMaxUnit}单元`;
    } else if (ruleUnitScope === 'cumulative' && ruleMaxUnit < maxUnitsForRuleBook) {
      scopeText = ruleMaxUnit === 1 ? '第1单元' : `1~${ruleMaxUnit}单元`;
    }
    if (!ruleQuestionCount) return `${bookName} · ${scopeText} · 请选择题量`;
    return `${bookName} · ${scopeText} · ${ruleQuestionCount}题 · ${ruleQuestionCount * 20}血`;
  }, [maxUnitsForRuleBook, ruleBook, ruleMathGrade, ruleMaxUnit, ruleQuestionCount, ruleSubject, ruleUnitScope]);

  const socketRef = useRef<Socket | null>(null);
  const battleVfxRef = useRef<BattleVfxHandle | null>(null);
  const [connected, setConnected] = useState(false);
  const [lobbyState, setLobbyState] = useState<'menu' | 'waiting_room' | 'queuing' | 'playing'>(
    'menu'
  );
  const [roomCode, setRoomCode] = useState(initialRoomCode.toUpperCase());
  const [joinInput, setJoinInput] = useState(
    initialRoomCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6)
  );
  const joinComposingRef = useRef(false);
  const [mySeat, setMySeat] = useState<'p1' | 'p2'>('p1');
  const [room, setRoom] = useState<SerializedRoom | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Live Battle state
  const [roundNum, setRoundNum] = useState(1);
  const [question, setQuestion] = useState<OnlineQuestionPayload | null>(null);
  const [phase, setPhase] = useState<'answering' | 'resolving' | 'ended'>('answering');
  const [roundDurationMs, setRoundDurationMs] = useState(10000);
  const [myPickedIdx, setMyPickedIdx] = useState<number | null>(null);
  const [oppLocked, setOppLocked] = useState(false);
  const [correctIndex, setCorrectIndex] = useState<number | null>(null);
  const [revealWord, setRevealWord] = useState<VocabWord | null>(null);
  const [bannerText, setBannerText] = useState('匹配成功，准备拔剑！');

  // Visuals
  const [leftAnim, setLeftAnim] = useState<FighterAnimState>('idle');
  const [rightAnim, setRightAnim] = useState<FighterAnimState>('idle');
  const [shaking, setShaking] = useState(false);
  const [floatingTexts, setFloatingTexts] = useState<FloatingTextItem[]>([]);
  const [cutIn, setCutIn] = useState<{
    skillName: string;
    subtitle: string;
    heroImage: string;
    color: string;
  } | null>(null);

  const roundStartRef = useRef<number>(Date.now());
  const mySeatRef = useRef<'p1' | 'p2'>('p1');
  mySeatRef.current = mySeat;
  const roomRef = useRef<SerializedRoom | null>(null);
  roomRef.current = room;
  const questionRef = useRef<OnlineQuestionPayload | null>(null);
  questionRef.current = question;
  const myPickedIdxRef = useRef<number | null>(null);
  myPickedIdxRef.current = myPickedIdx;
  const wrongReviewsRef = useRef<WrongQuestionReview[]>([]);

  // Canvas VFX

  const arena = useMemo(
    () => ARENAS.find((a) => a.id === (room?.arenaId ?? selectedArena)) ?? ARENAS[0],
    [room?.arenaId, selectedArena]
  );

  const myPlayerPayload = useCallback(
    () => ({
      displayName: playerName,
      characterId: equippedCharacterId,
      skinId: equippedSkins[equippedCharacterId] ?? 'lin_t1',
      weaponId: equippedWeaponId,
      artifactId: equippedArtifactId,
      petId: equippedPetId,
      realmIndex,
    }),
    [
      equippedArtifactId,
      equippedCharacterId,
      equippedPetId,
      equippedSkins,
      equippedWeaponId,
      playerName,
      realmIndex,
    ]
  );

  const pushFloatingText = useCallback(
    (side: 'left' | 'right', text: string, tone: FloatingTextItem['tone'], subText?: string) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setFloatingTexts((prev) => [...prev, { id, side, text, subText, tone }]);
      window.setTimeout(() => {
        setFloatingTexts((prev) => prev.filter((item) => item.id !== id));
      }, 1150);
    },
    []
  );

  const triggerShake = useCallback(() => {
    setShaking(false);
    requestAnimationFrame(() => setShaking(true));
    window.setTimeout(() => setShaking(false), 400);
  }, []);

  // Connect Socket.IO
  useEffect(() => {
    const socket = io(window.location.origin, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      setErrorMsg(null);
    });
    socket.on('disconnect', () => {
      setConnected(false);
    });
    socket.on('connect_error', () => {
      setConnected(false);
      setErrorMsg('无法连接联机服务器，请先运行 npm run server 启动后台服务');
    });

    socket.on('room:ready', ({ room: nextRoom }: { room: SerializedRoom }) => {
      setRoom(nextRoom);
      setLobbyState('playing');
      setBannerText(
        nextRoom.ruleLabel
          ? `双方就位 · 本场 ${nextRoom.ruleLabel}，准备拔剑！`
          : '双方道友就位，准备交锋！'
      );
      soundEngine.playSlash(true);
    });

    socket.on(
      'match:found',
      ({ roomCode: code, seat, room: nextRoom }: { roomCode: string; seat: 'p1' | 'p2'; room: SerializedRoom }) => {
        setRoomCode(code);
        setMySeat(seat);
        setRoom(nextRoom);
        setLobbyState('playing');
        setBannerText(
          nextRoom.ruleLabel
            ? `匹配成功！本场 ${nextRoom.ruleLabel}，准备拔剑！`
            : '天梯匹配成功，即刻开战！'
        );
        soundEngine.playSlash(true);
      }
    );

    socket.on(
      'room:question',
      ({
        roundNum: rn,
        durationMs,
        question: q,
        room: nextRoom,
      }: {
        roundNum: number;
        durationMs: number;
        question: OnlineQuestionPayload;
        room: SerializedRoom;
      }) => {
        setRoom(nextRoom);
        setRoundNum(rn);
        setQuestion(q);
        setPhase('answering');
        setMyPickedIdx(null);
        setOppLocked(false);
        setCorrectIndex(null);
        setRevealWord(null);
        setRoundDurationMs(durationMs || 10000);
        roundStartRef.current = Date.now();
        setBannerText('在线真人同题抢攻 · 答对即刻出招！');
        if (q.speakText && q.mode === 'en_to_zh') {
          soundEngine.speakWord(q.speakText);
        }
      }
    );

    socket.on('room:opponent_locked', () => {
      setOppLocked(true);
    });

    socket.on(
      'room:round_result',
      ({
        correctIndex: ci,
        sourceWord,
        p1Answer,
        p2Answer,
        actions,
        bannerText: bt,
        room: nextRoom,
      }: {
        correctIndex: number;
        sourceWord: VocabWord;
        p1Answer: { isCorrect: boolean; interrupted?: boolean };
        p2Answer: { isCorrect: boolean; interrupted?: boolean };
        actions: OnlineStrikeAction[];
        bannerText: string;
        room: SerializedRoom;
      }) => {
        setPhase('resolving');
        setCorrectIndex(ci);
        setRevealWord(sourceWord);
        setBannerText(bt);

        const seat = mySeatRef.current;
        const myAns = seat === 'p1' ? p1Answer : p2Answer;
        if (!myAns.isCorrect && !myAns.interrupted) {
          const curQ = questionRef.current;
          const picked = myPickedIdxRef.current;
          const isTimeout = picked === null;
          const userAnsText =
            !isTimeout && curQ ? (curQ.options[picked] ?? '超时未作答') : '超时未作答';
          const correctAnsText = curQ ? (curQ.options[ci] ?? sourceWord.meaning) : sourceWord.meaning;
          wrongReviewsRef.current.push({
            id: `online_${wrongReviewsRef.current.length + 1}_${sourceWord.id}`,
            word: sourceWord,
            prompt: curQ?.prompt ?? sourceWord.word,
            subPrompt: curQ?.subPrompt ?? sourceWord.phonetic,
            userAnswer: userAnsText,
            correctAnswer: correctAnsText,
            isTimeout,
          });
          recordWrongWord(sourceWord, userAnsText);
        }

        if (actions.length === 0) {
          soundEngine.playWrong();
          pushFloatingText('left', '招式落空', 'miss');
          pushFloatingText('right', '招式落空', 'miss');
          setRoom(nextRoom);
          return;
        }

        // Play each strike animation mapped to left (me) vs right (opponent)
        actions.forEach((act, idx) => {
          const delay = idx * 820;
          window.setTimeout(() => {
            const isLeftAtk = act.attacker === seat;
            const atkSide: 'left' | 'right' = isLeftAtk ? 'left' : 'right';
            const defSide: 'left' | 'right' = isLeftAtk ? 'right' : 'left';
            const atkPlayer = act.attacker === 'p1' ? nextRoom.p1 : nextRoom.p2;
            const atkSkin = getSkinById(atkPlayer?.skinId ?? 'lin_t1');
            const atkChar = getCharacterById(atkPlayer?.characterId ?? 'lin_qingfeng');

            if (act.isUltimate) {
              soundEngine.playUltimate();
              setCutIn({
                skillName: act.skillName,
                subtitle: act.ultSubtitle || '绝学降世',
                heroImage: atkSkin.imageUrl,
                color: atkSkin.palette.primary,
              });
              window.setTimeout(() => setCutIn(null), 1100);
            } else {
              soundEngine.playSlash(act.isCrit);
            }

            if (isLeftAtk) setLeftAnim(act.isUltimate ? 'ult' : 'attack');
            else setRightAnim(act.isUltimate ? 'ult' : 'attack');

            if (act.isUltimate) {
              battleVfxRef.current?.triggerUltimate(atkSide, atkChar.ultimate.vfxType);
            } else {
              battleVfxRef.current?.triggerSwordAttack(atkSide, {
                combo: atkPlayer?.combo ?? 1,
                isCrit: act.isCrit,
              });
            }

            window.setTimeout(() => {
              if (isLeftAtk) setRightAnim('hit');
              else setLeftAnim('hit');
              if (act.isCrit || act.isUltimate) triggerShake();

              setRoom(nextRoom);

              pushFloatingText(
                defSide,
                `-${act.damage}`,
                act.isUltimate ? 'ult' : act.isCrit ? 'crit' : act.isCounter ? 'counter' : 'damage',
                act.isUltimate
                  ? `绝学·${act.skillName}`
                  : act.isCrit
                    ? '会心暴击!'
                    : act.isCounter
                      ? '化解反击'
                      : undefined
              );

              if (act.healAmount > 0) {
                pushFloatingText(atkSide, `+${act.healAmount}`, 'heal', '红莲回春');
              }
              if (act.shieldGained > 0) {
                pushFloatingText(atkSide, `护盾 +${act.shieldGained}`, 'shield', '玄雷护体');
              }

              window.setTimeout(() => {
                setLeftAnim('idle');
                setRightAnim('idle');
              }, 480);
            }, 240);
          }, delay);
        });
      }
    );

    socket.on(
      'room:match_over',
      ({
        winner,
        totalRounds,
        stats,
        room: finalRoom,
      }: {
        winner: 'p1' | 'p2';
        totalRounds: number;
        stats: Record<
          'p1' | 'p2',
          {
            correct: number;
            wrong: number;
            maxCombo: number;
            fastestMs: number | null;
            wrongWords: VocabWord[];
          }
        >;
        room: SerializedRoom;
      }) => {
        setPhase('ended');
        const seat = mySeatRef.current;
        const iWon = winner === seat;
        if (iWon) {
          setRightAnim('defeat');
          soundEngine.playVictory();
        } else {
          setLeftAnim('defeat');
          soundEngine.playDefeat();
        }

        const myStats = stats[seat];
        const opp = seat === 'p1' ? finalRoom.p2 : finalRoom.p1;
        const stonesGained = iWon ? 70 + myStats.maxCombo * 6 : 0;

        applyMatchRewards({
          won: iWon,
          stonesGained,
          maxCombo: myStats.maxCombo,
          isTribulation: false,
        });

        onFinish({
          mode: 'online_pvp',
          winner: iWon ? 'p1' : 'p2',
          totalRounds,
          p1Correct: myStats.correct,
          p1Wrong: myStats.wrong,
          p1MaxCombo: myStats.maxCombo,
          p1FastestMs: myStats.fastestMs,
          expGained: 0,
          stonesGained,
          wrongWordsThisMatch: myStats.wrongWords,
          wrongReviewsThisMatch: wrongReviewsRef.current,
          opponentName: opp?.displayName ?? '在线道友',
          opponentRealm: room?.subjectId === 'math' ? '小学数学' : '英语词道',
        });
      }
    );

    socket.on('room:opponent_left', ({ message }: { message: string }) => {
      setErrorMsg(message);
      setLobbyState('menu');
      setRoom(null);
      setQuestion(null);
    });

    return () => {
      socket.emit('room:leave');
      socket.disconnect();
    };
  }, [applyMatchRewards, onFinish, pushFloatingText, recordWrongWord, triggerShake]);

  // Auto-join if opened with ?room=XXXXXX link
  const autoJoinedRef = useRef(false);
  useEffect(() => {
    if (connected && initialRoomCode && !autoJoinedRef.current && lobbyState === 'menu') {
      autoJoinedRef.current = true;
      handleJoinRoom(initialRoomCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, initialRoomCode]);

  const handleCreateRoom = () => {
    const socket = socketRef.current;
    if (!socket || !connected || !isRuleComplete) return;
    setErrorMsg(null);
    socket.emit(
      'room:create',
      {
        subjectId: ruleSubject!,
        bookId: ruleBook ?? selectedBook,
        mathGradeId: ruleMathGrade ?? selectedMathGrade,
        unitScope: ruleUnitScope ?? 'cumulative',
        maxUnit: ruleMaxUnit,
        questionCount: ruleQuestionCount ?? 10,
        arenaId: pickRandomArenaId(),
        player: myPlayerPayload(),
      },
      (res: { ok: boolean; roomCode?: string; seat?: 'p1' | 'p2'; room?: SerializedRoom; error?: string }) => {
        if (!res?.ok) {
          setErrorMsg(res?.error || '创建房间失败');
          return;
        }
        soundEngine.playClick();
        setRoomCode(res.roomCode!);
        setMySeat(res.seat || 'p1');
        setRoom(res.room!);
        setLobbyState('waiting_room');
      }
    );
  };

  const handleJoinRoom = (overrideCode?: string) => {
    const socket = socketRef.current;
    const code = (overrideCode ?? joinInput)
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 6);
    if (!socket || !connected || !code) return;
    setErrorMsg(null);
    socket.emit(
      'room:join',
      { roomCode: code, player: myPlayerPayload() },
      (res: { ok: boolean; roomCode?: string; seat?: 'p1' | 'p2'; room?: SerializedRoom; error?: string }) => {
        if (!res?.ok) {
          soundEngine.playWrong();
          setErrorMsg(res?.error || '加入房间失败');
          return;
        }
        setRoomCode(res.roomCode!);
        setMySeat(res.seat || 'p2');
        setRoom(res.room!);
        setLobbyState('playing');
      }
    );
  };

  const handleQuickMatch = () => {
    const socket = socketRef.current;
    if (!socket || !connected || !isRuleComplete) return;
    setErrorMsg(null);
    soundEngine.playClick();
    socket.emit(
      'match:queue',
      {
        subjectId: ruleSubject!,
        bookId: ruleBook ?? selectedBook,
        mathGradeId: ruleMathGrade ?? selectedMathGrade,
        unitScope: ruleUnitScope ?? 'cumulative',
        maxUnit: ruleMaxUnit,
        questionCount: ruleQuestionCount ?? 10,
        arenaId: pickRandomArenaId(),
        player: myPlayerPayload(),
      },
      (res: { ok: boolean; matched?: boolean; ruleLabel?: string }) => {
        if (res?.ok && !res.matched) {
          setQueuedRuleLabel(res.ruleLabel || currentRulePreview);
          setLobbyState('queuing');
        }
      }
    );
  };

  const handleCancelWait = () => {
    socketRef.current?.emit('room:leave');
    socketRef.current?.emit('match:cancel');
    setLobbyState('menu');
    setRoom(null);
  };

  const handleAnswer = useCallback(
    (optionIndex: number) => {
      if (phase !== 'answering' || myPickedIdx !== null || !roomRef.current) return;
      setMyPickedIdx(optionIndex);
      soundEngine.playClick();
      socketRef.current?.emit('room:answer', {
        roomCode: roomRef.current.roomCode,
        roundNum,
        optionIndex,
      });
    },
    [myPickedIdx, phase, roundNum]
  );

  // Keyboard shortcuts during online battle & Escape to close lobby modal
  useEffect(() => {
    if (lobbyState === 'menu') {
      const onEsc = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          soundEngine.playClick();
          socketRef.current?.emit('room:leave');
          socketRef.current?.emit('match:cancel');
          onExit();
        }
      };
      window.addEventListener('keydown', onEsc);
      return () => window.removeEventListener('keydown', onEsc);
    }
    if (lobbyState !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'answering' || myPickedIdx !== null) return;
      const k = e.key.toLowerCase();
      const i1 = P1_KEYS.indexOf(k);
      if (i1 !== -1) return handleAnswer(i1);
      const i2 = P1_NUM_KEYS.indexOf(k);
      if (i2 !== -1) return handleAnswer(i2);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleAnswer, lobbyState, myPickedIdx, onExit, phase]);

  const copyRoomLink = () => {
    const url = `${window.location.origin}/?room=${roomCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    soundEngine.playClick();
    window.setTimeout(() => setCopied(false), 2000);
  };

  // ===== PRE-MATCH ONLINE ROOM LOBBY MODAL =====
  if (lobbyState !== 'playing' || !room?.p1 || !room?.p2) {
    return (
      <div
        className="fixed inset-0 z-40 bg-slate-950/78 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4"
        onClick={() => {
          if (lobbyState === 'menu') {
            soundEngine.playClick();
            handleCancelWait();
            onExit();
          }
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="好友房间约战"
          className="w-full max-w-4xl max-h-[92vh] rounded-2xl border border-cyan-400/35 bg-[#090f1e]/96 text-slate-100 shadow-[0_24px_70px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <header className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-800/85 bg-slate-950/80 shrink-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h1 className="font-calligraphy text-2xl sm:text-3xl text-cyan-200 tracking-wider leading-tight">
                  九霄联机演武 · 房间邀请 PK
                </h1>
                <p className="text-xs text-slate-400 leading-relaxed mt-1">
                  服务端权威实时同步出题与先手判定 · 支持好友房间码约战或随机匹配
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`hidden sm:inline-flex px-3 py-1 rounded-full text-xs font-bold items-center gap-1.5 border whitespace-nowrap ${
                    connected
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                      : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                  }`}
                >
                  <Radio className={`w-3.5 h-3.5 ${connected ? 'animate-pulse' : ''}`} />
                  {connected ? '仙界联机已连通' : '等待服务器连接'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    handleCancelWait();
                    onExit();
                  }}
                  aria-label="关闭好友房间约战"
                  className="w-8 h-8 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Mobile Connection Status Badge */}
            <div className="mt-2 sm:hidden">
              <span
                className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold items-center gap-1.5 border ${
                  connected
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                }`}
              >
                <Radio className={`w-3 h-3 ${connected ? 'animate-pulse' : ''}`} />
                {connected ? '仙界联机已连通' : '等待服务器连接'}
              </span>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 flex flex-col gap-4">
          {errorMsg && (
            <div className="px-4 py-3 rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-200 text-sm font-medium text-center">
              {errorMsg}
            </div>
          )}

          {lobbyState === 'waiting_room' && (
            <div className="rounded-3xl bg-slate-900/90 border-2 border-amber-400/50 p-8 text-center space-y-5 shadow-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-bold">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> 等待好友进入演武场...
              </div>
              {room?.ruleLabel && (
                <div className="flex items-center justify-center">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-950/90 border border-cyan-400/40 text-cyan-200 text-xs font-bold">
                    <BookOpen className="w-3.5 h-3.5 text-cyan-300" />
                    本房规则：{room.ruleLabel} · 双方 {room.p1?.maxHp ?? (ruleQuestionCount ?? 10) * 20} 血
                  </span>
                </div>
              )}
              <div className="text-sm text-slate-300">将下方 6 位房间暗号或直达链接发给好友：</div>
              <div className="font-mono text-5xl font-black tracking-[0.3em] text-amber-300 py-2">
                {roomCode}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={copyRoomLink}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm shadow-lg cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? '已复制房间邀请链接！' : '一键复制好友直达链接'}
                </button>
                <button
                  onClick={handleCancelWait}
                  className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm font-bold cursor-pointer"
                >
                  解散房间
                </button>
              </div>
            </div>
          )}

          {lobbyState === 'queuing' && (
            <div className="rounded-3xl bg-slate-900/90 border border-cyan-400/50 p-10 text-center space-y-4 shadow-2xl">
              <Loader2 className="w-12 h-12 text-cyan-400 animate-spin mx-auto" />
              <h2 className="font-serif-sc text-2xl font-bold text-white">
                正在九霄仙界寻找同级道友...
              </h2>
              <div className="flex items-center justify-center">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-950/90 border border-purple-400/40 text-purple-200 text-xs font-bold">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-purple-300" />
                  匹配范围：{queuedRuleLabel || currentRulePreview}
                </span>
              </div>
              <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                仅匹配同学科同级别道友，并自动取双方所选单元的交集出题（绝不超纲）；等待超 5 秒后将兼容不同题量并取较小题量开战。
              </p>
              <button
                onClick={handleCancelWait}
                className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-bold cursor-pointer"
              >
                取消匹配
              </button>
            </div>
          )}

          {lobbyState === 'menu' && (
            <>
              {/* Sequential Online PK Rule Selector: 1. Subject -> 2. Level -> 3. Unit -> 4. Question Count */}
              <section className="rounded-2xl bg-slate-900/90 border border-slate-700/80 p-4 md:p-5 space-y-3.5 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300 shrink-0">
                      <SlidersHorizontal className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="font-serif-sc text-base md:text-lg font-bold text-white leading-tight">
                        演武题目级别与题量设定
                      </h2>
                      <p className="text-[11px] text-slate-400">
                        请按步骤设定开房/匹配规则 · 好友赴约输入邀请码可直接加入无需设置
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold border whitespace-nowrap ${
                      isRuleComplete
                        ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                        : 'bg-slate-800/80 border-slate-700 text-slate-300'
                    }`}
                  >
                    {currentRulePreview}
                  </span>
                </div>

                <div className="flex flex-col gap-3">
                  {/* Step 1: Subject */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
                    <div className="flex items-center gap-2 sm:w-24 shrink-0">
                      <span
                        className={`w-5 h-5 rounded-full text-[11px] font-black flex items-center justify-center ${
                          ruleSubject
                            ? 'bg-cyan-400 text-slate-950'
                            : 'bg-cyan-500/20 border border-cyan-400/60 text-cyan-200'
                        }`}
                      >
                        1
                      </span>
                      <span className="text-xs font-bold text-slate-200">选择学科</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 flex-1">
                      {(['english', 'math'] as SubjectId[]).map((subj) => (
                        <button
                          key={subj}
                          type="button"
                          onClick={() => handleSelectRuleSubject(subj)}
                          className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer whitespace-nowrap ${
                            ruleSubject === subj
                              ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 shadow-sm shadow-cyan-500/20'
                              : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                          }`}
                        >
                          {subj === 'english' ? '英语词汇' : '小学数学'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Step 2: Level (shown after Subject is selected) */}
                  {ruleSubject && (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 pt-2.5 border-t border-slate-800/70">
                      <div className="flex items-center gap-2 sm:w-24 shrink-0">
                        <span
                          className={`w-5 h-5 rounded-full text-[11px] font-black flex items-center justify-center ${
                            isLevelSelected
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-amber-500/20 border border-amber-400/60 text-amber-200'
                          }`}
                        >
                          2
                        </span>
                        <span className="text-xs font-bold text-slate-200">选择级别</span>
                      </div>
                      {ruleSubject === 'english' ? (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1">
                          {ALL_CORE_BOOK_IDS.map((bId) => (
                            <button
                              key={bId}
                              type="button"
                              onClick={() => handleSelectRuleBook(bId)}
                              className={`py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                                ruleBook === bId
                                  ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-sm shadow-amber-500/20'
                                  : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                              }`}
                            >
                              {BOOK_UNIT_META[bId].short}
                              <span className="text-[10px] opacity-75 ml-1">
                                ({BOOK_UNIT_META[bId].units}u)
                              </span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-2 flex-1">
                          {(['math_low', 'math_mid', 'math_high'] as MathGradeId[]).map((gId) => (
                            <button
                              key={gId}
                              type="button"
                              onClick={() => handleSelectRuleMathGrade(gId)}
                              className={`py-2 px-2.5 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer whitespace-nowrap ${
                                ruleMathGrade === gId
                                  ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-sm shadow-amber-500/20'
                                  : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                              }`}
                            >
                              {MATH_GRADE_META[gId].label}
                              <span className="hidden sm:inline text-[11px] opacity-75 ml-1">
                                ({MATH_GRADE_META[gId].desc})
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Step 3: Unit Scope (English only, shown after Level is selected) */}
                  {ruleSubject === 'english' && isLevelSelected && (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 pt-2.5 border-t border-slate-800/70">
                      <div className="flex items-center gap-2 sm:w-24 shrink-0">
                        <span
                          className={`w-5 h-5 rounded-full text-[11px] font-black flex items-center justify-center ${
                            isUnitSelected
                              ? 'bg-purple-400 text-slate-950'
                              : 'bg-purple-500/20 border border-purple-400/60 text-purple-200'
                          }`}
                        >
                          3
                        </span>
                        <span className="text-xs font-bold text-slate-200">选择单元</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 flex-1">
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            aria-label="上一单元"
                            disabled={ruleMaxUnit <= 1}
                            onClick={() => handleChangeRuleUnit(ruleMaxUnit - 1)}
                            className="w-8 h-9 rounded-xl bg-slate-950 border border-slate-700 hover:border-purple-400 disabled:opacity-35 text-slate-200 font-bold text-sm cursor-pointer"
                          >
                            -
                          </button>
                          <select
                            aria-label="选择单元等级"
                            value={ruleMaxUnit}
                            onChange={(e) => handleChangeRuleUnit(Number(e.target.value))}
                            className="h-9 px-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-purple-400 text-amber-200 text-xs sm:text-sm font-bold outline-none cursor-pointer"
                          >
                            {Array.from({ length: maxUnitsForRuleBook }, (_, i) => i + 1).map((u) => (
                              <option key={u} value={u} className="bg-slate-900 text-slate-100">
                                第 {u} 单元
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            aria-label="下一单元"
                            disabled={ruleMaxUnit >= maxUnitsForRuleBook}
                            onClick={() => handleChangeRuleUnit(ruleMaxUnit + 1)}
                            className="w-8 h-9 rounded-xl bg-slate-950 border border-slate-700 hover:border-purple-400 disabled:opacity-35 text-slate-200 font-bold text-sm cursor-pointer"
                          >
                            +
                          </button>
                        </div>

                        <div className="grid grid-cols-3 gap-2 flex-1 min-w-[240px]">
                          {(
                            [
                              { id: 'cumulative', label: `1~${ruleMaxUnit} 单元随机` },
                              { id: 'single', label: `仅第 ${ruleMaxUnit} 单元` },
                              { id: 'all', label: '全卷随机' },
                            ] as Array<{ id: UnitScope; label: string }>
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setRuleUnitScope(opt.id);
                                soundEngine.playClick();
                              }}
                              className={`py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                                ruleUnitScope === opt.id
                                  ? 'bg-purple-500/25 border-purple-400 text-purple-200 shadow-sm shadow-purple-500/20'
                                  : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Step 4 (or Step 3 for Math): Question Count (shown after Unit/Level is selected) */}
                  {isUnitSelected && (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 pt-2.5 border-t border-slate-800/70">
                      <div className="flex items-center gap-2 sm:w-24 shrink-0">
                        <span
                          className={`w-5 h-5 rounded-full text-[11px] font-black flex items-center justify-center ${
                            ruleQuestionCount !== null
                              ? 'bg-emerald-400 text-slate-950'
                              : 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-200'
                          }`}
                        >
                          {ruleSubject === 'english' ? 4 : 3}
                        </span>
                        <span className="text-xs font-bold text-slate-200">选择题量</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1">
                        {ONLINE_QUESTION_COUNTS.map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => {
                              setRuleQuestionCount(cnt);
                              soundEngine.playClick();
                            }}
                            className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer whitespace-nowrap ${
                              ruleQuestionCount === cnt
                                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 shadow-sm shadow-emerald-500/20'
                                : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                            }`}
                          >
                            {cnt} 题 · {cnt * 20} 血
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </section>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Create Room */}
              <div className="rounded-2xl bg-slate-900/90 border border-amber-400/40 p-6 flex flex-col justify-between gap-4">
                <div>
                  <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 mb-3">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <h2 className="font-serif-sc text-xl font-bold text-white">创建好友房间</h2>
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                    按上方题库与题量生成 6 位专属房间码，好友输入即可按相同规则实时 PK！
                  </p>
                </div>
                <button
                  disabled={!connected || !isRuleComplete}
                  onClick={handleCreateRoom}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-extrabold text-sm shadow-lg cursor-pointer"
                >
                  {isRuleComplete ? '按当前规则开房' : '请先完成上方规则设定'}
                </button>
              </div>

              {/* Join Room by Code */}
              <div className="rounded-2xl bg-slate-900/90 border border-cyan-400/40 p-6 flex flex-col justify-between gap-4">
                <div>
                  <div className="w-11 h-11 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300 mb-3">
                    <Users className="w-6 h-6" />
                  </div>
                  <h2 className="font-serif-sc text-xl font-bold text-white">输入邀请码赴约</h2>
                  <p className="text-xs text-slate-400 mt-1.5">
                    输入好友发来的 6 位房间邀请码，秒速入阵应战。
                  </p>
                  <div className="relative mt-3">
                    <input
                      type="text"
                      inputMode="text"
                      enterKeyHint="go"
                      name="arena_room_pin_entry"
                      autoComplete="off"
                      aria-autocomplete="none"
                      spellCheck={false}
                      autoCorrect="off"
                      autoCapitalize="characters"
                      data-lpignore="true"
                      data-1p-ignore="true"
                      data-form-type="other"
                      value={joinInput}
                      onCompositionStart={() => {
                        joinComposingRef.current = true;
                      }}
                      onCompositionEnd={(e) => {
                        joinComposingRef.current = false;
                        const cleaned = e.currentTarget.value
                          .replace(/[^a-zA-Z0-9]/g, '')
                          .toUpperCase()
                          .slice(0, 6);
                        setJoinInput(cleaned);
                      }}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const nativeComposing = Boolean((e.nativeEvent as InputEvent)?.isComposing);
                        if (joinComposingRef.current || nativeComposing) {
                          // Never rewrite value mid-IME composition on mobile keyboards (prevents double-letter bugs)
                          setJoinInput(raw);
                          return;
                        }
                        // Keep typed case intact during input (CSS `uppercase` displays uppercase) to prevent Android IME duplication
                        const sanitized = raw.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6);
                        setJoinInput(sanitized);
                      }}
                      onBlur={(e) => {
                        const cleaned = e.currentTarget.value
                          .replace(/[^a-zA-Z0-9]/g, '')
                          .toUpperCase()
                          .slice(0, 6);
                        setJoinInput(cleaned);
                      }}
                      onKeyDown={(e) => e.key === 'Enter' && handleJoinRoom()}
                      placeholder="输入 6 位房间码"
                      maxLength={6}
                      className="w-full px-3.5 py-2.5 pr-9 rounded-xl bg-slate-950 border border-slate-700 focus:border-cyan-400 font-mono text-center text-lg uppercase tracking-[0.2em] text-cyan-200 outline-none"
                    />
                    {joinInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setJoinInput('');
                        }}
                        title="清空房间码"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white text-xs flex items-center justify-center cursor-pointer"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>
                <button
                  disabled={!connected || joinInput.trim().length < 4}
                  onClick={() => handleJoinRoom()}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 disabled:opacity-40 text-slate-950 font-extrabold text-sm shadow-lg cursor-pointer"
                >
                  进入演武场
                </button>
              </div>

              {/* Quick Random Match */}
              <div className="rounded-2xl bg-slate-900/90 border border-purple-400/40 p-6 flex flex-col justify-between gap-4">
                <div>
                  <div className="w-11 h-11 rounded-xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-purple-300 mb-3">
                    <Swords className="w-6 h-6" />
                  </div>
                  <h2 className="font-serif-sc text-xl font-bold text-white">天梯随机匹配</h2>
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                    仅匹配同级在线道友，自动取双方单元交集出题，真人实时同题拼手速赢灵石！
                  </p>
                </div>
                <button
                  disabled={!connected || !isRuleComplete}
                  onClick={handleQuickMatch}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold text-sm shadow-lg cursor-pointer"
                >
                  {isRuleComplete ? '开始同级匹配' : '请先完成上方规则设定'}
                </button>
              </div>
            </div>
            </>
          )}
          </main>
        </div>
      </div>
    );
  }

  // ===== LIVE AUTHORITATIVE ONLINE BATTLE STAGE =====
  const me = mySeat === 'p1' ? room.p1 : room.p2;
  const opp = mySeat === 'p1' ? room.p2 : room.p1;
  const mySkin = getSkinById(me.skinId);
  const myWeapon = getSpiritWeaponById(me.weaponId) ?? getWeaponById(me.weaponId);
  const myArtifact = getArtifactById(me.artifactId);
  const myPet = getPetById(me.petId);
  const oppSkin = getSkinById(opp.skinId);
  const oppWeapon = getSpiritWeaponById(opp.weaponId) ?? getWeaponById(opp.weaponId);
  const oppArtifact = getArtifactById(opp.artifactId);
  const oppPet = getPetById(opp.petId);
  const onlineSubjectTag = room.subjectId === 'math' ? '数学论剑' : '词道论剑';

  const myHpPct = Math.max(0, Math.min(100, (me.hp / me.maxHp) * 100));
  const oppHpPct = Math.max(0, Math.min(100, (opp.hp / opp.maxHp) * 100));

  return (
    <div className="fixed inset-0 z-40 w-full h-full flex flex-col bg-[#060913] text-slate-100 select-none overflow-y-auto">
      {/* TOP HUD */}
      <header className="relative z-30 w-full px-3 md:px-6 pt-3 pb-2 bg-gradient-to-b from-slate-950/95 via-slate-950/80 to-transparent">
        <div className="max-w-6xl mx-auto grid grid-cols-[1fr_auto_1fr] items-center gap-3 md:gap-5">
          {/* LEFT (ME) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-gradient-to-r from-cyan-400 to-sky-300 text-slate-950 shrink-0"
                >
                  {onlineSubjectTag}
                </span>
                <span className="font-serif-sc font-bold text-sm md:text-base truncate text-white">
                  {me.displayName} (我)
                </span>
                {me.combo >= 2 && (
                  <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-extrabold">
                    <Flame className="w-3 h-3" /> {me.combo}连击
                  </span>
                )}
              </div>
              <span className="text-xs font-mono font-bold text-emerald-300 shrink-0">
                {me.hp} / {me.maxHp}
              </span>
            </div>
            <div className="relative h-4 w-full rounded-full bg-slate-900/90 border border-slate-700/80 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-300 transition-all duration-300"
                style={{ width: `${myHpPct}%` }}
              />
            </div>
            <div className="flex items-center gap-2">
              <div className="relative h-2.5 flex-1 rounded-full bg-slate-900/90 border border-slate-700/70 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    me.mp >= 100
                      ? 'bg-gradient-to-r from-amber-300 to-orange-400 animate-pulse'
                      : 'bg-gradient-to-r from-sky-500 to-indigo-400'
                  }`}
                  style={{ width: `${me.mp}%` }}
                />
              </div>
              <span className="text-[11px] font-bold text-sky-300 flex items-center gap-1">
                <Zap className="w-3 h-3" /> {me.mp >= 100 ? `绝学就绪` : `真气 ${me.mp}%`}
              </span>
            </div>
          </div>

          {/* CENTER TIMER */}
          <div className="flex flex-col items-center justify-center px-2">
            <div className="flex items-center gap-1.5 mb-1">
              <button
                onClick={toggleMute}
                className="p-1.5 rounded-lg bg-slate-800/80 text-slate-300 border border-slate-700 cursor-pointer"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <div className="px-3 py-1 rounded-full bg-slate-900/90 border border-cyan-400/50 text-xs font-bold text-cyan-200">
                房 {room.roomCode} · R{roundNum}/{room.questionCount ?? 10}
              </div>
              <button
                onClick={() => {
                  handleCancelWait();
                  onExit();
                }}
                className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-rose-900/70 text-slate-300 border border-slate-700 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
            {room.ruleLabel && (
              <div className="mb-1 px-2.5 py-0.5 rounded-md bg-slate-900/80 border border-slate-700/80 text-[10px] font-bold text-amber-200/90 whitespace-nowrap">
                {room.ruleLabel}
              </div>
            )}
            <RoundTimerDisplay
              active={lobbyState === 'playing' && phase === 'answering' && Boolean(question)}
              durationMs={roundDurationMs}
              roundKey={question?.id ?? roundNum}
              highlightLow={false}
            />
          </div>

          {/* RIGHT (OPPONENT) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono font-bold text-rose-300 shrink-0">
                {opp.hp} / {opp.maxHp}
              </span>
              <div className="flex items-center gap-2 min-w-0 justify-end">
                {opp.combo >= 2 && (
                  <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/50 text-rose-300 text-xs font-extrabold">
                    <Flame className="w-3 h-3" /> {opp.combo}连击
                  </span>
                )}
                <span className="font-serif-sc font-bold text-sm md:text-base truncate text-white">
                  {opp.displayName}
                </span>
                <span
                  className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-gradient-to-r from-rose-400 to-orange-300 text-slate-950 shrink-0"
                >
                  {onlineSubjectTag}
                </span>
              </div>
            </div>
            <div className="relative h-4 w-full rounded-full bg-slate-900/90 border border-slate-700/80 overflow-hidden">
              <div
                className="h-full ml-auto bg-gradient-to-l from-rose-500 via-orange-400 to-amber-300 transition-all duration-300"
                style={{ width: `${oppHpPct}%` }}
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-rose-300 flex items-center gap-1">
                {opp.mp >= 100 ? `绝学就绪` : `真气 ${opp.mp}%`} <Zap className="w-3 h-3" />
              </span>
              <div className="relative h-2.5 flex-1 rounded-full bg-slate-900/90 border border-slate-700/70 overflow-hidden">
                <div
                  className="h-full ml-auto bg-gradient-to-l from-rose-500 to-purple-500 transition-all duration-300"
                  style={{ width: `${opp.mp}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* STAGE */}
      <main
        className={`relative flex-1 min-h-[300px] md:min-h-[370px] w-full max-w-6xl mx-auto my-1 rounded-2xl overflow-hidden border border-slate-700/60 ${
          shaking ? 'anim-arena-shake' : ''
        }`}
      >
        <img
          src={arena.imageUrl}
          alt={arena.name}
          className="absolute inset-0 w-full h-full object-cover brightness-[0.82]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/15 to-slate-950/55" />

        {question && (
          <div className="relative z-20 flex flex-col items-center pt-4 px-4">
            <div className="w-full max-w-xl rounded-2xl bg-slate-950/80 backdrop-blur-md border border-cyan-400/40 px-5 py-3.5 text-center shadow-2xl">
              <div className="flex items-center justify-center gap-2 mb-1">
                <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-[11px] font-bold text-cyan-200">
                  真人实时 PK ·{' '}
                  {question.mode === 'math_choice'
                    ? '小学数学速算'
                    : question.mode === 'en_to_zh'
                      ? '英译汉'
                      : '汉译英'}
                </span>
                <span className="text-xs text-amber-200 font-medium">{bannerText}</span>
              </div>
              <div className="flex items-center justify-center gap-3">
                <h2 className="text-2xl md:text-4xl font-extrabold text-white">{question.prompt}</h2>
                {question.speakText && (
                  <button
                    onClick={() => soundEngine.speakWord(question.speakText!)}
                    className="p-2 rounded-full bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-200 cursor-pointer"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                )}
              </div>
              {question.subPrompt && (
                <p className="text-xs text-slate-300 mt-1 font-mono">{question.subPrompt}</p>
              )}
              {phase === 'resolving' && revealWord && (
                <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-bold">
                  <span>正解：{revealWord.word}</span>
                  <span>{revealWord.meaning}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* FIGHTERS */}
        <div className="absolute inset-x-0 bottom-3 z-10 flex items-end justify-between px-12 sm:px-20 md:px-28 pointer-events-none">
          <div className="relative flex flex-col items-center">
            <HeroAuraDisplay
              skin={mySkin}
              weapon={myWeapon}
              showWeapon={Boolean(myWeapon)}
              artifact={myArtifact}
              showArtifact={Boolean(myArtifact)}
              side="left"
              faceEnemy
              animState={leftAnim}
              sizeClass="h-44 sm:h-56 md:h-68"
              shieldActive={me.shield > 0}
              pet={myPet}
              showPet={Boolean(myPet)}
            />
            <div className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/75 border border-white/15 text-[11px] font-serif-sc text-cyan-200 flex items-center gap-1.5">
              <span>{mySkin.rarity}·{mySkin.name}</span>
              {myWeapon && (
                <span className="text-sky-300 hidden sm:inline">⚔ {myWeapon.name}</span>
              )}
              {myArtifact && (
                <span className="text-amber-300 hidden md:inline">✦ {myArtifact.name}</span>
              )}
            </div>
          </div>

          <div className="relative flex flex-col items-center">
            <HeroAuraDisplay
              skin={oppSkin}
              weapon={oppWeapon}
              showWeapon={Boolean(oppWeapon)}
              artifact={oppArtifact}
              showArtifact={Boolean(oppArtifact)}
              side="right"
              faceEnemy
              animState={rightAnim}
              sizeClass="h-44 sm:h-56 md:h-68"
              shieldActive={opp.shield > 0}
              pet={oppPet}
              domain={null}
              showPet={Boolean(oppPet)}
            />
            <div className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/75 border border-white/15 text-[11px] font-serif-sc text-rose-200 flex items-center gap-1.5">
              <span>{oppSkin.rarity}·{oppSkin.name}</span>
              {oppWeapon && (
                <span className="text-sky-300 hidden sm:inline">⚔ {oppWeapon.name}</span>
              )}
              {oppArtifact && (
                <span className="text-amber-300 hidden md:inline">✦ {oppArtifact.name}</span>
              )}
            </div>
          </div>
        </div>

        {/* 战斗纯有机 WebGL 特效层 */}
        <div className="absolute inset-0 z-[22] pointer-events-none">
          <BattleVfxCanvas ref={battleVfxRef} />
        </div>

        <div className="absolute inset-0 z-30 pointer-events-none">
          {floatingTexts.map((ft) => (
            <div
              key={ft.id}
              className={`absolute top-[42%] anim-float-damage text-center ${
                ft.side === 'left' ? 'left-[24%]' : 'left-[76%]'
              }`}
            >
              {ft.subText && (
                <div className="text-xs font-serif-sc font-extrabold text-amber-200">
                  {ft.subText}
                </div>
              )}
              <div className="text-3xl md:text-4xl font-black text-amber-300 drop-shadow">
                {ft.text}
              </div>
            </div>
          ))}
        </div>

        {cutIn && (
          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 z-40 pointer-events-none overflow-hidden py-2">
            <div
              className="anim-cutin mx-auto w-[92%] max-w-3xl h-28 rounded-xl border-y-2 border-amber-300/90 flex items-center justify-between px-8 overflow-hidden"
              style={{
                background: `linear-gradient(90deg, rgba(15,23,42,0.95) 0%, ${cutIn.color}55 50%, rgba(15,23,42,0.95) 100%)`,
              }}
            >
              <div>
                <div className="text-xs font-bold text-amber-200">{cutIn.subtitle}</div>
                <div className="font-calligraphy text-4xl text-white">{cutIn.skillName}</div>
              </div>
              <img src={cutIn.heroImage} alt="ult" className="h-40 w-auto object-contain" />
            </div>
          </div>
        )}
      </main>

      {/* ANSWER DECK */}
      <section className="relative z-30 w-full max-w-6xl mx-auto px-3 md:px-6 pb-4 pt-2">
        {question && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400 px-1">
              <span>快捷键：1-4 或 A S D F</span>
              <span className="text-amber-300 font-semibold">
                {myPickedIdx !== null && phase === 'answering'
                  ? '✓ 已锁定出招，等待对手结算...'
                  : oppLocked
                    ? '⚡ 对手已锁定出招，速答！'
                    : '对手正在思考中...'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 md:gap-3">
              {question.options.map((opt, idx) => {
                const picked = myPickedIdx === idx;
                const isReveal = phase === 'resolving';
                const isRight = correctIndex === idx;

                let cls =
                  'bg-slate-900/90 hover:bg-slate-800 border-slate-700 hover:border-cyan-400 text-slate-100';
                if (picked && !isReveal) {
                  cls = 'bg-cyan-500/30 border-cyan-300 text-white';
                }
                if (isReveal) {
                  if (isRight) cls = 'bg-emerald-600/35 border-emerald-400 text-emerald-100';
                  else if (picked) cls = 'bg-rose-600/35 border-rose-400 text-rose-100';
                  else cls = 'bg-slate-900/50 border-slate-800 text-slate-500';
                }
                return (
                  <button
                    key={idx}
                    disabled={phase !== 'answering' || myPickedIdx !== null}
                    onClick={() => handleAnswer(idx)}
                    className={`flex items-center gap-3 px-4 py-3.5 md:py-4 rounded-xl border-2 text-left transition cursor-pointer ${cls}`}
                  >
                    <span className="w-7 h-7 rounded-lg bg-slate-950/70 border border-white/15 flex items-center justify-center text-xs font-mono font-bold text-cyan-300 shrink-0">
                      {P1_KEYS[idx].toUpperCase()}
                    </span>
                    <span className="text-sm md:text-lg font-bold">{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
