import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Crown,
  Edit3,
  Flame,
  KeyRound,
  Layers,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Send,
  Shield,
  Sparkles,
  Swords,
  Ticket,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { getEnglishTotalStages, MATH_TOTAL_STAGES } from '../data/stageProgress';
import { apiClient } from '../engines/apiClient';
import { soundEngine } from '../engines/soundEngine';
import { useGameStore } from '../store/useGameStore';
import type {
  MathGradeId,
  MySectPayload,
  SectBadgeId,
  SectDepartment,
  SectTaskQuestionPref,
  SectTaskRecord,
  SectTaskReportRow,
  SectTaskStartPayload,
  SectTaskTargetMode,
  SubjectId,
  VocabBookId,
} from '../types/game';

interface SectHallProps {
  onBack: () => void;
  onOpenAuth: () => void;
  onOpenGacha: () => void;
  onStartSectTask: (payload: SectTaskStartPayload) => void;
}

type CoreBookId = Exclude<VocabBookId, 'wrong_words'>;

const SECT_BADGES: Array<{ id: SectBadgeId; label: string; emoji: string; grad: string }> = [
  { id: 'qingyun', label: '青云剑宗', emoji: '⚔️', grad: 'from-cyan-400 to-blue-600' },
  { id: 'phoenix', label: '焚天凤鸣', emoji: '🔥', grad: 'from-orange-400 to-rose-600' },
  { id: 'dragon', label: '九霄龙门', emoji: '🐉', grad: 'from-amber-300 to-yellow-600' },
  { id: 'lotus', label: '青莲书院', emoji: '🪷', grad: 'from-emerald-400 to-teal-600' },
  { id: 'thunder', label: '紫霄雷殿', emoji: '⚡', grad: 'from-purple-400 to-indigo-600' },
  { id: 'star', label: '太虚星阁', emoji: '✨', grad: 'from-sky-400 to-violet-600' },
];

const DEPT_PRESETS: Array<{
  name: string;
  levelLabel: string;
  subjectId: SubjectId;
  bookId: CoreBookId;
  unitStart: number;
  unitEnd: number;
  mathGradeId: MathGradeId;
}> = [
  {
    name: '一年级启蒙堂',
    levelLabel: '小学英语 · 第 1~3 单元（入门）',
    subjectId: 'english',
    bookId: 'primary',
    unitStart: 1,
    unitEnd: 3,
    mathGradeId: 'math_low',
  },
  {
    name: '二三年级筑基堂',
    levelLabel: '小学英语 · 第 4~8 单元（基础）',
    subjectId: 'english',
    bookId: 'primary',
    unitStart: 4,
    unitEnd: 8,
    mathGradeId: 'math_low',
  },
  {
    name: '高年级精进堂',
    levelLabel: '小学英语 · 第 9~14 单元（冲刺）',
    subjectId: 'english',
    bookId: 'primary',
    unitStart: 9,
    unitEnd: 14,
    mathGradeId: 'math_mid',
  },
  {
    name: '初中剑意堂',
    levelLabel: '初中英语 · 第 1~15 单元',
    subjectId: 'english',
    bookId: 'middle',
    unitStart: 1,
    unitEnd: 15,
    mathGradeId: 'math_high',
  },
  {
    name: '低段速算堂',
    levelLabel: '小学数学 · 1~2年级低段',
    subjectId: 'math',
    bookId: 'primary',
    unitStart: 1,
    unitEnd: 3,
    mathGradeId: 'math_low',
  },
  {
    name: '中高段神算堂',
    levelLabel: '小学数学 · 3~4年级中段',
    subjectId: 'math',
    bookId: 'primary',
    unitStart: 1,
    unitEnd: 3,
    mathGradeId: 'math_mid',
  },
];

const WEEKDAYS = [
  { id: 1, label: '周一' },
  { id: 2, label: '周二' },
  { id: 3, label: '周三' },
  { id: 4, label: '周四' },
  { id: 5, label: '周五' },
  { id: 6, label: '周六' },
  { id: 0, label: '周日' },
];

