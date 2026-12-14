import React from 'react';
import { Keyboard } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { soundEngine } from '../engines/soundEngine';
import { useGameStore } from '../store/useGameStore';
import type { QuestionPreference, SubjectId } from '../types/game';

interface QuestionPreferenceBarProps {
  subjectId?: SubjectId;
  compact?: boolean;
}

export const QuestionPreferenceBar: React.FC<QuestionPreferenceBarProps> = ({
  subjectId = 'english',
  compact = false,
}) => {
  const { questionPreference, setQuestionPreference } = useGameStore(
    useShallow((s) => ({
      questionPreference: s.questionPreference,
      setQuestionPreference: s.setQuestionPreference,
    }))
  );

  const items: Array<{ id: QuestionPreference; label: string; tip: string }> =
    subjectId === 'math'
      ? [
          { id: 'execute_spell', label: '⚔ 填空斩杀（推荐）', tip: '四选一为主，关键回合触发手填答案斩杀' },
          { id: 'choice_only', label: '标准四选一', tip: '全程四选一极速心算' },
          { id: 'pure_spell', label: '纯填空历练', tip: '每题手填精确答案，极限口算训练' },
        ]
      : [
          { id: 'execute_spell', label: '⚔ 拼写斩杀（推荐）', tip: '四选一为主，关键回合触发单词拼写斩杀（短语自动四选一）' },
          { id: 'choice_only', label: '标准四选一', tip: '全程中英/听音四选一' },
          { id: 'pure_spell', label: '纯拼写历练', tip: '纯单词逐个拼写，短语自动降级四选一' },
        ];

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-900/85 border border-slate-800 ${
        compact ? 'px-3 py-2' : 'px-3.5 py-2.5'
      }`}
    >
      <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
        <Keyboard className="w-3.5 h-3.5 text-amber-400" />
        出题流派：
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        {items.map((item) => {
          const active = questionPreference === item.id;
          return (
            <button
              key={item.id}
              type="button"
              title={item.tip}
              onClick={() => {
                soundEngine.playClick();
                setQuestionPreference(item.id);
              }}
              className={`px-3 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                active
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.2)]'
                  : 'bg-slate-950/75 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
