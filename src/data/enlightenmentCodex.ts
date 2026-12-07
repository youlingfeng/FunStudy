// ===== 英语悟道秘籍 & 数学悟道秘籍 =====

export interface IpaItem {
  symbol: string;
  tip: string;
  word: string;
  meaning: string;
}

export interface IpaGroup {
  id: string;
  title: string;
  subtitle: string;
  accent: 'cyan' | 'amber' | 'purple' | 'emerald';
  items: IpaItem[];
}

export const IPA_GROUPS: IpaGroup[] = [
  {
    id: 'long_vowels',
    title: '长元音（5 个）',
    subtitle: '带冒号「ː」，发音饱满拉长约两拍',
    accent: 'cyan',
    items: [
      { symbol: '/iː/', tip: '嘴角向两边拉，长发「衣」', word: 'sheep', meaning: '绵羊' },
      { symbol: '/ɑː/', tip: '张大嘴自然发长「啊」', word: 'car', meaning: '小汽车' },
      { symbol: '/ɔː/', tip: '双唇收圆突出，长「奥」', word: 'horse', meaning: '马' },
      { symbol: '/uː/', tip: '嘴唇嘟小圆，长「乌」', word: 'food', meaning: '食物' },
      { symbol: '/ɜː/', tip: '舌身平放微卷，长「饿」', word: 'bird', meaning: '鸟' },
    ],
  },
  {
    id: 'short_vowels',
    title: '短元音（7 个）',
    subtitle: '短促干脆，绝不拖泥带水',
    accent: 'cyan',
    items: [
      { symbol: '/ɪ/', tip: '短促松弛的「衣」，收得快', word: 'fish', meaning: '鱼' },
      { symbol: '/e/', tip: '口微开一指宽，短「哎」', word: 'pen', meaning: '钢笔' },
      { symbol: '/æ/', tip: '梅花音，张嘴两指宽「哎」', word: 'apple', meaning: '苹果' },
      { symbol: '/ʌ/', tip: '口微张短促「阿」，类似尖角', word: 'duck', meaning: '鸭子' },
      { symbol: '/ɒ/', tip: '口张圆短促「奥」', word: 'dog', meaning: '狗' },
      { symbol: '/ʊ/', tip: '双唇微圆短促「乌」', word: 'book', meaning: '书' },
      { symbol: '/ə/', tip: '最懒散轻读「呃」（非重读）', word: 'teacher', meaning: '老师' },
    ],
  },
  {
    id: 'diphthongs',
    title: '双元音（8 个）',
    subtitle: '前重后轻，从前音自然滑动到后音',
    accent: 'amber',
    items: [
      { symbol: '/eɪ/', tip: '字母 A 的发音，由 e 滑向 ɪ', word: 'cake', meaning: '蛋糕' },
      { symbol: '/aɪ/', tip: '字母 I 的发音，「爱」音滑动', word: 'kite', meaning: '风筝' },
      { symbol: '/ɔɪ/', tip: '由 ɔ 滑向 ɪ，类似「奥衣」', word: 'boy', meaning: '男孩' },
      { symbol: '/aʊ/', tip: '张大口滑向圆唇「奥乌」', word: 'house', meaning: '房子' },
      { symbol: '/əʊ/', tip: '字母 O 的发音，「欧」', word: 'boat', meaning: '小船' },
      { symbol: '/ɪə/', tip: '由 ɪ 滑向 ə，「衣呃」', word: 'ear', meaning: '耳朵' },
      { symbol: '/eə/', tip: '由 e 滑向 ə，「哎呃」', word: 'bear', meaning: '熊' },
      { symbol: '/ʊə/', tip: '由 ʊ 滑向 ə，「乌呃」', word: 'tour', meaning: '旅行' },
    ],
  },
  {
    id: 'paired_consonants',
    title: '成对清浊辅音（20 个 · 10 组）',
    subtitle: '口型完全相同：清辅音只送气不震喉，浊辅音震动声带',
    accent: 'purple',
    items: [
      { symbol: '/p/', tip: '清 · 双唇爆破送气', word: 'pig', meaning: '猪' },
      { symbol: '/b/', tip: '浊 · 双唇爆破震喉', word: 'bag', meaning: '包' },
      { symbol: '/t/', tip: '清 · 舌尖抵上齿龈爆破', word: 'tiger', meaning: '老虎' },
      { symbol: '/d/', tip: '浊 · 舌尖抵齿龈震喉', word: 'desk', meaning: '书桌' },
      { symbol: '/k/', tip: '清 · 舌后抬起送气', word: 'cat', meaning: '猫' },
      { symbol: '/ɡ/', tip: '浊 · 舌后抬起震喉', word: 'green', meaning: '绿色' },
      { symbol: '/f/', tip: '清 · 上齿轻咬下唇吹气', word: 'fan', meaning: '风扇' },
      { symbol: '/v/', tip: '浊 · 上齿轻咬下唇震喉', word: 'five', meaning: '五' },
      { symbol: '/s/', tip: '清 · 齿缝吐丝「嘶」', word: 'sun', meaning: '太阳' },
      { symbol: '/z/', tip: '浊 · 蜜蜂嗡嗡震喉', word: 'zoo', meaning: '动物园' },
      { symbol: '/θ/', tip: '清 · 轻咬舌尖吹气（th）', word: 'three', meaning: '三' },
      { symbol: '/ð/', tip: '浊 · 轻咬舌尖震喉（th）', word: 'mother', meaning: '妈妈' },
      { symbol: '/ʃ/', tip: '清 · 卷唇轻吹「嘘」', word: 'shoe', meaning: '鞋' },
      { symbol: '/ʒ/', tip: '浊 · 卷唇震喉（类似日）', word: 'usually', meaning: '通常' },
      { symbol: '/tʃ/', tip: '清 · 类似「吃」送气', word: 'chair', meaning: '椅子' },
      { symbol: '/dʒ/', tip: '浊 · 类似「知」震喉', word: 'juice', meaning: '果汁' },
      { symbol: '/tr/', tip: '清 · 类似「戳」轻送气', word: 'tree', meaning: '树' },
      { symbol: '/dr/', tip: '浊 · 类似「捉」震喉', word: 'dress', meaning: '连衣裙' },
      { symbol: '/ts/', tip: '清 · 类似「次」轻短', word: 'cats', meaning: '猫(复数)' },
      { symbol: '/dz/', tip: '浊 · 类似「资」震喉', word: 'beds', meaning: '床(复数)' },
    ],
  },
  {
    id: 'other_consonants',
    title: '鼻音、流音与半元音（8 个）',
    subtitle: '串联音节的润滑剂，注意区分 /n/ 与 /ŋ/、清晰 /l/ 与模糊 /l/',
    accent: 'emerald',
    items: [
      { symbol: '/m/', tip: '闭嘴哼鸣，气流从鼻出', word: 'milk', meaning: '牛奶' },
      { symbol: '/n/', tip: '舌尖抵上齿龈，鼻音', word: 'nose', meaning: '鼻子' },
      { symbol: '/ŋ/', tip: '后鼻音，舌根抬起（ng）', word: 'sing', meaning: '唱歌' },
      { symbol: '/h/', tip: '轻呵一口气「喝」', word: 'hand', meaning: '手' },
      { symbol: '/l/', tip: '词首清晰「勒」，词尾舌尖顶齿龈', word: 'leg', meaning: '腿' },
      { symbol: '/r/', tip: '舌尖后卷不碰上颚，圆唇', word: 'red', meaning: '红色' },
      { symbol: '/w/', tip: '双唇收圆快速滑开', word: 'water', meaning: '水' },
      { symbol: '/j/', tip: '嘴角微拉快速滑出「耶」', word: 'yellow', meaning: '黄色' },
    ],
  },
];

