import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  ArrowLeft,
  Check,
  Copy,
  Flame,
  Loader2,
  LogOut,
  Radio,
  Sparkles,
  Swords,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { getPetById } from '../data/pets';
import { ARENAS, getRealmByIndex } from '../data/realms';
import { getSkinById } from '../data/skins';
import { getArtifactById, getSpiritWeaponById, getWeaponById } from '../data/weapons';
import { HeroAuraDisplay } from './HeroAuraDisplay';
import { soundEngine } from '../engines/soundEngine';
import { ArenaVfxEngine } from '../engines/vfxCanvas';
import { useGameStore } from '../store/useGameStore';
import type {
  ArenaId,
  FighterAnimState,
  FloatingTextItem,
  MatchSummary,
  VocabBookId,
  VocabWord,
  WrongQuestionReview,
} from '../types/game';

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
  bookId: Exclude<VocabBookId, 'wrong_words'>;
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
  onExit: () => void;
  onFinish: (summary: MatchSummary) => void;
}

const P1_KEYS = ['a', 's', 'd', 'f'];
const P1_NUM_KEYS = ['1', '2', '3', '4'];

export const OnlinePvpArena: React.FC<OnlinePvpArenaProps> = ({
  initialRoomCode = '',
  onExit,
  onFinish,
}) => {
  const {
    playerName,
    realmIndex,
    selectedSubject,
    selectedBook,
    selectedMathGrade,
    selectedArena,
    equippedCharacterId,
    equippedSkins,
    equippedWeaponId,
    equippedArtifactId,
    equippedPetId,
    muted,
    toggleMute,
    recordWrongWord,
    applyMatchRewards,
  } = useGameStore();

  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [lobbyState, setLobbyState] = useState<'menu' | 'waiting_room' | 'queuing' | 'playing'>(
    'menu'
  );
  const [roomCode, setRoomCode] = useState(initialRoomCode.toUpperCase());
  const [joinInput, setJoinInput] = useState(
    initialRoomCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6)
  );
  const [joinInputUnlocked, setJoinInputUnlocked] = useState(false);
  const [mySeat, setMySeat] = useState<'p1' | 'p2'>('p1');
  const [room, setRoom] = useState<SerializedRoom | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Live Battle state
  const [roundNum, setRoundNum] = useState(1);
  const [question, setQuestion] = useState<OnlineQuestionPayload | null>(null);
  const [phase, setPhase] = useState<'answering' | 'resolving' | 'ended'>('answering');
  const [timeLeftMs, setTimeLeftMs] = useState(10000);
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
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const vfxRef = useRef<ArenaVfxEngine | null>(null);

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
      setBannerText('双方道友就位，准备交锋！');
      soundEngine.playSlash(true);
    });

    socket.on(
      'match:found',
      ({ roomCode: code, seat, room: nextRoom }: { roomCode: string; seat: 'p1' | 'p2'; room: SerializedRoom }) => {
        setRoomCode(code);
        setMySeat(seat);
        setRoom(nextRoom);
        setLobbyState('playing');
        setBannerText('天梯匹配成功，即刻开战！');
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
        setTimeLeftMs(durationMs);
        roundStartRef.current = Date.now();
        setBannerText('在线真人同题抢攻 · 速答先手！');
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
        p1Answer: { isCorrect: boolean };
        p2Answer: { isCorrect: boolean };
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
        if (!myAns.isCorrect) {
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
            const atkWeapon = getWeaponById(atkPlayer?.weaponId);
            const atkPet = getPetById(atkPlayer?.petId);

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

            vfxRef.current?.triggerAttack(
              atkSide,
              atkSkin.palette,
              act.isCrit,
              act.isUltimate,
              atkSkin.vfxTier,
              atkWeapon?.effectType ?? 'sword_beam'
            );
            if (!act.isCounter && atkPet) {
              vfxRef.current?.triggerPetAssist(atkSide, atkPet);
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
                vfxRef.current?.spawnHealAura(atkSide, '#34d399');
                pushFloatingText(atkSide, `+${act.healAmount}`, 'heal', '红莲回春');
              }
              if (act.shieldGained > 0) {
                vfxRef.current?.spawnHealAura(atkSide, '#a78bfa');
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
          opponentRealm: getRealmByIndex(opp?.realmIndex ?? 0).fullName,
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

  // Init Canvas VFX when playing
  useEffect(() => {
    if (lobbyState !== 'playing') return;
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
    engine.start();
    vfxRef.current = engine;
    return () => {
      window.removeEventListener('resize', resize);
      engine.stop();
      vfxRef.current = null;
    };
  }, [arena, lobbyState]);

  // Local smooth countdown display
  useEffect(() => {
    if (lobbyState !== 'playing' || phase !== 'answering' || !question) return;
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - roundStartRef.current;
      setTimeLeftMs(Math.max(0, 10000 - elapsed));
    }, 50);
    return () => window.clearInterval(timer);
  }, [lobbyState, phase, question]);

  const handleCreateRoom = () => {
    const socket = socketRef.current;
    if (!socket || !connected) return;
    setErrorMsg(null);
    socket.emit(
      'room:create',
      {
        subjectId: selectedSubject,
        bookId: selectedBook,
        mathGradeId: selectedMathGrade,
        arenaId: selectedArena,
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
    const code = (overrideCode ?? joinInput).trim().toUpperCase();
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
    if (!socket || !connected) return;
    setErrorMsg(null);
    soundEngine.playClick();
    socket.emit(
      'match:queue',
      {
        subjectId: selectedSubject,
        bookId: selectedBook,
        mathGradeId: selectedMathGrade,
        arenaId: selectedArena,
        player: myPlayerPayload(),
      },
      (res: { ok: boolean; matched?: boolean }) => {
        if (res?.ok && !res.matched) {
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

  // Keyboard shortcuts during online battle
  useEffect(() => {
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
  }, [handleAnswer, lobbyState, myPickedIdx, phase]);

  const copyRoomLink = () => {
    const url = `${window.location.origin}/?room=${roomCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    soundEngine.playClick();
    window.setTimeout(() => setCopied(false), 2000);
  };

  // ===== PRE-MATCH ONLINE ROOM LOBBY =====
  if (lobbyState !== 'playing' || !room?.p1 || !room?.p2) {
    return (
      <div className="min-h-screen w-full bg-[#060913] text-slate-100 flex flex-col">
        <header className="px-4 md:px-8 py-4 border-b border-slate-800 bg-slate-950/75 backdrop-blur-md">
          <div className="max-w-4xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  handleCancelWait();
                  onExit();
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sm font-medium cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> 返回仙殿
              </button>
              <div>
                <h1 className="font-calligraphy text-2xl md:text-3xl text-cyan-200 tracking-wider">
                  九霄联机演武 · 房间邀请 PK
                </h1>
                <p className="text-xs text-slate-400">
                  服务端权威实时同步出题与先手判定 · 支持好友房间码约战或随机匹配
                </p>
              </div>
            </div>

            <span
              className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 border ${
                connected
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
              }`}
            >
              <Radio className={`w-3.5 h-3.5 ${connected ? 'animate-pulse' : ''}`} />
              {connected ? '仙界联机已连通' : '等待服务器连接'}
            </span>
          </div>
        </header>

        <main className="flex-1 max-w-4xl w-full mx-auto px-4 md:px-8 py-8 flex flex-col justify-center gap-5">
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
                正在九霄仙界寻找同道对手...
              </h2>
              <p className="text-xs text-slate-400">
                可再开一个浏览器标签页点击「随机匹配」或创建房间号即时测试双人联机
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
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Create Room */}
              <div className="rounded-2xl bg-slate-900/90 border border-amber-400/40 p-6 flex flex-col justify-between gap-4">
                <div>
                  <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 mb-3">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <h2 className="font-serif-sc text-xl font-bold text-white">创建好友房间</h2>
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                    生成 6 位专属房间邀请码与直达链接，发给好友即可立刻在同一演武场实时 PK！
                  </p>
                </div>
                <button
                  disabled={!connected}
                  onClick={handleCreateRoom}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 disabled:opacity-40 text-slate-950 font-extrabold text-sm shadow-lg cursor-pointer"
                >
                  生成房间邀请码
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
                      name="arena_room_pin_entry"
                      autoComplete="off"
                      aria-autocomplete="none"
                      spellCheck={false}
                      autoCorrect="off"
                      autoCapitalize="characters"
                      data-lpignore="true"
                      data-1p-ignore="true"
                      data-form-type="other"
                      readOnly={!joinInputUnlocked}
                      onFocus={() => setJoinInputUnlocked(true)}
                      onPointerDown={() => setJoinInputUnlocked(true)}
                      value={joinInput}
                      onChange={(e) =>
                        setJoinInput(
                          e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6)
                        )
                      }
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
                          setJoinInputUnlocked(true);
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
                    一键匹配当前在线的道友，真人实时同题拼手速，胜者赢取丰厚修为与灵石！
                  </p>
                </div>
                <button
                  disabled={!connected}
                  onClick={handleQuickMatch}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 hover:brightness-110 disabled:opacity-40 text-white font-extrabold text-sm shadow-lg cursor-pointer"
                >
                  开始在线匹配
                </button>
              </div>
            </div>
          )}
        </main>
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
  const myRealm = getRealmByIndex(me.realmIndex);
  const oppSkin = getSkinById(opp.skinId);
  const oppWeapon = getSpiritWeaponById(opp.weaponId) ?? getWeaponById(opp.weaponId);
  const oppArtifact = getArtifactById(opp.artifactId);
  const oppPet = getPetById(opp.petId);
  const oppRealm = getRealmByIndex(opp.realmIndex);

  const myHpPct = Math.max(0, Math.min(100, (me.hp / me.maxHp) * 100));
  const oppHpPct = Math.max(0, Math.min(100, (opp.hp / opp.maxHp) * 100));
  const timerRatio = timeLeftMs / 10000;

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#060913] text-slate-100 select-none overflow-hidden">
      {/* TOP HUD */}
      <header className="relative z-30 w-full px-3 md:px-6 pt-3 pb-2 bg-gradient-to-b from-slate-950/95 via-slate-950/80 to-transparent">
        <div className="max-w-6xl mx-auto grid grid-cols-[1fr_auto_1fr] items-center gap-3 md:gap-5">
          {/* LEFT (ME) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`px-2 py-0.5 text-[11px] font-bold rounded-md bg-gradient-to-r ${myRealm.badgeGradient} text-slate-950 shrink-0`}
                >
                  {myRealm.fullName}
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
                房 {room.roomCode} · R{roundNum}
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
            <div className="text-2xl font-mono font-black text-cyan-200">
              {(timeLeftMs / 1000).toFixed(1)}s
            </div>
            <div className="w-24 h-1.5 rounded-full bg-slate-800 overflow-hidden mt-0.5">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-amber-300 transition-all duration-75"
                style={{ width: `${timerRatio * 100}%` }}
              />
            </div>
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
                  className={`px-2 py-0.5 text-[11px] font-bold rounded-md bg-gradient-to-r ${oppRealm.badgeGradient} text-slate-950 shrink-0`}
                >
                  {oppRealm.fullName}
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

        <canvas
          ref={canvasRef}
          className="absolute inset-0 z-20 w-full h-full pointer-events-none"
        />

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
