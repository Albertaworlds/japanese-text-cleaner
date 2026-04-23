'use client';

import { useRef, useState, useCallback } from 'react';
import { useJapaneseCleaner } from '@/hooks/use-japanese-cleaner';
import type { CleanOptions } from '@/lib/japanese-cleaner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Upload,
  Download,
  Copy,
  Check,
  Trash2,
  Sparkles,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  FileText,
  AlertCircle,
  Settings2,
  ArrowRightLeft,
} from 'lucide-react';

/** 清洗选项的分组定义 */
interface OptionDef {
  key: keyof CleanOptions;
  label: string;
  description: string;
  type: 'switch' | 'select';
  selectOptions?: { value: string; label: string }[];
}

const OPTION_GROUPS: { title: string; icon: string; options: OptionDef[] }[] = [
  {
    title: '字符规范化',
    icon: '🔤',
    options: [
      {
        key: 'unicodeNormalize',
        label: 'Unicode 正规化',
        description: '统一 Unicode 编码形式，NFKC 最常用',
        type: 'select',
        selectOptions: [
          { value: 'NFKC', label: 'NFKC（推荐，兼容分解后合成）' },
          { value: 'NFC', label: 'NFC（标准合成）' },
          { value: 'NFD', label: 'NFD（标准分解）' },
          { value: 'NFKD', label: 'NFKD（兼容分解）' },
          { value: 'none', label: '不执行' },
        ],
      },
      {
        key: 'fullWidthToHalfWidth',
        label: '全角→半角（英数字）',
        description: '将全角英数字和空格转换为半角',
        type: 'switch',
      },
      {
        key: 'halfWidthKatakanaToFull',
        label: '半角片假名→全角',
        description: '将半角片假名（ｶﾀｶﾅ）转换为全角',
        type: 'switch',
      },
      {
        key: 'normalizeLongVowels',
        label: '统一长音符号',
        description: '将各种长音符号统一为「ー」',
        type: 'switch',
      },
    ],
  },
  {
    title: '空白与换行',
    icon: '📝',
    options: [
      {
        key: 'normalizeLineBreaks',
        label: '规范化换行',
        description: '将 CRLF/CR 统一为 LF',
        type: 'switch',
      },
      {
        key: 'trimLines',
        label: '去除行首尾空白',
        description: '移除每行开头和末尾的空白字符',
        type: 'switch',
      },
      {
        key: 'collapseSpaces',
        label: '合并连续空格',
        description: '将多个连续空格合并为一个',
        type: 'switch',
      },
      {
        key: 'removeExtraBlankLines',
        label: '移除多余空行',
        description: '连续空行仅保留一个',
        type: 'switch',
      },
      {
        key: 'removeAllBlankLines',
        label: '移除所有空行',
        description: '删除文本中的所有空行',
        type: 'switch',
      },
    ],
  },
  {
    title: '标点与符号',
    icon: '✏️',
    options: [
      {
        key: 'normalizeQuotes',
        label: '规范化引号',
        description: '统一各类引号为日文引号「」',
        type: 'switch',
      },
      {
        key: 'normalizeBrackets',
        label: '规范化括号',
        description: '统一各类括号为全角形式',
        type: 'switch',
      },
      {
        key: 'normalizePunctuation',
        label: '规范化标点',
        description: '统一标点符号为日文规范形式',
        type: 'switch',
      },
      {
        key: 'removeBracketContent',
        label: '删除非日文括号内容',
        description: '删除【】、《》、[]、{}等括号及其内容（保留「」『』）',
        type: 'switch',
      },
    ],
  },
  {
    title: '句子格式',
    icon: '📋',
    options: [
      {
        key: 'sentencePerLine',
        label: '单句成行',
        description: '在每个句末标点（。？！…）后换行，每句顶格不缩进',
        type: 'switch',
      },
    ],
  },
  {
    title: '高级清理',
    icon: '🧹',
    options: [
      {
        key: 'removeControlChars',
        label: '移除控制字符',
        description: '移除不可见的控制字符（保留换行与制表符）',
        type: 'switch',
      },
      {
        key: 'removeZeroWidthChars',
        label: '移除零宽字符',
        description: '移除零宽空格、零宽连接符等不可见字符',
        type: 'switch',
      },
      {
        key: 'removeHtmlTags',
        label: '移除 HTML 标签',
        description: '去除文本中的 HTML/XML 标签',
        type: 'switch',
      },
    ],
  },
];