export interface PhonicsMagicE {
  vowel: string;
  shortSound: string;
  shortWord: string;
  shortMeaning: string;
  longSound: string;
  longWord: string;
  longMeaning: string;
}

export const PHONICS_MAGIC_E: PhonicsMagicE[] = [
  { vowel: 'A / a', shortSound: '/æ/', shortWord: 'cap', shortMeaning: '帽子', longSound: '/eɪ/', longWord: 'cake', longMeaning: '蛋糕' },
  { vowel: 'E / e', shortSound: '/e/', shortWord: 'pet', shortMeaning: '宠物', longSound: '/iː/', longWord: 'these', longMeaning: '这些' },
  { vowel: 'I / i', shortSound: '/ɪ/', shortWord: 'kid', shortMeaning: '小孩', longSound: '/aɪ/', longWord: 'kite', longMeaning: '风筝' },
  { vowel: 'O / o', shortSound: '/ɒ/', shortWord: 'box', shortMeaning: '盒子', longSound: '/əʊ/', longWord: 'nose', longMeaning: '鼻子' },
  { vowel: 'U / u', shortSound: '/ʌ/', shortWord: 'duck', shortMeaning: '鸭子', longSound: '/juː/', longWord: 'cute', longMeaning: '可爱的' },
];

export interface PhonicsCombo {
  letters: string;
  sound: string;
  rule: string;
  examples: Array<{ word: string; meaning: string }>;
}

