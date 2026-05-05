import { NextRequest, NextResponse } from 'next/server';
import { cleanJapaneseText, CleanOptions, DEFAULT_OPTIONS } from '@/lib/japanese-cleaner';

/* ─── 固定清洗选项：深度清洗（专为 spaCy 依存分析优化） ─── */

const DEEP_CLEAN_OPTIONS: CleanOptions = {
  ...DEFAULT_OPTIONS,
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
    const fallbackDecoder = new TextDecoder('utf-8');
    return { text: fallbackDecoder.decode(bytes), detectedEncoding: 'utf-8 (fallback)' };
  }
}

/**
 * 检测是否包含乱码特征模式
 */
function hasMojibakePatterns(text: string): boolean {
  const mojibakePattern = /[\u00C0-\u00FF]{3,}/;
  return mojibakePattern.test(text);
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
      const binaryStr = Buffer.from(file_base64, 'base64');
      const bytes = new Uint8Array(binaryStr);

      if (bytes.length === 0) {
        return { error: '文件内容为空', code: 'EMPTY_FILE' };
      }
      if (bytes.length > 10_000_000) {
        return { error: '文件大小超过限制（最大 10MB）', code: 'FILE_TOO_LARGE' };
      }

      const { text: decodedText, detectedEncoding } = decodeWithAutoDetect(bytes, source_encoding);
      return { text: decodedText, detectedEncoding };
    } catch {
      return { error: 'file_base64 解码失败，请确认是否为有效的 base64 编码', code: 'INVALID_BASE64' };
    }
  }

  return { error: '必须提供 text（纯文本字符串）或 file_base64（文件的 base64 编码）', code: 'MISSING_INPUT' };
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
          const textResult = resolveText(item as Record<string, unknown>);
          if ('error' in textResult) {
            return { index, success: false, error: textResult.error, code: textResult.code };
          }
          const result = cleanJapaneseText(textResult.text, DEEP_CLEAN_OPTIONS);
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
          return { index, success: false, error: message, code: 'INTERNAL_ERROR' };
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

    const result = cleanJapaneseText(textResult.text, DEEP_CLEAN_OPTIONS);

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
    description: '为 Agent / 工作流提供的文本清洗接口，固定使用深度清洗模式',
    endpoint: 'POST /api/v1/clean',
    inputModes: {
      text: '直接传入纯文本字符串',
      file_base64: '传入文件的 base64 编码，API 自动检测编码（ShiftJIS / UTF-8 / EUC-JP）',
    },
    auth: {
      description: 'Authorization: Bearer <key> 或 ?api_key=<key>',
      note: '未配置 CLEAN_API_KEY 环境变量时，鉴权自动关闭',
    },
    errorCodes: {
      EMPTY_TEXT: '文本内容为空',
      MISSING_INPUT: '未提供 text 或 file_base64',
      INVALID_BASE64: 'base64 解码失败',
      EMPTY_ITEMS: '批量模式 items 数组为空',
      TOO_MANY_ITEMS: '批量模式超过 100 条',
      AUTH_FAILED: 'API Key 无效',
      INTERNAL_ERROR: '服务内部错误',
    },
    _links: {
      self: request.nextUrl.pathname,
      frontend: '/api/clean',
    },
  });
}
