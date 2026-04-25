import type { Metadata } from 'next';
import { Inspector } from 'react-dev-inspector';
import './globals.css';

export const metadata: Metadata = {
  title: '日语文本清洗工具',
  description: '自动规范化未清洗的日语 TXT 文本，支持全角半角转换、Unicode 正规化、标点规范化等多种清洗规则',
  keywords: [
    '日语清洗',
    'テキストクリーニング',
    '日本語正規化',
    '全角半角変換',
    'Unicode正規化',
    '文本处理',
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isDev = process.env.COZE_PROJECT_ENV === 'DEV';

  return (
    <html lang="ja" className="dark">
      <body className={`antialiased`}>
        {isDev && <Inspector />}
        {children}
      </body>
    </html>
  );
}
