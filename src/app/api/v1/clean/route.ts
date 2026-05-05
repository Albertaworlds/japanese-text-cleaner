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
  // 如果未配置 API Key，则不启用鉴权（开发模式）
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
  const base = (preset && PRESETS[preset]) ? PRESETS[preset] : DEFAULT_OPTIONS;
  return { ...DEFAULT_OPTIONS, ...base, ...options } as CleanOptions;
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
        text: string;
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
          if (typeof item.text !== 'string' || item.text.length === 0) {
            return { index, success: false, error: 'text 参数必须是非空字符串' };
          }
          if (item.text.length > 5_000_000) {
            return { index, success: false, error: '文本长度超过限制（最大 500 万字符）' };
          }
          const mergedOptions = resolveOptions(item.preset, item.options);
          const result = cleanJapaneseText(item.text, mergedOptions);
          return { index, success: true, data: result };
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
    const { text, preset, options } = body as {
      text: string;
      preset?: string;
      options?: Partial<CleanOptions>;
    };

    if (typeof text !== 'string') {
      return NextResponse.json(
        { error: 'text 参数必须是字符串', code: 'INVALID_TEXT' },
        { status: 400 }
      );
    }

    if (text.length === 0) {
      return NextResponse.json(
        { error: '文本内容不能为空', code: 'EMPTY_TEXT' },
        { status: 400 }
      );
    }

    if (text.length > 5_000_000) {
      return NextResponse.json(
        { error: '文本长度超过限制（最大 500 万字符）', code: 'TEXT_TOO_LONG' },
        { status: 400 }
      );
    }

    // 如果指定了不存在的预设
    if (preset && !PRESETS[preset]) {
      return NextResponse.json(
        { error: `未知预设: ${preset}，可选值: ${Object.keys(PRESETS).join(', ')}`, code: 'INVALID_PRESET' },
        { status: 400 }
      );
    }

    const mergedOptions = resolveOptions(preset, options);
    const result = cleanJapaneseText(text, mergedOptions);

    return NextResponse.json({
      success: true,
      data: result,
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
  // 鉴权检查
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
    presets: Object.fromEntries(
      Object.entries(PRESETS).map(([key, opts]) => [key, Object.entries(opts).filter(([, v]) => v === true).map(([k]) => k)])
    ),
    auth: {
      description: '通过 Authorization: Bearer <key> 或 ?api_key=<key> 鉴权',
      note: '未配置 CLEAN_API_KEY 环境变量时，鉴权自动关闭',
    },
    usage: {
      single: {
        method: 'POST',
        body: {
          text: 'string (必填)',
          preset: 'string (可选): deep | standard | light',
          options: 'Partial<CleanOptions> (可选，与 preset 合并)',
        },
      },
      batch: {
        method: 'POST',
        body: {
          items: [
            {
              text: 'string',
              preset: 'string (可选)',
              options: 'Partial<CleanOptions> (可选)',
            },
          ],
        },
        note: '单次最多 100 条',
      },
    },
    defaultOptions: DEFAULT_OPTIONS,
    _links: {
      self: request.nextUrl.pathname,
      frontend: '/api/clean',
    },
  });
}
