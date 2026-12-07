import type { MathGradeId } from '../types/game';

export interface MathCodexExample {
  prompt: string;
  answer: string;
  explanation: string;
}

export interface MathCodexChapter {
  id: string;
  gradeId: MathGradeId;
  volume: number;
  title: string;
  subtitle: string;
  formula: string;
  steps: string[];
  pitfall: string;
  generateExample: () => MathCodexExample;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function formatNum(n: number): string {
  const rounded = Math.round(n * 1000) / 1000;
  return String(rounded);
}

export const MATH_CODEX_CHAPTERS: MathCodexChapter[] = [
  // ===== 低段算卷 (1-2年级) =====
  {
    id: 'low_add',
    gradeId: 'math_low',
    volume: 1,
    title: '百内进位加法',
    subtitle: '凑十拆分 · 满十进一',
    formula: '两位数相加 = 先加整十数，再加个位数（个位满 10 向十位进 1）',
    steps: [
      '把第二个数拆成「整十数 + 个位数」，如 37 + 26 → 先算 37 + 20 = 57。',
      '再用结果加个位数：57 + 6 = 63（或先凑整十：57 + 3 = 60，再 + 3 = 63）。',
      '口算核对：个位 7 + 6 = 13 写 3 进 1，十位 3 + 2 + 1 = 6，得 63。',
    ],
    pitfall: '个位相加满 10 时，十位最容易忘记加上进位的「1」。',
    generateExample: () => {
      const a = randInt(15, 68);
      const b = randInt(12, 99 - a);
      const tens = Math.floor(b / 10) * 10;
      const ones = b % 10;
      const ans = a + b;
      return {
        prompt: `${a} + ${b} = ?`,
        answer: String(ans),
        explanation: `拆分法：先算 ${a} + ${tens} = ${a + tens}，再算 ${a + tens} + ${ones} = ${ans}。`,
      };
    },
  },
  {
    id: 'low_sub',
    gradeId: 'math_low',
    volume: 2,
    title: '百内退位减法',
    subtitle: '破十法 · 借一当十',
    formula: '两位数相减 = 先减整十数，个位不够减时向十位借 1 当 10',
    steps: [
      '把减数拆成「整十数 + 个位数」，如 72 - 28 → 先算 72 - 20 = 52。',
      '再减个位：52 - 8，个位 2 不够减 8，先算 12 - 8 = 4，十位 5 借走 1 剩 4，得 44。',
      '反推验算：差 + 减数 = 被减数（44 + 28 = 72 ✓）。',
    ],
    pitfall: '向十位借 1 后，十位数字要记得减 1；也可以用「多减补回」（如 -28 写成 -30 + 2）更快。',
    generateExample: () => {
      const a = randInt(32, 96);
      const b = randInt(13, a - 6);
      const tens = Math.floor(b / 10) * 10;
      const ones = b % 10;
      const ans = a - b;
      return {
        prompt: `${a} - ${b} = ?`,
        answer: String(ans),
        explanation: `先减整十：${a} - ${tens} = ${a - tens}；再减个位：${a - tens} - ${ones} = ${ans}。`,
      };
    },
  },
  {
    id: 'low_mul',
    gradeId: 'math_low',
    volume: 3,
    title: '九九乘法口诀',
    subtitle: '乘数交换 · 口诀秒算',
    formula: 'a × b = b × a（小数放前面背口诀，如 8 × 3 念「三八二十四」）',
    steps: [
      '看到乘法先找较小的数放前面念口诀，减少记忆量一半。',
      '记混时用相邻口诀推算：如忘了 7 × 8，想「七七四十九」，再加一个 7 就是 56。',
      '重点熟记高频易混口诀：六七四十二、六八四十八、七八五十六、八九七十二。',
    ],
    pitfall: '切忌把乘法算成加法（如 6 × 7 误算为 13），或相邻口诀串行。',
    generateExample: () => {
      const a = randInt(3, 9);
      const b = randInt(3, 9);
      const small = Math.min(a, b);
      const big = Math.max(a, b);
      const ans = a * b;
      return {
        prompt: `${a} × ${b} = ?`,
        answer: String(ans),
        explanation: `按小数在前背口诀：${small} × ${big} = ${ans}（也可看作 ${small} 个 ${big} 相加）。`,
      };
    },
  },
  {
    id: 'low_div',
    gradeId: 'math_low',
    volume: 4,
    title: '表内除法',
    subtitle: '用乘法口诀求商',
    formula: '被除数 ÷ 除数 = 商  ⇔  除数 × 商 = 被除数',
    steps: [
      '看到「A ÷ B」，在脑中问自己：「B 乘几等于 A？」',
      '直接对应九九乘法口诀，如 56 ÷ 7 → 想「七八五十六」，商就是 8。',
      '立即乘回去核对：7 × 8 = 56 ✓。',
    ],
    pitfall: '不要把「除数」和「商」写反，也注意区分 42 ÷ 6 = 7 与 48 ÷ 6 = 8。',
    generateExample: () => {
      const divisor = randInt(2, 9);
      const quotient = randInt(2, 9);
      const dividend = divisor * quotient;
      return {
        prompt: `${dividend} ÷ ${divisor} = ?`,
        answer: String(quotient),
        explanation: `想乘法口诀：${divisor} × (${quotient}) = ${dividend}，所以商是 ${quotient}。`,
      };
    },
  },

  // ===== 中段算卷 (3-4年级) =====
  {
    id: 'mid_mul',
    gradeId: 'math_mid',
    volume: 1,
    title: '两位数乘一位数',
    subtitle: '位值拆分 · 乘法分配律',
    formula: '(整十数 + 个位数) × c = 整十数 × c + 个位数 × c',
    steps: [
      '把两位数拆成整十和个位，如 36 × 7 = 30 × 7 + 6 × 7。',
      '分别口算两段：210 和 42。',
      '把两段相加：210 + 42 = 252。',
    ],
    pitfall: '十位乘完别忘了末尾补 0（30 × 7 是 210，不是 21）。',
    generateExample: () => {
      const a = randInt(13, 49);
      const b = randInt(3, 9);
      const tens = Math.floor(a / 10) * 10;
      const ones = a % 10;
      const ans = a * b;
      return {
        prompt: `${a} × ${b} = ?`,
        answer: String(ans),
        explanation: `拆分计算：${tens} × ${b} = ${tens * b}，${ones} × ${b} = ${ones * b}，相加得 ${ans}。`,
      };
    },
  },
  {
    id: 'mid_mix',
    gradeId: 'math_mid',
    volume: 2,
    title: '四则混合运算',
    subtitle: '先乘除 · 后加减',
    formula: '无括号时：先算 × ÷（二级运算），再算 + -（一级运算）',
    steps: [
      '扫一眼整道算式，先圈出「乘法或除法」部分优先算出结果。',
      '把算出的乘积代回原式，再从左到右算加减法。',
      '例如 25 + 6 × 7：先算 6 × 7 = 42，再算 25 + 42 = 67。',
    ],
    pitfall: '最常见陷阱是从左到右直接把 25 + 6 先加起来再乘 7！',
    generateExample: () => {
      const b = randInt(3, 9);
      const c = randInt(3, 9);
      const prod = b * c;
      const a = randInt(12, 45);
      const ans = a + prod;
      return {
        prompt: `${a} + ${b} × ${c} = ?`,
        answer: String(ans),
        explanation: `先算乘法：${b} × ${c} = ${prod}；再算加法：${a} + ${prod} = ${ans}。`,
      };
    },
  },
  {
    id: 'mid_paren',
    gradeId: 'math_mid',
    volume: 3,
    title: '带括号巧算',
    subtitle: '括号优先 · 化繁为简',
    formula: '(a + b) × c：先算括号内 a + b，再与括号外相乘',
    steps: [
      '有小括号 ( ) 时，括号优先级最高，必须先算出括号里面的和或差。',
      '若括号内恰好凑成整十数（如 14 + 16 = 30），乘起来会格外轻松。',
      '再用括号结果乘以括号外的数即可得出答案。',
    ],
    pitfall: '不要忽略括号直接算 b × c，导致漏乘了括号里的第一个数 a。',
    generateExample: () => {
      const a = randInt(8, 25);
      const b = randInt(5, 20);
      const c = randInt(2, 6);
      const sum = a + b;
      const ans = sum * c;
      return {
        prompt: `(${a} + ${b}) × ${c} = ?`,
        answer: String(ans),
        explanation: `先算括号内：${a} + ${b} = ${sum}；再算乘法：${sum} × ${c} = ${ans}。`,
      };
    },
  },
  {
    id: 'mid_div',
    gradeId: 'math_mid',
    volume: 4,
    title: '多位数整除除法',
    subtitle: '先拆十位 · 再除余数',
    formula: '把被除数拆成「除数的整十倍 + 剩余部分」，分别求商再相加',
    steps: [
      '先估算商的十位：看被除数包含几个「除数 × 10」（如 144 ÷ 6，先取 120 ÷ 6 = 20）。',
      '再用剩下的部分除以除数：24 ÷ 6 = 4。',
      '把两段商相加：20 + 4 = 24，用 24 × 6 = 144 验算。',
    ],
    pitfall: '拆出整十倍时要确保正好能被除数整除，余数必须小于除数的 10 倍。',
    generateExample: () => {
      const divisor = randInt(4, 12);
      const quotient = randInt(11, 26);
      const dividend = divisor * quotient;
      const tenPart = Math.floor(quotient / 10) * 10 * divisor;
      const restPart = dividend - tenPart;
      return {
        prompt: `${dividend} ÷ ${divisor} = ?`,
        answer: String(quotient),
        explanation: `拆分法：${tenPart} ÷ ${divisor} = ${tenPart / divisor}，${restPart} ÷ ${divisor} = ${restPart / divisor}，合计 ${quotient}。`,
      };
    },
  },
  {
    id: 'mid_geo',
    gradeId: 'math_mid',
    volume: 5,
    title: '长方形周长与面积',
    subtitle: '分清边线与面积',
    formula: '周长 C = (长 + 宽) × 2  ｜  面积 S = 长 × 宽',
    steps: [
      '先看清题目问的是「周长 (cm)」还是「面积 (cm²)」。',
      '求周长：把长和宽先相加，再乘 2（代表四条边总长度）。',
      '求面积：直接用长乘以宽（代表内部包含多少个 1cm² 小方格）。',
    ],
    pitfall: '求周长最容易忘记「× 2」（只算了长 + 宽）；周长与面积公式切勿混淆。',
    generateExample: () => {
      const w = randInt(6, 15);
      const h = randInt(4, 11);
      const askArea = Math.random() < 0.5;
      const ans = askArea ? w * h : 2 * (w + h);
      return {
        prompt: askArea
          ? `长 ${w}cm、宽 ${h}cm 的长方形面积是多少？(cm²)`
          : `长 ${w}cm、宽 ${h}cm 的长方形周长是多少？(cm)`,
        answer: String(ans),
        explanation: askArea
          ? `面积 = 长 × 宽 = ${w} × ${h} = ${ans} cm²。`
          : `周长 = (长 + 宽) × 2 = (${w} + ${h}) × 2 = ${ans} cm。`,
      };
    },
  },

  // ===== 高段算卷 (5-6年级) =====
  {
    id: 'high_dec_mul',
    gradeId: 'math_high',
    volume: 1,
    title: '小数乘法巧算',
    subtitle: '黄金搭档 · 移位还原',
    formula: '先按整数相乘，再数两个因数共有几位小数，从积的右边向左点小数点',
    steps: [
      '牢记三组黄金搭档：2.5 × 4 = 10、1.25 × 8 = 10、0.5 × 2 = 1。',
      '遇到 2.5 × 8 可拆成 2.5 × 4 × 2 = 10 × 2 = 20，一秒出答案。',
      '常规小数乘法先去掉小数点按整数乘，最后按小数总位数点回小数点。',
    ],
    pitfall: '小数点位数容易多点或少点一位（如 0.6 × 7 = 4.2，不要写成 42 或 0.42）。',
    generateExample: () => {
      const pairs: Array<[number, number]> = [
        [2.5, 4], [1.25, 8], [0.5, 16], [1.5, 6], [2.4, 5], [3.5, 4],
        [0.25, 12], [0.8, 15], [4.5, 2], [1.2, 5], [0.6, 7], [2.5, 8],
      ];
      const [a, b] = pairs[randInt(0, pairs.length - 1)];
      const ans = Math.round(a * b * 100) / 100;
      return {
        prompt: `${a} × ${b} = ?`,
        answer: formatNum(ans),
        explanation: `先算整数积，再还原小数位：${a} × ${b} = ${formatNum(ans)}。`,
      };
    },
  },
  {
    id: 'high_eq',
    gradeId: 'math_high',
    volume: 2,
    title: '简易一元一次方程',
    subtitle: '移项变号 · 系数化一',
    formula: 'ax + b = c ⇒ x = (c - b) ÷ a  ｜  ax - b = c ⇒ x = (c + b) ÷ a',
    steps: [
      '先把不含 x 的常数项移到等号另一边：加变减、减变加。',
      '算出 ax 等于多少。',
      '两边同时除以 x 前面的系数 a，得到 x 的值，代回原方程口算检验。',
    ],
    pitfall: '移项时忘记变号是最常见失分点（如 3x - 5 = 16，移过去是 16 + 5 = 21，不是 16 - 5）。',
    generateExample: () => {
      const a = randInt(2, 8);
      const x = randInt(3, 14);
      const b = randInt(3, 18);
      const isPlus = Math.random() < 0.55;
      const rhs = isPlus ? a * x + b : a * x - b;
      return {
        prompt: isPlus ? `方程 ${a}x + ${b} = ${rhs}，求 x = ?` : `方程 ${a}x - ${b} = ${rhs}，求 x = ?`,
        answer: String(x),
        explanation: isPlus
          ? `先移项：${a}x = ${rhs} - ${b} = ${a * x}；再除以 ${a}：x = ${a * x} ÷ ${a} = ${x}。`
          : `先移项：${a}x = ${rhs} + ${b} = ${a * x}；再除以 ${a}：x = ${a * x} ÷ ${a} = ${x}。`,
      };
    },
  },
  {
    id: 'high_pct',
    gradeId: 'math_high',
    volume: 3,
    title: '百分数应用',
    subtitle: '化小数或最简分数速算',
    formula: '一个数的 p% = 这个数 × (p ÷ 100)',
    steps: [
      '牢记常用百分数 ↔ 分数：25% = 1/4、50% = 1/2、75% = 3/4、20% = 1/5、10% = 1/10。',
      '如求 240 的 25%，直接算 240 ÷ 4 = 60，比列竖式快 3 倍！',
      '通用法：先除以 100（小数点左移两位），再乘以百分号前的数。',
    ],
    pitfall: '不要忘记去掉百分号时要除以 100，避免答案放大 100 倍。',
    generateExample: () => {
      const baseOptions = [80, 100, 120, 160, 200, 240, 300, 400, 500];
      const pctOptions = [10, 15, 20, 25, 30, 40, 50, 60, 75];
      const base = baseOptions[randInt(0, baseOptions.length - 1)];
      const pct = pctOptions[randInt(0, pctOptions.length - 1)];
      const ans = Math.round(((base * pct) / 100) * 100) / 100;
      return {
        prompt: `${base} 的 ${pct}% 是多少？`,
        answer: formatNum(ans),
        explanation: `${base} × ${pct}% = ${base} × ${pct / 100} = ${formatNum(ans)}。`,
      };
    },
  },
  {
    id: 'high_geo',
    gradeId: 'math_high',
    volume: 4,
    title: '三角形面积与正方体体积',
    subtitle: '平面折半 · 立体三次方',
    formula: '三角形面积 S = 底 × 高 ÷ 2  ｜  正方体体积 V = 棱长 × 棱长 × 棱长',
    steps: [
      '三角形面积相当于同底同高平行四边形的一半，算完「底 × 高」一定要「÷ 2」。',
      '正方体体积是棱长的立方（连乘 3 次）：如 2³=8、3³=27、4³=64、5³=125、6³=216。',
      '注意区分体积（a³）与表面积（6a²），看清单位 cm² 还是 cm³。',
    ],
    pitfall: '三角形面积极易忘记「÷ 2」；正方体体积容易错算成「棱长 × 3」或表面积「6 × a²」。',
    generateExample: () => {
      if (Math.random() < 0.55) {
        const base = randInt(4, 14) * 2;
        const h = randInt(5, 13);
        const ans = (base * h) / 2;
        return {
          prompt: `底 ${base}cm、高 ${h}cm 的三角形面积是多少？(cm²)`,
          answer: String(ans),
          explanation: `三角形面积 = 底 × 高 ÷ 2 = ${base} × ${h} ÷ 2 = ${ans} cm²。`,
        };
      }
      const side = randInt(2, 6);
      const ans = side * side * side;
      return {
        prompt: `棱长 ${side}cm 的正方体体积是多少？(cm³)`,
        answer: String(ans),
        explanation: `正方体体积 = 棱长³ = ${side} × ${side} × ${side} = ${ans} cm³。`,
      };
    },
  },
  {
    id: 'high_dec_div',
    gradeId: 'math_high',
    volume: 5,
    title: '小数除法',
    subtitle: '商不变性质 · 同扩化整',
    formula: '被除数与除数同时扩大 10 倍（或 100 倍），商不变！',
    steps: [
      '先把除数变成整数：除数有 1 位小数，就把被除数和除数同时乘 10。',
      '如 4.8 ÷ 0.6 → 同时乘 10 变成 48 ÷ 6 = 8。',
      '特殊巧算：除以 0.5 等于乘 2；除以 0.25 等于乘 4；除以 0.2 等于乘 5。',
    ],
    pitfall: '把除数小数点右移后，被除数必须同步右移相同位数，否则商就会错 10 倍。',
    generateExample: () => {
      const q = randInt(3, 15);
      const dList = [0.2, 0.4, 0.5, 0.6, 0.8, 0.9, 1.2, 1.5];
      const d = dList[randInt(0, dList.length - 1)];
      const dividend = Math.round(q * d * 100) / 100;
      return {
        prompt: `${formatNum(dividend)} ÷ ${d} = ?`,
        answer: String(q),
        explanation: `同时扩大 10 倍化整：${formatNum(dividend * 10)} ÷ ${formatNum(d * 10)} = ${q}。`,
      };
    },
  },
];

export function getMathChaptersByGrade(gradeId: MathGradeId): MathCodexChapter[] {
  return MATH_CODEX_CHAPTERS.filter((c) => c.gradeId === gradeId);
}
