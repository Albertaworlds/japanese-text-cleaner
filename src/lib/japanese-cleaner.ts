/**
 * 日语文本清洗引擎
 * 提供多种清洗规则，可按需组合使用
 */

export interface CleanOptions {
  /** Unicode 正规化形式 (NFC / NFKC / NFD / NFKD) */
  unicodeNormalize: 'NFC' | 'NFKC' | 'NFD' | 'NKFD' | 'none';
  /** 全角→半角转换（英数字） */
  fullWidthToHalfWidth: boolean;
  /** 半角→全角转换（片假名） */
  halfWidthKatakanaToFull: boolean;
  /** 规范化空白：连续空格合并为一个 */
  collapseSpaces: boolean;
  /** 规范化换行：CRLF/CR → LF */
  normalizeLineBreaks: boolean;
  /** 移除控制字符（保留换行与制表符） */
  removeControlChars: boolean;
  /** 移除零宽字符 */
  removeZeroWidthChars: boolean;
  /** 每行首尾空白去除 */
  trimLines: boolean;
  /** 移除连续空行（保留最多1个空行） */
  removeExtraBlankLines: boolean;
  /** 移除所有空行 */
  removeAllBlankLines: boolean;
  /** 规范化日文引号（＂＂→「」等） */
  normalizeQuotes: boolean;
  /** 规范化日文括号 */
  normalizeBrackets: boolean;
  /** 移除 HTML 标签 */
  removeHtmlTags: boolean;
  /** 规范化日文标点 */
  normalizePunctuation: boolean;
  /** 统一长音符号（ー） */
  normalizeLongVowels: boolean;
  /** 删除非日文常用括号及其内容（[]、【】、〈〉、《》、{}等） */
  removeBracketContent: boolean;
  /** 单句成行：在句末标点后换行，每句顶格不缩进 */
  sentencePerLine: boolean;
  /** 删除分隔线块：删除由连续横线（———）围起来的备注/注释块 */
  removeSeparatorBlocks: boolean;
}

export const DEFAULT_OPTIONS: CleanOptions = {
  unicodeNormalize: 'NFKC',
  fullWidthToHalfWidth: true,
  halfWidthKatakanaToFull: true,
  collapseSpaces: true,
  normalizeLineBreaks: true,
  removeControlChars: true,
  removeZeroWidthChars: true,
  trimLines: true,
  removeExtraBlankLines: true,
  removeAllBlankLines: false,
  normalizeQuotes: true,
  normalizeBrackets: true,
  removeHtmlTags: false,
  normalizePunctuation: true,
  normalizeLongVowels: false,
  removeBracketContent: false,
  sentencePerLine: false,
  removeSeparatorBlocks: false,
};

export interface CleanResult {
  cleaned: string;
  stats: {
    originalLength: number;
    cleanedLength: number;
    removedChars: number;
    appliedRules: string[];
  };
}

/** 全角英数字 → 半角英数字 映射范围 */
const FULL_WIDTH_DIGIT_START = 0xff10; // ０
const FULL_WIDTH_DIGIT_END = 0xff19; // ９
const FULL_WIDTH_UPPER_START = 0xff21; // Ａ
const FULL_WIDTH_UPPER_END = 0xff3a; // Ｚ
const FULL_WIDTH_LOWER_START = 0xff41; // ａ
const FULL_WIDTH_LOWER_END = 0xff5a; // ｚ