/** 示例日语文本 */
const SAMPLE_TEXT = `ｺｿｺｿと　歩く　小径の　奥に　　古い　神社が　ある。
　　"春の　宵"　——　桜の　花びらが　風に　舞い、
　　小川の　せせらぎが　心地よい　音を　立てる。

　　　　鳥居を　くぐると、そこには　静寂が　広がっていた。
　　『日本の　春は　いつでも　心を　和ませてくれる』

　　遠くから　聞こえる　鐘の　音が　---　夕暮れを　告げる。
　　(c) 2024　写真集「春の　訪れ」
　　【注：この文章はフィクションです】
　　[ルビ: こそこそ]と歩く小道の奥に。
　　《参考資料：日本の四季》古い神社がある。`;

export default function HomePage() {
  const cleaner = useJapaneseCleaner();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const [optionsExpanded, setOptionsExpanded] = useState(true);
  const [dragOver, setDragOver] = useState(false);

  const handleCopy = useCallback(async () => {
    const success = await cleaner.copyToClipboard();
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [cleaner]);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) cleaner.handleFileUpload(file);
    },
    [cleaner]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragOver(false);
  }, []);

  const loadSample = useCallback(() => {
    cleaner.setInputText(SAMPLE_TEXT);
  }, [cleaner]);

  const charDiff = cleaner.stats
    ? cleaner.stats.originalLength - cleaner.stats.cleanedLength
    : 0;
  const reductionPercent = cleaner.stats
    ? cleaner.stats.originalLength > 0
      ? ((charDiff / cleaner.stats.originalLength) * 100).toFixed(1)
      : '0.0'
    : null;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">
                  日语文本清洗工具
                </h1>
                <p className="text-sm text-muted-foreground">
                  自动规范化未清洗的日语 TXT 文本
                </p>
              </div>
            </div>
            <Badge variant="secondary" className="hidden sm:inline-flex">
              日语対応
            </Badge>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          {/* 左侧：输入输出区域 */}
          <div className="space-y-4">
            <Tabs defaultValue="input" className="w-full">
              <div className="flex items-center justify-between">
                <TabsList>
                  <TabsTrigger value="input">
                    输入
                    {cleaner.inputText && (
                      <Badge variant="outline" className="ml-2 text-xs">
                        {cleaner.inputText.length.toLocaleString()} 字
                      </Badge>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="output">
                    输出
                    {cleaner.outputText && (
                      <Badge variant="outline" className="ml-2 text-xs">
                        {cleaner.outputText.length.toLocaleString()} 字
                      </Badge>
                    )}
                  </TabsTrigger>
                </TabsList>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={loadSample}
                    disabled={cleaner.isCleaning}
                  >
                    载入示例
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={cleaner.isCleaning}
                  >
                    <Upload className="mr-1 h-4 w-4" />
                    上传 TXT
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,text/plain"
                    className="hidden"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (file) cleaner.handleFileUpload(file);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>

              <TabsContent value="input" className="mt-3">
                <div
                  className={`relative rounded-lg border-2 transition-colors ${
                    dragOver
                      ? 'border-primary bg-primary/5'
                      : 'border-border'
                  }`}
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                >
                  <Textarea
                    value={cleaner.inputText}
                    onChange={e => cleaner.setInputText(e.target.value)}
                    placeholder="在此粘贴或输入日语文本，也可以拖放 TXT 文件到此处..."
                    className="min-h-[320px] resize-y border-0 text-base leading-relaxed focus-visible:ring-0 focus-visible:border-0"
                  />
                  {dragOver && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg bg-primary/10">
                      <p className="text-lg font-medium text-primary">
                        松开鼠标上传文件
                      </p>
                    </div>
                  )}
                </div>
                {cleaner.inputText && (
                  <div className="mt-2 flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">
                      字符数: {cleaner.inputText.length.toLocaleString()} | 行数:{' '}
                      {cleaner.inputText.split('\n').length.toLocaleString()}
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => cleaner.setInputText('')}
                      className="h-7 text-xs text-muted-foreground"
                    >
                      <Trash2 className="mr-1 h-3 w-3" />
                      清空
                    </Button>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="output" className="mt-3">
                <div className="relative">
                  <Textarea
                    value={cleaner.outputText}
                    readOnly
                    placeholder="清洗结果将在此显示..."
                    className="min-h-[320px] resize-y border-2 border-border bg-muted/30 text-base leading-relaxed focus-visible:ring-0"
                  />
                </div>
                {cleaner.outputText && (
                  <div className="mt-2 flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">
                      字符数: {cleaner.outputText.length.toLocaleString()} | 行数:{' '}
                      {cleaner.outputText.split('\n').length.toLocaleString()}
                    </p>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleCopy}
                        className="h-7 text-xs"
                      >
                        {copied ? (
                          <Check className="mr-1 h-3 w-3 text-green-500" />
                        ) : (
                          <Copy className="mr-1 h-3 w-3" />
                        )}
                        {copied ? '已复制' : '复制'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={cleaner.downloadResult}
                        className="h-7 text-xs"
                      >
                        <Download className="mr-1 h-3 w-3" />
                        下载
                      </Button>
                    </div>
                  </div>
                )}
              </TabsContent>
            </Tabs>

            {/* 操作按钮 */}
            <div className="flex items-center gap-3">
              <Button
                onClick={cleaner.clean}
                disabled={cleaner.isCleaning || !cleaner.inputText.trim()}
                size="lg"
                className="flex-1 sm:flex-none"
              >
                {cleaner.isCleaning ? (
                  <>
                    <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    清洗中...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    开始清洗
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={cleaner.clearAll}
                disabled={cleaner.isCleaning}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                全部清空
              </Button>
              {cleaner.outputText && (
                <>
                  <Button variant="outline" onClick={handleCopy}>
                    {copied ? (
                      <Check className="mr-2 h-4 w-4 text-green-500" />
                    ) : (
                      <Copy className="mr-2 h-4 w-4" />
                    )}
                    {copied ? '已复制' : '复制结果'}
                  </Button>
                  <Button variant="outline" onClick={cleaner.downloadResult}>
                    <Download className="mr-2 h-4 w-4" />
                    下载 TXT
                  </Button>
                </>
              )}
            </div>

            {/* 错误提示 */}
            {cleaner.error && (
              <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {cleaner.error}
              </div>
            )}

            {/* 统计信息 */}
            {cleaner.stats && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ArrowRightLeft className="h-4 w-4" />
                    清洗统计
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">原始字符数</p>
                      <p className="text-xl font-bold">
                        {cleaner.stats.originalLength.toLocaleString()}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">清洗后字符数</p>
                      <p className="text-xl font-bold">
                        {cleaner.stats.cleanedLength.toLocaleString()}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">移除字符数</p>
                      <p className="text-xl font-bold text-destructive">
                        -{charDiff.toLocaleString()}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">压缩率</p>
                      <p className="text-xl font-bold text-primary">
                        {reductionPercent}%
                      </p>
                    </div>
                  </div>
                  {cleaner.stats.appliedRules.length > 0 && (
                    <div className="mt-4">
                      <p className="mb-2 text-xs text-muted-foreground">
                        已应用的清洗规则:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {cleaner.stats.appliedRules.map(rule => (
                          <Badge key={rule} variant="secondary" className="text-xs">
                            {rule}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>

          {/* 右侧：清洗选项面板 */}
          <div className="space-y-4">
            <Card>
              <CardHeader
                className="cursor-pointer select-none pb-2"
                onClick={() => setOptionsExpanded(!optionsExpanded)}
              >
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Settings2 className="h-4 w-4" />
                    清洗选项
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={e => {
                        e.stopPropagation();
                        cleaner.resetOptions();
                      }}
                      className="h-7 text-xs"
                    >
                      <RotateCcw className="mr-1 h-3 w-3" />
                      重置
                    </Button>
                    {optionsExpanded ? (
                      <ChevronUp className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                </div>
              </CardHeader>

              {optionsExpanded && (
                <CardContent className="space-y-5 pt-0">
                  {OPTION_GROUPS.map((group, gi) => (
                    <div key={group.title}>
                      {gi > 0 && <Separator className="mb-4" />}
                      <h3 className="mb-3 text-sm font-medium">
                        {group.icon} {group.title}
                      </h3>
                      <div className="space-y-3">
                        {group.options.map(opt => (
                          <div key={opt.key} className="space-y-1">
                            {opt.type === 'switch' ? (
                              <div className="flex items-center justify-between">
                                <Label
                                  htmlFor={opt.key}
                                  className="cursor-pointer text-sm leading-tight"
                                >
                                  {opt.label}
                                </Label>
                                <Switch
                                  id={opt.key}
                                  checked={cleaner.options[opt.key] as boolean}
                                  onCheckedChange={checked =>
                                    cleaner.setOption(opt.key, checked as CleanOptions[typeof opt.key])
                                  }
                                />
                              </div>
                            ) : (
                              <div className="space-y-1.5">
                                <Label className="text-sm">{opt.label}</Label>
                                <Select
                                  value={cleaner.options[opt.key] as string}
                                  onValueChange={val =>
                                    cleaner.setOption(
                                      opt.key,
                                      val as CleanOptions[typeof opt.key]
                                    )
                                  }
                                >
                                  <SelectTrigger className="h-8 text-xs">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {opt.selectOptions?.map(so => (
                                      <SelectItem
                                        key={so.value}
                                        value={so.value}
                                        className="text-xs"
                                      >
                                        {so.label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            )}
                            <p className="text-xs text-muted-foreground">
                              {opt.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </CardContent>
              )}
            </Card>

            {/* 快速预设 */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">快速预设</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 pt-0">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start text-xs"
                  onClick={() => {
                    cleaner.setOption('unicodeNormalize', 'NFKC');
                    cleaner.setOption('fullWidthToHalfWidth', true);
                    cleaner.setOption('halfWidthKatakanaToFull', true);
                    cleaner.setOption('collapseSpaces', true);
                    cleaner.setOption('normalizeLineBreaks', true);
                    cleaner.setOption('removeControlChars', true);
                    cleaner.setOption('removeZeroWidthChars', true);
                    cleaner.setOption('trimLines', true);
                    cleaner.setOption('removeExtraBlankLines', true);
                    cleaner.setOption('removeAllBlankLines', false);
                    cleaner.setOption('normalizeQuotes', true);
                    cleaner.setOption('normalizeBrackets', true);
                    cleaner.setOption('normalizePunctuation', true);
                    cleaner.setOption('removeHtmlTags', false);
                    cleaner.setOption('normalizeLongVowels', false);
                    cleaner.setOption('removeBracketContent', false);
                    cleaner.setOption('sentencePerLine', false);
                  }}
                >
                  标准清洗（推荐）
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start text-xs"
                  onClick={() => {
                    cleaner.setOption('unicodeNormalize', 'NFKC');
                    cleaner.setOption('fullWidthToHalfWidth', true);
                    cleaner.setOption('halfWidthKatakanaToFull', true);
                    cleaner.setOption('collapseSpaces', true);
                    cleaner.setOption('normalizeLineBreaks', true);
                    cleaner.setOption('removeControlChars', true);
                    cleaner.setOption('removeZeroWidthChars', true);
                    cleaner.setOption('trimLines', true);
                    cleaner.setOption('removeExtraBlankLines', false);
                    cleaner.setOption('removeAllBlankLines', true);
                    cleaner.setOption('normalizeQuotes', true);
                    cleaner.setOption('normalizeBrackets', true);
                    cleaner.setOption('normalizePunctuation', true);
                    cleaner.setOption('removeHtmlTags', true);
                    cleaner.setOption('normalizeLongVowels', true);
                    cleaner.setOption('removeBracketContent', true);
                    cleaner.setOption('sentencePerLine', false);
                  }}
                >
                  深度清洗（删除括号内容+移除空行+HTML+长音统一）
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start text-xs"
                  onClick={() => {
                    cleaner.setOption('unicodeNormalize', 'NFKC');
                    cleaner.setOption('fullWidthToHalfWidth', true);
                    cleaner.setOption('halfWidthKatakanaToFull', true);
                    cleaner.setOption('collapseSpaces', true);
                    cleaner.setOption('normalizeLineBreaks', true);
                    cleaner.setOption('removeControlChars', true);
                    cleaner.setOption('removeZeroWidthChars', true);
                    cleaner.setOption('trimLines', true);
                    cleaner.setOption('removeExtraBlankLines', false);
                    cleaner.setOption('removeAllBlankLines', true);
                    cleaner.setOption('normalizeQuotes', true);
                    cleaner.setOption('normalizeBrackets', true);
                    cleaner.setOption('normalizePunctuation', true);
                    cleaner.setOption('removeHtmlTags', false);
                    cleaner.setOption('normalizeLongVowels', false);
                    cleaner.setOption('removeBracketContent', true);
                    cleaner.setOption('sentencePerLine', true);
                  }}
                >
                  文本重组（删除括号内容+单句成行+移除空行）
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start text-xs"
                  onClick={() => {
                    cleaner.setOption('unicodeNormalize', 'none');
                    cleaner.setOption('fullWidthToHalfWidth', false);
                    cleaner.setOption('halfWidthKatakanaToFull', false);
                    cleaner.setOption('collapseSpaces', true);
                    cleaner.setOption('normalizeLineBreaks', true);
                    cleaner.setOption('removeControlChars', true);
                    cleaner.setOption('removeZeroWidthChars', true);
                    cleaner.setOption('trimLines', true);
                    cleaner.setOption('removeExtraBlankLines', true);
                    cleaner.setOption('removeAllBlankLines', false);
                    cleaner.setOption('normalizeQuotes', false);
                    cleaner.setOption('normalizeBrackets', false);
                    cleaner.setOption('normalizePunctuation', false);
                    cleaner.setOption('removeHtmlTags', false);
                    cleaner.setOption('normalizeLongVowels', false);
                    cleaner.setOption('removeBracketContent', false);
                    cleaner.setOption('sentencePerLine', false);
                  }}
                >
                  轻量清洗（仅清理空白和控制字符）
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
