import { NextRequest, NextResponse } from 'next/server';
import { cleanJapaneseText, CleanOptions, DEFAULT_OPTIONS } from '@/lib/japanese-cleaner';

/* ─── 预设配置 ─── */

const PRESETS: Record<string, Partial<CleanOptions>> = {
  /** 深度清洗：除移除多余空行外全部勾选 */
  deep: {
    unicodeNormalize: 'NFKC',
    fullWidthToHalfWidth: true,
    halfWidthKatakanaToFull: true,
    collapseSpaces: true,
    normalizeLineBreaks: true,
    removeControlChars: true,
    removeZeroWidthChars: true,
    trimLines: true,
    removeExtraBlankLines: false,
    removeAllBlankLines: true,
    normalizeQuotes: true,
    normalizeBrackets: true,
    removeHtmlTags: true,
    normalizePunctuation: true,
    normalizeLongVowels: true,
    removeBracketContent: true,
    sentencePerLine: true,
    removeSeparatorBlocks: true,
  },
  /** 标准清洗：除移除所有空行、单句成行、删除分割线块外全部勾选 */
  standard: {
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
    removeBracketContent: true,
    sentencePerLine: false,
    removeSeparatorBlocks: false,
  },
  /** 轻量清洗：除移除所有空行、移除多余空行、单句成行、删除分割线块、删除非日文括号内容外全部勾选 */
  light: {
    unicodeNormalize: 'NFKC',
    fullWidthToHalfWidth: true,
    halfWidthKatakanaToFull: true,
    collapseSpaces: true,
    normalizeLineBreaks: true,
    removeControlChars: true,
    removeZeroWidthChars: true,
    trimLines: true,
    removeExtraBlankLines: false,
    removeAllBlankLines: false,
    normalizeQuotes: true,
    normalizeBrackets: true,
    removeHtmlTags: false,
    normalizePunctuation: true,
    normalizeLongVowels: false,
    removeBracketContent: false,
    sentencePerLine: false,
    removeSeparatorBlocks: false,
  },
};

/* ─── 鉴权 ─── */

function validateApiKey(request: NextRequest): boolean {
  const apiKey = process.env.CLEAN_API_KEY;
  if (!apiKey) return true;
  const authHeader = request.headers.get('authorization');
  const queryKey = request.nextUrl.searchParams.get('api_key');
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7) === apiKey;
  }
  if (queryKey) {
    return queryKey === apiKey;
  }
  return false;
}

/* ─── 合并选项 ─── */

function resolveOptions(preset?: string, options?: Partial<CleanOptions>): CleanOptions {
  const resolvedPreset = preset || 'deep';
  const base = PRESETS[resolvedPreset] ? PRESETS[resolvedPreset] : PRESETS.deep;
  return { ...DEFAULT_OPTIONS, ...base, ...options } as CleanOptions;
}

/* ─── 编码检测与解码 ─── */

const SHIFTJIS_LABELS = ['shift_jis', 'shiftjis', 'sjis', 'sjs', 'csshiftjis', 'ms_kanji', 'x-sjis', 'x-ms-cp932', 'cp932'];

function isShiftJISLabel(label: string): boolean {
  return SHIFTJIS_LABELS.includes(label.toLowerCase().replace(/[-_\s]/g, ''));
}

/**
 * 自动检测编码并解码
 * 策略：先尝试 UTF-8，如果检测到乱码则回退到 ShiftJIS
 */
function decodeWithAutoDetect(bytes: Uint8Array, hintEncoding?: string): { text: string; detectedEncoding: string } {
  // 如果用户明确指定了编码
  if (hintEncoding && hintEncoding.toLowerCase() !== 'auto') {
    try {
      if (isShiftJISLabel(hintEncoding)) {
        const decoder = new TextDecoder('shift_jis');
        return { text: decoder.decode(bytes), detectedEncoding: 'shift_jis' };
      }
      const decoder = new TextDecoder(hintEncoding);
      return { text: decoder.decode(bytes), detectedEncoding: hintEncoding };
    } catch {
      // 指定编码失败，回退到自动检测
    }
  }

  // 自动检测：先尝试 UTF-8
  const utf8Decoder = new TextDecoder('utf-8', { fatal: true });
  try {
    const text = utf8Decoder.decode(bytes);
    // 二次验证：检测是否出现乱码特征（替换字符 U+FFFD 或可疑的日文乱码模式）
    if (!text.includes('\uFFFD') && !hasMojibakePatterns(text)) {
      return { text, detectedEncoding: 'utf-8' };
    }
  } catch {
    // fatal 模式下 UTF-8 解码失败，说明不是 UTF-8
  }

  // 回退到 ShiftJIS
  try {
    const sjisDecoder = new TextDecoder('shift_jis');
    const text = sjisDecoder.decode(bytes);
    return { text, detectedEncoding: 'shift_jis' };
  } catch {
    // ShiftJIS 也失败，最后尝试宽松 UTF-8
    const fallbackDecoder = new TextDecoder('utf-8');
    return { text: fallbackDecoder.decode(bytes), detectedEncoding: 'utf-8 (fallback)' };
  }
}