/** 半角片假名 → 全角片假名 映射 */
const HALF_KATA_MAP: Record<string, string> = {
  'ｱ': 'ア', 'ｲ': 'イ', 'ｳ': 'ウ', 'ｴ': 'エ', 'ｵ': 'オ',
  'ｶ': 'カ', 'ｷ': 'キ', 'ｸ': 'ク', 'ｹ': 'ケ', 'ｺ': 'コ',
  'ｻ': 'サ', 'ｼ': 'シ', 'ｽ': 'ス', 'ｾ': 'セ', 'ｿ': 'ソ',
  'ﾀ': 'タ', 'ﾁ': 'チ', 'ﾂ': 'ツ', 'ﾃ': 'テ', 'ﾄ': 'ト',
  'ﾅ': 'ナ', 'ﾆ': 'ニ', 'ﾇ': 'ヌ', 'ﾈ': 'ネ', 'ﾉ': 'ノ',
  'ﾊ': 'ハ', 'ﾋ': 'ヒ', 'ﾌ': 'フ', 'ﾍ': 'ヘ', 'ﾎ': 'ホ',
  'ﾏ': 'マ', 'ﾐ': 'ミ', 'ﾑ': 'ム', 'ﾒ': 'メ', 'ﾓ': 'モ',
  'ﾔ': 'ヤ', 'ﾕ': 'ユ', 'ﾖ': 'ヨ',
  'ﾗ': 'ラ', 'ﾘ': 'リ', 'ﾙ': 'ル', 'ﾚ': 'レ', 'ﾛ': 'ロ',
  'ﾜ': 'ワ', 'ｦ': 'ヲ', 'ﾝ': 'ン',
  'ｧ': 'ァ', 'ｨ': 'ィ', 'ｩ': 'ゥ', 'ｪ': 'ェ', 'ｫ': 'ォ',
  'ｯ': 'ッ', 'ｬ': 'ャ', 'ｭ': 'ュ', 'ｮ': 'ョ',
  'ｰ': 'ー', '｡': '。', '､': '、', '｢': '「', '｣': '」',
  '･': '・',
};

/** 半角片假名浊音/半浊音组合 */
const HALF_KATA_DAKUON_MAP: Record<string, Record<string, string>> = {
  'ﾞ': {
    'ｶ': 'ガ', 'ｷ': 'ギ', 'ｸ': 'グ', 'ｹ': 'ゲ', 'ｺ': 'ゴ',
    'ｻ': 'ザ', 'ｼ': 'ジ', 'ｽ': 'ズ', 'ｾ': 'ゼ', 'ｿ': 'ゾ',
    'ﾀ': 'ダ', 'ﾁ': 'ヂ', 'ﾂ': 'ヅ', 'ﾃ': 'デ', 'ﾄ': 'ド',
    'ﾊ': 'バ', 'ﾋ': 'ビ', 'ﾌ': 'ブ', 'ﾍ': 'ベ', 'ﾎ': 'ボ',
  },
  'ﾟ': {
    'ﾊ': 'パ', 'ﾋ': 'ピ', 'ﾌ': 'プ', 'ﾍ': 'ペ', 'ﾎ': 'ポ',
  },
};

/** 引号规范化映射（成对映射：开引号→「，闭引号→」） */
const OPEN_QUOTE_CHARS = new Set([
  '\u201C', // " LEFT DOUBLE QUOTATION MARK
  '\u300C', // 「 LEFT CORNER BRACKET
  '\u301D', // 〝 REVERSED DOUBLE PRIME QUOTATION MARK
  '\uFF02', // ＂ FULLWIDTH QUOTATION MARK (用作开引号)
  '\u00AB', // « LEFT-POINTING DOUBLE ANGLE QUOTATION MARK
]);

const CLOSE_QUOTE_CHARS = new Set([
  '\u201D', // " RIGHT DOUBLE QUOTATION MARK
  '\u300D', // 」 RIGHT CORNER BRACKET
  '\u301E', // 〞 DOUBLE PRIME QUOTATION MARK
  '\u3003', // 〃 DITTO MARK (用作闭引号)
  '\u00BB', // » RIGHT-POINTING DOUBLE ANGLE QUOTATION MARK
]);

/** 括号规范化映射（半角→全角） */
const BRACKET_PAIR_MAP: [string, string][] = [
  ['(', '（'],  [')', '）'],
  ['[', '［'],  [']', '］'],
  ['{', '｛'],  ['}', '｝'],
  ['<', '〈'],  ['>', '〉'],
];

