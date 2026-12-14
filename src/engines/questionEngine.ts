import { ALL_VOCAB_WORDS, getWordsByBook } from '../data/vocab';
import type { BattleQuestion, QuestionMode, SubjectId, VocabBookId, VocabWord } from '../types/game';

/** Extensible contract so future subjects (Math, Poetry, History) plug right in */
export interface SubjectQuestionProvider {
  subjectId: SubjectId;
  generateQuestion: (usedIds: Set<string>, preferredMode?: QuestionMode) => BattleQuestion;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function isSpellableEnglishWord(word: string): boolean {
  return /^[a-zA-Z-]{3,12}$/.test(word.trim());
}

function pickDistractors(target: VocabWord, pool: VocabWord[], count = 3): VocabWord[] {
  const targetIsPhrase = target.word.includes(' ');
  const sameShapeSamePos = pool.filter(
    (w) =>
      w.id !== target.id &&
      w.word.includes(' ') === targetIsPhrase &&
      w.pos === target.pos &&
      w.meaning !== target.meaning
  );
  const sameShape = pool.filter(
    (w) =>
      w.id !== target.id &&
      w.word.includes(' ') === targetIsPhrase &&
      w.pos !== target.pos &&
      w.meaning !== target.meaning
  );
  const others = pool.filter(
    (w) => w.id !== target.id && w.word.includes(' ') !== targetIsPhrase && w.meaning !== target.meaning
  );
  const fallback = ALL_VOCAB_WORDS.filter(
    (w) => w.id !== target.id && w.meaning !== target.meaning
  );

  const chosen: VocabWord[] = [];
  const usedMeanings = new Set<string>([target.meaning]);
  const usedWords = new Set<string>([target.word.toLowerCase()]);

  const tryAdd = (candidates: VocabWord[]) => {
    for (const item of shuffle(candidates)) {
      if (chosen.length >= count) break;
      if (!usedMeanings.has(item.meaning) && !usedWords.has(item.word.toLowerCase())) {
        chosen.push(item);
        usedMeanings.add(item.meaning);
        usedWords.add(item.word.toLowerCase());
      }
    }
  };

  tryAdd(sameShapeSamePos);
  tryAdd(sameShape);
  tryAdd(others);
  tryAdd(fallback);

  return chosen;
}

function buildSpellHints(word: string): { hintIndices: number[]; tileLetters: string[] } {
  const letters = word.toLowerCase().split('');
  const hintSet = new Set<number>();

  // Always reveal hyphens & first letter; reveal last letter for words >= 6 chars
  letters.forEach((ch, idx) => {
    if (ch === '-') hintSet.add(idx);
  });
  if (letters.length >= 4) hintSet.add(0);
  if (letters.length >= 6) hintSet.add(letters.length - 1);
  if (letters.length >= 10) hintSet.add(Math.floor(letters.length / 2));

  const missing: string[] = [];
  letters.forEach((ch, idx) => {
    if (!hintSet.has(idx)) missing.push(ch);
  });

  // Add 2 decoy letters to clickable tile bank for mouse/touch play
  const decoys = 'aeiourstnlcdmp';
  while (missing.length < Math.min(12, letters.length + 2)) {
    const c = decoys[Math.floor(Math.random() * decoys.length)];
    missing.push(c);
    if (missing.length >= 12) break;
  }

  return {
    hintIndices: Array.from(hintSet).sort((a, b) => a - b),
    tileLetters: shuffle(missing),
  };
}

export function buildEnglishQuestionForWord(
  target: VocabWord,
  distractorPool: VocabWord[],
  preferredMode?: QuestionMode
): BattleQuestion {
  let mode: QuestionMode = preferredMode ?? 'en_to_zh';
  if (!preferredMode) {
    const roll = Math.random();
    if (roll < 0.68) mode = 'en_to_zh';
    else if (roll < 0.92) mode = 'zh_to_en';
    else mode = 'listen_to_zh';
  }

  // Only trigger spelling execution if the target word is a clean single word (phrases auto-route to 4-choice)
  if (mode === 'spell_execute' && !isSpellableEnglishWord(target.word)) {
    mode = 'en_to_zh';
  }

  if (mode === 'spell_execute') {
    const { hintIndices, tileLetters } = buildSpellHints(target.word);
    return {
      id: `${target.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      subjectId: 'english',
      mode: 'spell_execute',
      prompt: target.meaning,
      subPrompt: `${target.pos !== 'word' ? target.pos + ' ' : ''}${target.phonetic} · 拼出完整英文触发剑诀斩杀！`,
      speakText: target.word,
      options: [],
      correctIndex: 0,
      spellAnswer: target.word.toLowerCase(),
      spellHintIndices: hintIndices,
      spellTileLetters: tileLetters,
      sourceWord: target,
    };
  }

  const distractors = pickDistractors(
    target,
    distractorPool.length >= 8 ? distractorPool : ALL_VOCAB_WORDS,
    3
  );
  const allChoices = shuffle([target, ...distractors]);
  const correctIndex = allChoices.findIndex((c) => c.id === target.id);

  if (mode === 'zh_to_en') {
    return {
      id: `${target.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      subjectId: 'english',
      mode,
      prompt: target.meaning,
      subPrompt: `${target.pos !== 'word' ? '词性 ' + target.pos + ' · ' : ''}选出对应英文单词`,
      speakText: target.word,
      options: allChoices.map((c) => c.word),
      correctIndex,
      sourceWord: target,
    };
  }

  if (mode === 'listen_to_zh') {
    return {
      id: `${target.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      subjectId: 'english',
      mode,
      prompt: '听音辨词',
      subPrompt: `${target.phonetic}${target.pos !== 'word' ? ` (${target.pos})` : ''}`,
      speakText: target.word,
      options: allChoices.map((c) => `${c.pos !== 'word' ? c.pos + ' ' : ''}${c.meaning}`),
      correctIndex,
      sourceWord: target,
    };
  }

  return {
    id: `${target.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    subjectId: 'english',
    mode: 'en_to_zh',
    prompt: target.word,
    subPrompt: `${target.phonetic}${target.pos !== 'word' ? '  ' + target.pos : ''}`,
    speakText: target.word,
    options: allChoices.map((c) => c.meaning),
    correctIndex,
    sourceWord: target,
  };
}

export function createEnglishQuestionProvider(
  bookId: VocabBookId,
  customWords?: VocabWord[]
): SubjectQuestionProvider {
  const sourcePool =
    customWords && customWords.length > 0
      ? customWords
      : getWordsByBook(bookId === 'wrong_words' ? 'primary' : bookId);

  return {
    subjectId: 'english',
    generateQuestion(usedIds: Set<string>, preferredMode?: QuestionMode): BattleQuestion {
      let candidates = sourcePool.filter((w) => !usedIds.has(w.id));
      if (candidates.length === 0) {
        usedIds.clear();
        candidates = [...sourcePool];
      }

      // For spelling execution, prefer clean spellable single words (skip phrases)
      if (preferredMode === 'spell_execute') {
        const spellFriendly = candidates.filter((w) => isSpellableEnglishWord(w.word));
        if (spellFriendly.length > 0) {
          candidates = spellFriendly;
        }
      }

      const target = candidates[Math.floor(Math.random() * candidates.length)];
      usedIds.add(target.id);
      return buildEnglishQuestionForWord(target, sourcePool, preferredMode);
    },
  };
}
