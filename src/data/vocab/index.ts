import type { CoreBookId, K12BookId, RetreatBookId, VocabWord } from '../../types/game';
import { PRIMARY_WORDS } from './primary';
import { MIDDLE_WORDS } from './middle';
import { HIGH_WORDS } from './high';

export interface VocabBookMeta {
  id: CoreBookId;
  category: 'k12' | 'retreat';
  name: string;
  subtitle: string;
  tag: string;
  difficulty: string;
  color: string;
  defaultUnits: number;
  words: VocabWord[];
}

export interface RetreatBookMeta extends VocabBookMeta {
  id: RetreatBookId;
  category: 'retreat';
  examLabel: string;
  medalName: string;
  /** Displayed on Home Lobby & Medals shelf, e.g. '四级 | 剑心通明' */
  medalTitle: string;
  medalLore: string;
  medalGradient: string;
  medalBorder: string;
  deltaDesc: string;
  defaultDeltaUnits: number;
  unitClearStones: number;
  completionStones: number;
  completionTickets: number;
}

/** 3 Mainline K-12 Books (with NCE 1/2/3 seamlessly appended as stage bridges) */
export const VOCAB_BOOKS: VocabBookMeta[] = [
  {
    id: 'primary',
    category: 'k12',
    name: '小学启蒙词卷',
    subtitle: '人教 1–6 年级 · 衔新概念 1 册',
    tag: '小学',
    difficulty: '★☆☆ 炼气入门',
    color: 'from-emerald-500 to-teal-400',
    defaultUnits: 35,
    words: PRIMARY_WORDS,
  },
  {
    id: 'middle',
    category: 'k12',
    name: '初中中考词卷',
    subtitle: '人教 7–9 + 中考核心 · 衔新概念 2 册',
    tag: '初中',
    difficulty: '★★☆ 筑基历练',
    color: 'from-sky-500 to-indigo-400',
    defaultUnits: 63,
    words: MIDDLE_WORDS,
  },
  {
    id: 'high',
    category: 'k12',
    name: '高中高考词卷',
    subtitle: '人教 1–11 + 高考高频 · 衔新概念 3 册',
    tag: '高中',
    difficulty: '★★★ 金丹问鼎',
    color: 'from-purple-500 to-pink-500',
    defaultUnits: 130,
    words: HIGH_WORDS,
  },
];

