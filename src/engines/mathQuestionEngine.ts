import type { BattleQuestion, MathGradeId, QuestionMode, VocabWord } from '../types/game';
import type { SubjectQuestionProvider } from './questionEngine';

export interface MathGradeMeta {
  id: MathGradeId;
  name: string;
  subtitle: string;
  tag: string;
  difficulty: string;
  color: string;
  topics: string;
}

export const MATH_GRADES: MathGradeMeta[] = [
  {
    id: 'math_low',
    name: '小学低段算卷',
    subtitle: '1~2 年级 · 100内加减 / 表内乘除',
    tag: '1-2年级',
    difficulty: '★☆☆ 炼气筑算',
    color: 'from-emerald-400 to-cyan-400',
    topics: '加减进退位 · 九九乘法 · 表内除法',
  },
  {
    id: 'math_mid',
    name: '小学中段算卷',
    subtitle: '3~4 年级 · 混合运算 / 多位乘除 / 几何',
    tag: '3-4年级',
    difficulty: '★★☆ 筑基精算',
    color: 'from-amber-400 to-orange-400',
    topics: '含括号四则 · 两位数乘除 · 单位与周长面积',
  },
  {
    id: 'math_high',
    name: '小学高段算卷',
    subtitle: '5~6 年级 · 小数 / 分数百分数 / 方程',
    tag: '5-6年级',
    difficulty: '★★★ 金丹神算',
    color: 'from-fuchsia-400 to-purple-500',
    topics: '小数巧算 · 百分数与分数 · 简易方程 · 几何体积',
  },
];

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatNum(n: number): string {
  const rounded = Math.round(n * 1000) / 1000;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

/** Generate smart, plausible elementary-math distractors */
function buildNumericOptions(answer: number, stepHints: number[] = []): { options: string[]; correctIndex: number } {
  const ansStr = formatNum(answer);
  const isFloat = !Number.isInteger(Math.round(answer * 1000) / 1000);
  const set = new Set<string>([ansStr]);

  const candidates: number[] = [
    ...stepHints,
    ...(isFloat
      ? [answer + 0.1, answer - 0.1, answer + 1, answer - 1, answer * 10, answer / 10, answer + 0.5, answer - 0.5]
      : [answer + 1, answer - 1, answer + 2, answer - 2, answer + 10, answer - 10, answer + 3, answer - 3]),
  ];

  for (const c of shuffle(candidates)) {
    if (set.size >= 4) break;
    if (c < 0 && answer >= 0) continue;
    const s = formatNum(c);
    if (s !== ansStr) set.add(s);
  }

  let delta = 1;
  while (set.size < 4) {
    const candidate = isFloat ? answer + delta * 0.2 : answer + delta;
    const s = formatNum(candidate);
    if (s !== ansStr) set.add(s);
    delta = delta > 0 ? -delta : -delta + 1;
  }

  const options = shuffle(Array.from(set));
  return {
    options,
    correctIndex: options.indexOf(ansStr),
  };
}

interface RawMathProblem {
  id: string;
  tag: string;
  prompt: string;
  answerNum: number;
  answerText: string;
  explanation: string;
  distractorHints: number[];
  /** Can be answered with numeric keypad in math_execute mode */
  numericExecutable: boolean;
}

function generateLowProblem(): RawMathProblem {
  const kind = randInt(1, 4);
  if (kind === 1) {
    // 100以内进位加法
    const a = randInt(12, 68);
    const b = randInt(9, 99 - a);
    const ans = a + b;
    return {
      id: `math_low_add_${a}_${b}`,
      tag: '百内加法',
      prompt: `${a} + ${b} = ?`,
      answerNum: ans,
      answerText: String(ans),
      explanation: `${a} + ${b} = ${ans}`,
      distractorHints: [ans + 10, ans - 10, ans + 1, ans - 1],
      numericExecutable: true,
    };
  }
  if (kind === 2) {
    // 100以内退位减法
    const a = randInt(25, 98);
    const b = randInt(8, a - 5);
    const ans = a - b;
    return {
      id: `math_low_sub_${a}_${b}`,
      tag: '百内减法',
      prompt: `${a} - ${b} = ?`,
      answerNum: ans,
      answerText: String(ans),
      explanation: `${a} - ${b} = ${ans}`,
      distractorHints: [ans + 10, ans - 10, ans + 1, ans - 1],
      numericExecutable: true,
    };
  }
  if (kind === 3) {
    // 九九乘法口诀
    const a = randInt(2, 9);
    const b = randInt(2, 9);
    const ans = a * b;
    return {
      id: `math_low_mul_${a}_${b}`,
      tag: '乘法口诀',
      prompt: `${a} × ${b} = ?`,
      answerNum: ans,
      answerText: String(ans),
      explanation: `口诀：${a} × ${b} = ${ans}`,
      distractorHints: [ans + a, ans - a, ans + b, ans - b, a + b],
      numericExecutable: true,
    };
  }
  // 表内除法
  const divisor = randInt(2, 9);
  const quotient = randInt(2, 9);
  const dividend = divisor * quotient;
  return {
    id: `math_low_div_${dividend}_${divisor}`,
    tag: '表内除法',
    prompt: `${dividend} ÷ ${divisor} = ?`,
    answerNum: quotient,
    answerText: String(quotient),
    explanation: `因为 ${divisor} × ${quotient} = ${dividend}，所以商是 ${quotient}`,
    distractorHints: [quotient + 1, quotient - 1, quotient + 2, divisor],
    numericExecutable: true,
  };
}

function generateMidProblem(): RawMathProblem {
  const kind = randInt(1, 5);
  if (kind === 1) {
    // 两位数乘一位数
    const a = randInt(13, 49);
    const b = randInt(3, 9);
    const ans = a * b;
    return {
      id: `math_mid_mul_${a}_${b}`,
      tag: '多位乘法',
      prompt: `${a} × ${b} = ?`,
      answerNum: ans,
      answerText: String(ans),
      explanation: `${Math.floor(a / 10) * 10}×${b} + ${(a % 10)}×${b} = ${ans}`,
      distractorHints: [ans + 10, ans - 10, ans + b, ans - b],
      numericExecutable: true,
    };
  }
  if (kind === 2) {
    // 含优先级四则混合运算 a + b × c 或 a - b × c
    const b = randInt(3, 9);
    const c = randInt(3, 9);
    const prod = b * c;
    const isPlus = Math.random() < 0.5;
    if (isPlus) {
      const a = randInt(12, 48);
      const ans = a + prod;
      return {
        id: `math_mid_mix1_${a}_${b}_${c}`,
        tag: '四则混合',
        prompt: `${a} + ${b} × ${c} = ?`,
        answerNum: ans,
        answerText: String(ans),
        explanation: `先算乘法 ${b}×${c}=${prod}，再算 ${a}+${prod}=${ans}`,
        distractorHints: [(a + b) * c, ans + 10, ans - 10, ans + b],
        numericExecutable: true,
      };
    } else {
      const a = prod + randInt(10, 45);
      const ans = a - prod;
      return {
        id: `math_mid_mix2_${a}_${b}_${c}`,
        tag: '四则混合',
        prompt: `${a} - ${b} × ${c} = ?`,
        answerNum: ans,
        answerText: String(ans),
        explanation: `先算乘法 ${b}×${c}=${prod}，再算 ${a}-${prod}=${ans}`,
        distractorHints: [Math.abs(a - b) * c, ans + 10, ans - 10, ans + 2],
        numericExecutable: true,
      };
    }
  }
  if (kind === 3) {
    // 带括号运算 (a + b) × c
    const a = randInt(8, 25);
    const b = randInt(5, 20);
    const c = randInt(2, 6);
    const ans = (a + b) * c;
    return {
      id: `math_mid_paren_${a}_${b}_${c}`,
      tag: '括号巧算',
      prompt: `(${a} + ${b}) × ${c} = ?`,
      answerNum: ans,
      answerText: String(ans),
      explanation: `先算括号内 ${a}+${b}=${a + b}，再算 ${a + b}×${c}=${ans}`,
      distractorHints: [a + b * c, ans + c, ans - c, ans + 10],
      numericExecutable: true,
    };
  }
  if (kind === 4) {
    // 整除大数除法
    const divisor = randInt(4, 12);
    const quotient = randInt(11, 28);
    const dividend = divisor * quotient;
    return {
      id: `math_mid_div_${dividend}_${divisor}`,
      tag: '多位除法',
      prompt: `${dividend} ÷ ${divisor} = ?`,
      answerNum: quotient,
      answerText: String(quotient),
      explanation: `${divisor} × ${quotient} = ${dividend}，故商为 ${quotient}`,
      distractorHints: [quotient + 1, quotient - 1, quotient + 2, quotient + 10],
      numericExecutable: true,
    };
  }
  // 长方形周长/面积
  const w = randInt(5, 16);
  const h = randInt(4, 12);
  const askArea = Math.random() < 0.5;
  const ans = askArea ? w * h : 2 * (w + h);
  return {
    id: `math_mid_geo_${askArea ? 'a' : 'p'}_${w}_${h}`,
    tag: '几何周长面积',
    prompt: askArea
      ? `长 ${w}cm、宽 ${h}cm 的长方形面积是？(cm²)`
      : `长 ${w}cm、宽 ${h}cm 的长方形周长是？(cm)`,
    answerNum: ans,
    answerText: String(ans),
    explanation: askArea ? `面积 = 长×宽 = ${w}×${h} = ${ans}` : `周长 = (长+宽)×2 = (${w}+${h})×2 = ${ans}`,
    distractorHints: askArea ? [2 * (w + h), ans + w, ans - h] : [w + h, w * h, ans + 2],
    numericExecutable: true,
  };
}

function generateHighProblem(): RawMathProblem {
  const kind = randInt(1, 5);
  if (kind === 1) {
    // 小数乘法巧算
    const pairs: Array<[number, number]> = [
      [2.5, 4], [1.25, 8], [0.5, 16], [1.5, 6], [2.4, 5], [3.5, 4],
      [0.25, 12], [0.8, 15], [4.5, 2], [1.2, 5], [0.6, 7], [2.5, 8],
    ];
    const [a, b] = pairs[randInt(0, pairs.length - 1)];
    const ans = Math.round(a * b * 100) / 100;
    return {
      id: `math_high_dec_${a}_${b}`,
      tag: '小数巧算',
      prompt: `${a} × ${b} = ?`,
      answerNum: ans,
      answerText: formatNum(ans),
      explanation: `${a} × ${b} = ${formatNum(ans)}`,
      distractorHints: [ans * 10, ans / 10, ans + 1, ans - 0.5],
      numericExecutable: true,
    };
  }
  if (kind === 2) {
    // 简易一元一次方程 ax + b = c
    const a = randInt(2, 8);
    const x = randInt(3, 14);
    const b = randInt(3, 19);
    const isPlus = Math.random() < 0.6;
    const rhs = isPlus ? a * x + b : a * x - b;
    return {
      id: `math_high_eq_${a}_${b}_${x}_${isPlus ? 'p' : 'm'}`,
      tag: '简易方程',
      prompt: isPlus ? `方程 ${a}x + ${b} = ${rhs}，求 x = ?` : `方程 ${a}x - ${b} = ${rhs}，求 x = ?`,
      answerNum: x,
      answerText: String(x),
      explanation: isPlus
        ? `${a}x = ${rhs} - ${b} = ${a * x}，所以 x = ${x}`
        : `${a}x = ${rhs} + ${b} = ${a * x}，所以 x = ${x}`,
      distractorHints: [x + 1, x - 1, x + 2, a],
      numericExecutable: true,
    };
  }
  if (kind === 3) {
    // 百分数计算：求一个数的百分之几
    const baseOptions = [50, 80, 100, 120, 150, 200, 240, 300, 400, 500];
    const pctOptions = [10, 15, 20, 25, 30, 40, 50, 60, 75];
    const base = baseOptions[randInt(0, baseOptions.length - 1)];
    const pct = pctOptions[randInt(0, pctOptions.length - 1)];
    const ans = Math.round((base * pct) / 100 * 100) / 100;
    return {
      id: `math_high_pct_${base}_${pct}`,
      tag: '百分数应用',
      prompt: `${base} 的 ${pct}% 是多少？`,
      answerNum: ans,
      answerText: formatNum(ans),
      explanation: `${base} × ${pct}% = ${base} × ${pct / 100} = ${formatNum(ans)}`,
      distractorHints: [ans * 2, ans / 2, ans + 10, ans - 5],
      numericExecutable: true,
    };
  }
  if (kind === 4) {
    // 三角形面积 / 正方体体积
    if (Math.random() < 0.55) {
      const base = randInt(4, 16) * 2;
      const h = randInt(5, 14);
      const ans = (base * h) / 2;
      return {
        id: `math_high_tri_${base}_${h}`,
        tag: '三角形面积',
        prompt: `底 ${base}cm、高 ${h}cm 的三角形面积是？(cm²)`,
        answerNum: ans,
        answerText: String(ans),
        explanation: `三角形面积 = 底×高÷2 = ${base}×${h}÷2 = ${ans}`,
        distractorHints: [base * h, ans + base, ans - h, base + h],
        numericExecutable: true,
      };
    } else {
      const side = randInt(2, 7);
      const ans = side * side * side;
      return {
        id: `math_high_cube_${side}`,
        tag: '正方体体积',
        prompt: `棱长 ${side}cm 的正方体体积是？(cm³)`,
        answerNum: ans,
        answerText: String(ans),
        explanation: `体积 = ${side} × ${side} × ${side} = ${ans}`,
        distractorHints: [side * side * 6, side * side, side * 12, ans + side],
        numericExecutable: true,
      };
    }
  }
  // 小数除法
  const q = randInt(3, 15);
  const dList = [0.2, 0.4, 0.5, 0.6, 0.8, 0.9, 1.2, 1.5];
  const d = dList[randInt(0, dList.length - 1)];
  const dividend = Math.round(q * d * 100) / 100;
  return {
    id: `math_high_ddiv_${dividend}_${d}`,
    tag: '小数除法',
    prompt: `${formatNum(dividend)} ÷ ${d} = ?`,
    answerNum: q,
    answerText: String(q),
    explanation: `同时扩大10倍：${formatNum(dividend * 10)} ÷ ${formatNum(d * 10)} = ${q}`,
    distractorHints: [q + 1, q - 1, q * 10, q / 10],
    numericExecutable: true,
  };
}

function rawProblemToBattleQuestion(
  prob: RawMathProblem,
  gradeId: MathGradeId,
  mode: 'math_choice' | 'math_execute'
): BattleQuestion {
  const { options, correctIndex } = buildNumericOptions(prob.answerNum, prob.distractorHints);
  const syntheticWord: VocabWord = {
    id: prob.id,
    word: prob.prompt,
    phonetic: `答案：${prob.answerText}`,
    pos: `[${prob.tag}]`,
    meaning: prob.explanation,
    book: gradeId === 'math_low' ? 'primary' : gradeId === 'math_mid' ? 'middle' : 'high',
  };

  if (mode === 'math_execute') {
    return {
      id: `${prob.id}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      subjectId: 'math',
      mode: 'math_execute',
      prompt: prob.prompt,
      subPrompt: `${prob.tag} · 心算输入准确结果触发 1.55x 斩杀！`,
      options: [],
      correctIndex: 0,
      spellAnswer: prob.answerText,
      explanation: prob.explanation,
      sourceWord: syntheticWord,
    };
  }

  return {
    id: `${prob.id}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    subjectId: 'math',
    mode: 'math_choice',
    prompt: prob.prompt,
    subPrompt: `小学数学 · ${prob.tag}`,
    options,
    correctIndex,
    explanation: prob.explanation,
    sourceWord: syntheticWord,
  };
}

export function createPrimaryMathQuestionProvider(gradeId: MathGradeId): SubjectQuestionProvider {
  return {
    subjectId: 'math',
    generateQuestion(_usedIds: Set<string>, preferredMode?: QuestionMode): BattleQuestion {
      const prob =
        gradeId === 'math_low'
          ? generateLowProblem()
          : gradeId === 'math_mid'
            ? generateMidProblem()
            : generateHighProblem();

      const useExecute = preferredMode === 'math_execute' || preferredMode === 'spell_execute';
      return rawProblemToBattleQuestion(prob, gradeId, useExecute ? 'math_execute' : 'math_choice');
    },
  };
}
