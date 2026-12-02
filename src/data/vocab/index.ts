import type { VocabBookId, VocabWord } from '../../types/game';
import { PRIMARY_WORDS } from './primary';
import { MIDDLE_WORDS } from './middle';
import { HIGH_WORDS } from './high';

export interface VocabBookMeta {
  id: Exclude<VocabBookId, 'wrong_words'>;
  name: string;
  subtitle: string;
  tag: string;
  difficulty: string;
  color: string;
  words: VocabWord[];
}

export const VOCAB_BOOKS: VocabBookMeta[] = [
  {
    id: 'primary',
    name: '小学启蒙词卷',
    subtitle: '生活基础与高频核心词',
    tag: '小学',
    difficulty: '★☆☆ 炼气入门',
    color: 'from-emerald-500 to-teal-400',
    words: PRIMARY_WORDS,
  },
  {
    id: 'middle',
    name: '初中中考词卷',
    subtitle: '中考高频与核心进阶词',
    tag: '初中',
    difficulty: '★★☆ 筑基历练',
    color: 'from-sky-500 to-indigo-400',
    words: MIDDLE_WORDS,
  },
  {
    id: 'high',
    name: '高中高考词卷',
    subtitle: '高考大纲与高阶学术词',
    tag: '高中',
    difficulty: '★★★ 金丹问鼎',
    color: 'from-purple-500 to-pink-500',
    words: HIGH_WORDS,
  },
];

export const ALL_VOCAB_WORDS: VocabWord[] = [...PRIMARY_WORDS, ...MIDDLE_WORDS, ...HIGH_WORDS];

export function getWordsByBook(bookId: Exclude<VocabBookId, 'wrong_words'>): VocabWord[] {
  const found = VOCAB_BOOKS.find((b) => b.id === bookId);
  return found ? found.words : PRIMARY_WORDS;
}