/** 5 High-Tier Retreat Secrets (洞府闭关秘境 · 领悟勋章 + 巨额灵石) */
export const RETREAT_BOOKS: RetreatBookMeta[] = [
  {
    id: 'cet4',
    category: 'retreat',
    name: '四级副本秘境',
    subtitle: 'CET-4 核心高频 · 按 COCA 词频精排',
    tag: '四级',
    examLabel: '四级',
    difficulty: '★★★★ 剑意澄明',
    color: 'from-cyan-400 to-sky-500',
    defaultUnits: 53,
    defaultDeltaUnits: 11,
    medalName: '剑心通明',
    medalTitle: '四级 | 剑心通明',
    medalLore: '历四级词锋而神念不乱，剑心如镜，一念破障。',
    medalGradient: 'from-cyan-400 via-sky-300 to-blue-400',
    medalBorder: 'border-cyan-400/60',
    deltaDesc: '已扣除小学/初中/高中（K-12）重合词',
    unitClearStones: 90,
    completionStones: 800,
    completionTickets: 3,
    words: HIGH_WORDS,
  },
  {
    id: 'cet6',
    category: 'retreat',
    name: '六级副本秘境',
    subtitle: 'CET-6 核心 + 新概念 4 册精读词',
    tag: '六级',
    examLabel: '六级',
    difficulty: '★★★★☆ 道韵凝成',
    color: 'from-indigo-400 to-violet-500',
    defaultUnits: 59,
    defaultDeltaUnits: 27,
    medalName: '道韵初成',
    medalTitle: '六级 | 道韵初成',
    medalLore: '融六级与新概念四册之菁华，言出法随，道韵自生。',
    medalGradient: 'from-indigo-400 via-violet-300 to-purple-400',
    medalBorder: 'border-violet-400/60',
    deltaDesc: '含新概念第 4 册 · 已扣除 K-12 与四级重合词',
    unitClearStones: 110,
    completionStones: 1000,
    completionTickets: 4,
    words: HIGH_WORDS,
  },
  {
    id: 'kaoyan',
    category: 'retreat',
    name: '考研副本秘境',
    subtitle: '考研红宝书核心 · 按 COCA 词频精排',
    tag: '考研',
    examLabel: '考研',
    difficulty: '★★★★★ 太虚问心',
    color: 'from-amber-400 to-orange-500',
    defaultUnits: 96,
    defaultDeltaUnits: 20,
    medalName: '太虚明悟',
    medalTitle: '考研 | 太虚明悟',
    medalLore: '洞穿红宝书千重词阵，神游太虚，洞悉万物真意。',
    medalGradient: 'from-amber-300 via-yellow-300 to-orange-400',
    medalBorder: 'border-amber-400/65',
    deltaDesc: '红宝书核心 · 已扣除 K-12 与四级重合词',
    unitClearStones: 120,
    completionStones: 1200,
    completionTickets: 5,
    words: HIGH_WORDS,
  },
  {
    id: 'ielts',
    category: 'retreat',
    name: '雅思副本秘境',
    subtitle: 'IELTS 学术高频 · 按 COCA 词频精排',
    tag: '雅思',
    examLabel: '雅思',
    difficulty: '★★★★★ 九霄听风',
    color: 'from-emerald-400 to-cyan-400',
    defaultUnits: 72,
    defaultDeltaUnits: 19,
    medalName: '九霄通玄',
    medalTitle: '雅思 | 九霄通玄',
    medalLore: '御风凌九霄而通海外玄音，学术万词尽入灵台。',
    medalGradient: 'from-emerald-300 via-teal-300 to-cyan-400',
    medalBorder: 'border-emerald-400/60',
    deltaDesc: '雅思核心大纲 · 已扣除 K-12 与四六级重合词',
    unitClearStones: 130,
    completionStones: 1200,
    completionTickets: 5,
    words: HIGH_WORDS,
  },
  {
    id: 'toefl',
    category: 'retreat',
    name: '托福副本秘境',
    subtitle: 'TOEFL 学术大纲 · 按 COCA 词频精排',
    tag: '托福',
    examLabel: '托福',
    difficulty: '★★★★★ 万法归宗',
    color: 'from-rose-400 via-fuchsia-500 to-amber-400',
    defaultUnits: 86,
    defaultDeltaUnits: 32,
    medalName: '万法归宗',
    medalTitle: '托福 | 万法归宗',
    medalLore: '踏破托福万词秘海，众法归一，词剑无双。',
    medalGradient: 'from-rose-300 via-fuchsia-300 to-amber-300',
    medalBorder: 'border-fuchsia-400/65',
    deltaDesc: '托福核心大纲 · 已扣除 K-12 与四六级重合词',
    unitClearStones: 140,
    completionStones: 1500,
    completionTickets: 6,
    words: HIGH_WORDS,
  },
];

export const ALL_VOCAB_BOOKS: VocabBookMeta[] = [...VOCAB_BOOKS, ...RETREAT_BOOKS];

export const K12_BOOK_IDS: K12BookId[] = ['primary', 'middle', 'high'];
export const RETREAT_BOOK_IDS: RetreatBookId[] = ['cet4', 'cet6', 'kaoyan', 'ielts', 'toefl'];
export const ALL_CORE_BOOK_IDS: CoreBookId[] = [...K12_BOOK_IDS, ...RETREAT_BOOK_IDS];

export const DEFAULT_BOOK_UNITS: Record<CoreBookId, number> = {
  primary: 35,
  middle: 63,
  high: 130,
  cet4: 53,
  cet6: 59,
  kaoyan: 96,
  ielts: 72,
  toefl: 86,
};

export const ALL_VOCAB_WORDS: VocabWord[] = [...PRIMARY_WORDS, ...MIDDLE_WORDS, ...HIGH_WORDS];

export function isRetreatBookId(bookId: string): bookId is RetreatBookId {
  return RETREAT_BOOK_IDS.includes(bookId as RetreatBookId);
}

export function isK12BookId(bookId: string): bookId is K12BookId {
  return K12_BOOK_IDS.includes(bookId as K12BookId);
}

export function getVocabBookMeta(bookId: CoreBookId): VocabBookMeta {
  return ALL_VOCAB_BOOKS.find((b) => b.id === bookId) ?? VOCAB_BOOKS[0];
}

export function getRetreatBookMeta(bookId: RetreatBookId): RetreatBookMeta {
  return RETREAT_BOOKS.find((b) => b.id === bookId) ?? RETREAT_BOOKS[0];
}

export function getWordsByBook(bookId: CoreBookId): VocabWord[] {
  const found = ALL_VOCAB_BOOKS.find((b) => b.id === bookId);
  return found ? found.words : PRIMARY_WORDS;
}