export const PHONICS_COMBOS: PhonicsCombo[] = [
  { letters: 'ee / ea', sound: '/iː/', rule: '双元音牵手，通常发长音 /iː/', examples: [{ word: 'tree', meaning: '树' }, { word: 'tea', meaning: '茶' }, { word: 'clean', meaning: '打扫' }] },
  { letters: 'oo', sound: '/uː/ 或 /ʊ/', rule: '常发长 /uː/；在 k/d 前常发短 /ʊ/', examples: [{ word: 'food', meaning: '食物' }, { word: 'book', meaning: '书' }, { word: 'cook', meaning: '厨师' }] },
  { letters: 'ar', sound: '/ɑː/', rule: 'r 控制元音，发饱满「啊」', examples: [{ word: 'car', meaning: '汽车' }, { word: 'park', meaning: '公园' }, { word: 'farm', meaning: '农场' }] },
  { letters: 'or', sound: '/ɔː/', rule: 'r 控制元音，发长「奥」', examples: [{ word: 'horse', meaning: '马' }, { word: 'short', meaning: '短的' }, { word: 'sport', meaning: '运动' }] },
  { letters: 'er / ir / ur', sound: '/ɜː/ 或 /ə/', rule: '重读发 /ɜː/，词尾轻读发 /ə/', examples: [{ word: 'bird', meaning: '鸟' }, { word: 'nurse', meaning: '护士' }, { word: 'water', meaning: '水' }] },
  { letters: 'ai / ay', sound: '/eɪ/', rule: 'ai 常在词中，ay 常在词尾', examples: [{ word: 'rainy', meaning: '下雨的' }, { word: 'day', meaning: '一天' }, { word: 'play', meaning: '玩' }] },
  { letters: 'ou / ow', sound: '/aʊ/ 或 /əʊ/', rule: '高频发「奥乌」/aʊ/，部分 ow 发 /əʊ/', examples: [{ word: 'house', meaning: '房子' }, { word: 'cow', meaning: '奶牛' }, { word: 'snowy', meaning: '下雪的' }] },
  { letters: 'sh / ch', sound: '/ʃ/ · /tʃ/', rule: 'sh 发轻「嘘」，ch 发「吃」', examples: [{ word: 'fish', meaning: '鱼' }, { word: 'chair', meaning: '椅子' }, { word: 'lunch', meaning: '午饭' }] },
  { letters: 'th', sound: '/θ/ 或 /ð/', rule: '数字/实词常清咬舌，代词/家庭词常浊咬舌', examples: [{ word: 'three', meaning: '三' }, { word: 'thin', meaning: '瘦的' }, { word: 'father', meaning: '爸爸' }] },
  { letters: 'ck / ng', sound: '/k/ · /ŋ/', rule: '短元音后用 ck 收尾；ng 发后鼻音', examples: [{ word: 'clock', meaning: '时钟' }, { word: 'black', meaning: '黑色' }, { word: 'strong', meaning: '强壮的' }] },
  { letters: 'igh', sound: '/aɪ/', rule: 'gh 不发音，只读 i 的长音 /aɪ/', examples: [{ word: 'light', meaning: '电灯' }, { word: 'right', meaning: '对的' }, { word: 'high', meaning: '高的' }] },
  { letters: 'tion / sion', sound: '/ʃən/', rule: '名词高频词尾，重音通常落在它前一音节', examples: [{ word: 'station', meaning: '车站' }, { word: 'action', meaning: '行动' }, { word: 'question', meaning: '问题' }] },
];

