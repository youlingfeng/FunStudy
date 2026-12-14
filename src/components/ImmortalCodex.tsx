import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Calculator,
  CheckCircle2,
  Eye,
  EyeOff,
  Grid3X3,
  Lightbulb,
  Loader2,
  Play,
  RefreshCw,
  ScrollText,
  Search,
  Sparkles,
  Square,
  Swords,
  Volume2,
} from 'lucide-react';
import { ALL_VOCAB_BOOKS, DEFAULT_BOOK_UNITS, isK12BookId } from '../data/vocab';
import {
  ENGLISH_GRAMMAR_QUICK,
  IPA_GROUPS,
  MATH_ARITHMETIC_LAWS,
  MATH_DIVISIBILITY_RULES,
  MATH_FORMULA_GROUPS,
  MATH_FRACTION_PERCENT_TABLE,
  MATH_POWER_PI_TABLES,
  PHONICS_COMBOS,
  PHONICS_MAGIC_E,
  PRIMES_UNDER_100,
  UNIT_CONVERSION_GROUPS,
  VOCAB_MNEMONIC_METHODS,
} from '../data/enlightenmentCodex';
import { getMathChaptersByGrade, type MathCodexExample } from '../data/mathCodex';
import { MATH_GRADES } from '../engines/mathQuestionEngine';
import { soundEngine } from '../engines/soundEngine';
import { loadVocabBook, loadVocabManifest } from '../engines/vocabLoader';
import { useGameStore } from '../store/useGameStore';
import type { MathGradeId, SubjectId, VocabBookId, VocabManifest, VocabWord } from '../types/game';

type CoreBookId = Exclude<VocabBookId, 'wrong_words'>;
type MaskMode = 'none' | 'hide_zh' | 'hide_en';
type CodexTab = 'english' | 'math' | 'secrets';
type EnglishSecretId = 'ipa' | 'phonics' | 'mnemonic' | 'grammar';
type MathSecretId = 'formulas' | 'units' | 'laws' | 'primes';

const ENGLISH_SECRET_TABS: Array<{ id: EnglishSecretId; volume: string; title: string; subtitle: string }> = [
  { id: 'ipa', volume: '第一篇', title: '48 国际音标真经', subtitle: '单元音 · 双元音 · 清浊辅音点读' },
  { id: 'phonics', volume: '第二篇', title: '自然拼读法门', subtitle: '魔法 e · 高频字母组合见词能读' },
  { id: 'mnemonic', volume: '第三篇', title: '单词速记四大法门', subtitle: '词根词缀 · 音节切分 · 形近防混' },
  { id: 'grammar', volume: '第四篇', title: '词性与变形速查', subtitle: '名词复数 · 比较级最高级口诀' },
];

const MATH_SECRET_TABS: Array<{ id: MathSecretId; volume: string; title: string; subtitle: string }> = [
  { id: 'formulas', volume: '第一篇', title: '核心公式大全', subtitle: '平面图形 · 立体图形 · 应用题关系' },
  { id: 'units', volume: '第二篇', title: '单位换算全景表', subtitle: '长度 · 面积 · 体积容积 · 质量时间' },
  { id: 'laws', volume: '第三篇', title: '运算定律与速算宝表', subtitle: '五大定律 · 分数小数百分数 · π倍表' },
  { id: 'primes', volume: '第四篇', title: '整除特征与百内质数', subtitle: '2/3/5/9 整除口诀 · 25 个质数阵' },
];

interface ImmortalCodexProps {
  onBack: () => void;
  onStartEnglishUnit: (bookId: CoreBookId, unit: number, maxUnits: number) => void;
  onStartMathGrade: (gradeId: MathGradeId) => void;
}