function formatDateTime(ts: number): string {
  if (!ts) return '—';
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${m}-${day} ${hh}:${mm}`;
}

function formatDaysLabel(days: number[]): string {
  if (days.length === 7) return '每天';
  const sorted = [...days].sort((a, b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b));
  if (sorted.join(',') === '1,2,3,4,5') return '周一至周五';
  if (sorted.join(',') === '6,0') return '每周末';
  const map: Record<number, string> = { 0: '日', 1: '一', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六' };
  return '周' + sorted.map((d) => map[d]).join('、');
}

export const SectHall: React.FC<SectHallProps> = ({
  onBack,
  onOpenAuth,
  onOpenGacha,
  onStartSectTask,
}) => {
  const { authToken, authUser, gachaTickets } = useGameStore(
    useShallow((s) => ({
      authToken: s.authToken,
      authUser: s.authUser,
      gachaTickets: s.gachaTickets,
    }))
  );

  const [data, setData] = useState<MySectPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'tasks' | 'templates' | 'departments' | 'members'>('tasks');

  // Create / Join forms
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [createCodeInput, setCreateCodeInput] = useState('');
  const [sectNameInput, setSectNameInput] = useState('');
  const [sectMottoInput, setSectMottoInput] = useState('');
  const [sectBadgeInput, setSectBadgeInput] = useState<SectBadgeId>('qingyun');

  // Department Modal
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [editingDept, setEditingDept] = useState<SectDepartment | null>(null);
  const [deptName, setDeptName] = useState('');
  const [deptSubject, setDeptSubject] = useState<SubjectId>('english');
  const [deptBook, setDeptBook] = useState<CoreBookId>('primary');
  const [deptUnitStart, setDeptUnitStart] = useState('1');
  const [deptUnitEnd, setDeptUnitEnd] = useState('3');
  const [deptMathGrade, setDeptMathGrade] = useState<MathGradeId>('math_low');

  // Task / Template Modal
  const [taskModalMode, setTaskModalMode] = useState<'manual' | 'template' | null>(null);
  const [taskTitle, setTaskTitle] = useState('每日词剑历练');
  const [taskTargetMode, setTaskTargetMode] = useState<SectTaskTargetMode>('dept_adaptive');
  const [taskTargetDeptIds, setTaskTargetDeptIds] = useState<string[]>([]);
  const [taskSubject, setTaskSubject] = useState<SubjectId>('english');
  const [taskBook, setTaskBook] = useState<CoreBookId>('primary');
  const [taskUnitStart, setTaskUnitStart] = useState('1');
  const [taskUnitEnd, setTaskUnitEnd] = useState('3');
  const [taskMathGrade, setTaskMathGrade] = useState<MathGradeId>('math_low');
  const [taskCount, setTaskCount] = useState('15');
  const [taskPref, setTaskPref] = useState<SectTaskQuestionPref>('follow_player');
  const [taskPassAcc, setTaskPassAcc] = useState('80');
  const [taskStones, setTaskStones] = useState('80');
  const [taskTickets, setTaskTickets] = useState('1');
  const [taskDueHours, setTaskDueHours] = useState('24');
  const [tplDays, setTplDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [tplTime, setTplTime] = useState('19:00');

  // Task report modal
  const [reportModal, setReportModal] = useState<{
    task: SectTaskRecord;
    rows: SectTaskReportRow[];
  } | null>(null);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((cur) => (cur?.text === text ? null : cur));
    }, 3400);
  }, []);

  const fetchMySect = useCallback(async () => {
    if (!authToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.getMySect(authToken);
      setData(res);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : '读取宗门数据失败');
    } finally {
      setLoading(false);
    }
  }, [authToken, showToast]);

  useEffect(() => {
    fetchMySect();
  }, [fetchMySect]);

  const copyToClipboard = (val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedText(val);
    soundEngine.playClick();
    window.setTimeout(() => setCopiedText((cur) => (cur === val ? null : cur)), 2000);
  };

  const handleJoinSect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || busy) return;
    setBusy(true);
    try {
      const res = await apiClient.joinSect(authToken, joinCodeInput.trim().toUpperCase());
      setData(res);
      setJoinCodeInput('');
      soundEngine.playVictory();
      showToast('ok', `恭喜！已成功拜入宗门【${res.sect?.name}】`);
    } catch (err) {
      soundEngine.playWrong();
      showToast('err', err instanceof Error ? err.message : '加入宗门失败');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || busy) return;
    setBusy(true);
    try {
      const res = await apiClient.createSect(authToken, {
        createCode: createCodeInput.trim().toUpperCase(),
        name: sectNameInput.trim(),
        motto: sectMottoInput.trim(),
        badge: sectBadgeInput,
      });
      setData(res);
      setCreateCodeInput('');
      setSectNameInput('');
      setSectMottoInput('');
      soundEngine.playVictory();
      showToast('ok', `开宗大吉！你已创立【${res.sect?.name}】并就任门主！`);
    } catch (err) {
      soundEngine.playWrong();
      showToast('err', err instanceof Error ? err.message : '创建宗门失败');
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveSect = async () => {
    if (!authToken || !data?.sect || busy) return;
    const isMaster = data.myRole === 'master';
    const msg = isMaster
      ? '你当前是门主。若宗门仅剩你一人，退出将直接解散宗门；若还有其他成员，请先转让门主。确定继续吗？'
      : `确定要退出宗门【${data.sect.name}】吗？`;
    if (!window.confirm(msg)) return;
    setBusy(true);
    try {
      const res = await apiClient.leaveSect(authToken);
      setData(res);
      soundEngine.playClick();
      showToast('ok', '已退出宗门');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : '退出失败');
    } finally {
      setBusy(false);
    }
  };

  const openDeptModal = (dept?: SectDepartment) => {
    soundEngine.playClick();
    if (dept) {
      setEditingDept(dept);
      setDeptName(dept.name);
      setDeptSubject(dept.subjectId);
      setDeptBook(dept.bookId);
      setDeptUnitStart(String(dept.unitStart));
      setDeptUnitEnd(String(dept.unitEnd));
      setDeptMathGrade(dept.mathGradeId);
    } else {
      setEditingDept(null);
      setDeptName('');
      setDeptSubject('english');
      setDeptBook('primary');
      setDeptUnitStart('1');
      setDeptUnitEnd('3');
      setDeptMathGrade('math_low');
    }
    setShowDeptModal(true);
  };

  const handleSaveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || busy) return;
    setBusy(true);
    try {
      const payload = {
        name: deptName.trim(),
        subjectId: deptSubject,
        bookId: deptBook,
        unitStart: Math.max(1, Math.floor(Number(deptUnitStart) || 1)),
        unitEnd: Math.max(1, Math.floor(Number(deptUnitEnd) || 3)),
        mathGradeId: deptMathGrade,
      };
      const res = editingDept
        ? await apiClient.updateSectDepartment(authToken, editingDept.id, payload)
        : await apiClient.createSectDepartment(authToken, payload);
      setData(res);
      setShowDeptModal(false);
      soundEngine.playVictory();
      showToast('ok', editingDept ? '堂口水平配置已更新' : `已创建堂口【${payload.name}】`);
    } catch (err) {
      soundEngine.playWrong();
      showToast('err', err instanceof Error ? err.message : '保存堂口失败');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickAddPresetDept = async (preset: (typeof DEPT_PRESETS)[number]) => {
    if (!authToken || busy) return;
    setBusy(true);
    try {
      const res = await apiClient.createSectDepartment(authToken, preset);
      setData(res);
      soundEngine.playVictory();
      showToast('ok', `已快速创建【${preset.name}】`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : '创建失败');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteDept = async (dept: SectDepartment) => {
    if (!authToken || busy) return;
    if (!window.confirm(`确定删除堂口【${dept.name}】吗？原属该堂口的成员将自动归为「未分堂」。`)) return;
    setBusy(true);
    try {
      const res = await apiClient.deleteSectDepartment(authToken, dept.id);
      setData(res);
      showToast('ok', `已删除堂口【${dept.name}】`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : '删除失败');
    } finally {
      setBusy(false);
    }
  };

  const handleChangeMemberDept = async (userId: string, departmentId: string | null) => {
    if (!authToken || busy) return;
    setBusy(true);
    try {
      const res = await apiClient.updateSectMember(authToken, userId, { departmentId });
      setData(res);
      soundEngine.playCorrect(false);
      showToast('ok', '成员所属堂口已更新');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : '分配堂口失败');
    } finally {
      setBusy(false);
    }
  };

  const handleKickMember = async (userId: string, name: string) => {
    if (!authToken || busy) return;
    if (!window.confirm(`确定将【${name}】移出本宗门吗？`)) return;
    setBusy(true);
    try {
      const res = await apiClient.updateSectMember(authToken, userId, { kick: true });
      setData(res);
      showToast('ok', `已将【${name}】移出宗门`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : '操作失败');
    } finally {
      setBusy(false);
    }
  };

  const handleTransferMaster = async (userId: string, name: string) => {
    if (!authToken || busy) return;
    if (!window.confirm(`确定将门主之位转让给【${name}】吗？转让后你将变为普通弟子。`)) return;
    setBusy(true);
    try {
      const res = await apiClient.updateSectMember(authToken, userId, { transferMaster: true });
      setData(res);
      soundEngine.playVictory();
      showToast('ok', `已将门主之位转让给【${name}】`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : '转让失败');
    } finally {
      setBusy(false);
    }
  };

  const openTaskModal = (mode: 'manual' | 'template') => {
    soundEngine.playClick();
    const limits = data?.limits;
    setTaskTitle(mode === 'template' ? '每日宗门词剑历练' : '今日宗门挑战');
    setTaskTargetMode((data?.departments?.length ?? 0) > 0 ? 'dept_adaptive' : 'uniform');
    setTaskTargetDeptIds([]);
    setTaskSubject('english');
    setTaskBook('primary');
    setTaskUnitStart('1');
    setTaskUnitEnd('3');
    setTaskMathGrade('math_low');
    setTaskCount('15');
    setTaskPref('follow_player');
    setTaskPassAcc('80');
    setTaskStones(String(Math.min(80, limits?.sectMaxRewardStones ?? 300)));
    setTaskTickets(String(Math.min(1, limits?.sectMaxRewardTickets ?? 2)));
    setTaskDueHours('24');
    setTplDays([1, 2, 3, 4, 5]);
    setTplTime('19:00');
    setTaskModalMode(mode);
  };

  const handleSaveTaskOrTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !taskModalMode || busy) return;
    setBusy(true);
    try {
      const common = {
        title: taskTitle.trim(),
        targetMode: taskTargetMode,
        targetDeptIds: taskTargetDeptIds,
        subjectId: taskSubject,
        bookId: taskBook,
        unitStart: Math.max(1, Math.floor(Number(taskUnitStart) || 1)),
        unitEnd: Math.max(1, Math.floor(Number(taskUnitEnd) || 3)),
        mathGradeId: taskMathGrade,
        questionCount: Math.max(5, Math.min(50, Math.floor(Number(taskCount) || 15))),
        questionPref: taskPref,
        passAccuracy: Math.max(50, Math.min(100, Math.floor(Number(taskPassAcc) || 80))),
        rewardStones: Math.max(0, Math.floor(Number(taskStones) || 0)),
        rewardTickets: Math.max(0, Math.floor(Number(taskTickets) || 0)),
        dueHours: Math.max(1, Math.min(168, Math.floor(Number(taskDueHours) || 24))),
      };
      const res =
        taskModalMode === 'manual'
          ? await apiClient.publishSectTask(authToken, common)
          : await apiClient.createSectTemplate(authToken, {
              ...common,
              scheduleDays: tplDays,
              scheduleTime: tplTime,
            });
      setData(res);
      setTaskModalMode(null);
      soundEngine.playVictory();
      showToast(
        'ok',
        taskModalMode === 'manual'
          ? `已发布宗门挑战任务【${common.title}】！`
          : `已创建定时任务【${common.title}】（${formatDaysLabel(tplDays)} ${tplTime} 自动发布）`
      );
    } catch (err) {
      soundEngine.playWrong();
      showToast('err', err instanceof Error ? err.message : '提交失败');
    } finally {
      setBusy(false);
    }
  };

  const handleLaunchTaskChallenge = async (task: SectTaskRecord) => {
    if (!authToken || busy) return;
    setBusy(true);
    try {
      const payload = await apiClient.startSectTask(authToken, task.id);
      soundEngine.playSlash(true);
      onStartSectTask(payload);
    } catch (err) {
      soundEngine.playWrong();
      showToast('err', err instanceof Error ? err.message : '无法开始该任务');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenTaskReport = async (task: SectTaskRecord) => {
    if (!authToken) return;
    try {
      const res = await apiClient.getSectTaskReport(authToken, task.id);
      setReportModal(res);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : '获取报表失败');
    }
  };

  const maxUnitsMap = data?.vocabMaxUnits ?? {
    primary: 34,
    middle: 62,
    high: 131,
    cet4: 53,
    cet6: 59,
    kaoyan: 96,
    ielts: 72,
    toefl: 86,
  };

  // ===== NOT LOGGED IN GATE =====
  if (!authToken || !authUser) {
    return (
      <div className="min-h-screen w-full bg-[#060913] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl border border-purple-500/40 bg-slate-950/95 p-7 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center mx-auto shadow-lg">
            <Building2 className="w-7 h-7 text-white" />
          </div>
          <h2 className="font-serif-sc text-2xl font-bold text-white">仙门宗派 · 须登录入宗</h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            登录后可输入宗门招徒码加入心仪宗门参与每日分层挑战赢取灵石与天机签，或凭管理员签发的开宗令创立专属宗门。
          </p>
          <div className="flex items-center justify-center gap-2.5 pt-2">
            <button
              onClick={onBack}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-bold cursor-pointer"
            >
              返回仙殿
            </button>
            <button
              onClick={onOpenAuth}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 text-sm font-extrabold cursor-pointer"
            >
              立即登录 / 注册
            </button>
          </div>
        </div>
      </div>
    );
  }

  const sect = data?.sect ?? null;
  const isMaster = data?.myRole === 'master';
  const departments = data?.departments ?? [];
  const members = data?.members ?? [];
  const tasks = data?.tasks ?? [];
  const templates = data?.templates ?? [];
  const badgeMeta = SECT_BADGES.find((b) => b.id === sect?.badge) ?? SECT_BADGES[0];

  return (
    <div className="min-h-screen w-full bg-[#060913] text-slate-100 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 px-4 md:px-8 py-4 bg-slate-950/95 border-b border-purple-500/25">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                soundEngine.playClick();
                onBack();
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> 返回仙殿
            </button>
            <div className="flex items-center gap-2.5">
              <div
                className={`w-10 h-10 rounded-xl bg-gradient-to-br ${sect ? badgeMeta.grad : 'from-purple-500 to-indigo-600'} flex items-center justify-center text-xl shadow-lg`}
              >
                {sect ? badgeMeta.emoji : <Building2 className="w-5 h-5 text-white" />}
              </div>
              <div>
                <h1 className="font-serif-sc text-lg sm:text-xl font-bold text-white flex items-center gap-2 flex-wrap">
                  <span>{sect ? sect.name : '仙门宗派大厅'}</span>
                  {sect && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                        isMaster
                          ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                          : 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                      }`}
                    >
                      {isMaster ? '👑 门主' : '宗门弟子'}
                    </span>
                  )}
                  {sect?.status === 'frozen' && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/25 border border-rose-400/50 text-rose-200">
                      已冻结
                    </span>
                  )}
                </h1>
                <p className="text-[11px] text-slate-400">
                  {sect
                    ? sect.motto || '以词为剑，共问道途！'
                    : '加入宗门领每日分层挑战奖励，或持管理员开宗令建宗收徒'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenGacha();
              }}
              title="前往天机台使用天机签抽卡"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-fuchsia-500/20 hover:bg-fuchsia-500/30 border border-fuchsia-400/50 text-fuchsia-200 text-xs font-extrabold transition cursor-pointer"
            >
              <Ticket className="w-4 h-4 text-fuchsia-300" />
              <span>天机签：{gachaTickets} · 去抽卡 →</span>
            </button>
            <button
              onClick={fetchMySect}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> 刷新
            </button>
            {sect && (
              <button
                onClick={handleLeaveSect}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> 退出宗门
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-6 space-y-5">
        {toast && (
          <div
            className={`px-4 py-3 rounded-2xl border text-sm font-semibold flex items-center justify-between gap-3 ${
              toast.type === 'ok'
                ? 'bg-emerald-950/80 border-emerald-400/50 text-emerald-200'
                : 'bg-rose-950/80 border-rose-400/50 text-rose-200'
            }`}
          >
            <span>{toast.text}</span>
            <button onClick={() => setToast(null)} className="p-1 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {loading && !data ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-12 text-center text-slate-400 text-sm">
            正在感应宗门玉简…
          </div>
        ) : !sect ? (
          /* ===== NO SECT YET: JOIN OR CREATE ===== */
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Join Existing Sect */}
            <section className="rounded-3xl border border-cyan-400/35 bg-gradient-to-b from-slate-900/95 to-slate-950 p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-cyan-500/20 border border-cyan-400/45 flex items-center justify-center">
                  <UserPlus className="w-6 h-6 text-cyan-300" />
                </div>
                <div>
                  <h2 className="font-serif-sc text-xl font-bold text-white">拜入宗门</h2>
                  <p className="text-xs text-slate-400">
                    输入门主分享的「宗门招徒码」或「堂口专属码」即可加入
                  </p>
                </div>
              </div>

              <form onSubmit={handleJoinSect} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    招徒码 / 堂口专属码
                  </label>
                  <input
                    type="text"
                    required
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="输入 6 位邀请码（如 K8P2MX）"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-cyan-400 outline-none text-base font-mono font-bold tracking-widest text-cyan-200 uppercase"
                  />
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    💡 使用「堂口专属码」入宗将自动分配到对应水平堂口，匹配专属难度题目！
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={busy || !joinCodeInput.trim()}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 text-slate-950 font-extrabold text-sm cursor-pointer disabled:opacity-50"
                >
                  {busy ? '入宗办理中…' : '立即拜入宗门'}
                </button>
              </form>
            </section>

            {/* Create New Sect (requires Admin Create Code) */}
            <section className="rounded-3xl border border-amber-400/35 bg-gradient-to-b from-slate-900/95 to-slate-950 p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/45 flex items-center justify-center">
                  <Crown className="w-6 h-6 text-amber-300" />
                </div>
                <div>
                  <h2 className="font-serif-sc text-xl font-bold text-white">持令开宗（创建宗门）</h2>
                  <p className="text-xs text-slate-400">
                    需先向仙门管理员申请「开宗邀请码」，建宗后可分堂口、发每日定时挑战
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreateSect} className="space-y-3">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-amber-200 mb-1.5">
                    <KeyRound className="w-3.5 h-3.5" /> 管理员开宗邀请码（必填）
                  </label>
                  <input
                    type="text"
                    required
                    value={createCodeInput}
                    onChange={(e) => setCreateCodeInput(e.target.value.toUpperCase())}
                    placeholder="如 SECT-AB12CD"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-amber-400/40 focus:border-amber-400 outline-none text-sm font-mono font-bold tracking-wider text-amber-200 uppercase"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">宗门名称（2~16字）</label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={16}
                      value={sectNameInput}
                      onChange={(e) => setSectNameInput(e.target.value)}
                      placeholder="如：青云词剑宗"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 outline-none text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">宗门宣言（选填）</label>
                    <input
                      type="text"
                      maxLength={60}
                      value={sectMottoInput}
                      onChange={(e) => setSectMottoInput(e.target.value)}
                      placeholder="如：日积跬步，剑指凌霄"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 outline-none text-sm text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">选择宗门徽印</label>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {SECT_BADGES.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSectBadgeInput(b.id)}
                        className={`py-2 px-1 rounded-xl border text-center transition cursor-pointer ${
                          sectBadgeInput === b.id
                            ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-600'
                        }`}
                      >
                        <div className="text-lg">{b.emoji}</div>
                        <div className="text-[10px] font-bold mt-0.5 truncate">{b.label}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 hover:brightness-110 text-slate-950 font-extrabold text-sm cursor-pointer disabled:opacity-50"
                >
                  {busy ? '开宗立派中…' : '核销开宗令 · 创立宗门'}
                </button>
              </form>
            </section>
          </div>
        ) : (
          /* ===== INSIDE SECT ===== */
          <>
            {/* Top Overview Strip */}
            <section className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                <div className="text-xs text-slate-400">我的堂口 / 水平</div>
                <div className="text-base font-bold text-cyan-200 mt-1">
                  {data?.myDepartment ? data.myDepartment.name : '未分堂'}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {data?.myDepartment
                    ? data.myDepartment.levelLabel
                    : '门主分配堂口后将自动匹配对应难度题目'}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                <div className="text-xs text-slate-400">宗门规模</div>
                <div className="text-xl font-black text-white mt-1">
                  {sect.memberCount}{' '}
                  <span className="text-xs font-normal text-slate-400">/ {sect.maxMembers} 人</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  门主：{sect.masterName} · {departments.length} 个下级堂口
                </div>
              </div>

              <div className="rounded-2xl border border-fuchsia-500/25 bg-fuchsia-950/15 p-4">
                <div className="text-xs text-fuchsia-300/80">今日领奖进度</div>
                <div className="text-xl font-black text-fuchsia-200 mt-1">
                  {data?.myDailyRewardsClaimed ?? 0} / {data?.limits.sectDailyRewardLimit ?? 3} 次
                </div>
                <div className="text-[11px] text-fuchsia-300/70 mt-0.5">
                  完成挑战得灵石与天机签（后续抽卡可用）
                </div>
              </div>

              <div className="rounded-2xl border border-cyan-500/30 bg-cyan-950/20 p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between text-xs text-cyan-300">
                  <span>宗门招徒码</span>
                  <span className="font-mono text-base font-black tracking-widest text-white">
                    {sect.joinCode}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-2">
                  <button
                    type="button"
                    onClick={() => copyToClipboard(sect.joinCode)}
                    className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-100 text-xs font-bold cursor-pointer"
                  >
                    {copiedText === sect.joinCode ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-300" /> 已复制
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> 复制招徒码
                      </>
                    )}
                  </button>
                  {isMaster && (
                    <button
                      type="button"
                      title="重置宗门招徒码"
                      onClick={async () => {
                        if (!authToken) return;
                        const res = await apiClient.updateSectSettings(authToken, {
                          regenerateJoinCode: true,
                        });
                        setData(res);
                        showToast('ok', `招徒码已更新为 ${res.sect?.joinCode}`);
                      }}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Navigation Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'tasks', label: `答题挑战 (${tasks.length})`, icon: Swords },
                    ...(isMaster
                      ? [{ id: 'templates', label: `定时发布 (${templates.length})`, icon: CalendarClock }]
                      : []),
                    { id: 'departments', label: `下级堂口 (${departments.length})`, icon: Layers },
                    { id: 'members', label: `宗门成员 (${members.length})`, icon: Users },
                  ] as Array<{ id: typeof activeTab; label: string; icon: React.ComponentType<{ className?: string }> }>
                ).map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setActiveTab(tab.id);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
                        activeTab === tab.id
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {isMaster && (
                <div className="flex flex-wrap items-center gap-2">
                  {activeTab === 'departments' ? (
                    <button
                      onClick={() => openDeptModal()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> 新建堂口
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={() => openTaskModal('manual')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" /> 手动发布挑战
                      </button>
                      <button
                        onClick={() => openTaskModal('template')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/50 text-purple-200 text-xs font-bold cursor-pointer"
                      >
                        <CalendarClock className="w-3.5 h-3.5" /> 新建定时任务
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* ===== TAB 1: TASKS ===== */}
            {activeTab === 'tasks' && (
              <section className="space-y-3">
                {tasks.length === 0 ? (
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-10 text-center space-y-2">
                    <Swords className="w-8 h-8 text-slate-600 mx-auto" />
                    <div className="text-sm text-slate-300 font-semibold">当前暂无宗门答题挑战</div>
                    <p className="text-xs text-slate-500">
                      {isMaster
                        ? '点击右上角「手动发布挑战」或「新建定时任务」，即可按各堂口水平定向下发挑战！'
                        : '等待门主发布每日挑战任务，达标完成即可赢取灵石与天机签！'}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {tasks.map((task) => {
                      const expired = Date.now() > task.dueAt || task.status !== 'active';
                      const sub = task.mySubmission;
                      const deptNames = task.targetDeptIds
                        .map((id) => departments.find((d) => d.id === id)?.name)
                        .filter(Boolean);
                      const scopeLabel =
                        deptNames.length > 0 ? `定向堂口：${deptNames.join('、')}` : '全宗门成员';

                      return (
                        <div
                          key={task.id}
                          className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                            sub?.passed
                              ? 'border-emerald-500/40 bg-emerald-950/15'
                              : expired
                                ? 'border-slate-800 bg-slate-900/50 opacity-75'
                                : 'border-amber-400/40 bg-slate-900/85'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <h3 className="font-serif-sc text-base font-bold text-white">
                                    {task.title}
                                  </h3>
                                  {task.templateId && (
                                    <span className="px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-400/40 text-purple-200 text-[10px] font-bold">
                                      定时
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400 mt-0.5">{scopeLabel}</div>
                              </div>
                              {sub?.passed ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[11px] font-bold shrink-0">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> 已达标 ({sub.accuracy}%)
                                </span>
                              ) : expired ? (
                                <span className="px-2.5 py-1 rounded-full bg-slate-800 text-slate-400 text-[11px] font-bold shrink-0">
                                  已截止
                                </span>
                              ) : (
                                <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-bold shrink-0">
                                  进行中
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="px-2 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 font-semibold">
                                {task.targetMode === 'dept_adaptive'
                                  ? '🎯 按堂口水平自动配题'
                                  : task.subjectId === 'math'
                                    ? `数学 ${task.mathGradeId === 'math_low' ? '低段' : task.mathGradeId === 'math_mid' ? '中段' : '高段'}`
                                    : `${task.bookId === 'primary' ? '小学' : task.bookId === 'middle' ? '初中' : '高中'}英语 ${task.unitStart}~${task.unitEnd}单元`}
                              </span>
                              <span className="px-2 py-0.5 rounded-lg bg-slate-800 text-slate-200 font-bold">
                                共 {task.questionCount} 题 · 正确率 ≥ {task.passAccuracy}%
                              </span>
                              <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-200 font-bold inline-flex items-center gap-1">
                                <Coins className="w-3 h-3" /> +{task.rewardStones}
                              </span>
                              {task.rewardTickets > 0 && (
                                <span className="px-2 py-0.5 rounded-lg bg-fuchsia-500/15 text-fuchsia-200 font-bold inline-flex items-center gap-1">
                                  <Ticket className="w-3 h-3" /> +{task.rewardTickets} 抽
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-1">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5" /> 截止：{formatDateTime(task.dueAt)}
                              </span>
                              <span>
                                已达标 {task.stats.passedCount} / 参与 {task.stats.submittedCount} 人
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                            <div className="flex items-center gap-1.5">
                              {isMaster && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenTaskReport(task)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                                  >
                                    <BarChart3 className="w-3.5 h-3.5" /> 报表
                                  </button>
                                  {!expired && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        if (!authToken) return;
                                        const res = await apiClient.closeSectTask(authToken, task.id);
                                        setData(res);
                                        showToast('ok', '任务已提前结束');
                                      }}
                                      className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-bold cursor-pointer"
                                    >
                                      结束
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (!authToken || !window.confirm(`确定删除任务【${task.title}】？`)) return;
                                      const res = await apiClient.deleteSectTask(authToken, task.id);
                                      setData(res);
                                      showToast('ok', '已删除任务');
                                    }}
                                    className="p-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 cursor-pointer"
                                    title="删除任务"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>

                            {!expired && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleLaunchTaskChallenge(task)}
                                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                                  sub?.passed
                                    ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200'
                                    : 'bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 text-slate-950 shadow-lg'
                                }`}
                              >
                                <Play className="w-3.5 h-3.5 fill-current" />
                                {sub?.passed
                                  ? '再次演练（已领奖）'
                                  : sub
                                    ? `重新挑战（上次 ${sub.accuracy}%）`
                                    : '⚔ 立即挑战'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* ===== TAB 2: SCHEDULED TEMPLATES (master only) ===== */}
            {activeTab === 'templates' && isMaster && (
              <section className="space-y-3">
                <div className="rounded-xl bg-purple-950/25 border border-purple-500/30 px-4 py-2.5 text-xs text-purple-200">
                  ⏰ 定时任务按**北京时间（UTC+8）**自动检查并发布，每日每条规则最多触发一次，支持点击「立即派发」手动测试一次。
                </div>

                {templates.length === 0 ? (
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-10 text-center text-slate-400 text-sm">
                    尚未配置定时发布规则，点击右上角「新建定时任务」即可开启每日自动出题！
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {templates.map((tpl) => (
                      <div
                        key={tpl.id}
                        className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-bold text-white text-base">{tpl.title}</h3>
                            <div className="text-xs text-purple-300 mt-0.5 flex items-center gap-1.5">
                              <CalendarClock className="w-3.5 h-3.5" />
                              {formatDaysLabel(tpl.scheduleDays)} · {tpl.scheduleTime} 自动发布（限时 {tpl.dueHours} 小时）
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!authToken) return;
                              const res = await apiClient.updateSectTemplate(authToken, tpl.id, {
                                enabled: !tpl.enabled,
                              });
                              setData(res);
                              showToast('ok', tpl.enabled ? '已暂停该定时任务' : '已启用该定时任务');
                            }}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
                              tpl.enabled
                                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                                : 'bg-slate-800 border-slate-700 text-slate-400'
                            }`}
                          >
                            {tpl.enabled ? '已启用' : '已暂停'}
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-1.5 text-[11px]">
                          <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-200">
                            {tpl.targetMode === 'dept_adaptive' ? '🎯 按各堂口水平自动配题' : '统一题库范围'}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200">
                            {tpl.questionCount} 题 · ≥{tpl.passAccuracy}%
                          </span>
                          <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-200">
                            +{tpl.rewardStones} 灵石 / +{tpl.rewardTickets} 抽
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800 text-[11px] text-slate-400">
                          <span>上次自动派发：{tpl.lastTriggeredDate || '尚未触发'}</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                if (!authToken) return;
                                const res = await apiClient.updateSectTemplate(authToken, tpl.id, {
                                  runNow: true,
                                });
                                setData(res);
                                setActiveTab('tasks');
                                soundEngine.playVictory();
                                showToast('ok', `已立即派发【${tpl.title}】！`);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 font-bold cursor-pointer"
                            >
                              立即派发一次
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!authToken || !window.confirm(`确定删除定时规则【${tpl.title}】？`)) return;
                                const res = await apiClient.deleteSectTemplate(authToken, tpl.id);
                                setData(res);
                                showToast('ok', '已删除定时规则');
                              }}
                              className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* ===== TAB 3: DEPARTMENTS ===== */}
            {activeTab === 'departments' && (
              <section className="space-y-4">
                {isMaster && (
                  <div className="rounded-2xl border border-cyan-500/25 bg-slate-900/70 p-4 space-y-2.5">
                    <div className="text-xs font-bold text-cyan-200 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" /> 一键快捷添加常见年级/水平分层堂口：
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {DEPT_PRESETS.map((p) => (
                        <button
                          key={p.name}
                          type="button"
                          disabled={busy}
                          onClick={() => handleQuickAddPresetDept(p)}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-950 hover:bg-cyan-500/20 border border-slate-700 hover:border-cyan-400/60 text-xs text-slate-200 font-semibold transition cursor-pointer"
                        >
                          + {p.name}（{p.levelLabel}）
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {departments.length === 0 ? (
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-10 text-center text-slate-400 text-sm">
                    {isMaster
                      ? '尚未创建下级堂口，可点击上方快捷模板或「新建堂口」，按学生年级/水平配置对应单元范围！'
                      : '门主暂未划分下级堂口'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {departments.map((d) => {
                      const deptMembers = members.filter((m) => m.departmentId === d.id);
                      return (
                        <div
                          key={d.id}
                          className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="font-serif-sc text-base font-bold text-white">
                                {d.name}
                              </h3>
                              <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[11px] font-bold">
                                {deptMembers.length} 人
                              </span>
                            </div>
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 text-xs font-semibold">
                              <BookOpen className="w-3.5 h-3.5" />
                              {d.levelLabel}
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => copyToClipboard(d.joinCode)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-cyan-200 font-mono font-bold cursor-pointer"
                              title="分享给学生：使用此码入宗将自动加入该堂口"
                            >
                              {copiedText === d.joinCode ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-300" /> 已复制
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" /> 堂口码 {d.joinCode}
                                </>
                              )}
                            </button>

                            {isMaster && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openDeptModal(d)}
                                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                                  title="编辑堂口水平配置"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteDept(d)}
                                  className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 cursor-pointer"
                                  title="删除堂口"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* ===== TAB 4: MEMBERS ===== */}
            {activeTab === 'members' && (
              <section className="rounded-2xl border border-slate-800 bg-slate-900/75 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[720px] text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-950/75 text-[11px] text-slate-400">
                        <th className="py-3 px-4">道友 / 身份</th>
                        <th className="py-3 px-3">所属堂口（决定分层题目）</th>
                        <th className="py-3 px-3">学科关卡进度</th>
                        <th className="py-3 px-3">今日达标任务</th>
                        {isMaster && <th className="py-3 px-4 text-right">门主管理</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/75">
                      {members.map((m) => (
                        <tr key={m.userId} className="hover:bg-slate-800/35">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5 font-bold text-white">
                              <span>{m.playerName}</span>
                              {m.role === 'master' && (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-extrabold">
                                  <Crown className="w-3 h-3" /> 门主
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400">@{m.username}</div>
                          </td>
                          <td className="py-3 px-3">
                            {isMaster ? (
                              <select
                                value={m.departmentId || ''}
                                onChange={(e) =>
                                  handleChangeMemberDept(m.userId, e.target.value || null)
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-cyan-200 outline-none cursor-pointer"
                              >
                                <option value="">未分堂</option>
                                {departments.map((d) => (
                                  <option key={d.id} value={d.id}>
                                    {d.name}（{d.levelLabel}）
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="text-xs text-cyan-200 font-semibold">
                                {m.departmentName || '未分堂'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-xs text-slate-200">
                            {(() => {
                              const dept = departments.find((d) => d.id === m.departmentId);
                              if (dept?.subjectId === 'math') {
                                return (
                                  <span className="text-amber-300 font-mono font-bold">
                                    数学 {m.mathClearedCount ?? 0}/{MATH_TOTAL_STAGES}关
                                  </span>
                                );
                              }
                              return (
                                <span className="text-cyan-300 font-mono font-bold">
                                  英语 {m.englishClearedCount ?? 0}/{getEnglishTotalStages()}关
                                </span>
                              );
                            })()}
                          </td>
                          <td className="py-3 px-3 text-xs">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-200 font-bold">
                              <Flame className="w-3 h-3" /> 今日 {m.todayPassedCount} 次
                            </span>
                          </td>
                          {isMaster && (
                            <td className="py-3 px-4 text-right">
                              {m.userId !== authUser.id ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleTransferMaster(m.userId, m.playerName)}
                                    className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-xs font-bold cursor-pointer"
                                  >
                                    转让门主
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleKickMember(m.userId, m.playerName)}
                                    className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer"
                                  >
                                    移出
                                  </button>
                                </div>
                              ) : (
                                <span className="text-xs text-slate-500">当前账号</span>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {/* ===== CREATE / EDIT DEPARTMENT MODAL ===== */}
      {showDeptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
          <div className="w-full max-w-md rounded-3xl border border-cyan-400/40 bg-slate-900 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/80 flex items-center justify-between">
              <h3 className="font-serif-sc text-lg font-bold text-white">
                {editingDept ? '编辑堂口水平配置' : '新建下级堂口（水平分层）'}
              </h3>
              <button
                type="button"
                onClick={() => setShowDeptModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDepartment} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">堂口名称（2~16字）</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={16}
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  placeholder="如：一年级启蒙堂"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-cyan-400 outline-none text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">默认匹配学科</label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'english', label: '英语单词' },
                      { id: 'math', label: '小学数学' },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setDeptSubject(s.id)}
                      className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        deptSubject === s.id
                          ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                          : 'bg-slate-950 text-slate-400 border-slate-700'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {deptSubject === 'english' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">词书阶段</label>
                    <select
                      value={deptBook}
                      onChange={(e) => {
                        const b = e.target.value as CoreBookId;
                        setDeptBook(b);
                        setDeptUnitStart('1');
                        setDeptUnitEnd(String(Math.min(3, maxUnitsMap[b])));
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white outline-none"
                    >
                      <optgroup label="K-12 课纲词卷">
                        <option value="primary">小学英语（共 {maxUnitsMap.primary ?? 34} 单元）</option>
                        <option value="middle">初中英语（共 {maxUnitsMap.middle ?? 62} 单元）</option>
                        <option value="high">高中英语（共 {maxUnitsMap.high ?? 131} 单元）</option>
                      </optgroup>
                      <optgroup label="高阶考试副本词库">
                        <option value="cet4">四级 CET-4（共 {maxUnitsMap.cet4 ?? 53} 单元）</option>
                        <option value="cet6">六级 CET-6（共 {maxUnitsMap.cet6 ?? 59} 单元）</option>
                        <option value="kaoyan">考研核心（共 {maxUnitsMap.kaoyan ?? 96} 单元）</option>
                        <option value="ielts">雅思 IELTS（共 {maxUnitsMap.ielts ?? 72} 单元）</option>
                        <option value="toefl">托福 TOEFL（共 {maxUnitsMap.toefl ?? 86} 单元）</option>
                      </optgroup>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">起始单元</label>
                      <input
                        type="number"
                        min={1}
                        max={maxUnitsMap[deptBook]}
                        value={deptUnitStart}
                        onChange={(e) => setDeptUnitStart(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-cyan-200 font-bold outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">结束单元</label>
                      <input
                        type="number"
                        min={1}
                        max={maxUnitsMap[deptBook]}
                        value={deptUnitEnd}
                        onChange={(e) => setDeptUnitEnd(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-cyan-200 font-bold outline-none"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    💡 提示：低年级/初学者推荐设小学英语第 1~3 单元，随学习进度随时调整单元范围。
                  </p>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">小学数学难度段</label>
                  <select
                    value={deptMathGrade}
                    onChange={(e) => setDeptMathGrade(e.target.value as MathGradeId)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white outline-none"
                  >
                    <option value="math_low">低段（1~2 年级 · 加减/表内乘除）</option>
                    <option value="math_mid">中段（3~4 年级 · 混合运算/多位乘除）</option>
                    <option value="math_high">高段（5~6 年级 · 小数/百分数/方程）</option>
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowDeptModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-200 text-sm font-bold cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 rounded-xl bg-cyan-400 text-slate-950 text-sm font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {busy ? '保存中…' : '保存堂口'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===== PUBLISH MANUAL TASK / SCHEDULED TEMPLATE MODAL ===== */}
      {taskModalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
          <div className="w-full max-w-xl rounded-3xl border border-amber-400/40 bg-slate-900 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/80 flex items-center justify-between">
              <h3 className="font-serif-sc text-lg font-bold text-white flex items-center gap-2">
                {taskModalMode === 'manual' ? (
                  <>
                    <Send className="w-5 h-5 text-amber-300" /> 手动发布宗门挑战任务
                  </>
                ) : (
                  <>
                    <CalendarClock className="w-5 h-5 text-purple-300" /> 新建定时自动发布任务
                  </>
                )}
              </h3>
              <button
                type="button"
                onClick={() => setTaskModalMode(null)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTaskOrTemplate} className="p-6 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">任务标题（2~32字）</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={32}
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 outline-none text-sm text-white"
                />
              </div>

              {/* Target Departments */}
              {departments.length > 0 && (
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    目标堂口（不勾选则面向全宗门）
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {departments.map((d) => {
                      const active = taskTargetDeptIds.includes(d.id);
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            const next = active
                              ? taskTargetDeptIds.filter((id) => id !== d.id)
                              : [...taskTargetDeptIds, d.id];
                            setTaskTargetDeptIds(next);
                            if (next.length === 1) {
                              const single = departments.find((x) => x.id === next[0]);
                              if (single) {
                                setTaskSubject(single.subjectId);
                                setTaskBook(single.bookId);
                                setTaskUnitStart(String(single.unitStart));
                                setTaskUnitEnd(String(single.unitEnd));
                                setTaskMathGrade(single.mathGradeId);
                              }
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                            active
                              ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                              : 'bg-slate-950 text-slate-300 border-slate-700'
                          }`}
                        >
                          {d.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Adaptive vs Uniform Question Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  分层选题模式（适配不同年级/水平成员）
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTaskTargetMode('dept_adaptive')}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      taskTargetMode === 'dept_adaptive'
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-extrabold">🎯 按各堂口水平自动配题（推荐）</div>
                    <div className="text-[11px] opacity-80 mt-0.5">
                      成员自动抽取其所在堂口预设的词书/单元（如一年级堂抽小学1~3单元）
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTaskTargetMode('uniform')}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      taskTargetMode === 'uniform'
                        ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-extrabold">📘 统一指定题库与单元</div>
                    <div className="text-[11px] opacity-80 mt-0.5">
                      所有目标成员均从下方指定的统一学科、词书与单元范围内抽题
                    </div>
                  </button>
                </div>
              </div>

              {/* Fallback / Uniform Subject & Unit Range */}
              <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-2.5">
                <div className="text-[11px] text-slate-400">
                  {taskTargetMode === 'dept_adaptive'
                    ? '未分堂成员的兜底题库范围（已分堂成员优先按堂口水平配题）：'
                    : '指定本次任务的学科与单元范围：'}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={taskSubject}
                    onChange={(e) => setTaskSubject(e.target.value as SubjectId)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white outline-none"
                  >
                    <option value="english">英语单词</option>
                    <option value="math">小学数学</option>
                  </select>
                  {taskSubject === 'english' ? (
                    <select
                      value={taskBook}
                      onChange={(e) => {
                        const b = e.target.value as CoreBookId;
                        setTaskBook(b);
                        setTaskUnitStart('1');
                        setTaskUnitEnd(String(Math.min(3, maxUnitsMap[b])));
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white outline-none"
                    >
                      <optgroup label="K-12 课纲词卷">
                        <option value="primary">小学英语 ({maxUnitsMap.primary ?? 34}单元)</option>
                        <option value="middle">初中英语 ({maxUnitsMap.middle ?? 62}单元)</option>
                        <option value="high">高中英语 ({maxUnitsMap.high ?? 131}单元)</option>
                      </optgroup>
                      <optgroup label="高阶考试副本词库">
                        <option value="cet4">四级 CET-4 ({maxUnitsMap.cet4 ?? 53}单元)</option>
                        <option value="cet6">六级 CET-6 ({maxUnitsMap.cet6 ?? 59}单元)</option>
                        <option value="kaoyan">考研核心 ({maxUnitsMap.kaoyan ?? 96}单元)</option>
                        <option value="ielts">雅思 IELTS ({maxUnitsMap.ielts ?? 72}单元)</option>
                        <option value="toefl">托福 TOEFL ({maxUnitsMap.toefl ?? 86}单元)</option>
                      </optgroup>
                    </select>
                  ) : (
                    <select
                      value={taskMathGrade}
                      onChange={(e) => setTaskMathGrade(e.target.value as MathGradeId)}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white outline-none"
                    >
                      <option value="math_low">数学低段 (1~2年级)</option>
                      <option value="math_mid">数学中段 (3~4年级)</option>
                      <option value="math_high">数学高段 (5~6年级)</option>
                    </select>
                  )}
                </div>

                {taskSubject === 'english' && (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-300">
                      <span>起始单元</span>
                      <input
                        type="number"
                        min={1}
                        max={maxUnitsMap[taskBook]}
                        value={taskUnitStart}
                        onChange={(e) => setTaskUnitStart(e.target.value)}
                        className="w-16 bg-transparent text-right font-bold text-cyan-200 outline-none"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-300">
                      <span>结束单元</span>
                      <input
                        type="number"
                        min={1}
                        max={maxUnitsMap[taskBook]}
                        value={taskUnitEnd}
                        onChange={(e) => setTaskUnitEnd(e.target.value)}
                        className="w-16 bg-transparent text-right font-bold text-cyan-200 outline-none"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Count, Pass Accuracy, Pref, Due */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">题量 (5~50)</label>
                  <input
                    type="number"
                    min={5}
                    max={50}
                    value={taskCount}
                    onChange={(e) => setTaskCount(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-sm font-bold text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">达标正确率%</label>
                  <input
                    type="number"
                    min={50}
                    max={100}
                    value={taskPassAcc}
                    onChange={(e) => setTaskPassAcc(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-sm font-bold text-emerald-200 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">出题流派</label>
                  <select
                    value={taskPref}
                    onChange={(e) => setTaskPref(e.target.value as SectTaskQuestionPref)}
                    className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white outline-none"
                  >
                    <option value="follow_player">跟随成员</option>
                    <option value="choice_only">标准四选一</option>
                    <option value="execute_spell">拼写/心算斩杀</option>
                    <option value="pure_spell">纯拼写/纯心算</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">有效时长(时)</label>
                  <input
                    type="number"
                    min={1}
                    max={168}
                    value={taskDueHours}
                    onChange={(e) => setTaskDueHours(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-sm font-bold text-white outline-none"
                  />
                </div>
              </div>

              {/* Rewards (clamped by admin limits) */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-amber-200 mb-1">
                    灵石奖励（上限 {data?.limits.sectMaxRewardStones ?? 300}）
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={data?.limits.sectMaxRewardStones ?? 300}
                    value={taskStones}
                    onChange={(e) => setTaskStones(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-amber-400/40 text-sm font-bold text-amber-200 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-fuchsia-200 mb-1">
                    天机签奖励（上限 {data?.limits.sectMaxRewardTickets ?? 2} 抽）
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={data?.limits.sectMaxRewardTickets ?? 2}
                    value={taskTickets}
                    onChange={(e) => setTaskTickets(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-fuchsia-400/40 text-sm font-bold text-fuchsia-200 outline-none"
                  />
                </div>
              </div>

              {/* Schedule fields for Template mode */}
              {taskModalMode === 'template' && (
                <div className="rounded-xl bg-purple-950/25 border border-purple-400/35 p-3.5 space-y-3">
                  <div className="text-xs font-bold text-purple-200">定时触发计划（北京时间 UTC+8）</div>
                  <div className="flex flex-wrap gap-1.5">
                    {WEEKDAYS.map((w) => {
                      const on = tplDays.includes(w.id);
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() =>
                            setTplDays(
                              on ? tplDays.filter((d) => d !== w.id) : [...tplDays, w.id]
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                            on
                              ? 'bg-purple-400 text-slate-950 border-purple-300'
                              : 'bg-slate-950 text-slate-400 border-slate-700'
                          }`}
                        >
                          {w.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-300">每日发布时刻：</span>
                    <input
                      type="time"
                      value={tplTime}
                      onChange={(e) => setTplTime(e.target.value)}
                      className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-sm font-bold text-purple-200 outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setTaskModalMode(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-200 text-sm font-bold cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 text-sm font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {busy
                    ? '提交中…'
                    : taskModalMode === 'manual'
                      ? '立即发布挑战'
                      : '保存定时规则'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===== TASK REPORT MODAL (master only) ===== */}
      {reportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
          <div className="w-full max-w-2xl rounded-3xl border border-cyan-400/40 bg-slate-900 shadow-2xl overflow-hidden max-h-[86vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/80 flex items-center justify-between">
              <div>
                <h3 className="font-serif-sc text-lg font-bold text-white flex items-center gap-2">
                  <Shield className="w-5 h-5 text-cyan-300" />
                  完成报表 · {reportModal.task.title}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  达标要求：正确率 ≥ {reportModal.task.passAccuracy}% · 共 {reportModal.rows.length} 名目标成员
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportModal(null)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 px-3">成员</th>
                    <th className="py-2 px-3">堂口 / 配题范围</th>
                    <th className="py-2 px-3">成绩</th>
                    <th className="py-2 px-3">状态</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {reportModal.rows.map((r) => (
                    <tr key={r.userId}>
                      <td className="py-2.5 px-3 font-bold text-white">
                        {r.playerName}{' '}
                        <span className="text-slate-500 font-normal">@{r.username}</span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">
                        <div>{r.departmentName}</div>
                        {r.levelSummary && (
                          <div className="text-[10px] text-cyan-300">{r.levelSummary}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-200">
                        {r.submitted ? `${r.correctCount}/${r.totalCount} (${r.accuracy}%)` : '—'}
                      </td>
                      <td className="py-2.5 px-3">
                        {r.passed ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 font-bold">
                            ✓ 已达标
                          </span>
                        ) : r.submitted ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 font-bold">
                            未达标
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 font-bold">
                            未开始
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