/**
 * 需要删除内容的括号对定义（日文正文不常用的括号）
 * 注意：「」和『』是日文常用引号，绝对不在此列表中
 * 每项为 [开括号, 闭括号]
 */
const BRACKETS_TO_REMOVE_CONTENT: [string, string][] = [
  ['\u3010', '\u3011'], // 【 】 龟甲括号
  ['\uFF3B', '\uFF3D'], // ［ ］ 全角方括号
  ['[', ']'],            // 半角方括号
  ['\u3008', '\u3009'], // 〈 〉 单角括号
  ['\u300A', '\u300B'], // 《 》 双角括号
  ['\u3014', '\u3015'], // 〔 〕 龟甲括号(细)
  ['\u3016', '\u3017'], // 〖 〗 白龟甲括号
  ['\u3018', '\u3019'], // 〘 〙 白方括号(细)
  ['\u301A', '\u301B'], // 〚 〛 白方括号(粗)
  ['\uFF08', '\uFF09'], // （ ） 全角圆括号
  ['(', ')'],            // 半角圆括号
  ['{', '}'],            // 半角花括号
  ['\uFF5B', '\uFF5D'], // ｛ ｝ 全角花括号
  ['\u27E6', '\u27E7'], // ⟦ ⟧ 数学白方括号
  ['\u27E8', '\u27E9'], // ⟨ ⟩ 数学角括号
];

/**
 * 日语句末标点，用于"单句成行"断句
 * 包括：句号、问号、感叹号及其全角/半角变体
 */
const SENTENCE_END_MARKS = new Set([
  '\u3002', // 。
  '\uFF1F', // ？
  '\uFF01', // ！
  '?',      // 半角问号
  '!',      // 半角感叹号
  '\u2026', // … 省略号
  '\u30FB', // ・ 中点（有时作为段落分隔）
]);

/** 标点规范化映射 */
const PUNCTUATION_MAP: Record<string, string> = {
  '，': '、',
  ',': '、',
  '．': '。',
  ';': '；',
  ':': '：',
  '!': '！',
  '?': '？',
  '〜': '〜',
  '~': '〜',
  '─': '—',
  '--': '—',
  '---': '—',
};

/** 零宽字符 */
const ZERO_WIDTH_CHARS = /[\u200B\u200C\u200D\uFEFF\u00AD]/g;

/** 控制字符（保留 \n \t） */
const CONTROL_CHARS = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;

/** HTML 标签 */
const HTML_TAG_REGEX = /<[^>]+>/g;

/** 全角数字/英字转半角 */
function toHalfWidthChar(char: string): string {
  const code = char.codePointAt(0);
  if (code === undefined) return char;

  if (code >= FULL_WIDTH_DIGIT_START && code <= FULL_WIDTH_DIGIT_END) {
    return String.fromCodePoint(code - FULL_WIDTH_DIGIT_START + 0x30);
  }
  if (code >= FULL_WIDTH_UPPER_START && code <= FULL_WIDTH_UPPER_END) {
    return String.fromCodePoint(code - FULL_WIDTH_UPPER_START + 0x41);
  }
  if (code >= FULL_WIDTH_LOWER_START && code <= FULL_WIDTH_LOWER_END) {
    return String.fromCodePoint(code - FULL_WIDTH_LOWER_START + 0x61);
  }
  // 全角空格
  if (code === 0x3000) {
    return ' ';
  }
  return char;
}

/** 半角片假名转全角（含浊音/半浊音组合处理） */
function toFullWidthKatakana(text: string): string {
  const result: string[] = [];
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const next = i + 1 < chars.length ? chars[i + 1] : '';

    // 检查浊音/半浊音组合
    if (next === 'ﾞ' || next === 'ﾟ') {
      const dakuMap = HALF_KATA_DAKUON_MAP[next];
      if (dakuMap && dakuMap[ch]) {
        result.push(dakuMap[ch]);
        i++; // 跳过浊音/半浊音符号
        continue;
      }
    }

    // 普通半角片假名
    if (HALF_KATA_MAP[ch]) {
      result.push(HALF_KATA_MAP[ch]);
    } else {
      result.push(ch);
    }
  }
  return result.join('');
}

