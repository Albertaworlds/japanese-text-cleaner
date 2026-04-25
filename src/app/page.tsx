'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import { useJapaneseCleaner } from '@/hooks/use-japanese-cleaner';
import type { CleanOptions } from '@/lib/japanese-cleaner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Card, CardContent } from '@/components/ui/card';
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
  ArrowRight,
  Zap,
  Shield,
  Feather,
  Terminal,
} from 'lucide-react';

/* ─── 清洗选项定义 ─── */
interface OptionDef {
  key: keyof CleanOptions;
  label: string;
  description: string;
  type: 'switch' | 'select';
  selectOptions?: { value: string; label: string }[];
}

const OPTION_GROUPS: { title: string; options: OptionDef[] }[] = [
  {
    title: '字符规范化',
    options: [
      {
        key: 'unicodeNormalize',
        label: 'Unicode 正规化',
        description: '统一 Unicode 编码形式',
        type: 'select',
        selectOptions: [
          { value: 'NFKC', label: 'NFKC（推荐）' },
          { value: 'NFC', label: 'NFC（标准合成）' },
          { value: 'NFD', label: 'NFD（标准分解）' },
          { value: 'NFKD', label: 'NFKD（兼容分解）' },
          { value: 'none', label: '不执行' },
        ],
      },
      { key: 'fullWidthToHalfWidth', label: '全角→半角（英数字）', description: '将全角英数字转换为半角', type: 'switch' },
      { key: 'halfWidthKatakanaToFull', label: '半角片假名→全角', description: '半角片假名→全角', type: 'switch' },
      { key: 'normalizeLongVowels', label: '统一长音符号', description: '统一为「ー」', type: 'switch' },
    ],
  },
  {
    title: '空白与换行',
    options: [
      { key: 'normalizeLineBreaks', label: '规范化换行', description: 'CRLF/CR→LF', type: 'switch' },
      { key: 'trimLines', label: '去除行首尾空白', description: '移除每行首尾空白', type: 'switch' },
      { key: 'collapseSpaces', label: '合并连续空格', description: '多空格→单空格', type: 'switch' },
      { key: 'removeExtraBlankLines', label: '移除多余空行', description: '连续空行仅保留一个', type: 'switch' },
      { key: 'removeAllBlankLines', label: '移除所有空行', description: '删除所有空行', type: 'switch' },
      { key: 'sentencePerLine', label: '单句成行', description: '句末标点后换行', type: 'switch' },
    ],
  },
  {
    title: '标点与符号',
    options: [
      { key: 'normalizeQuotes', label: '规范化引号', description: '统一为「」', type: 'switch' },
      { key: 'normalizeBrackets', label: '规范化括号', description: '统一为全角', type: 'switch' },
      { key: 'normalizePunctuation', label: '规范化标点', description: '统一为日文规范', type: 'switch' },
      { key: 'removeBracketContent', label: '删除非日文括号内容', description: '删除【】[]等及内容', type: 'switch' },
      { key: 'removeSeparatorBlocks', label: '删除分隔线块', description: '删除横线围起的备注块', type: 'switch' },
    ],
  },
  {
    title: '高级清理',
    options: [
      { key: 'removeControlChars', label: '移除控制字符', description: '移除不可见控制字符', type: 'switch' },
      { key: 'removeZeroWidthChars', label: '移除零宽字符', description: '零宽空格等', type: 'switch' },
      { key: 'removeHtmlTags', label: '移除 HTML 标签', description: '去除 HTML/XML 标签', type: 'switch' },
    ],
  },
];