export interface VocabMnemonicMethod {
  title: string;
  tag: string;
  summary: string;
  items: Array<{ label: string; detail: string; sampleWord?: string }>;
}

export const VOCAB_MNEMONIC_METHODS: VocabMnemonicMethod[] = [
  {
    title: '一、词根词缀拆解法（一词带五词）',
    tag: '中高考提速核心',
    summary: '把长单词拆成「前缀(方向/否定) + 词根(核心意思) + 后缀(词性)」，记一个词根就能推懂一串词。',
    items: [
      { label: '否定前缀 un- / dis- / im-', detail: 'happy → unhappy（不开心）、like → dislike（不喜欢）、possible → impossible（不可能）', sampleWord: 'unhappy' },
      { label: '重复前缀 re-（再/回）', detail: 'turn → return（返回）、build → rebuild（重建）、view → review（复习）', sampleWord: 'review' },
      { label: '人/职业后缀 -er / -or / -ist', detail: 'teach → teacher（老师）、act → actor（演员）、art → artist（艺术家）', sampleWord: 'artist' },
      { label: '形容词后缀 -ful（充满）/ -less（无）', detail: 'help → helpful（有帮助的）/ helpless（无助的）、care → careful（小心的）', sampleWord: 'helpful' },
      { label: '词根 vis（看）/ port（搬运）', detail: 'visit（拜访看望）、visible（可见的）；airport（机场）、import（进口）、export（出口）', sampleWord: 'visit' },
    ],
  },
  {
    title: '二、音节切分分段法（长词不靠死背字母）',
    tag: '拼写斩杀必备',
    summary: '先找元音确定音节数，按读音切块拼写，再长的词也变成 2~4 个小积木：',
    items: [
      { label: 'bas · ket · ball', detail: 'basket（篮子）+ ball（球）= basketball（篮球）', sampleWord: 'basketball' },
      { label: 'wa · ter · mel · on', detail: 'water（水）+ melon（瓜）= watermelon（西瓜）', sampleWord: 'watermelon' },
      { label: 'un · der · stand', detail: 'under（在下面）+ stand（站着支撑）= understand（理解）', sampleWord: 'understand' },
      { label: 'in · ter · est · ing', detail: '按 4 拍读音拼写，切忌逐个死记 11 个字母', sampleWord: 'interesting' },
    ],
  },
  {
    title: '三、形近词对比防混法（专克单选题干扰项）',
    tag: '避坑防错',
    summary: '长相只差一两个字母的词放在一起对比记忆，考场一眼识破：',
    items: [
      { label: 'quiet（安静的） vs quite（相当）', detail: '记法：quiet 里 e 在 t 前像「轻声嘘」，quite 结尾 e 是「非常」', sampleWord: 'quiet' },
      { label: 'dessert（甜点） vs desert（沙漠）', detail: '记法：甜点好吃想要双份 s（ss），沙漠荒凉只有一个 s', sampleWord: 'dessert' },
      { label: 'diary（日记） vs dairy（乳制品）', detail: '记法：diary 每天(day)写 i，dairy 牛奶(ai 像奶滴)', sampleWord: 'diary' },
      { label: 'adopt（收养/采纳） vs adapt（适应）', detail: '记法：o 像把孩子抱进怀里(收养)，a 像调整角度(适应)', sampleWord: 'adapt' },
    ],
  },
  {
    title: '四、艾宾浩斯「1-2-4-7」仙门复习节律',
    tag: '抗遗忘闭环',
    summary: '配合本游戏工具形成黄金记忆闭环，每天 10 分钟抵过死背 1 小时：',
    items: [
      { label: '第 1 天 · 宝典预习 + 连播磨耳朵', detail: '先用「全显背诵」听读一遍本卷，再切换「遮中文」快速过一遍。' },
      { label: '第 1 天 · 单人问道闯关实战', detail: '直接点「学完直接闯关」，在限时实战中强化条件反射。' },
      { label: '第 2 / 4 / 7 天 · 心魔错词冢清剿', detail: '专门重刷标红的错词，错词连续斩杀 3 次即彻底刻入长期记忆。' },
    ],
  },
];

