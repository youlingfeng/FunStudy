import React, { useEffect, useState } from 'react';
import { BookOpen, Calculator, Play, Swords, Users, X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { ALL_VOCAB_BOOKS, DEFAULT_BOOK_UNITS } from '../data/vocab';
import { MATH_GRADES } from '../engines/mathQuestionEngine';
import { soundEngine } from '../engines/soundEngine';
import { loadVocabManifest } from '../engines/vocabLoader';
import { useGameStore } from '../store/useGameStore';
import type {
  CoreBookId,
  MathGradeId,
  PvpQuestionCount,
  SubjectId,
  VocabManifest,
} from '../types/game';

export interface LocalPvpLaunchConfig {
  subjectId: SubjectId;
  bookId: CoreBookId;
  unit: number; // 0 = full book random
  mathGradeId: MathGradeId;
  questionCount: PvpQuestionCount;
}

interface LocalPvpSetupModalProps {
  subjectId: SubjectId;
  onStart: (config: LocalPvpLaunchConfig) => void;
  onClose: () => void;
}

const QUESTION_COUNTS: PvpQuestionCount[] = [10, 15, 20, 30];

export const LocalPvpSetupModal: React.FC<LocalPvpSetupModalProps> = ({
  subjectId,
  onStart,
  onClose,
}) => {
  const { selectedBook, selectedMathGrade, pvpQuestionCount, setPvpQuestionCount } = useGameStore(
    useShallow((s) => ({
      selectedBook: s.selectedBook,
      selectedMathGrade: s.selectedMathGrade,
      pvpQuestionCount: s.pvpQuestionCount,
      setPvpQuestionCount: s.setPvpQuestionCount,
    }))
  );

  const [bookId, setBookId] = useState<CoreBookId>(selectedBook);
  const [unit, setUnit] = useState<number>(0);
  const [mathGradeId, setMathGradeId] = useState<MathGradeId>(selectedMathGrade);
  const [questionCount, setQuestionCount] = useState<PvpQuestionCount>(pvpQuestionCount);
  const [manifest, setManifest] = useState<VocabManifest | null>(null);

  useEffect(() => {
    loadVocabManifest().then((m) => {
      if (m) setManifest(m);
    });
  }, []);

  const maxUnits = manifest?.books?.[bookId]?.units ?? DEFAULT_BOOK_UNITS[bookId];

  const handleConfirm = () => {
    soundEngine.playSlash(true);
    setPvpQuestionCount(questionCount);
    onStart({
      subjectId,
      bookId,
      unit,
      mathGradeId,
      questionCount,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-3xl border border-purple-400/45 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 shadow-[0_0_60px_rgba(168,85,247,0.22)] overflow-hidden my-auto">
        <div className="px-5 py-4 border-b border-white/10 bg-gradient-to-r from-purple-600/25 via-fuchsia-600/15 to-indigo-600/20 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-calligraphy text-2xl sm:text-3xl text-purple-100 tracking-wider flex items-center gap-2">
              <Users className="w-6 h-6 text-purple-300" />
              同屏双雄论剑 · 战前选题
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              左(ASDF) vs 右(JKL;) · 极速四选一 · 演武秘境随机开启
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {subjectId === 'english' ? (
            <>
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
                  第一步 · 选择对战词卷（K-12 课纲与高阶副本全开放）
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {ALL_VOCAB_BOOKS.map((b) => {
                    const active = bookId === b.id;
                    const uCnt = manifest?.books?.[b.id]?.units ?? b.defaultUnits;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setBookId(b.id);
                          setUnit(0);
                        }}
                        className={`rounded-xl p-2.5 border text-left transition cursor-pointer ${
                          active
                            ? 'bg-purple-500/20 border-purple-400 shadow-[0_0_16px_rgba(168,85,247,0.22)]'
                            : 'bg-slate-900/80 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-gradient-to-r ${b.color} text-slate-950`}
                        >
                          {b.tag}
                        </span>
                        <div className="text-xs font-bold text-white mt-1 truncate">{b.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{uCnt} 单元</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">
                  第二步 · 抽题单元范围
                </label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(Number(e.target.value))}
                  className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-cyan-200 font-bold outline-none cursor-pointer"
                >
                  <option value={0}>全卷随机（共 {maxUnits} 单元）</option>
                  {Array.from({ length: maxUnits }, (_, i) => i + 1).map((u) => (
                    <option key={u} value={u}>
                      仅抽第 {u} 单元（50 词）
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5 text-amber-400" />
                第一步 · 选择小学数学难度段
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {MATH_GRADES.map((g) => {
                  const active = mathGradeId === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setMathGradeId(g.id);
                      }}
                      className={`rounded-xl p-3 border text-left transition cursor-pointer ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.2)]'
                          : 'bg-slate-900/80 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-gradient-to-r ${g.color} text-slate-950`}
                      >
                        {g.tag}
                      </span>
                      <div className="font-serif-sc font-bold text-sm text-white mt-1.5">{g.name}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{g.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Question count */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5 text-amber-300" />
              {subjectId === 'english' ? '第三步' : '第二步'} · 本局题量（自动分配血量）
            </div>
            <div className="grid grid-cols-4 gap-2">
              {QUESTION_COUNTS.map((cnt) => {
                const active = questionCount === cnt;
                return (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setQuestionCount(cnt);
                    }}
                    className={`py-2 rounded-xl border text-center transition cursor-pointer ${
                      active
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-black'
                        : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-600 font-bold'
                    }`}
                  >
                    <div className="text-sm">{cnt} 题</div>
                    <div className="text-[10px] opacity-80">{cnt * 20} 血</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm font-bold cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-400 via-fuchsia-400 to-amber-300 hover:brightness-110 text-slate-950 font-black text-sm shadow-lg cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              开启 {questionCount} 题同屏对决
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