/**
 * 删除指定括号对及其包含的内容
 * 支持嵌套括号：遇到开括号压栈，遇到闭括号弹栈，当栈清空时跳过整段内容
 * 注意：「」和『』不在此函数处理范围内，不会误删日文引号内容
 */
function removeBracketContentFromText(
  text: string,
  bracketPairs: [string, string][]
): string {
  // 构建开括号→闭括号的映射
  const openToClose = new Map<string, string>();
  for (const [open, close] of bracketPairs) {
    openToClose.set(open, close);
  }
  const allCloseBrackets = new Set(bracketPairs.map(([, c]) => c));

  const result: string[] = [];
  const chars = [...text];
  let i = 0;

  while (i < chars.length) {
    const ch = chars[i];
    const closeBracket = openToClose.get(ch);

    if (closeBracket) {
      // 找到开括号，跳过其内容及闭括号
      let depth = 1;
      i++; // 跳过开括号
      while (i < chars.length && depth > 0) {
        if (chars[i] === ch) {
          depth++; // 同类开括号嵌套
        } else if (chars[i] === closeBracket) {
          depth--; // 匹配闭括号
        }
        i++;
      }
      // 此时 i 已跳过整个括号内容（含闭括号）
      // 跳过括号后紧跟的空白（如空格），避免留下多余空格
      while (i < chars.length && (chars[i] === ' ' || chars[i] === '\u3000')) {
        i++;
      }
      continue;
    }

    // 如果闭括号单独出现（无匹配开括号），也删除
    if (allCloseBrackets.has(ch)) {
      i++;
      continue;
    }

    result.push(ch);
    i++;
  }

  return result.join('');
}

/**
 * 单句成行格式化
 * 在日语句末标点（。？！…）后换行，每句顶格不缩进
 * 处理逻辑：
 * 1. 识别句末标点后的换行时机（需跳过引号闭合等后置标点）
 * 2. 将原文中已有的换行也纳入考虑
 * 3. 去除每行首尾空白确保顶格
 */
function sentencePerLineFormat(text: string): string {
  // 单句成行逻辑：
  // 1. 先将连接性标点后的换行合并（句中换行 → 拉到同一行）
  //    仅当当前行以连接性标点（、, ・）结尾时才合并下一行，
  //    避免将标题、作者名等独立行错误合并
  // 2. 再在句末标点后插入换行
  // 注意：空行视为段落边界，不跨空行合并
  const lines = text.split('\n');

  // 连接性标点：表示句子未结束，下一行应合并
  const CONNECTING_MARKS = new Set([
    '\u3001', // 、
    ',',      // 半角逗号
    '\uFF0C', // ，全角逗号
    '\u30FB', // ・
  ]);

  // Phase 1: 合并连接性标点后的换行
  // 仅当前行以连接性标点结尾时，才将下一行合并上来
  const mergedLines: string[] = [];
  let i = 0;
  while (i < lines.length) {
    let current = lines[i];
    // 如果当前行为空，直接保留（段落边界）
    if (current.trim() === '') {
      mergedLines.push('');
      i++;
      continue;
    }
    // 尝试将后续非空行合并到当前行（仅当以连接性标点结尾时）
    let j = i + 1;
    while (j < lines.length) {
      const nextLine = lines[j];
      // 空行 = 段落边界，不再合并
      if (nextLine.trim() === '') break;
      // 仅当前行以连接性标点结尾时才合并下一行
      if (!endsWithConnectingMark(current, CONNECTING_MARKS)) break;
      // 合并
      current += nextLine;
      j++;
    }
    mergedLines.push(current);
    i = j;
  }

  // Phase 2: 在句末标点后换行（splitIntoSentences）
  const result: string[] = [];
  for (const line of mergedLines) {
    const trimmed = line.trim();
    if (trimmed === '') {
      result.push('');
      continue;
    }
    const splitLine = splitIntoSentences(trimmed);
    result.push(...splitLine);
  }

  // 清理可能出现的连续多余空行（最多保留一个空行）
  return result
    .filter((line, idx, arr) => {
      if (line === '' && idx > 0 && arr[idx - 1] === '') return false;
      return true;
    })
    .join('\n');
}