export interface GrammarQuickRule {
  title: string;
  rules: Array<{ rule: string; examples: string }>;
}

export const ENGLISH_GRAMMAR_QUICK: GrammarQuickRule[] = [
  {
    title: '名词变复数口诀',
    rules: [
      { rule: '一般情况直接 + s', examples: 'book → books, pen → pens, dog → dogs' },
      { rule: '以 s, x, ch, sh 结尾 + es', examples: 'box → boxes, bus → buses, watch → watches' },
      { rule: '辅音字母 + y 结尾：变 y 为 i + es', examples: 'family → families, strawberry → strawberries（元音+y直接+s：boy → boys）' },
      { rule: '以 f / fe 结尾：常变 v + es', examples: 'knife → knives, leaf → leaves, wolf → wolves' },
      { rule: '高频不规则变化（必背）', examples: 'child → children, man → men, woman → women, foot → feet, tooth → teeth, sheep → sheep' },
    ],
  },
  {
    title: '形容词比较级与最高级',
    rules: [
      { rule: '单音节词直接 + er / + est', examples: 'tall → taller → tallest, short → shorter → shortest' },
      { rule: '重读闭音节「辅元辅」双写尾字母', examples: 'big → bigger → biggest, thin → thinner → thinnest, hot → hotter → hottest' },
      { rule: '多音节词前加 more / most', examples: 'beautiful → more beautiful → most beautiful, delicious → most delicious' },
      { rule: '不规则特例', examples: 'good/well → better → best · bad → worse → worst · many/much → more → most' },
    ],
  },
];

// ===== 数学悟道秘籍 =====

export interface MathFormulaGroup {
  id: string;
  title: string;
  subtitle: string;
  accent: 'amber' | 'cyan' | 'purple' | 'emerald';
  items: Array<{ name: string; formula: string; note?: string }>;
}

export const MATH_FORMULA_GROUPS: MathFormulaGroup[] = [
  {
    id: 'plane_geo',
    title: '平面图形 · 周长与面积公式',
    subtitle: '周长算一圈边线长度（cm/m），面积算内部大小（cm²/m²）',
    accent: 'cyan',
    items: [
      { name: '正方形', formula: '周长 C = 4a   ｜   面积 S = a × a = a²', note: 'a 为边长' },
      { name: '长方形', formula: '周长 C = (a + b) × 2   ｜   面积 S = a × b', note: 'a 为长，b 为宽' },
      { name: '平行四边形', formula: '面积 S = 底 × 高 = a × h', note: '底与高必须互相垂直' },
      { name: '三角形', formula: '面积 S = 底 × 高 ÷ 2 = a × h ÷ 2', note: '切记 ÷ 2！已知面积求高：h = 2S ÷ a' },
      { name: '梯形', formula: '面积 S = (上底 + 下底) × 高 ÷ 2 = (a + b) × h ÷ 2', note: '同样切记 ÷ 2' },
      { name: '圆形', formula: '周长 C = πd = 2πr   ｜   面积 S = πr²', note: 'π ≈ 3.14，d = 2r（直径是半径的 2 倍）' },
    ],
  },
  {
    id: 'solid_geo',
    title: '立体图形 · 表面积与体积公式',
    subtitle: '表面积是外皮总面积，体积是所占空间大小（cm³/m³）',
    accent: 'purple',
    items: [
      { name: '正方体', formula: '棱长总和 = 12a   ｜   表面积 S = 6a²   ｜   体积 V = a³', note: '6 个面完全相等' },
      { name: '长方体', formula: '表面积 S = 2(ab + ah + bh)   ｜   体积 V = a × b × h = S底 × h', note: 'a长、b宽、h高' },
      { name: '圆柱', formula: '侧面积 = C底 × h = 2πrh   ｜   体积 V = S底 × h = πr²h', note: '表面积 = 侧面积 + 2个底面积' },
      { name: '圆锥', formula: '体积 V = ⅓ × S底 × h = ⅓πr²h', note: '等底等高时，圆锥体积是圆柱的 1/3' },
    ],
  },
  {
    id: 'word_problems',
    title: '高频应用题 · 数量关系总纲',
    subtitle: '读题先圈出「已知哪两个量、求第三个量」',
    accent: 'amber',
    items: [
      { name: '行程问题', formula: '路程 = 速度 × 时间   ｜   速度 = 路程 ÷ 时间', note: '相遇：路程 = 速度和 × 时间 · 追及：路程差 = 速度差 × 时间' },
      { name: '购物价格', formula: '总价 = 单价 × 数量   ｜   现价 = 原价 × 折扣', note: '八五折即 × 0.85（85%）' },
      { name: '工程效率', formula: '工作总量 = 工作效率 × 工作时间', note: '合作时间 = 总量 ÷ 效率和' },
      { name: '平均数问题', formula: '总数 = 平均数 × 份数   ｜   平均数 = 总数 ÷ 总份数', note: '移多补少思想' },
      { name: '植树问题', formula: '两端都栽：棵数 = 间隔数 + 1   ｜   封闭环形：棵数 = 间隔数', note: '两端都不栽：棵数 = 间隔数 - 1' },
      { name: '百分率 / 利率', formula: '达标率 = 达标数 ÷ 总数 × 100%   ｜   利息 = 本金 × 利率 × 存期', note: '求一个数的 p% 直接用乘法' },
    ],
  },
];