/**
 * 检测是否包含乱码特征模式
 * 日文乱码常见模式：连续的拉丁扩展字符、不合理的字符组合
 */
function hasMojibakePatterns(text: string): boolean {
  // 检测连续的怪异字符组合（非正常日文文本中出现的模式）
  // 如：大量连续的半角片假名混在非片假名上下文中
  const mojibakePattern = /[\u00C0-\u00FF]{3,}/;
  return mojibakePattern.test(text);
}

/* ─── POST /api/v1/clean ─── */

export async function POST(request: NextRequest) {
  // 鉴权检查
  if (!validateApiKey(request)) {
    return NextResponse.json(
      { error: 'Unauthorized: 无效的 API Key', code: 'AUTH_FAILED' },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();

    // ─── 批量模式 ───
    if (Array.isArray(body.items)) {
      const items = body.items as Array<{
        text?: string;
        file_base64?: string;
        source_encoding?: string;
        preset?: string;
        options?: Partial<CleanOptions>;
      }>;

      if (items.length === 0) {
        return NextResponse.json(
          { error: 'items 数组不能为空', code: 'EMPTY_ITEMS' },
          { status: 400 }
        );
      }

      if (items.length > 100) {
        return NextResponse.json(
          { error: '单次批量请求最多 100 条', code: 'TOO_MANY_ITEMS' },
          { status: 400 }
        );
      }

      const results = items.map((item, index) => {
        try {
          const textResult = resolveText(item);
          if ('error' in textResult) {
            return { index, success: false, error: textResult.error };
          }
          const mergedOptions = resolveOptions(item.preset, item.options);
          const result = cleanJapaneseText(textResult.text, mergedOptions);
          return {
            index,
            success: true,
            data: {
              ...result,
              detectedEncoding: textResult.detectedEncoding,
            },
          };
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : '未知错误';
          return { index, success: false, error: message };
        }
      });

      const successCount = results.filter((r) => r.success).length;
      const failCount = results.filter((r) => !r.success).length;

      return NextResponse.json({
        success: true,
        data: {
          results,
          summary: { total: items.length, success: successCount, failed: failCount },
        },
      });
    }

    // ─── 单文本模式 ───
    const textResult = resolveText(body as Record<string, unknown>);
    if ('error' in textResult) {
      const errorResp: { error: string; code: string } = textResult;
      return NextResponse.json(errorResp, { status: 400 });
    }

    const { preset, options } = body as {
      preset?: string;
      options?: Partial<CleanOptions>;
    };

    if (preset && !PRESETS[preset]) {
      return NextResponse.json(
        { error: `未知预设: ${preset}，可选值: ${Object.keys(PRESETS).join(', ')}`, code: 'INVALID_PRESET' },
        { status: 400 }
      );
    }

    const mergedOptions = resolveOptions(preset, options);
    const result = cleanJapaneseText(textResult.text, mergedOptions);

    return NextResponse.json({
      success: true,
      data: {
        ...result,
        detectedEncoding: textResult.detectedEncoding,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '未知错误';
    return NextResponse.json(
      { error: `清洗失败: ${message}`, code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}

/* ─── 文本解析：支持 text 字符串 或 file_base64 原始字节 ─── */

function resolveText(body: Record<string, unknown>):
  | { text: string; detectedEncoding: string }
  | { error: string; code: string } {

  const { text, file_base64, source_encoding } = body as {
    text?: string;
    file_base64?: string;
    source_encoding?: string;
  };

  // 模式1：直接传入文本字符串
  if (typeof text === 'string') {
    if (text.length === 0) {
      return { error: '文本内容不能为空', code: 'EMPTY_TEXT' };
    }
    if (text.length > 5_000_000) {
      return { error: '文本长度超过限制（最大 500 万字符）', code: 'TEXT_TOO_LONG' };
    }
    return { text, detectedEncoding: 'utf-8 (direct)' };
  }

  // 模式2：传入文件的 base64 编码内容
  if (typeof file_base64 === 'string') {
    if (file_base64.length === 0) {
      return { error: 'file_base64 不能为空', code: 'EMPTY_FILE' };
    }

    try {
      // base64 → Uint8Array
      const binaryStr = Buffer.from(file_base64, 'base64');
      const bytes = new Uint8Array(binaryStr);

      if (bytes.length === 0) {
        return { error: '文件内容为空', code: 'EMPTY_FILE' };
      }
      if (bytes.length > 10_000_000) {
        return { error: '文件大小超过限制（最大 10MB）', code: 'FILE_TOO_LARGE' };
      }

      // 自动检测编码并解码
      const { text: decodedText, detectedEncoding } = decodeWithAutoDetect(bytes, source_encoding);
      return { text: decodedText, detectedEncoding };
    } catch {
      return { error: 'file_base64 解码失败，请确认是否为有效的 base64 编码', code: 'INVALID_BASE64' };
    }
  }

  // 两种模式都没提供
  return { error: '必须提供 text（纯文本字符串）或 file_base64（文件的 base64 编码）', code: 'MISSING_INPUT' };
}

/* ─── GET /api/v1/clean ─── */

export async function GET(request: NextRequest) {
  if (!validateApiKey(request)) {
    return NextResponse.json(
      { error: 'Unauthorized: 无效的 API Key', code: 'AUTH_FAILED' },
      { status: 401 }
    );
  }

  return NextResponse.json({
    service: '日语文本清洗 API v1',
    description: '为 Agent / 工作流提供的文本清洗接口，支持单文本和批量模式',
    endpoints: {
      'POST /api/v1/clean': '清洗日语文本（单条或批量）',
    },
    inputModes: {
      text: '直接传入纯文本字符串（已解码）',
      file_base64: '传入文件的 base64 编码，API 自动检测编码并解码（支持 ShiftJIS / UTF-8）',
    },
    presets: Object.fromEntries(
      Object.entries(PRESETS).map(([key, opts]) => [key, Object.entries(opts).filter(([, v]) => v === true).map(([k]) => k)])
    ),
    auth: {
      description: '通过 Authorization: Bearer <key> 或 ?api_key=<key> 鉴权',
      note: '未配置 CLEAN_API_KEY 环境变量时，鉴权自动关闭',
    },
    usage: {
      single_text: {
        method: 'POST',
        body: {
          text: 'string (必填，纯文本)',
          preset: 'string (可选): deep | standard | light',
          options: 'Partial<CleanOptions> (可选)',
        },
      },
      single_file: {
        method: 'POST',
        body: {
          file_base64: 'string (必填，文件的 base64 编码)',
          source_encoding: 'string (可选): utf-8 | shift_jis | auto (默认 auto)',
          preset: 'string (可选): deep | standard | light',
          options: 'Partial<CleanOptions> (可选)',
        },
        note: 'API 自动检测文件编码（UTF-8 / ShiftJIS），也可通过 source_encoding 手动指定',
      },
      batch: {
        method: 'POST',
        body: {
          items: [
            {
              text: 'string (与 file_base64 二选一)',
              file_base64: 'string (与 text 二选一)',
              source_encoding: 'string (可选)',
              preset: 'string (可选)',
              options: 'Partial<CleanOptions> (可选)',
            },
          ],
        },
        note: '单次最多 100 条',
      },
    },
    responseFields: {
      cleaned: '清洗后的文本',
      detectedEncoding: '自动检测到的编码（仅 file_base64 模式返回）',
      stats: { originalLength: '原始字符数', cleanedLength: '清洗后字符数', removedChars: '删除字符数', appliedRules: '应用的规则列表' },
    },
    defaultOptions: DEFAULT_OPTIONS,
    _links: {
      self: request.nextUrl.pathname,
      frontend: '/api/clean',
    },
  });
}