/**
 * 判断一行文本是否以句末标点结尾
 * 考虑句末标点后可能紧跟闭引号的情况：如「……」或「！」等
 */
function endsWithSentenceEnd(line: string): boolean {
  const trimmed = line.trimEnd();
  if (trimmed.length === 0) return false;
  const chars = [...trimmed];
  // 从后往前扫描，跳过闭引号，检查是否遇到句末标点
  let k = chars.length - 1;
  const closeQuoteSet = new Set(['\u300D', '\u300F']); // 」 』
  // 跳过末尾的闭引号
  while (k >= 0 && closeQuoteSet.has(chars[k])) {
    k--;
  }
  if (k < 0) return false;
  // 检查闭引号前的字符是否是句末标点
  return SENTENCE_END_MARKS.has(chars[k]);
}

/**
 * 判断一行文本是否以连接性标点结尾
 * 连接性标点表示句子未结束，下一行应合并到当前行
 * 同样考虑闭引号的情况：如「舞い、」→ 」后是、
 */
function endsWithConnectingMark(line: string, marks: Set<string>): boolean {
  const trimmed = line.trimEnd();
  if (trimmed.length === 0) return false;
  const chars = [...trimmed];
  // 从后往前扫描
  let k = chars.length - 1;
  const closeQuoteSet = new Set(['\u300D', '\u300F']); // 」 』
  // 跳过末尾的闭引号
  while (k >= 0 && closeQuoteSet.has(chars[k])) {
    k--;
  }
  if (k < 0) return false;
  // 检查闭引号前（或末尾）的字符是否是连接性标点
  return marks.has(chars[k]);
}

/**
 * 将一段文本按日语句末标点拆分为句子列表
 * 断句规则：
 * 1. 在句末标点后断行
 * 2. 如果句末标点紧跟着闭引号（」』），在闭引号后断行
 * 3. 闭引号后如果没有句末标点，不断行（如「先生」といいたくなる 是一个完整句子）
 */
function splitIntoSentences(text: string): string[] {
  const sentences: string[] = [];
  let current = '';
  const chars = [...text];

  // 闭引号集合
  const closeQuoteSet = new Set(['\u300D', '\u300F']); // 」 』

  let i = 0;
  while (i < chars.length) {
    const ch = chars[i];
    current += ch;

    if (SENTENCE_END_MARKS.has(ch)) {
      // 句末标点：检查后面是否紧跟更多句末标点或闭引号
      let lookAhead = i + 1;
      // 跳过连续的句末标点（如「……」或「！！？」）
      while (lookAhead < chars.length && SENTENCE_END_MARKS.has(chars[lookAhead])) {
        current += chars[lookAhead];
        lookAhead++;
      }
      // 跳过紧跟的闭引号
      while (lookAhead < chars.length && closeQuoteSet.has(chars[lookAhead])) {
        current += chars[lookAhead];
        lookAhead++;
      }

      // 如果后面还有内容，在此断行
      if (lookAhead < chars.length) {
        // 跳过断点后的空白
        while (lookAhead < chars.length && (chars[lookAhead] === ' ' || chars[lookAhead] === '\u3000')) {
          lookAhead++;
        }
        sentences.push(current);
        current = '';
        i = lookAhead;
        continue;
      }
    }

    i++;
  }

  // 添加最后一个未闭合的句子
  if (current.trim()) {
    sentences.push(current);
  }

  return sentences;
}

/**
 * 执行日语文本清洗
 */