export interface UnitConversionGroup {
  id: string;
  title: string;
  stepRule: string;
  rows: Array<{ from: string; equals: string; note?: string }>;
}

export const UNIT_CONVERSION_GROUPS: UnitConversionGroup[] = [
  {
    id: 'length',
    title: '长度单位',
    stepRule: '千米到米是 1000，米/分米/厘米/毫米相邻都是 10',
    rows: [
      { from: '1 千米 (km)', equals: '1000 米 (m)' },
      { from: '1 米 (m)', equals: '10 分米 (dm) = 100 厘米 (cm) = 1000 毫米 (mm)' },
      { from: '1 分米 (dm)', equals: '10 厘米 (cm) = 100 毫米 (mm)' },
      { from: '1 厘米 (cm)', equals: '10 毫米 (mm)' },
    ],
  },
  {
    id: 'area',
    title: '面积单位',
    stepRule: '长度进率的平方！m² / dm² / cm² 相邻进率是 100，唯独公顷与 m² 是 10000',
    rows: [
      { from: '1 平方千米 (km²)', equals: '100 公顷 = 1,000,000 平方米 (m²)' },
      { from: '1 公顷 (ha)', equals: '10,000 平方米 (m²)', note: '边长 100m 的正方形面积' },
      { from: '1 平方米 (m²)', equals: '100 平方分米 (dm²) = 10,000 平方厘米 (cm²)' },
      { from: '1 平方分米 (dm²)', equals: '100 平方厘米 (cm²)' },
    ],
  },
  {
    id: 'volume',
    title: '体积与容积单位',
    stepRule: '相邻进率都是 1000！牢记 1 升 = 1 立方分米，1 毫升 = 1 立方厘米',
    rows: [
      { from: '1 立方米 (m³)', equals: '1000 立方分米 (dm³) = 1000 升 (L)' },
      { from: '1 立方分米 (dm³)', equals: '1 升 (L) = 1000 毫升 (mL) = 1000 立方厘米 (cm³)' },
      { from: '1 立方厘米 (cm³)', equals: '1 毫升 (mL)' },
    ],
  },
  {
    id: 'mass',
    title: '质量（重量）单位',
    stepRule: '吨 / 千克 / 克，相邻进率全是 1000',
    rows: [
      { from: '1 吨 (t)', equals: '1000 千克 (kg)' },
      { from: '1 千克 (kg)', equals: '1000 克 (g) = 2 斤' },
      { from: '1 斤', equals: '500 克 (g) = 10 两' },
    ],
  },
  {
    id: 'time',
    title: '时间与货币单位',
    stepRule: '时分秒是 60 进制，元角分是 10 进制',
    rows: [
      { from: '1 年', equals: '12 个月（平年 365 天，闰年 366 天）', note: '一三五七八十腊，三十一天永不差' },
      { from: '1 天 (d)', equals: '24 小时 (h)' },
      { from: '1 小时 (h)', equals: '60 分钟 (min) = 3600 秒 (s)' },
      { from: '1 元', equals: '10 角 = 100 分' },
    ],
  },
];