const SAMPLE_TEXT = `ｺｿｺｿと　歩く　小径の　奥に　　古い　神社が　ある。
　　"春の　宵"　——　桜の　花びらが　風に　舞い、
　　小川の　せせらぎが　心地よい　音を　立てる。

　　　　鳥居を　くぐると、そこには　静寂が　広がっていた。
　　『日本の　春は　いつでも　心を　和ませてくれる』

　　遠くから　聞こえる　鐘の　音が　---　夕暮れを　告げる。
　　(c) 2024　写真集「春の　訪れ」
　　【注：この文章はフィクションです】
　　[ルビ: こそこそ]と歩く小道の奥に。
———————————————————

：ルビ（例）私は|：ルビの付く文字列の始まりを特定する記号
先生一人|麦藁帽を：入力者注 主に外字の説明や傍点の位置の指定
（数字は、JIS X 0213の面区点番号、または底本のページと行数）
（例）※
———————————————————
　　《参考資料：日本の四季》古い神社がある。`;

/* ─── Wave Background Component ─── */
function WaveBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouseRef = useRef({ x: 0, y: 0 });
  const frameRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let time = 0;

    const resize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('mousemove', handleMouseMove);

    const draw = () => {
      time += 0.008;
      ctx.clearRect(0, 0, w, h);

      const mx = mouseRef.current.x;
      const my = mouseRef.current.y;

      // Draw multiple wave layers
      const layers = [
        { amp: 30, freq: 0.008, speed: 1.0, yOff: 0.25, color: 'rgba(0, 240, 255, 0.04)' },
        { amp: 25, freq: 0.01, speed: 0.8, yOff: 0.35, color: 'rgba(0, 240, 255, 0.06)' },
        { amp: 35, freq: 0.006, speed: 1.2, yOff: 0.5, color: 'rgba(0, 240, 255, 0.05)' },
        { amp: 20, freq: 0.012, speed: 0.6, yOff: 0.65, color: 'rgba(0, 240, 255, 0.04)' },
        { amp: 28, freq: 0.009, speed: 1.4, yOff: 0.78, color: 'rgba(0, 240, 255, 0.03)' },
      ];

      for (const layer of layers) {
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 3) {
          const distToMouse = Math.abs(x - mx);
          const mouseInfluence = Math.max(0, 1 - distToMouse / 300) * 40;
          const distToMouseY = Math.abs(layer.yOff * h - my);
          const mouseYInfluence = Math.max(0, 1 - distToMouseY / 200) * 20;

          const y =
            layer.yOff * h +
            Math.sin(x * layer.freq + time * layer.speed) * layer.amp +
            Math.sin(x * layer.freq * 1.5 + time * layer.speed * 0.7) * layer.amp * 0.5 +
            mouseInfluence * Math.sin(time * 2 + x * 0.02) -
            mouseYInfluence;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = layer.color;
        ctx.fill();
      }

      // Grid lines (subtle pixel grid)
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.025)';
      ctx.lineWidth = 0.5;
      const gridSize = 60;
      for (let x = 0; x < w; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Floating particles
      for (let i = 0; i < 30; i++) {
        const px = ((i * 137.5 + time * 20) % w);
        const py = ((i * 97.3 + Math.sin(time + i) * 30 + h * (i / 30)) % h);
        const size = 1 + Math.sin(time + i * 0.5) * 0.5;
        const alpha = 0.15 + Math.sin(time * 0.5 + i) * 0.1;
        ctx.fillStyle = `rgba(0, 240, 255, ${alpha})`;
        ctx.fillRect(Math.floor(px), Math.floor(py), Math.ceil(size), Math.ceil(size));
      }

      frameRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
      cancelAnimationFrame(frameRef.current);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none"
      style={{ zIndex: 0 }}
    />
  );
}

/* ─── Scroll Reveal Hook ─── */
function useScrollReveal() {
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
    );

    const items = document.querySelectorAll('.reveal-item');
    items.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, []);
}