export function cleanJapaneseText(
  input: string,
  options: Partial<CleanOptions> = {}
): CleanResult {
  const opts: CleanOptions = { ...DEFAULT_OPTIONS, ...options };
  const appliedRules: string[] = [];
  let text = input;

  // 1. Unicode 正规化
  if (opts.unicodeNormalize !== 'none') {
    const form = opts.unicodeNormalize === 'NKFD' ? 'NFKD' : opts.unicodeNormalize;
    text = text.normalize(form as 'NFC' | 'NFKC' | 'NFD' | 'NFKD');
    appliedRules.push(`Unicode正规化 (${form})`);
  }

  // 2. 移除 HTML 标签
  if (opts.removeHtmlTags) {
    const before = text;
    text = text.replace(HTML_TAG_REGEX, '');
    if (text !== before) appliedRules.push('移除HTML标签');
  }

  // 3. 全角英数字→半角
  if (opts.fullWidthToHalfWidth) {
    const before = text;
    text = [...text].map(toHalfWidthChar).join('');
    if (text !== before) appliedRules.push('全角英数字→半角');
  }

  // 4. 半角片假名→全角
  if (opts.halfWidthKatakanaToFull) {
    const before = text;
    text = toFullWidthKatakana(text);
    if (text !== before) appliedRules.push('半角片假名→全角');
  }

  // 5. 规范化换行
  if (opts.normalizeLineBreaks) {
    const before = text;
    text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    if (text !== before) appliedRules.push('规范化换行(CRLF→LF)');
  }

  // 6. 删除分隔线块：删除由连续横线围起来的备注/注释块
  // 必须在标点规范化之前执行，否则 --- 会被转成 — 导致无法识别原始分隔线
  if (opts.removeSeparatorBlocks) {
    const before = text;
    text = removeSeparatorBlockContent(text);
    if (text !== before) appliedRules.push('删除分隔线块');
  }

  // 7. 移除控制字符
  if (opts.removeControlChars) {
    const before = text;
    text = text.replace(CONTROL_CHARS, '');
    if (text !== before) appliedRules.push('移除控制字符');
  }

  // 7. 移除零宽字符
  if (opts.removeZeroWidthChars) {
    const before = text;
    text = text.replace(ZERO_WIDTH_CHARS, '');
    if (text !== before) appliedRules.push('移除零宽字符');
  }

  // 8. 规范化引号（状态机：交替匹配开闭引号）
  if (opts.normalizeQuotes) {
    const before = text;
    const chars = [...text];
    const result: string[] = [];
    let quoteOpen = false; // 跟踪引号开闭状态

    for (const ch of chars) {
      if (OPEN_QUOTE_CHARS.has(ch)) {
        result.push('\u300C'); // 「
        quoteOpen = true;
      } else if (CLOSE_QUOTE_CHARS.has(ch)) {
        result.push('\u300D'); // 」
        quoteOpen = false;
      } else if (ch === '\u0022') {
        // ASCII 双引号 (U+0022)：根据上下文判断是开还是闭
        result.push(quoteOpen ? '\u300D' : '\u300C');
        quoteOpen = !quoteOpen;
      } else {
        result.push(ch);
      }
    }
    text = result.join('');
    if (text !== before) appliedRules.push('规范化引号');
  }

  // 9. 规范化括号（半角→全角）
  if (opts.normalizeBrackets) {
    const before = text;
    const bracketMap = new Map<string, string>();
    for (const [half, full] of BRACKET_PAIR_MAP) {
      bracketMap.set(half, full);
    }
    text = [...text].map(ch => bracketMap.get(ch) ?? ch).join('');
    if (text !== before) appliedRules.push('规范化括号');
  }

  // 10. 规范化标点
  if (opts.normalizePunctuation) {
    const before = text;
    // 先处理多字符替换
    text = text.replace(/---/g, '—').replace(/--/g, '—');
    // 再处理单字符
    text = [...text].map(ch => PUNCTUATION_MAP[ch] ?? ch).join('');
    if (text !== before) appliedRules.push('规范化标点');
  }

  // 11. 每行首尾空白去除
  if (opts.trimLines) {
    const before = text;
    text = text
      .split('\n')
      .map(line => line.trim())
      .join('\n');
    if (text !== before) appliedRules.push('去除行首尾空白');
  }

  // 12. 删除非日文常用括号及其内容
  // 必须在规范化括号之后执行，此时半角括号已转为全角
  // 放在删除空格之前，避免删除括号后残留空格
  if (opts.removeBracketContent) {
    const before = text;
    text = removeBracketContentFromText(text, BRACKETS_TO_REMOVE_CONTENT);
    if (text !== before) appliedRules.push('删除非日文括号内容');
  }

  // 13. 统一长音符号
  if (opts.normalizeLongVowels) {
    const before = text;
    // 将各种长音符号统一为「ー」
    text = text.replace(/[﹣−‑—–─ㅡー￣¯﹉﹊]/g, 'ー');
    if (text !== before) appliedRules.push('统一长音符号');
  }

  // 14. 删除空格（含全角空格）
  if (opts.collapseSpaces) {
    const before = text;
    // 全角空格转为半角空格
    text = text.replace(/\u3000/g, ' ');
    // 删除行内所有空格（日文词语间不需要空格分隔）
    text = text
      .split('\n')
      .map(line => line.replace(/ /g, ''))
      .join('\n');
    if (text !== before) appliedRules.push('删除空格');
  }

  // 15. 单句成行：合并连接性标点后的换行 + 在句末标点后换行
  // 放在空行删除之前执行，利用空行作为段落边界判断
  if (opts.sentencePerLine) {
    const before = text;
    text = sentencePerLineFormat(text);
    if (text !== before) appliedRules.push('单句成行');
  }

  // 16. 移除空行（在单句成行之后执行，避免丢失段落边界信息）
  if (opts.removeAllBlankLines) {
    const before = text;
    text = text.replace(/\n\s*\n/g, '\n');
    if (text !== before) appliedRules.push('移除所有空行');
  } else if (opts.removeExtraBlankLines) {
    const before = text;
    text = text.replace(/\n{3,}/g, '\n\n');
    if (text !== before) appliedRules.push('移除多余空行');
  }

  return {
    cleaned: text,
    stats: {
      originalLength: input.length,
      cleanedLength: text.length,
      removedChars: input.length - text.length,
      appliedRules,
    },
  };
}