export const ImmortalCodex: React.FC<ImmortalCodexProps> = ({
  onBack,
  onStartEnglishUnit,
  onStartMathGrade,
}) => {
  const {
    selectedSubject,
    selectedBook,
    selectedMathGrade,
    englishCampaign,
    retreatProgress,
    wrongWords,
  } = useGameStore(
    useShallow((s) => ({
      selectedSubject: s.selectedSubject,
      selectedBook: s.selectedBook,
      selectedMathGrade: s.selectedMathGrade,
      englishCampaign: s.englishCampaign,
      retreatProgress: s.retreatProgress,
      wrongWords: s.wrongWords,
    }))
  );

  const [activeTab, setActiveTab] = useState<CodexTab>(selectedSubject);

  // ===== ENLIGHTENMENT SECRETS STATE =====
  const [secretSubject, setSecretSubject] = useState<SubjectId>(selectedSubject);
  const [activeEnglishSecret, setActiveEnglishSecret] = useState<EnglishSecretId>('ipa');
  const [activeMathSecret, setActiveMathSecret] = useState<MathSecretId>('formulas');

  // ===== ENGLISH CODEX STATE =====
  const [manifest, setManifest] = useState<VocabManifest | null>(null);
  const [activeBook, setActiveBook] = useState<CoreBookId>(selectedBook);
  const [activeUnit, setActiveUnit] = useState<number>(() => {
    const unlocked = englishCampaign[selectedBook]?.unlockedUnit ?? 1;
    return Math.max(1, Math.min(DEFAULT_BOOK_UNITS[selectedBook], unlocked));
  });
  const [unitWords, setUnitWords] = useState<VocabWord[]>([]);
  const [loadingWords, setLoadingWords] = useState(false);
  const [maskMode, setMaskMode] = useState<MaskMode>('none');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [searchText, setSearchText] = useState('');
  const [autoPlayIdx, setAutoPlayIdx] = useState<number | null>(null);
  const autoPlayTimerRef = useRef<number | null>(null);

  // ===== MATH CODEX STATE =====
  const [activeMathGrade, setActiveMathGrade] = useState<MathGradeId>(selectedMathGrade);
  const [activeMathChapterId, setActiveMathChapterId] = useState<string>(() => {
    const list = getMathChaptersByGrade(selectedMathGrade);
    return list[0]?.id ?? 'low_add';
  });
  const [showTimesTable, setShowTimesTable] = useState(false);
  const [selectedCell, setSelectedCell] = useState<{ r: number; c: number }>({ r: 7, c: 8 });
  const [liveExample, setLiveExample] = useState<MathCodexExample | null>(null);
  const [showExampleAnswer, setShowExampleAnswer] = useState(false);

  // Load vocab manifest once
  useEffect(() => {
    loadVocabManifest().then((m) => setManifest(m));
  }, []);

  const maxUnitsForBook = manifest?.books[activeBook]?.units ?? DEFAULT_BOOK_UNITS[activeBook];
  const bookProgress = isK12BookId(activeBook)
    ? (englishCampaign[activeBook] ?? {
        unlockedUnit: 1,
        clearedUnits: [],
        checkpoints: {},
      })
    : {
        unlockedUnit: retreatProgress?.[activeBook]?.full?.unlockedUnit ?? 1,
        clearedUnits: retreatProgress?.[activeBook]?.full?.clearedUnits ?? [],
        checkpoints: {},
      };

  // Load active unit words
  useEffect(() => {
    if (activeTab !== 'english') return;
    let cancelled = false;
    setLoadingWords(true);
    setRevealedIds({});
    setAutoPlayIdx(null);
    loadVocabBook(activeBook, activeUnit).then((words) => {
      if (cancelled) return;
      setUnitWords(words);
      setLoadingWords(false);
    });
    return () => {
      cancelled = true;
    };
  }, [activeBook, activeTab, activeUnit]);

  const filteredWords = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return unitWords;
    return unitWords.filter(
      (w) => w.word.toLowerCase().includes(q) || w.meaning.toLowerCase().includes(q)
    );
  }, [searchText, unitWords]);

  const wrongCountInUnit = useMemo(
    () => unitWords.filter((w) => Boolean(wrongWords[w.id])).length,
    [unitWords, wrongWords]
  );

  // Auto-read loop for English unit
  useEffect(() => {
    if (autoPlayTimerRef.current) {
      window.clearTimeout(autoPlayTimerRef.current);
      autoPlayTimerRef.current = null;
    }
    if (autoPlayIdx === null || activeTab !== 'english') return;
    const item = filteredWords[autoPlayIdx];
    if (!item) {
      setAutoPlayIdx(null);
      return;
    }
    soundEngine.speakWord(item.word);
    const nextItem = filteredWords[autoPlayIdx + 1];
    if (nextItem) {
      soundEngine.prefetchWord(nextItem.word);
    }
    autoPlayTimerRef.current = window.setTimeout(() => {
      if (autoPlayIdx + 1 < filteredWords.length) {
        setAutoPlayIdx(autoPlayIdx + 1);
      } else {
        setAutoPlayIdx(null);
      }
    }, 1850);
    return () => {
      if (autoPlayTimerRef.current) {
        window.clearTimeout(autoPlayTimerRef.current);
        autoPlayTimerRef.current = null;
      }
    };
  }, [activeTab, autoPlayIdx, filteredWords]);

  // Stop speech when leaving codex
  useEffect(() => {
    return () => {
      soundEngine.stopSpeaking();
    };
  }, []);

  // Math chapter list & live example sync
  const mathChapters = useMemo(() => getMathChaptersByGrade(activeMathGrade), [activeMathGrade]);
  const activeMathChapter = useMemo(
    () => mathChapters.find((c) => c.id === activeMathChapterId) ?? mathChapters[0],
    [activeMathChapterId, mathChapters]
  );

  useEffect(() => {
    if (!activeMathChapter) return;
    setLiveExample(activeMathChapter.generateExample());
    setShowExampleAnswer(false);
  }, [activeMathChapter]);

  const handleSelectBook = (bookId: CoreBookId) => {
    setActiveBook(bookId);
    const maxU = manifest?.books[bookId]?.units ?? DEFAULT_BOOK_UNITS[bookId];
    const unlocked = isK12BookId(bookId)
      ? (englishCampaign[bookId]?.unlockedUnit ?? 1)
      : (retreatProgress?.[bookId]?.full?.unlockedUnit ?? 1);
    setActiveUnit(Math.max(1, Math.min(maxU, unlocked)));
    setSearchText('');
    setAutoPlayIdx(null);
    soundEngine.playClick();
  };

  const handleSelectMathGrade = (gradeId: MathGradeId) => {
    setActiveMathGrade(gradeId);
    const nextChapters = getMathChaptersByGrade(gradeId);
    setActiveMathChapterId(nextChapters[0]?.id ?? '');
    setShowTimesTable(false);
    soundEngine.playClick();
  };

  const toggleRevealCard = (word: VocabWord) => {
    soundEngine.speakWord(word.word);
    if (maskMode === 'none') return;
    setRevealedIds((prev) => ({ ...prev, [word.id]: !prev[word.id] }));
  };

  const unitUnlocked = activeUnit <= bookProgress.unlockedUnit;
  const activeBookMeta = ALL_VOCAB_BOOKS.find((b) => b.id === activeBook) ?? ALL_VOCAB_BOOKS[0];
  const activeBookSections = manifest?.books[activeBook]?.sections ?? [];
  const getCodexSection = (u: number) =>
    activeBookSections.find((s) => u >= s.startUnit && u <= s.endUnit);
  const activeUnitSection = getCodexSection(activeUnit);
  const activeMathMeta = MATH_GRADES.find((g) => g.id === activeMathGrade) ?? MATH_GRADES[0];

  return (
    <div className="min-h-screen w-full bg-[#060913] text-slate-100 flex flex-col">
      {/* ===== HEADER ===== */}
      <header className="sticky top-0 z-30 px-4 md:px-8 py-3.5 bg-slate-950/95 border-b border-white/10">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setAutoPlayIdx(null);
                onBack();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sm font-bold text-slate-100 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> 返回仙殿
            </button>
            <div>
              <h1 className="font-calligraphy text-2xl md:text-3xl text-amber-200 tracking-wider flex items-center gap-2">
                <BookOpen className="w-6 h-6 text-cyan-300" />
                仙门宝典 · 藏经预习阁
              </h1>
              <p className="text-xs text-slate-400">
                全词库按单元分卷查阅预习 · 支持听读磨耳朵、遮罩自测与数学心法例题演练
              </p>
            </div>
          </div>

          {/* Subject & Secrets Switcher */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-700/80">
            <button
              type="button"
              onClick={() => {
                setActiveTab('english');
                soundEngine.playClick();
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
                activeTab === 'english'
                  ? 'bg-cyan-500/25 border border-cyan-400/60 text-cyan-200'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <BookOpen className="w-4 h-4" /> 英语词卷 (6282词)
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoPlayIdx(null);
                setActiveTab('math');
                soundEngine.playClick();
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
                activeTab === 'math'
                  ? 'bg-amber-500/25 border border-amber-400/60 text-amber-200'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Calculator className="w-4 h-4" /> 数学心法 (算道三卷)
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoPlayIdx(null);
                if (activeTab === 'english' || activeTab === 'math') {
                  setSecretSubject(activeTab);
                }
                setActiveTab('secrets');
                soundEngine.playClick();
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
                activeTab === 'secrets'
                  ? 'bg-gradient-to-r from-amber-500/30 to-purple-500/30 border border-amber-400/70 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.2)]'
                  : 'text-amber-300/80 hover:text-amber-200 border border-transparent'
              }`}
            >
              <ScrollText className="w-4 h-4" /> 悟道秘籍
            </button>
          </div>
        </div>
      </header>

      {/* ===== MAIN CONTENT ===== */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-5 space-y-4">
        {activeTab === 'english' ? (
          <>
            {/* Book Tabs (K-12 + High-Tier Retreat Exams) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {ALL_VOCAB_BOOKS.map((book) => {
                const maxU = manifest?.books[book.id]?.units ?? DEFAULT_BOOK_UNITS[book.id];
                const totalCount =
                  manifest?.books[book.id]?.count ?? maxU * 50;
                const clearedLen = isK12BookId(book.id)
                  ? (englishCampaign[book.id]?.clearedUnits?.length ?? 0)
                  : (retreatProgress?.[book.id]?.full?.clearedUnits?.length ?? 0);
                const active = activeBook === book.id;
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => handleSelectBook(book.id)}
                    className={`rounded-2xl p-3 border text-left transition cursor-pointer ${
                      active
                        ? 'bg-cyan-500/15 border-cyan-400 shadow-[0_0_24px_rgba(34,211,238,0.16)]'
                        : 'bg-slate-900/85 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-gradient-to-r ${book.color} text-slate-950`}
                      >
                        {book.tag}
                      </span>
                      <span className="text-[11px] font-mono font-bold text-emerald-300">
                        {clearedLen}/{maxU} 卷
                      </span>
                    </div>
                    <div className="font-serif-sc text-sm font-bold text-white mt-1.5 truncate">
                      {book.name}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                      {maxU} 卷 · {totalCount} 词
                    </div>
                  </button>
                );
              })}
            </div>

            {/* 2-Pane Unit Directory + Word Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-4 items-start">
              {/* Left: Volume List */}
              <aside className="rounded-2xl bg-slate-900/90 border border-slate-800 p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between px-1 pb-1.5 border-b border-slate-800">
                  <span className="text-xs font-bold text-slate-300">
                    分卷目录（共 {maxUnitsForBook} 卷）
                  </span>
                  <span className="text-[11px] text-cyan-300 font-mono">
                    当前第 {activeUnit} 卷
                  </span>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-1 gap-1.5 max-h-[190px] lg:max-h-[calc(100vh-300px)] overflow-y-auto pr-1">
                  {Array.from({ length: maxUnitsForBook }, (_, i) => i + 1).map((u) => {
                    const isSelected = activeUnit === u;
                    const isCleared = bookProgress.clearedUnits.includes(u);
                    const isCurrentStage = bookProgress.unlockedUnit === u;
                    const sec = getCodexSection(u);
                    return (
                      <button
                        key={u}
                        type="button"
                        onClick={() => {
                          setActiveUnit(u);
                          soundEngine.playClick();
                        }}
                        className={`px-2.5 py-2 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-1 ${
                          isSelected
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100 font-bold'
                            : sec?.kind === 'nce'
                              ? 'bg-fuchsia-950/30 border-fuchsia-500/35 text-fuchsia-100 hover:border-fuchsia-400'
                              : 'bg-slate-950/70 border-slate-800/90 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <span className="text-xs whitespace-nowrap flex items-center gap-1">
                          第 {u} 卷
                          {sec && (
                            <span
                              className={`hidden lg:inline-block px-1 py-0.2 rounded text-[9px] font-bold ${
                                sec.kind === 'nce'
                                  ? 'bg-fuchsia-500/30 text-fuchsia-200'
                                  : sec.kind === 'exam'
                                    ? 'bg-amber-500/25 text-amber-200'
                                    : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {sec.short}
                            </span>
                          )}
                        </span>
                        <span className="hidden lg:inline-flex items-center gap-1 text-[10px] shrink-0">
                          {isCleared ? (
                            <span className="text-emerald-300 flex items-center gap-0.5 font-bold">
                              <CheckCircle2 className="w-3 h-3" /> 已通
                            </span>
                          ) : isCurrentStage ? (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 font-bold">
                              当前关
                            </span>
                          ) : (
                            <span className="text-slate-500">预习</span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </aside>

              {/* Right: Active Unit Study Area */}
              <section className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 md:p-5 space-y-4">
                {/* Unit Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-serif-sc text-xl font-bold text-white">
                        {activeBookMeta.name} · 第 {activeUnit} 卷
                      </h2>
                      {activeUnitSection && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-extrabold border ${
                            activeUnitSection.kind === 'nce'
                              ? 'bg-fuchsia-500/20 border-fuchsia-400/50 text-fuchsia-200'
                              : activeUnitSection.kind === 'exam'
                                ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                                : 'bg-sky-500/15 border-sky-400/40 text-sky-200'
                          }`}
                        >
                          {activeUnitSection.title}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 text-xs font-bold">
                        本卷 {unitWords.length} 词
                      </span>
                      {wrongCountInUnit > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-400/40 text-rose-200 text-xs font-bold">
                          含 {wrongCountInUnit} 个错词重点
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      点击任意词卡即可朗读发音；开启「遮罩自测」后，点击词卡翻开检验记忆
                    </p>
                  </div>

                  {unitUnlocked ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playSlash(false);
                        setAutoPlayIdx(null);
                        onStartEnglishUnit(activeBook, activeUnit, maxUnitsForBook);
                      }}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg cursor-pointer"
                    >
                      <Swords className="w-4 h-4" /> 学完直接闯第 {activeUnit} 关
                    </button>
                  ) : (
                    <span className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-slate-400 text-xs font-bold">
                      提前预习卷（单人闯关已解锁至第 {bookProgress.unlockedUnit} 关）
                    </span>
                  )}
                </div>

                {/* Study Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  {/* Mask Mode Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'none', label: '全显背诵', icon: Eye },
                        { id: 'hide_zh', label: '遮中文 · 看词忆义', icon: EyeOff },
                        { id: 'hide_en', label: '遮英文 · 看义忆词', icon: EyeOff },
                      ] as const
                    ).map((m) => {
                      const Icon = m.icon;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setMaskMode(m.id);
                            setRevealedIds({});
                            soundEngine.playClick();
                          }}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            maskMode === m.id
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                              : 'bg-slate-950/75 border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" /> {m.label}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      disabled={filteredWords.length === 0}
                      onClick={() => {
                        if (autoPlayIdx !== null) {
                          setAutoPlayIdx(null);
                          soundEngine.stopSpeaking();
                        } else {
                          setAutoPlayIdx(0);
                        }
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        autoPlayIdx !== null
                          ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                          : 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200 hover:bg-emerald-500/25'
                      }`}
                    >
                      {autoPlayIdx !== null ? (
                        <>
                          <Square className="w-3.5 h-3.5" /> 停止连播 ({autoPlayIdx + 1}/{filteredWords.length})
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" /> 连播磨耳朵
                        </>
                      )}
                    </button>
                  </div>

                  {/* Search Box */}
                  <div className="relative w-full sm:w-56">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      placeholder="搜索本卷单词或释义..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-cyan-400 text-xs text-slate-100 outline-none"
                    />
                  </div>
                </div>

                {/* Word Grid */}
                {loadingWords ? (
                  <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-400">
                    <Loader2 className="w-7 h-7 animate-spin text-cyan-400" />
                    <span className="text-xs">正在展开第 {activeUnit} 卷经书...</span>
                  </div>
                ) : filteredWords.length === 0 ? (
                  <div className="py-14 text-center text-sm text-slate-400">
                    本卷中未找到匹配「{searchText}」的词条
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                    {filteredWords.map((word, idx) => {
                      const isWrong = Boolean(wrongWords[word.id]);
                      const isSpeaking = autoPlayIdx === idx;
                      const isRevealed = Boolean(revealedIds[word.id]);
                      const hideEn = maskMode === 'hide_en' && !isRevealed;
                      const hideZh = maskMode === 'hide_zh' && !isRevealed;

                      return (
                        <div
                          key={word.id}
                          onMouseEnter={() => soundEngine.prefetchWord(word.word)}
                          onClick={() => toggleRevealCard(word)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggleRevealCard(word);
                            }
                          }}
                          className={`group rounded-xl p-3 border transition cursor-pointer flex flex-col justify-between gap-1.5 ${
                            isSpeaking
                              ? 'bg-emerald-500/15 border-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.2)]'
                              : isWrong
                                ? 'bg-rose-950/25 border-rose-500/40 hover:border-rose-400'
                                : 'bg-slate-950/75 border-slate-800/90 hover:border-cyan-400/60'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-mono text-slate-500">
                                  #{String(idx + 1).padStart(2, '0')}
                                </span>
                                {hideEn ? (
                                  <span className="px-2 py-0.5 rounded bg-slate-800 border border-dashed border-amber-400/50 text-amber-200/90 text-xs font-bold">
                                    点击显词
                                  </span>
                                ) : (
                                  <span className="font-bold text-base text-white tracking-wide truncate">
                                    {word.word}
                                  </span>
                                )}
                              </div>
                              {!hideEn && (word.phonetic || (word.pos && word.pos !== 'word')) && (
                                <div className="text-[11px] text-cyan-300/80 font-mono mt-0.5 truncate">
                                  {word.phonetic}
                                  {word.pos && word.pos !== 'word' ? ` · ${word.pos}` : ''}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {isWrong && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/45 text-rose-200 text-[10px] font-bold">
                                  错词
                                </span>
                              )}
                              <button
                                type="button"
                                aria-label={`朗读 ${word.word}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  soundEngine.speakWord(word.word);
                                }}
                                className="p-1.5 rounded-lg bg-slate-900 border border-slate-700/80 hover:border-cyan-400 text-cyan-300 cursor-pointer"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="pt-1 border-t border-slate-800/80">
                            {hideZh ? (
                              <span className="inline-block px-2 py-0.5 rounded bg-slate-800 border border-dashed border-amber-400/50 text-amber-200/90 text-xs font-bold">
                                点击显义
                              </span>
                            ) : (
                              <p className="text-xs sm:text-sm text-slate-200 leading-snug">
                                {word.meaning}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </>
        ) : activeTab === 'math' ? (
          /* ===== MATH CODEX VIEW ===== */
          <>
            {/* Grade Volume Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {MATH_GRADES.map((g) => {
                const active = activeMathGrade === g.id;
                const chapterCount = getMathChaptersByGrade(g.id).length;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => handleSelectMathGrade(g.id)}
                    className={`rounded-2xl p-3.5 border text-left transition cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.16)]'
                        : 'bg-slate-900/85 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-gradient-to-r ${g.color} text-slate-950`}
                      >
                        {g.tag}
                      </span>
                      <span className="text-xs font-mono font-bold text-amber-300">
                        共 {chapterCount} 卷心法
                      </span>
                    </div>
                    <div className="font-serif-sc text-base font-bold text-white mt-1.5">
                      {g.name}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{g.topics}</div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4 items-start">
              {/* Left: Math Chapter List */}
              <aside className="rounded-2xl bg-slate-900/90 border border-slate-800 p-3 flex flex-col gap-1.5">
                <div className="flex items-center justify-between px-1 pb-1.5 border-b border-slate-800">
                  <span className="text-xs font-bold text-slate-300">
                    {activeMathMeta.name} · 心法分卷
                  </span>
                </div>
                {mathChapters.map((ch) => {
                  const selected = !showTimesTable && activeMathChapter?.id === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        setShowTimesTable(false);
                        setActiveMathChapterId(ch.id);
                        soundEngine.playClick();
                      }}
                      className={`px-3 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                        selected
                          ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                          : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="text-xs font-bold">
                        第 {ch.volume} 卷 · {ch.title}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{ch.subtitle}</div>
                    </button>
                  );
                })}

                {activeMathGrade === 'math_low' && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowTimesTable(true);
                      soundEngine.playClick();
                    }}
                    className={`mt-1 px-3 py-2.5 rounded-xl border text-left transition cursor-pointer flex items-center gap-2 ${
                      showTimesTable
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100'
                        : 'bg-slate-950/70 border-cyan-500/30 text-cyan-200 hover:border-cyan-400/60'
                    }`}
                  >
                    <Grid3X3 className="w-4 h-4 text-cyan-300 shrink-0" />
                    <div>
                      <div className="text-xs font-bold">附录 · 九九乘法口诀阵</div>
                      <div className="text-[11px] text-slate-400">点击格子联动看乘除互逆</div>
                    </div>
                  </button>
                )}
              </aside>

              {/* Right: Chapter Detail OR Interactive 9x9 Table */}
              <section className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 md:p-6 space-y-4">
                {showTimesTable && activeMathGrade === 'math_low' ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                      <div>
                        <h2 className="font-serif-sc text-xl font-bold text-cyan-200">
                          九九乘法互动口诀阵
                        </h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                          点击任意格子，同步查看乘法口诀与对应两道表内除法
                        </p>
                      </div>
                      <div className="px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-400/45 text-amber-200 text-xs sm:text-sm font-bold">
                        {selectedCell.r} × {selectedCell.c} = {selectedCell.r * selectedCell.c}
                        <span className="mx-2 text-slate-500">|</span>
                        {selectedCell.r * selectedCell.c} ÷ {selectedCell.r} = {selectedCell.c}
                        {selectedCell.r !== selectedCell.c && (
                          <>
                            <span className="mx-1.5 text-slate-500">·</span>
                            {selectedCell.r * selectedCell.c} ÷ {selectedCell.c} = {selectedCell.r}
                          </>
                        )}
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <div className="grid grid-cols-9 gap-1.5 min-w-[540px]">
                        {Array.from({ length: 9 }, (_, rIdx) => {
                          const r = rIdx + 1;
                          return Array.from({ length: 9 }, (_, cIdx) => {
                            const c = cIdx + 1;
                            if (c > r) {
                              return <div key={`${r}-${c}`} className="h-10" />;
                            }
                            const isSelected =
                              (selectedCell.r === r && selectedCell.c === c) ||
                              (selectedCell.r === c && selectedCell.c === r);
                            return (
                              <button
                                key={`${r}-${c}`}
                                type="button"
                                onClick={() => {
                                  setSelectedCell({ r: c, c: r });
                                  soundEngine.playClick();
                                }}
                                className={`h-10 rounded-lg border text-xs font-mono font-bold transition cursor-pointer ${
                                  isSelected
                                    ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md'
                                    : 'bg-slate-950/80 border-slate-800 text-slate-200 hover:border-cyan-400/60'
                                }`}
                              >
                                {c}×{r}={c * r}
                              </button>
                            );
                          });
                        })}
                      </div>
                    </div>
                  </div>
                ) : activeMathChapter ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                      <div>
                        <span className="text-xs font-bold text-amber-300">
                          {activeMathMeta.name} · 第 {activeMathChapter.volume} 卷
                        </span>
                        <h2 className="font-serif-sc text-2xl font-bold text-white mt-0.5">
                          {activeMathChapter.title}
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playSlash(false);
                          onStartMathGrade(activeMathGrade);
                        }}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg cursor-pointer"
                      >
                        <Swords className="w-4 h-4" /> 前往{activeMathMeta.name}实战
                      </button>
                    </div>

                    {/* Formula Card */}
                    <div className="rounded-2xl p-4 bg-gradient-to-r from-amber-500/15 via-slate-950 to-cyan-500/10 border border-amber-400/40">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300 mb-1">
                        <Sparkles className="w-4 h-4" /> 核心口诀 / 公式
                      </div>
                      <p className="text-sm sm:text-base font-bold text-white leading-relaxed">
                        {activeMathChapter.formula}
                      </p>
                    </div>

                    {/* Steps */}
                    <div className="rounded-2xl p-4 bg-slate-950/75 border border-slate-800 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-300">
                        <Lightbulb className="w-4 h-4" /> 三步解题心法
                      </div>
                      <ol className="space-y-2">
                        {activeMathChapter.steps.map((step, i) => (
                          <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-200 leading-relaxed">
                            <span className="w-5 h-5 rounded-full bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
                              {i + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>

                    {/* Pitfall */}
                    <div className="rounded-2xl p-3.5 bg-rose-500/10 border border-rose-400/35 flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                      <div className="text-xs sm:text-sm text-rose-100 leading-relaxed">
                        <span className="font-bold text-rose-300">易错避坑：</span>
                        {activeMathChapter.pitfall}
                      </div>
                    </div>

                    {/* Live Example Drill */}
                    {liveExample && (
                      <div className="rounded-2xl p-4 bg-slate-950/90 border border-emerald-400/40 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                            <Calculator className="w-4 h-4" /> 随堂例题演练（先心算，再核对解析）
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setLiveExample(activeMathChapter.generateExample());
                              setShowExampleAnswer(false);
                              soundEngine.playClick();
                            }}
                            className="flex items-center gap-1 px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> 换一道例题
                          </button>
                        </div>

                        <div className="text-xl sm:text-2xl font-mono font-black text-white py-2 px-3 rounded-xl bg-slate-900 border border-slate-800 text-center">
                          {liveExample.prompt}
                        </div>

                        {showExampleAnswer ? (
                          <div className="rounded-xl p-3 bg-emerald-500/15 border border-emerald-400/40 space-y-1">
                            <div className="text-sm font-extrabold text-emerald-200">
                              参考答案：{liveExample.answer}
                            </div>
                            <div className="text-xs text-slate-200 leading-relaxed">
                              {liveExample.explanation}
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setShowExampleAnswer(true);
                              soundEngine.playCorrect(false);
                            }}
                            className="w-full py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-xs sm:text-sm font-bold cursor-pointer"
                          >
                            揭晓答案与心法解析
                          </button>
                        )}
                      </div>
                    )}
                  </>
                ) : null}
              </section>
            </div>
          </>
        ) : (
          /* ===== ENLIGHTENMENT SECRETS VIEW (悟道秘籍) ===== */
          <>
            {/* English / Math Secret Subject Toggle */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setSecretSubject('english');
                  soundEngine.playClick();
                }}
                className={`rounded-2xl p-4 border text-left transition cursor-pointer flex items-center justify-between gap-3 ${
                  secretSubject === 'english'
                    ? 'bg-cyan-500/15 border-cyan-400 shadow-[0_0_24px_rgba(34,211,238,0.16)]'
                    : 'bg-slate-900/85 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-gradient-to-r from-cyan-400 to-blue-400 text-slate-950">
                      英语真经
                    </span>
                    <span className="text-xs font-bold text-cyan-300">共 4 篇 · 全部例词支持离线秒速点读</span>
                  </div>
                  <div className="font-serif-sc text-lg font-bold text-white mt-1">
                    英语悟道秘籍 · 音标 / 自然拼读 / 速记法门
                  </div>
                </div>
                <BookOpen className="w-6 h-6 text-cyan-300 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setSecretSubject('math');
                  soundEngine.playClick();
                }}
                className={`rounded-2xl p-4 border text-left transition cursor-pointer flex items-center justify-between gap-3 ${
                  secretSubject === 'math'
                    ? 'bg-amber-500/15 border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.16)]'
                    : 'bg-slate-900/85 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-gradient-to-r from-amber-300 to-orange-400 text-slate-950">
                      算道真经
                    </span>
                    <span className="text-xs font-bold text-amber-300">共 4 篇 · 小学 1~6 年级全覆盖</span>
                  </div>
                  <div className="font-serif-sc text-lg font-bold text-white mt-1">
                    数学悟道秘籍 · 公式大全 / 单位换算 / 速算宝表
                  </div>
                </div>
                <Calculator className="w-6 h-6 text-amber-300 shrink-0" />
              </button>
            </div>

            {secretSubject === 'english' ? (
              <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4 items-start">
                {/* Left: English Secrets Menu */}
                <aside className="rounded-2xl bg-slate-900/90 border border-slate-800 p-3 flex flex-col gap-1.5">
                  <div className="px-1 pb-1.5 border-b border-slate-800 text-xs font-bold text-cyan-300">
                    英语悟道真经目录
                  </div>
                  {ENGLISH_SECRET_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setActiveEnglishSecret(tab.id);
                        soundEngine.playClick();
                      }}
                      className={`px-3 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                        activeEnglishSecret === tab.id
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100'
                          : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="text-xs font-bold">
                        {tab.volume} · {tab.title}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{tab.subtitle}</div>
                    </button>
                  ))}
                </aside>

                {/* Right: English Secret Content */}
                <section className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 md:p-6 space-y-5">
                  {activeEnglishSecret === 'ipa' && (
                    <>
                      <div className="border-b border-slate-800 pb-3">
                        <h2 className="font-serif-sc text-2xl font-bold text-white">
                          48 个国际音标真经（点击任意卡片即刻离线朗读例词）
                        </h2>
                        <p className="text-xs text-slate-400 mt-1">
                          20 个元音（12 单元音 + 8 双元音）+ 28 个辅音（10 组清浊成对 + 8 个鼻音流音半元音），掌握音标即可自主拼读任何新词。
                        </p>
                      </div>

                      {IPA_GROUPS.map((group) => (
                        <div key={group.id} className="space-y-2.5">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h3 className="text-sm sm:text-base font-bold text-amber-200">
                              {group.title}
                            </h3>
                            <span className="text-[11px] text-slate-400">{group.subtitle}</span>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2">
                            {group.items.map((item) => (
                              <button
                                key={item.symbol}
                                type="button"
                                onMouseEnter={() => soundEngine.prefetchWord(item.word)}
                                onClick={() => soundEngine.speakWord(item.word)}
                                className="rounded-xl p-2.5 bg-slate-950/85 border border-slate-800 hover:border-cyan-400/70 text-left transition cursor-pointer flex flex-col justify-between gap-1.5"
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-mono text-lg font-black text-cyan-300">
                                    {item.symbol}
                                  </span>
                                  <Volume2 className="w-3.5 h-3.5 text-slate-400" />
                                </div>
                                <div className="text-[11px] text-slate-400 leading-snug">
                                  {item.tip}
                                </div>
                                <div className="pt-1 border-t border-slate-800/80 flex items-baseline justify-between gap-1">
                                  <span className="text-xs font-bold text-white">{item.word}</span>
                                  <span className="text-[11px] text-amber-200/90">{item.meaning}</span>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </>
                  )}

                  {activeEnglishSecret === 'phonics' && (
                    <>
                      <div className="border-b border-slate-800 pb-3">
                        <h2 className="font-serif-sc text-2xl font-bold text-white">
                          自然拼读法门（Phonics · 见词能读、听音能拼）
                        </h2>
                        <p className="text-xs text-slate-400 mt-1">
                          英语中约 80% 单词符合自然拼读规律。先吃透「五大元音魔法 e」，再熟记 12 组高频字母组合！
                        </p>
                      </div>

                      {/* Magic E Comparison */}
                      <div className="space-y-2.5">
                        <h3 className="text-sm sm:text-base font-bold text-amber-200 flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-amber-300" /> 五大元音长短音 · 「魔法 e」口诀（词尾不发音的 e 让前面元音发字母本音！）
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5">
                          {PHONICS_MAGIC_E.map((row) => (
                            <div
                              key={row.vowel}
                              className="rounded-xl p-3 bg-slate-950/85 border border-slate-800 space-y-2"
                            >
                              <div className="text-center font-mono text-base font-black text-amber-300">
                                {row.vowel}
                              </div>
                              <button
                                type="button"
                                onClick={() => soundEngine.speakWord(row.shortWord)}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-cyan-400 text-left cursor-pointer flex items-center justify-between"
                              >
                                <div>
                                  <div className="text-[10px] text-slate-400">短音 {row.shortSound}</div>
                                  <div className="text-xs font-bold text-white">
                                    {row.shortWord} <span className="text-slate-400 font-normal">{row.shortMeaning}</span>
                                  </div>
                                </div>
                                <Volume2 className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                              </button>
                              <button
                                type="button"
                                onClick={() => soundEngine.speakWord(row.longWord)}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/35 hover:border-cyan-400 text-left cursor-pointer flex items-center justify-between"
                              >
                                <div>
                                  <div className="text-[10px] text-cyan-300">魔法e长音 {row.longSound}</div>
                                  <div className="text-xs font-bold text-white">
                                    {row.longWord} <span className="text-slate-300 font-normal">{row.longMeaning}</span>
                                  </div>
                                </div>
                                <Volume2 className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* High-frequency Letter Combos */}
                      <div className="space-y-2.5">
                        <h3 className="text-sm sm:text-base font-bold text-cyan-200">
                          高频字母组合发音表（点击例词立即跟读）
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {PHONICS_COMBOS.map((combo) => (
                            <div
                              key={combo.letters}
                              className="rounded-xl p-3 bg-slate-950/85 border border-slate-800 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="px-2.5 py-0.5 rounded-lg bg-purple-500/20 border border-purple-400/45 font-mono text-sm font-black text-purple-200">
                                  {combo.letters}
                                </span>
                                <span className="font-mono text-sm font-bold text-cyan-300">
                                  {combo.sound}
                                </span>
                              </div>
                              <p className="text-xs text-slate-400">{combo.rule}</p>
                              <div className="flex flex-wrap gap-1.5">
                                {combo.examples.map((ex) => (
                                  <button
                                    key={ex.word}
                                    type="button"
                                    onClick={() => soundEngine.speakWord(ex.word)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 hover:border-cyan-400 text-xs text-white cursor-pointer"
                                  >
                                    <span className="font-bold">{ex.word}</span>
                                    <span className="text-slate-400">{ex.meaning}</span>
                                    <Volume2 className="w-3 h-3 text-cyan-300" />
                                  </button>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  {activeEnglishSecret === 'mnemonic' && (
                    <>
                      <div className="border-b border-slate-800 pb-3">
                        <h2 className="font-serif-sc text-2xl font-bold text-white">
                          单词速记四大法门（告别死记硬背）
                        </h2>
                        <p className="text-xs text-slate-400 mt-1">
                          从小学到高考通用：词根词缀扩量、音节切分保拼写、形近对比防失分、艾宾浩斯锁记忆。
                        </p>
                      </div>

                      <div className="space-y-4">
                        {VOCAB_MNEMONIC_METHODS.map((m) => (
                          <div
                            key={m.title}
                            className="rounded-2xl p-4 bg-slate-950/80 border border-slate-800 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="font-serif-sc text-base sm:text-lg font-bold text-amber-200">
                                {m.title}
                              </h3>
                              <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 text-[11px] font-bold">
                                {m.tag}
                              </span>
                            </div>
                            <p className="text-xs sm:text-sm text-slate-300">{m.summary}</p>
                            <div className="space-y-2">
                              {m.items.map((item) => (
                                <div
                                  key={item.label}
                                  className="rounded-xl px-3 py-2 bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-2"
                                >
                                  <div className="space-y-0.5">
                                    <div className="text-xs sm:text-sm font-bold text-white">
                                      {item.label}
                                    </div>
                                    <div className="text-xs text-slate-400">{item.detail}</div>
                                  </div>
                                  {item.sampleWord && (
                                    <button
                                      type="button"
                                      onClick={() => soundEngine.speakWord(item.sampleWord!)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 hover:border-cyan-400 text-xs font-bold text-cyan-200 cursor-pointer shrink-0"
                                    >
                                      <Volume2 className="w-3.5 h-3.5" /> {item.sampleWord}
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {activeEnglishSecret === 'grammar' && (
                    <>
                      <div className="border-b border-slate-800 pb-3">
                        <h2 className="font-serif-sc text-2xl font-bold text-white">
                          词性与高频变形速查口诀
                        </h2>
                        <p className="text-xs text-slate-400 mt-1">
                          看懂词尾变形规律，单复数与比较级考题一秒辨认原形。
                        </p>
                      </div>
                      <div className="space-y-4">
                        {ENGLISH_GRAMMAR_QUICK.map((sec) => (
                          <div
                            key={sec.title}
                            className="rounded-2xl p-4 bg-slate-950/80 border border-slate-800 space-y-2.5"
                          >
                            <h3 className="font-serif-sc text-base font-bold text-amber-200">
                              {sec.title}
                            </h3>
                            <div className="space-y-2">
                              {sec.rules.map((r) => (
                                <div
                                  key={r.rule}
                                  className="rounded-xl p-3 bg-slate-900/90 border border-slate-800 space-y-1"
                                >
                                  <div className="text-xs sm:text-sm font-bold text-cyan-200">
                                    {r.rule}
                                  </div>
                                  <div className="text-xs text-slate-300 font-mono">{r.examples}</div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </section>
              </div>
            ) : (
              /* ===== MATH SECRETS ===== */
              <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4 items-start">
                {/* Left: Math Secrets Menu */}
                <aside className="rounded-2xl bg-slate-900/90 border border-slate-800 p-3 flex flex-col gap-1.5">
                  <div className="px-1 pb-1.5 border-b border-slate-800 text-xs font-bold text-amber-300">
                    数学悟道真经目录
                  </div>
                  {MATH_SECRET_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setActiveMathSecret(tab.id);
                        soundEngine.playClick();
                      }}
                      className={`px-3 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                        activeMathSecret === tab.id
                          ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                          : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="text-xs font-bold">
                        {tab.volume} · {tab.title}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{tab.subtitle}</div>
                    </button>
                  ))}
                </aside>

                {/* Right: Math Secret Content */}
                <section className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 md:p-6 space-y-5">
                  {activeMathSecret === 'formulas' && (
                    <>
                      <div className="border-b border-slate-800 pb-3">
                        <h2 className="font-serif-sc text-2xl font-bold text-white">
                          小学数学核心公式大全
                        </h2>
                        <p className="text-xs text-slate-400 mt-1">
                          涵盖平面几何、立体几何与高频应用题数量关系，一页速查不遗漏。
                        </p>
                      </div>
                      <div className="space-y-4">
                        {MATH_FORMULA_GROUPS.map((grp) => (
                          <div
                            key={grp.id}
                            className="rounded-2xl p-4 bg-slate-950/80 border border-slate-800 space-y-3"
                          >
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <h3 className="font-serif-sc text-base sm:text-lg font-bold text-amber-200">
                                {grp.title}
                              </h3>
                              <span className="text-[11px] text-slate-400">{grp.subtitle}</span>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                              {grp.items.map((item) => (
                                <div
                                  key={item.name}
                                  className="rounded-xl p-3 bg-slate-900/90 border border-slate-800 space-y-1"
                                >
                                  <div className="text-xs font-extrabold text-cyan-300">
                                    {item.name}
                                  </div>
                                  <div className="text-xs sm:text-sm font-mono font-bold text-white leading-relaxed">
                                    {item.formula}
                                  </div>
                                  {item.note && (
                                    <div className="text-[11px] text-slate-400">{item.note}</div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {activeMathSecret === 'units' && (
                    <>
                      <div className="border-b border-slate-800 pb-3 space-y-2">
                        <h2 className="font-serif-sc text-2xl font-bold text-white">
                          常用单位换算全景速查表
                        </h2>
                        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-400/45 text-amber-200 text-xs sm:text-sm font-bold">
                          <Sparkles className="w-4 h-4 shrink-0" />
                          万能总口诀：大单位化小单位「乘进率」（小数点右移）；小单位化大单位「除进率」（小数点左移）
                        </div>
                      </div>
                      <div className="space-y-3.5">
                        {UNIT_CONVERSION_GROUPS.map((grp) => (
                          <div
                            key={grp.id}
                            className="rounded-2xl p-4 bg-slate-950/80 border border-slate-800 space-y-2.5"
                          >
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <h3 className="font-serif-sc text-base font-bold text-cyan-200">
                                {grp.title}
                              </h3>
                              <span className="text-[11px] text-amber-300/90">{grp.stepRule}</span>
                            </div>
                            <div className="space-y-1.5">
                              {grp.rows.map((r) => (
                                <div
                                  key={r.from}
                                  className="rounded-xl px-3 py-2 bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
                                >
                                  <span className="font-mono font-bold text-amber-200">
                                    {r.from} = <span className="text-white">{r.equals}</span>
                                  </span>
                                  {r.note && <span className="text-[11px] text-slate-400">{r.note}</span>}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {activeMathSecret === 'laws' && (
                    <>
                      <div className="border-b border-slate-800 pb-3">
                        <h2 className="font-serif-sc text-2xl font-bold text-white">
                          运算定律与高频速算宝表
                        </h2>
                        <p className="text-xs text-slate-400 mt-1">
                          熟背分数/小数/百分数互化与平方立方表，高段小数、百分数与圆面积计算提速一倍！
                        </p>
                      </div>

                      {/* Arithmetic Laws */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {MATH_ARITHMETIC_LAWS.map((law) => (
                          <div
                            key={law.name}
                            className="rounded-xl p-3 bg-slate-950/85 border border-slate-800 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-extrabold text-amber-300">{law.name}</span>
                              <span className="text-xs font-mono font-bold text-cyan-200">{law.expr}</span>
                            </div>
                            <p className="text-xs text-slate-400">{law.tip}</p>
                          </div>
                        ))}
                      </div>

                      {/* Fraction / Decimal / Percent Table */}
                      <div className="rounded-2xl p-4 bg-slate-950/80 border border-slate-800 space-y-2.5">
                        <h3 className="text-sm font-bold text-emerald-300">
                          必背分数 · 小数 · 百分数互化表
                        </h3>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                          {MATH_FRACTION_PERCENT_TABLE.map((row) => (
                            <div
                              key={row.frac}
                              className="rounded-xl px-3 py-2 bg-slate-900 border border-slate-800 text-center font-mono text-xs font-bold"
                            >
                              <span className="text-amber-300">{row.frac}</span>
                              <span className="text-slate-500 mx-1">=</span>
                              <span className="text-white">{row.dec}</span>
                              <span className="text-slate-500 mx-1">=</span>
                              <span className="text-emerald-300">{row.pct}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Squares / Cubes / Pi */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="rounded-2xl p-3.5 bg-slate-950/80 border border-slate-800 space-y-2">
                          <h4 className="text-xs font-bold text-cyan-300">常用平方（11²~20²）</h4>
                          <div className="flex flex-wrap gap-1.5">
                            {MATH_POWER_PI_TABLES.squares.map((s) => (
                              <span
                                key={s}
                                className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 font-mono text-xs text-slate-100"
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="rounded-2xl p-3.5 bg-slate-950/80 border border-slate-800 space-y-2">
                          <h4 className="text-xs font-bold text-purple-300">常用立方（正方体体积）</h4>
                          <div className="flex flex-wrap gap-1.5">
                            {MATH_POWER_PI_TABLES.cubes.map((c) => (
                              <span
                                key={c}
                                className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 font-mono text-xs text-slate-100"
                              >
                                {c}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="rounded-2xl p-3.5 bg-slate-950/80 border border-slate-800 space-y-2">
                          <h4 className="text-xs font-bold text-amber-300">常用 π 倍表（π≈3.14）</h4>
                          <div className="flex flex-wrap gap-1.5">
                            {MATH_POWER_PI_TABLES.pis.map((p) => (
                              <span
                                key={p}
                                className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 font-mono text-xs text-slate-100"
                              >
                                {p}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {activeMathSecret === 'primes' && (
                    <>
                      <div className="border-b border-slate-800 pb-3">
                        <h2 className="font-serif-sc text-2xl font-bold text-white">
                          整除特征速判与 100 以内质数阵
                        </h2>
                        <p className="text-xs text-slate-400 mt-1">
                          约分、通分、求最大公因数和最小公倍数时的极速判别秘籍。
                        </p>
                      </div>

                      <div className="space-y-2">
                        {MATH_DIVISIBILITY_RULES.map((item) => (
                          <div
                            key={item.divisor}
                            className="rounded-xl px-4 py-2.5 bg-slate-950/85 border border-slate-800 flex flex-wrap items-center gap-2"
                          >
                            <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/45 text-amber-200 text-xs font-extrabold">
                              {item.divisor}
                            </span>
                            <span className="text-xs sm:text-sm text-slate-200">{item.rule}</span>
                          </div>
                        ))}
                      </div>

                      <div className="rounded-2xl p-4 bg-slate-950/80 border border-slate-800 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-bold text-cyan-200">
                            100 以内全部 25 个质数（1 既不是质数也不是合数，2 是唯一偶质数）
                          </h3>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {PRIMES_UNDER_100.map((n) => (
                            <span
                              key={n}
                              className={`w-10 h-10 rounded-xl font-mono text-sm font-black flex items-center justify-center border ${
                                n === 2
                                  ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                                  : 'bg-slate-900 border-cyan-500/35 text-cyan-200'
                              }`}
                            >
                              {n}
                            </span>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