/* ─── Landing Page ─── */
function LandingPage({ onEnter }: { onEnter: () => void }) {
  const [leaving, setLeaving] = useState(false);

  const handleEnter = useCallback(() => {
    setLeaving(true);
    setTimeout(onEnter, 600);
  }, [onEnter]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center transition-all duration-600 ${
        leaving ? 'opacity-0 scale-105' : 'opacity-100 scale-100'
      }`}
      style={{ background: 'oklch(0.06 0.01 260)' }}
    >
      <div className="flex flex-col items-center gap-10 relative z-10 px-6">
        {/* Decorative bracket */}
        <div className="text-cyber-cyan/20 text-6xl sm:text-7xl font-mono leading-none tracking-tighter select-none animate-fade-in">
          {'//>'}
        </div>

        {/* Title */}
        <div className="flex flex-col items-center gap-5 animate-fade-in">
          <h1
            className="text-4xl sm:text-5xl md:text-6xl font-semibold tracking-wider text-foreground"
            style={{
              textShadow: '0 0 30px oklch(0.78 0.15 195 / 30%), 0 0 60px oklch(0.78 0.15 195 / 15%)',
            }}
          >
            日语文本清洗工具
          </h1>
          <div className="flex flex-col items-center gap-2">
            <p className="text-sm sm:text-base text-muted-foreground tracking-widest">
              一键清洗你的文本
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground/50 font-mono tracking-wider">
              ワンタップで日本語テキストをクリーニング
            </p>
          </div>
        </div>

        {/* Enter Button */}
        <Button
          size="lg"
          onClick={handleEnter}
          className="btn-cyber mt-6 gap-3 px-10 py-6 text-base font-medium tracking-wider animate-slide-up"
          style={{
            background: 'oklch(0.78 0.15 195 / 15%)',
            border: '1px solid oklch(0.78 0.15 195 / 40%)',
            color: 'oklch(0.78 0.15 195)',
            boxShadow: '0 0 20px oklch(0.78 0.15 195 / 15%), inset 0 0 20px oklch(0.78 0.15 195 / 5%)',
          }}
        >
          <Terminal className="h-5 w-5" />
          開啟
          <ArrowRight className="h-4 w-4" />
        </Button>

        {/* Decorative bottom line */}
        <div className="w-32 h-px mt-4" style={{ background: 'linear-gradient(90deg, transparent, oklch(0.78 0.15 195 / 40%), transparent)' }} />
      </div>
    </div>
  );
}

/* ─── 功能主页面 ─── */
function CleanerPage() {
  const cleaner = useJapaneseCleaner();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const [optionsExpanded, setOptionsExpanded] = useState(true);
  const [dragOver, setDragOver] = useState(false);
  const [activeTab, setActiveTab] = useState('input');

  useScrollReveal();

  const handleCopy = useCallback(async () => {
    const success = await cleaner.copyToClipboard();
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [cleaner]);

  const handleClean = useCallback(async () => {
    await cleaner.clean();
    setActiveTab('output');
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
    <div className="min-h-screen relative">
      {/* Header */}
      <header
        className="sticky top-0 z-30 pixel-border-top"
        style={{
          background: 'oklch(0.08 0.01 260 / 85%)',
          backdropFilter: 'blur(16px)',
          borderBottom: '1px solid oklch(0.25 0.04 200 / 30%)',
        }}
      >
        <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div
              className="flex h-8 w-8 items-center justify-center"
              style={{
                background: 'oklch(0.78 0.15 195 / 12%)',
                border: '1px solid oklch(0.78 0.15 195 / 30%)',
              }}
            >
              <Terminal className="h-4 w-4 text-primary" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-primary/40 font-mono text-xs">{'>'}</span>
              <h1 className="text-sm font-medium tracking-wider">日语文本清洗工具</h1>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 relative z-10">
        <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
          {/* 左侧：输入输出区域 */}
          <div className="space-y-4 min-w-0">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <div className="flex items-center justify-between gap-2">
                <TabsList className="bg-muted/60 border border-border/40">
                  <TabsTrigger value="input" className="text-xs sm:text-sm font-mono">
                    {'>'} 入力
                    {cleaner.inputText && (
                      <Badge
                        variant="outline"
                        className="ml-1.5 text-[10px] px-1.5 py-0 font-mono"
                        style={{ borderColor: 'oklch(0.78 0.15 195 / 30%)', color: 'oklch(0.78 0.15 195 / 80%)' }}
                      >
                        {cleaner.inputText.length.toLocaleString()}
                      </Badge>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="output" className="text-xs sm:text-sm font-mono">
                    {'>'} 出力
                    {cleaner.outputText && (
                      <Badge
                        variant="outline"
                        className="ml-1.5 text-[10px] px-1.5 py-0 font-mono"
                        style={{ borderColor: 'oklch(0.72 0.18 155 / 30%)', color: 'oklch(0.72 0.18 155 / 80%)' }}
                      >
                        {cleaner.outputText.length.toLocaleString()}
                      </Badge>
                    )}
                  </TabsTrigger>
                </TabsList>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={loadSample}
                    disabled={cleaner.isCleaning}
                    className="btn-cyber h-7 text-[11px] font-mono text-muted-foreground hover:text-primary"
                  >
                    SAMPLE
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={cleaner.isCleaning}
                    className="btn-cyber h-7 text-[11px] font-mono text-muted-foreground hover:text-primary"
                  >
                    <Upload className="mr-1 h-3 w-3" />
                    UPLOAD
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,text/plain"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) cleaner.handleFileUpload(file);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>

              <TabsContent value="input" className="mt-3">
                <div
                  className={`relative transition-colors ${
                    dragOver
                      ? 'ring-1 ring-primary/50'
                      : ''
                  }`}
                  style={{
                    background: 'oklch(0.09 0.01 260)',
                    border: dragOver ? '1px solid oklch(0.78 0.15 195 / 40%)' : '1px solid oklch(0.22 0.03 200 / 40%)',
                  }}
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                >
                  <Textarea
                    value={cleaner.inputText}
                    onChange={(e) => cleaner.setInputText(e.target.value)}
                    placeholder="テキストを入力してください..."
                    className="min-h-[280px] sm:min-h-[340px] resize-y border-0 bg-transparent text-sm leading-relaxed font-mono focus-visible:ring-0 focus-visible:border-0 placeholder:text-muted-foreground/30"
                    style={{ background: 'transparent' }}
                  />
                  {dragOver && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center"
                      style={{ background: 'oklch(0.78 0.15 195 / 5%)' }}
                    >
                      <p className="text-sm font-mono text-primary tracking-wider">DROP FILE HERE_</p>
                    </div>
                  )}
                </div>
                {cleaner.inputText && (
                  <div className="mt-1.5 flex items-center justify-between">
                    <p className="text-[11px] text-muted-foreground/50 font-mono">
                      {cleaner.inputText.length.toLocaleString()} CHARS / {cleaner.inputText.split('\n').length.toLocaleString()} LINES
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => cleaner.setInputText('')}
                      className="btn-cyber h-6 text-[11px] font-mono text-muted-foreground/50 hover:text-primary"
                    >
                      <Trash2 className="mr-1 h-3 w-3" />
                      CLR
                    </Button>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="output" className="mt-3">
                <div
                  style={{
                    background: 'oklch(0.09 0.01 260)',
                    border: '1px solid oklch(0.25 0.04 155 / 30%)',
                  }}
                >
                  <Textarea
                    value={cleaner.outputText}
                    readOnly
                    placeholder="出力結果がここに表示されます..."
                    className="min-h-[280px] sm:min-h-[340px] resize-y border-0 bg-transparent text-sm leading-relaxed font-mono focus-visible:ring-0 placeholder:text-muted-foreground/30"
                    style={{
                      background: 'transparent',
                      color: 'oklch(0.72 0.18 155 / 90%)',
                    }}
                  />
                </div>
                {cleaner.outputText && (
                  <div className="mt-1.5 flex items-center justify-between">
                    <p className="text-[11px] text-muted-foreground/50 font-mono">
                      {cleaner.outputText.length.toLocaleString()} CHARS / {cleaner.outputText.split('\n').length.toLocaleString()} LINES
                    </p>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleCopy}
                        className="btn-cyber h-6 text-[11px] font-mono text-muted-foreground/50 hover:text-primary"
                      >
                        {copied ? <Check className="mr-1 h-3 w-3 text-cyber-green" /> : <Copy className="mr-1 h-3 w-3" />}
                        {copied ? 'COPIED' : 'COPY'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={cleaner.downloadResult}
                        className="btn-cyber h-6 text-[11px] font-mono text-muted-foreground/50 hover:text-primary"
                      >
                        <Download className="mr-1 h-3 w-3" />
                        DL
                      </Button>
                    </div>
                  </div>
                )}
              </TabsContent>
            </Tabs>

            {/* 操作按钮 */}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={handleClean}
                disabled={cleaner.isCleaning || !cleaner.inputText.trim()}
                size="default"
                className="btn-cyber gap-2 px-6 font-mono text-sm tracking-wider"
                style={{
                  background: 'oklch(0.78 0.15 195 / 15%)',
                  border: '1px solid oklch(0.78 0.15 195 / 40%)',
                  color: 'oklch(0.78 0.15 195)',
                  boxShadow: '0 0 15px oklch(0.78 0.15 195 / 12%)',
                }}
              >
                {cleaner.isCleaning ? (
                  <>
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    処理中...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    実行
                  </>
                )}
              </Button>
              <Button
                variant="ghost"
                size="default"
                onClick={cleaner.clearAll}
                disabled={cleaner.isCleaning}
                className="btn-cyber gap-1.5 text-muted-foreground/60 hover:text-foreground font-mono text-xs"
              >
                <Trash2 className="h-3.5 w-3.5" />
                CLR ALL
              </Button>
              {cleaner.outputText && (
                <>
                  <Button
                    variant="ghost"
                    size="default"
                    onClick={handleCopy}
                    className="btn-cyber gap-1.5 text-muted-foreground/60 hover:text-foreground font-mono text-xs"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-cyber-green" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'COPIED' : 'COPY'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="default"
                    onClick={cleaner.downloadResult}
                    className="btn-cyber gap-1.5 text-muted-foreground/60 hover:text-foreground font-mono text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    DOWNLOAD
                  </Button>
                </>
              )}
            </div>

            {/* 错误提示 */}
            {cleaner.error && (
              <div className="flex items-center gap-2 p-3 text-xs font-mono" style={{
                background: 'oklch(0.58 0.22 27 / 8%)',
                border: '1px solid oklch(0.58 0.22 27 / 30%)',
                color: 'oklch(0.65 0.2 25)',
              }}>
                <AlertCircle className="h-4 w-4 shrink-0" />
                {cleaner.error}
              </div>
            )}

            {/* 统计信息 */}
            {cleaner.stats && (
              <Card className="reveal-item cyber-card">
                <CardContent className="p-4">
                  <div className="mb-3 flex items-center gap-2 text-xs font-mono tracking-wider text-muted-foreground">
                    <ArrowRightLeft className="h-3.5 w-3.5 text-primary/60" />
                    STATS
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="space-y-0.5">
                      <p className="text-[10px] text-muted-foreground/50 font-mono">ORIGINAL</p>
                      <p className="text-lg font-semibold tabular-nums font-mono text-foreground">{cleaner.stats.originalLength.toLocaleString()}</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-[10px] text-muted-foreground/50 font-mono">CLEANED</p>
                      <p className="text-lg font-semibold tabular-nums font-mono text-cyber-green">{cleaner.stats.cleanedLength.toLocaleString()}</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-[10px] text-muted-foreground/50 font-mono">REMOVED</p>
                      <p className="text-lg font-semibold tabular-nums font-mono text-destructive">-{charDiff.toLocaleString()}</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-[10px] text-muted-foreground/50 font-mono">RATIO</p>
                      <p className="text-lg font-semibold tabular-nums font-mono text-primary">{reductionPercent}%</p>
                    </div>
                  </div>
                  {cleaner.stats.appliedRules.length > 0 && (
                    <div className="mt-3">
                      <div className="flex flex-wrap gap-1">
                        {cleaner.stats.appliedRules.map((rule) => (
                          <Badge
                            key={rule}
                            variant="secondary"
                            className="text-[10px] font-mono font-normal"
                            style={{
                              background: 'oklch(0.78 0.15 195 / 8%)',
                              border: '1px solid oklch(0.78 0.15 195 / 20%)',
                              color: 'oklch(0.78 0.15 195 / 80%)',
                            }}
                          >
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

          {/* 右侧：选项面板 */}
          <div className="space-y-4 min-w-0">
            {/* 快速预设 */}
            <Card className="reveal-item cyber-card">
              <CardContent className="p-4">
                <div className="mb-3 flex items-center gap-2 text-xs font-mono tracking-wider text-muted-foreground">
                  <Zap className="h-3.5 w-3.5 text-primary/60" />
                  PRESET
                </div>
                <div className="space-y-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="btn-cyber w-full justify-start gap-2 text-xs font-mono font-normal"
                    style={{
                      borderColor: 'oklch(0.78 0.15 195 / 20%)',
                      color: 'oklch(0.78 0.15 195 / 80%)',
                    }}
                    onClick={() => {
                      cleaner.setOption('unicodeNormalize', 'NFKC');
                      cleaner.setOption('fullWidthToHalfWidth', true);
                      cleaner.setOption('halfWidthKatakanaToFull', true);
                      cleaner.setOption('collapseSpaces', false);
                      cleaner.setOption('normalizeLineBreaks', true);
                      cleaner.setOption('removeControlChars', true);
                      cleaner.setOption('removeZeroWidthChars', true);
                      cleaner.setOption('trimLines', true);
                      cleaner.setOption('removeExtraBlankLines', true);
                      cleaner.setOption('removeAllBlankLines', false);
                      cleaner.setOption('sentencePerLine', false);
                      cleaner.setOption('normalizeQuotes', true);
                      cleaner.setOption('normalizeBrackets', true);
                      cleaner.setOption('normalizePunctuation', true);
                      cleaner.setOption('removeBracketContent', false);
                      cleaner.setOption('removeSeparatorBlocks', false);
                      cleaner.setOption('removeHtmlTags', false);
                      cleaner.setOption('normalizeLongVowels', false);
                    }}
                  >
                    <Shield className="h-3.5 w-3.5" />
                    標準清洗
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="btn-cyber w-full justify-start gap-2 text-xs font-mono font-normal"
                    style={{
                      borderColor: 'oklch(0.7 0.2 330 / 20%)',
                      color: 'oklch(0.7 0.2 330 / 80%)',
                    }}
                    onClick={() => {
                      cleaner.setOption('unicodeNormalize', 'NFKC');
                      cleaner.setOption('fullWidthToHalfWidth', true);
                      cleaner.setOption('halfWidthKatakanaToFull', true);
                      cleaner.setOption('collapseSpaces', false);
                      cleaner.setOption('normalizeLineBreaks', true);
                      cleaner.setOption('removeControlChars', true);
                      cleaner.setOption('removeZeroWidthChars', true);
                      cleaner.setOption('trimLines', true);
                      cleaner.setOption('removeExtraBlankLines', false);
                      cleaner.setOption('removeAllBlankLines', true);
                      cleaner.setOption('sentencePerLine', true);
                      cleaner.setOption('normalizeQuotes', true);
                      cleaner.setOption('normalizeBrackets', true);
                      cleaner.setOption('normalizePunctuation', true);
                      cleaner.setOption('removeBracketContent', true);
                      cleaner.setOption('removeSeparatorBlocks', true);
                      cleaner.setOption('removeHtmlTags', true);
                      cleaner.setOption('normalizeLongVowels', true);
                    }}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    深度清洗
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="btn-cyber w-full justify-start gap-2 text-xs font-mono font-normal"
                    style={{
                      borderColor: 'oklch(0.72 0.18 155 / 20%)',
                      color: 'oklch(0.72 0.18 155 / 80%)',
                    }}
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
                      cleaner.setOption('sentencePerLine', false);
                      cleaner.setOption('normalizeQuotes', false);
                      cleaner.setOption('normalizeBrackets', false);
                      cleaner.setOption('normalizePunctuation', false);
                      cleaner.setOption('removeBracketContent', false);
                      cleaner.setOption('removeSeparatorBlocks', false);
                      cleaner.setOption('removeHtmlTags', false);
                      cleaner.setOption('normalizeLongVowels', false);
                    }}
                  >
                    <Feather className="h-3.5 w-3.5" />
                    軽量清洗
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* 清洗选项 */}
            <Card className="reveal-item cyber-card">
              <CardContent className="p-4">
                <div
                  className="flex items-center justify-between cursor-pointer select-none"
                  onClick={() => setOptionsExpanded(!optionsExpanded)}
                >
                  <div className="flex items-center gap-2 text-xs font-mono tracking-wider text-muted-foreground">
                    <Settings2 className="h-3.5 w-3.5 text-primary/60" />
                    OPTIONS
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        cleaner.resetOptions();
                      }}
                      className="btn-cyber h-6 text-[11px] font-mono text-muted-foreground/50 hover:text-primary"
                    >
                      <RotateCcw className="mr-1 h-3 w-3" />
                      RESET
                    </Button>
                    {optionsExpanded ? (
                      <ChevronUp className="h-4 w-4 text-muted-foreground/50" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted-foreground/50" />
                    )}
                  </div>
                </div>

                {optionsExpanded && (
                  <div className="mt-3 option-group-scrollable">
                    <div className="space-y-4">
                      {OPTION_GROUPS.map((group, gi) => (
                        <div key={group.title}>
                          {gi > 0 && (
                            <div className="mb-3 h-px" style={{ background: 'oklch(0.25 0.04 200 / 25%)' }} />
                          )}
                          <h3 className="mb-2 text-[10px] font-mono font-medium text-primary/50 tracking-widest uppercase">
                            {'// '}{group.title}
                          </h3>
                          <div className="space-y-2.5">
                            {group.options.map((opt) => (
                              <div key={opt.key}>
                                {opt.type === 'switch' ? (
                                  <div className="flex items-center justify-between gap-2">
                                    <Label
                                      htmlFor={opt.key}
                                      className="cursor-pointer text-xs font-normal leading-tight"
                                    >
                                      {opt.label}
                                    </Label>
                                    <Switch
                                      id={opt.key}
                                      checked={cleaner.options[opt.key] as boolean}
                                      onCheckedChange={(checked) =>
                                        cleaner.setOption(opt.key, checked as CleanOptions[typeof opt.key])
                                      }
                                    />
                                  </div>
                                ) : (
                                  <div className="space-y-1">
                                    <Label className="text-xs font-normal">{opt.label}</Label>
                                    <Select
                                      value={cleaner.options[opt.key] as string}
                                      onValueChange={(val) =>
                                        cleaner.setOption(opt.key, val as CleanOptions[typeof opt.key])
                                      }
                                    >
                                      <SelectTrigger className="h-7 text-xs font-mono"
                                        style={{
                                          background: 'oklch(0.09 0.01 260)',
                                          borderColor: 'oklch(0.25 0.04 200 / 40%)',
                                        }}
                                      >
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {opt.selectOptions?.map((so) => (
                                          <SelectItem key={so.value} value={so.value} className="text-xs font-mono">
                                            {so.label}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </div>
                                )}
                                <p className="text-[10px] text-muted-foreground/40 leading-relaxed mt-0.5">
                                  {opt.description}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}

/* ─── 主入口 ─── */
export default function HomePage() {
  const [entered, setEntered] = useState(false);

  return (
    <>
      <WaveBackground />
      <div className="scan-overlay" />
      {!entered && <LandingPage onEnter={() => setEntered(true)} />}
      {entered && (
        <div className="page-enter">
          <CleanerPage />
        </div>
      )}
    </>
  );
}