export const MATH_ARITHMETIC_LAWS = [
  { name: '加法交换律', expr: 'a + b = b + a', tip: '凑整十整百优先相加，如 37 + 48 + 63 = (37 + 63) + 48' },
  { name: '加法结合律', expr: '(a + b) + c = a + (b + c)', tip: '改变相加顺序，先算好算的一对' },
  { name: '乘法交换 / 结合律', expr: 'a × b × c = a × (b × c)', tip: '见 25 找 4，见 125 找 8，见 2.5 找 4' },
  { name: '乘法分配律（核心！）', expr: '(a ± b) × c = a×c ± b×c', tip: '正用拆括号（如 102×35），逆用提公因数（如 37×64 + 37×36）' },
  { name: '减法连减性质', expr: 'a - b - c = a - (b + c)', tip: '减去两个数等于减去它们的和，如 185 - 46 - 54 = 185 - 100' },
  { name: '除法连除性质', expr: 'a ÷ b ÷ c = a ÷ (b × c)', tip: '连续除以两个数等于除以它们的积，如 420 ÷ 5 ÷ 2 = 420 ÷ 10' },
];

export const MATH_FRACTION_PERCENT_TABLE = [
  { frac: '1/2', dec: '0.5', pct: '50%' },
  { frac: '1/4', dec: '0.25', pct: '25%' },
  { frac: '3/4', dec: '0.75', pct: '75%' },
  { frac: '1/5', dec: '0.2', pct: '20%' },
  { frac: '2/5', dec: '0.4', pct: '40%' },
  { frac: '3/5', dec: '0.6', pct: '60%' },
  { frac: '4/5', dec: '0.8', pct: '80%' },
  { frac: '1/8', dec: '0.125', pct: '12.5%' },
  { frac: '3/8', dec: '0.375', pct: '37.5%' },
  { frac: '5/8', dec: '0.625', pct: '62.5%' },
  { frac: '7/8', dec: '0.875', pct: '87.5%' },
  { frac: '1/20', dec: '0.05', pct: '5%' },
];

export const MATH_POWER_PI_TABLES = {
  squares: [
    '11²=121', '12²=144', '13²=169', '14²=196', '15²=225',
    '16²=256', '17²=289', '18²=324', '19²=361', '20²=400',
  ],
  cubes: ['2³=8', '3³=27', '4³=64', '5³=125', '6³=216', '7³=343', '8³=512', '9³=729'],
  pis: [
    '1π=3.14', '2π=6.28', '3π=9.42', '4π=12.56', '5π=15.7',
    '6π=18.84', '7π=21.98', '8π=25.12', '9π=28.26',
  ],
};

export const MATH_DIVISIBILITY_RULES = [
  { divisor: '2 的倍数', rule: '个位是 0、2、4、6、8（偶数）' },
  { divisor: '5 的倍数', rule: '个位是 0 或 5（同时是 2 和 5 的倍数：个位必为 0）' },
  { divisor: '3 的倍数', rule: '各位数字之和能被 3 整除（如 147：1+4+7=12，可整除）' },
  { divisor: '9 的倍数', rule: '各位数字之和能被 9 整除（如 729：7+2+9=18，可整除）' },
  { divisor: '4 / 25 的倍数', rule: '末两位数能被 4 或 25 整除（如 316 的 16 能被 4 整除）' },
];

export const PRIMES_UNDER_100 = [
  2, 3, 5, 7, 11, 13, 17, 19, 23, 29,
  31, 37, 41, 43, 47, 53, 59, 61, 67, 71,
  73, 79, 83, 89, 97,
];