/**
 * 删除分隔线块
 * 识别由连续横线（3个以上 —、─、- 等）围起来的备注/注释块并整体删除
 * 分隔线块定义：一条分隔线到下一条分隔线之间的所有内容（含两条分隔线本身）
 * 如果只有一条分隔线且后面紧跟内容，则删除分隔线及其到下一条分隔线或文本末尾的内容
 */
function removeSeparatorBlockContent(text: string): string {
  // 匹配连续3个及以上的各类横线字符（全角/半角破折号、连字符等）
  const separatorLineRegex = /^[ \t]*[—–─－\-﹣−‑~～﹉﹊￣¯]{3,}[ \t]*$/gm;

  const lines = text.split('\n');
  const result: string[] = [];
  let inBlock = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (separatorLineRegex.test(line)) {
      if (inBlock) {
        // 遇到第二条分隔线，闭合分隔线块，跳过此行
        inBlock = false;
      } else {
        // 遇到第一条分隔线，进入分隔线块
        inBlock = true;
      }
      continue; // 分隔线本身始终跳过
    }

    if (inBlock) {
      // 在分隔线块内，跳过所有内容
      continue;
    }

    result.push(line);
  }

  // 清理结果中可能出现的连续多余空行
  let output = result.join('\n');
  output = output.replace(/\n{3,}/g, '\n\n');
  // 清理首尾空白
  output = output.replace(/^\n+/, '').replace(/\n+$/, '');

  return output;
}
