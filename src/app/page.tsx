'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import { useJapaneseCleaner } from '@/hooks/use-japanese-cleaner';
import type { CleanOptions } from '@/lib/japanese-cleaner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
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
  Eraser,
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

/* ─── Particle Background (Landing Page Only) ─── */
function ParticleBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouseRef = useRef({ x: -1000, y: -1000 });
  const frameRef = useRef(0);
  const particlesRef = useRef<Array<{
    x: number; y: number; vx: number; vy: number;
    baseX: number; baseY: number; size: number; alpha: number;
  }>>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let running = true;

    const resize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
      initParticles();
    };

    const initParticles = () => {
      const count = Math.min(80, Math.floor((w * h) / 15000));
      particlesRef.current = Array.from({ length: count }, () => {
        const x = Math.random() * w;
        const y = Math.random() * h;
        return {
          x, y,
          vx: (Math.random() - 0.5) * 0.3,
          vy: (Math.random() - 0.5) * 0.3,
          baseX: x,
          baseY: y,
          size: 1.5 + Math.random() * 1.5,
          alpha: 0.15 + Math.random() * 0.25,
        };
      });
    };

    resize();
    window.addEventListener('resize', resize);

    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current = { x: e.clientX, y: e.clientY };
    };
    const handleMouseLeave = () => {
      mouseRef.current = { x: -1000, y: -1000 };
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseleave', handleMouseLeave);

    const draw = () => {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      const mx = mouseRef.current.x;
      const my = mouseRef.current.y;
      const particles = particlesRef.current;

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;

        const dx = p.x - mx;
        const dy = p.y - my;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const maxDist = 150;
        if (dist < maxDist && dist > 0) {
          const force = (1 - dist / maxDist) * 2;
          p.x += (dx / dist) * force;
          p.y += (dy / dist) * force;
        }

        p.x += (p.baseX - p.x) * 0.01;
        p.y += (p.baseY - p.y) * 0.01;

        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10;
        if (p.y > h + 10) p.y = -10;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(100, 116, 180, ${p.alpha})`;
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(100, 116, 180, 0.06)';
      ctx.lineWidth = 0.5;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 120) {
            ctx.globalAlpha = (1 - dist / 120) * 0.4;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;

      frameRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      running = false;
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseleave', handleMouseLeave);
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
  const observedRef = useRef(false);

  useEffect(() => {
    if (observedRef.current) return;
    observedRef.current = true;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
    );

    const scan = () => {
      const items = document.querySelectorAll('.reveal-item:not(.is-visible)');
      items.forEach((el) => observer.observe(el));
    };

    scan();
    const intervalId = setInterval(scan, 500);

    return () => {
      clearInterval(intervalId);
      observer.disconnect();
    };
  }, []);
}

/* ─── Landing Page ─── */
function LandingPage({ onEnter }: { onEnter: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleEnter = useCallback(() => {
    setLeaving(true);
    timerRef.current = setTimeout(onEnter, 500);
  }, [onEnter]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center transition-all duration-500 ${
        leaving ? 'opacity-0 scale-105' : 'opacity-100 scale-100'
      }`}
      style={{ background: 'oklch(0.97 0.005 255)' }}
    >
      <ParticleBackground />
      <div className="flex flex-col items-center gap-8 relative z-10 px-6">
        {/* Title */}
        <div className="flex flex-col items-center gap-4 animate-fade-in">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-semibold tracking-tight text-foreground">
            日语文本清洗工具
          </h1>
          <div className="flex flex-col items-center gap-1.5">
            <p className="text-base sm:text-lg text-muted-foreground">
              一键清洗你的文本
            </p>
            <p className="text-sm text-muted-foreground/50 font-mono tracking-wide">
              ワンタップで日本語テキストをクリーニング
            </p>
          </div>
        </div>

        {/* Enter Button */}
        <Button
          size="lg"
          onClick={handleEnter}
          className="btn-press mt-4 gap-2 px-8 py-5 text-base font-medium animate-slide-up rounded-xl"
        >
          开始使用
          <ArrowRight className="h-4 w-4" />
        </Button>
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
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <Eraser className="h-4 w-4 text-primary" />
            </div>
            <h1 className="text-sm font-medium text-foreground">日语文本清洗工具</h1>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
          {/* 左侧：输入输出区域 */}
          <div className="space-y-4 min-w-0">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <div className="flex items-center justify-between gap-2">
                <TabsList>
                  <TabsTrigger value="input" className="text-sm">
                    输入
                    {cleaner.inputText && (
                      <Badge variant="secondary" className="ml-1.5 text-xs px-1.5 py-0">
                        {cleaner.inputText.length.toLocaleString()}
                      </Badge>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="output" className="text-sm">
                    输出
                    {cleaner.outputText && (
                      <Badge variant="secondary" className="ml-1.5 text-xs px-1.5 py-0">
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
                    className="btn-press h-7 text-xs text-muted-foreground hover:text-foreground"
                  >
                    示例
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={cleaner.isCleaning}
                    className="btn-press h-7 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <Upload className="mr-1 h-3 w-3" />
                    上传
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
                  className={`relative rounded-lg border transition-colors ${
                    dragOver ? 'border-primary bg-primary/5' : 'border-border bg-card'
                  }`}
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                >
                  <Textarea
                    value={cleaner.inputText}
                    onChange={(e) => cleaner.setInputText(e.target.value)}
                    placeholder="在此粘贴或输入需要清洗的日语文本..."
                    className="min-h-[280px] sm:min-h-[340px] resize-y border-0 bg-transparent text-sm leading-relaxed focus-visible:ring-0 focus-visible:border-0 placeholder:text-muted-foreground/40"
                  />
                  {dragOver && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg bg-primary/5">
                      <p className="text-sm text-primary">拖放文件到此处</p>
                    </div>
                  )}
                </div>
                {cleaner.inputText && (
                  <div className="mt-1.5 flex items-center justify-between">
                    <p className="text-xs text-muted-foreground/60">
                      {cleaner.inputText.length.toLocaleString()} 字符 / {cleaner.inputText.split('\n').length.toLocaleString()} 行
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => cleaner.setInputText('')}
                      className="btn-press h-6 text-xs text-muted-foreground/60 hover:text-foreground"
                    >
                      <Trash2 className="mr-1 h-3 w-3" />
                      清空
                    </Button>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="output" className="mt-3">
                <div className="rounded-lg border border-border bg-card">
                  <Textarea
                    value={cleaner.outputText}
                    readOnly
                    placeholder="清洗结果将在此处显示..."
                    className="min-h-[280px] sm:min-h-[340px] resize-y border-0 bg-transparent text-sm leading-relaxed focus-visible:ring-0 placeholder:text-muted-foreground/40"
                  />
                </div>
                {cleaner.outputText && (
                  <div className="mt-1.5 flex items-center justify-between">
                    <p className="text-xs text-muted-foreground/60">
                      {cleaner.outputText.length.toLocaleString()} 字符 / {cleaner.outputText.split('\n').length.toLocaleString()} 行
                    </p>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleCopy}
                        className="btn-press h-6 text-xs text-muted-foreground/60 hover:text-foreground"
                      >
                        {copied ? <Check className="mr-1 h-3 w-3 text-primary" /> : <Copy className="mr-1 h-3 w-3" />}
                        {copied ? '已复制' : '复制'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={cleaner.downloadResult}
                        className="btn-press h-6 text-xs text-muted-foreground/60 hover:text-foreground"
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
            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={handleClean}
                disabled={cleaner.isCleaning || !cleaner.inputText.trim()}
                size="default"
                className="btn-press gap-2 px-6 text-sm font-medium rounded-lg"
              >
                {cleaner.isCleaning ? (
                  <>
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    处理中...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    开始清洗
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                size="default"
                onClick={cleaner.clearAll}
                disabled={cleaner.isCleaning}
                className="btn-press gap-1.5 text-sm text-muted-foreground hover:text-foreground rounded-lg"
              >
                <Trash2 className="h-3.5 w-3.5" />
                全部清空
              </Button>
              {cleaner.outputText && (
                <>
                  <Button
                    variant="outline"
                    size="default"
                    onClick={handleCopy}
                    className="btn-press gap-1.5 text-sm text-muted-foreground hover:text-foreground rounded-lg"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? '已复制' : '复制结果'}
                  </Button>
                  <Button
                    variant="outline"
                    size="default"
                    onClick={cleaner.downloadResult}
                    className="btn-press gap-1.5 text-sm text-muted-foreground hover:text-foreground rounded-lg"
                  >
                    <Download className="h-3.5 w-3.5" />
                    下载文件
                  </Button>
                </>
              )}
            </div>

            {/* 错误提示 */}
            {cleaner.error && (
              <div className="flex items-center gap-2 p-3 rounded-lg text-sm bg-destructive/10 border border-destructive/20 text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {cleaner.error}
              </div>
            )}

            {/* 统计信息 */}
            {cleaner.stats && (
              <Card className="reveal-item">
                <CardContent className="p-4">
                  <div className="mb-3 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <ArrowRightLeft className="h-3.5 w-3.5 text-primary/70" />
                    清洗统计
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">原始字符</p>
                      <p className="text-lg font-semibold tabular-nums text-foreground">{cleaner.stats.originalLength.toLocaleString()}</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">清洗后</p>
                      <p className="text-lg font-semibold tabular-nums text-primary">{cleaner.stats.cleanedLength.toLocaleString()}</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">移除字符</p>
                      <p className="text-lg font-semibold tabular-nums text-destructive">-{charDiff.toLocaleString()}</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground">压缩率</p>
                      <p className="text-lg font-semibold tabular-nums text-foreground">{reductionPercent}%</p>
                    </div>
                  </div>
                  {cleaner.stats.appliedRules.length > 0 && (
                    <div className="mt-3">
                      <div className="flex flex-wrap gap-1">
                        {cleaner.stats.appliedRules.map((rule) => (
                          <Badge
                            key={rule}
                            variant="secondary"
                            className="text-xs font-normal"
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
            <Card className="reveal-item">
              <CardContent className="p-4">
                <div className="mb-3 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <Zap className="h-3.5 w-3.5 text-primary/70" />
                  快速预设
                </div>
                <div className="space-y-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="btn-press w-full justify-start gap-2 text-sm font-normal rounded-lg"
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
                    <Shield className="h-3.5 w-3.5 text-primary/60" />
                    标准清洗
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="btn-press w-full justify-start gap-2 text-sm font-normal rounded-lg"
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
                    <Sparkles className="h-3.5 w-3.5 text-primary/60" />
                    深度清洗
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="btn-press w-full justify-start gap-2 text-sm font-normal rounded-lg"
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
                    <Feather className="h-3.5 w-3.5 text-primary/60" />
                    轻量清洗
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* 清洗选项 */}
            <Card className="reveal-item">
              <CardContent className="p-4">
                <div
                  className="flex items-center justify-between cursor-pointer select-none"
                  onClick={() => setOptionsExpanded(!optionsExpanded)}
                >
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <Settings2 className="h-3.5 w-3.5 text-primary/70" />
                    清洗选项
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        cleaner.resetOptions();
                      }}
                      className="btn-press h-6 text-xs text-muted-foreground/60 hover:text-foreground"
                    >
                      <RotateCcw className="mr-1 h-3 w-3" />
                      重置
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
                            <div className="mb-3 h-px bg-border" />
                          )}
                          <h3 className="mb-2 text-xs font-medium text-muted-foreground">
                            {group.title}
                          </h3>
                          <div className="space-y-2.5">
                            {group.options.map((opt) => (
                              <div key={opt.key}>
                                {opt.type === 'switch' ? (
                                  <div className="flex items-center justify-between gap-2">
                                    <Label
                                      htmlFor={opt.key}
                                      className="cursor-pointer text-sm font-normal leading-tight"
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
                                    <Label className="text-sm font-normal">{opt.label}</Label>
                                    <Select
                                      value={cleaner.options[opt.key] as string}
                                      onValueChange={(val) =>
                                        cleaner.setOption(opt.key, val as CleanOptions[typeof opt.key])
                                      }
                                    >
                                      <SelectTrigger className="h-8 text-sm">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {opt.selectOptions?.map((so) => (
                                          <SelectItem key={so.value} value={so.value} className="text-sm">
                                            {so.label}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </div>
                                )}
                                <p className="text-xs text-muted-foreground/50 leading-relaxed mt-0.5">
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
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (sessionStorage.getItem('jp-cleaner-entered') === '1') {
      setEntered(true);
    }
  }, []);

  useEffect(() => {
    if (entered) {
      sessionStorage.setItem('jp-cleaner-entered', '1');
    }
  }, [entered]);

  if (!mounted) return null;

  return (
    <>
      {!entered && <LandingPage onEnter={() => setEntered(true)} />}
      {entered && (
        <div className="page-enter">
          <CleanerPage />
        </div>
      )}
    </>
  );
}
