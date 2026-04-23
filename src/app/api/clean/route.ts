import { NextRequest, NextResponse } from 'next/server';
import { cleanJapaneseText, CleanOptions, DEFAULT_OPTIONS } from '@/lib/japanese-cleaner';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { text, options } = body as {
      text: string;
      options?: Partial<CleanOptions>;
    };

    if (typeof text !== 'string') {
      return NextResponse.json(
        { error: 'text 参数必须是字符串' },
        { status: 400 }
      );
    }

    if (text.length === 0) {
      return NextResponse.json(
        { error: '文本内容不能为空' },
        { status: 400 }
      );
    }

    if (text.length > 5_000_000) {
      return NextResponse.json(
        { error: '文本长度超过限制（最大 500 万字符）' },
        { status: 400 }
      );
    }

    // 合并默认选项
    const mergedOptions: Partial<CleanOptions> = {
      ...DEFAULT_OPTIONS,
      ...options,
    };

    const result = cleanJapaneseText(text, mergedOptions);

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '未知错误';
    return NextResponse.json(
      { error: `清洗失败: ${message}` },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    message: '日语文本清洗 API',
    usage: 'POST /api/clean with { text: string, options?: Partial<CleanOptions> }',
    defaultOptions: DEFAULT_OPTIONS,
  });
}
