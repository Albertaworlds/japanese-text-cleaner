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
  '\u300E', // 『 LEFT WHITE CORNER BRACKET
  '\u301D', // 〝 REVERSED DOUBLE PRIME QUOTATION MARK
  '\uFF02', // ＂ FULLWIDTH QUOTATION MARK (用作开引号)
  '\u00AB', // « LEFT-POINTING DOUBLE ANGLE QUOTATION MARK
]);

const CLOSE_QUOTE_CHARS = new Set([
  '\u201D', // " RIGHT DOUBLE QUOTATION MARK
  '\u300D', // 」 RIGHT CORNER BRACKET
  '\u300F', // 』 RIGHT WHITE CORNER BRACKET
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

  // 6. 移除控制字符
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

  // 12. 合并连续空格
  if (opts.collapseSpaces) {
    const before = text;
    text = text.replace(/ {2,}/g, ' ');
    if (text !== before) appliedRules.push('合并连续空格');
  }

  // 13. 移除空行
  if (opts.removeAllBlankLines) {
    const before = text;
    text = text.replace(/\n\s*\n/g, '\n');
    if (text !== before) appliedRules.push('移除所有空行');
  } else if (opts.removeExtraBlankLines) {
    const before = text;
    text = text.replace(/\n{3,}/g, '\n\n');
    if (text !== before) appliedRules.push('移除多余空行');
  }

  // 14. 统一长音符号
  if (opts.normalizeLongVowels) {
    const before = text;
    // 将各种长音符号统一为「ー」
    text = text.replace(/[﹣−‑—–─ㅡー￣¯﹉﹊]/g, 'ー');
    if (text !== before) appliedRules.push('统一长音符号');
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
