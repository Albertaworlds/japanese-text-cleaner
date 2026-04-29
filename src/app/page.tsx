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
  ArrowUp,
  X,
  PackageOpen,
  FileCode2,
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
      { key: 'collapseSpaces', label: '删除空格', description: '删除文本中所有空格（含全角空格）', type: 'switch' },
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

/* ─── Particle Background (enhanced: denser + stronger interaction) ─── */
function ParticleBackground({ className, density = 1, interactive = true }: {
  className?: string;
  density?: number;
  interactive?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouseRef = useRef({ x: -1000, y: -1000 });
  const frameRef = useRef(0);
  const particlesRef = useRef<Array<{
    x: number; y: number; vx: number; vy: number;
    baseX: number; baseY: number; size: number; alpha: number;
    pulse: number; pulseSpeed: number;
  }>>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let running = true;
    let time = 0;
    const dpr = window.devicePixelRatio || 1;

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initParticles();
    };

    const initParticles = () => {
      const area = w * h;
      const baseCount = Math.min(220, Math.floor(area / 6000));
      const count = Math.floor(baseCount * density);
      particlesRef.current = Array.from({ length: count }, () => {
        const x = Math.random() * w;
        const y = Math.random() * h;
        return {
          x, y,
          vx: (Math.random() - 0.5) * 0.4,
          vy: (Math.random() - 0.5) * 0.4,
          baseX: x,
          baseY: y,
          size: 1 + Math.random() * 2,
          alpha: 0.1 + Math.random() * 0.3,
          pulse: Math.random() * Math.PI * 2,
          pulseSpeed: 0.01 + Math.random() * 0.02,
        };
      });
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouseRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    const handleMouseLeave = () => {
      mouseRef.current = { x: -1000, y: -1000 };
    };

    if (interactive) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseleave', handleMouseLeave);
    }

    const draw = () => {
      if (!running) return;
      time++;
      ctx.clearRect(0, 0, w, h);
      const mx = mouseRef.current.x;
      const my = mouseRef.current.y;
      const particles = particlesRef.current;

      for (const p of particles) {
        p.pulse += p.pulseSpeed;
        const pulseScale = 1 + Math.sin(p.pulse) * 0.3;

        p.x += p.vx + Math.sin(time * 0.002 + p.baseX * 0.01) * 0.15;
        p.y += p.vy + Math.cos(time * 0.002 + p.baseY * 0.01) * 0.15;

        if (interactive) {
          const dx = p.x - mx;
          const dy = p.y - my;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const maxDist = 180;
          if (dist < maxDist && dist > 0) {
            const force = (1 - dist / maxDist) * 3.5;
            p.x += (dx / dist) * force;
            p.y += (dy / dist) * force;
          }
        }

        p.x += (p.baseX - p.x) * 0.005;
        p.y += (p.baseY - p.y) * 0.005;

        if (p.x < -20) p.x = w + 20;
        if (p.x > w + 20) p.x = -20;
        if (p.y < -20) p.y = h + 20;
        if (p.y > h + 20) p.y = -20;

        const currentSize = p.size * pulseScale;
        const currentAlpha = p.alpha * (0.7 + Math.sin(p.pulse) * 0.3);

        const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, currentSize * 3);
        gradient.addColorStop(0, `rgba(90, 106, 170, ${currentAlpha})`);
        gradient.addColorStop(1, `rgba(90, 106, 170, 0)`);
        ctx.beginPath();
        ctx.arc(p.x, p.y, currentSize * 3, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(p.x, p.y, currentSize, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(100, 116, 180, ${currentAlpha + 0.15})`;
        ctx.fill();
      }

      const connectionDist = 130;
      ctx.lineWidth = 0.5;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < connectionDist) {
            const alpha = (1 - dist / connectionDist) * 0.15;
            ctx.strokeStyle = `rgba(100, 116, 180, ${alpha})`;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }

      if (interactive && mx > 0 && my > 0) {
        const mouseGlow = ctx.createRadialGradient(mx, my, 0, mx, my, 200);
        mouseGlow.addColorStop(0, 'rgba(100, 116, 180, 0.06)');
        mouseGlow.addColorStop(1, 'rgba(100, 116, 180, 0)');
        ctx.beginPath();
        ctx.arc(mx, my, 200, 0, Math.PI * 2);
        ctx.fillStyle = mouseGlow;
        ctx.fill();
      }

      frameRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      running = false;
      window.removeEventListener('resize', resizeCanvas);
      if (interactive) {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseleave', handleMouseLeave);
      }
      cancelAnimationFrame(frameRef.current);
    };
  }, [density, interactive]);

  return (
    <canvas
      ref={canvasRef}
      className={`absolute inset-0 w-full h-full pointer-events-none ${className || ''}`}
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
      <ParticleBackground density={1.2} />
      <div className="flex flex-col items-center gap-8 relative z-10 px-6">
        {/* Title */}
        <div className="flex flex-col items-center gap-4 animate-fade-in">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-semibold tracking-tight text-foreground">
            日语文本清洗工具
          </h1>
          <div className="flex flex-col items-center gap-1.5 text-center">
            <p className="text-base sm:text-lg text-muted-foreground">
              一键清洗日语TXT文本
            </p>
            <p className="text-base sm:text-lg text-muted-foreground/70" style={{ fontFamily: '"Noto Serif JP", "Yu Mincho", "Hiragino Mincho ProN", serif' }}>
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
  const batchFileInputRef = useRef<HTMLInputElement>(null);
  const inputTextareaRef = useRef<HTMLTextAreaElement>(null);
  const outputTextareaRef = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);
  const [optionsExpanded, setOptionsExpanded] = useState(true);
  const [dragOver, setDragOver] = useState(false);
  const [activeTab, setActiveTab] = useState('input');
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [inputScrollable, setInputScrollable] = useState(false);
  const [outputScrollable, setOutputScrollable] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [fileSelectorOpen, setFileSelectorOpen] = useState(false);

  // 检测输入 textarea 是否可滚动
  useEffect(() => {
    const el = inputTextareaRef.current;
    if (!el) return;
    const check = () => setInputScrollable(el.scrollTop > 0);
    el.addEventListener('scroll', check);
    check();
    return () => el.removeEventListener('scroll', check);
  }, [cleaner.inputText]);

  // 检测输出 textarea 是否可滚动
  useEffect(() => {
    const el = outputTextareaRef.current;
    if (!el) return;
    const check = () => setOutputScrollable(el.scrollTop > 0);
    el.addEventListener('scroll', check);
    check();
    return () => el.removeEventListener('scroll', check);
  }, [cleaner.outputText]);

  // 点击外部关闭高级选项下拉
  useEffect(() => {
    if (!advancedOpen) return;
    const handler = () => setAdvancedOpen(false);
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, [advancedOpen]);

  // 点击外部关闭文件选择器
  useEffect(() => {
    if (!fileSelectorOpen) return;
    const handler = () => setFileSelectorOpen(false);
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, [fileSelectorOpen]);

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

  // 文件选择逻辑：切换活跃文件时同步 textarea


  const charDiff = cleaner.stats
    ? cleaner.stats.originalLength - cleaner.stats.cleanedLength
    : 0;
  const reductionPercent = cleaner.stats
    ? cleaner.stats.originalLength > 0
      ? ((charDiff / cleaner.stats.originalLength) * 100).toFixed(1)
      : '0.0'
    : null;

  return (
    <div className="relative min-h-screen bg-background">
      <ParticleBackground density={0.4} />
      {/* Header */}
      <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <Eraser className="h-4 w-4 text-primary" />
            </div>
            <h1 className="text-lg font-semibold text-foreground">日语文本清洗工具</h1>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 overflow-x-hidden">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
          {/* 左侧：输入输出区域 */}
          <div className="flex-1 space-y-4 min-w-0">

            {/* 批量导入卡片 */}
            {cleaner.batchImportOpen && (
              <div className="relative rounded-lg border border-dashed border-primary/30 bg-primary/[0.03] overflow-hidden animate-in slide-in-from-top-2 duration-200">
                <div
                  className="relative min-h-[93px] sm:min-h-[113px] flex flex-col items-center justify-center gap-2 p-4 pt-10 cursor-pointer"
                  onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const droppedFiles = Array.from(e.dataTransfer.files);
                    cleaner.addPendingFiles(droppedFiles);
                  }}
                  onClick={() => batchFileInputRef.current?.click()}
                >
                  {/* 右上角按钮组 */}
                  {cleaner.pendingFiles.length > 0 && (
                    <div className="absolute top-2.5 right-3 flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      {/* 高级选项按钮 */}
                      <div className="relative">
                        <button
                          onClick={() => setAdvancedOpen(!advancedOpen)}
                          className="btn-press flex h-7 items-center gap-1 px-3 rounded-full bg-muted/80 text-muted-foreground text-[11px] hover:bg-muted transition-colors whitespace-nowrap"
                          title="编码格式选择"
                        >
                          <Settings2 className="h-3 w-3" />
                          编码格式选择
                        </button>
                        {advancedOpen && (
                          <div className="absolute right-0 top-full mt-1 w-44 rounded-lg border border-border bg-card shadow-lg z-20 py-1">
                            <button
                              onClick={() => {
                                cleaner.setUploadEncoding('shift_jis');
                                setAdvancedOpen(false);
                              }}
                              className="w-full text-left px-3 py-2 text-xs hover:bg-muted transition-colors flex items-center gap-2"
                            >
                              <FileCode2 className="h-3.5 w-3.5 text-muted-foreground" />
                              转为ShiftJIS编码
                              {cleaner.uploadEncoding === 'shift_jis' && <Check className="h-3 w-3 text-primary ml-auto" />}
                            </button>
                            <button
                              onClick={() => {
                                cleaner.setUploadEncoding('utf-8');
                                setAdvancedOpen(false);
                              }}
                              className="w-full text-left px-3 py-2 text-xs hover:bg-muted transition-colors flex items-center gap-2"
                            >
                              <FileCode2 className="h-3.5 w-3.5 text-muted-foreground" />
                              转为UTF-8编码
                              {cleaner.uploadEncoding === 'utf-8' && <Check className="h-3 w-3 text-primary ml-auto" />}
                            </button>
                          </div>
                        )}
                      </div>
                      {/* 一键上传按钮 */}
                      <button
                        onClick={() => {
                          cleaner.confirmBatchUpload();
                        }}
                        disabled={cleaner.isUploading}
                        className="btn-press flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md hover:bg-primary/90 transition-colors"
                        title="确认上传"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                    </div>
                  )}

                  <p className="text-sm text-muted-foreground">拖放TXT文件到此处，或点击选择文件</p>
                  <p className="text-xs text-muted-foreground/50">最多支持20个文件</p>

                  {/* 已添加的文件列表 */}
                  {cleaner.pendingFiles.length > 0 && (
                    <div className="w-full mt-2 space-y-1">
                      {cleaner.pendingFiles.map((f, i) => (
                        <div key={i} className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-md bg-background/60 border border-dashed border-border/60">
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="h-3.5 w-3.5 shrink-0 text-primary/60" />
                            <span className="text-xs text-muted-foreground truncate">{f.name}</span>
                            <span className="text-[10px] text-muted-foreground/40 shrink-0">
                              {(f.size / 1024).toFixed(1)}KB
                            </span>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              cleaner.removePendingFile(i);
                            }}
                            className="shrink-0 h-5 w-5 flex items-center justify-center rounded-full hover:bg-destructive/10 text-muted-foreground/50 hover:text-destructive transition-colors"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <input
                    ref={batchFileInputRef}
                    type="file"
                    accept=".txt,text/plain"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const fileList = e.target.files ? Array.from(e.target.files) : [];
                      cleaner.addPendingFiles(fileList);
                      e.target.value = '';
                    }}
                  />
                </div>

                {/* 上传进度条 */}
                {(cleaner.isUploading || cleaner.uploadProgress > 0) && (
                  <div className="h-[3px] w-full bg-transparent">
                    <div
                      className="h-full bg-foreground/80 transition-all duration-300 ease-out"
                      style={{ width: `${cleaner.uploadProgress}%` }}
                    />
                  </div>
                )}
              </div>
            )}

            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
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
                  {/* 文件选择器（批量模式时显示） */}
                  {cleaner.files.length > 0 && (
                    <div className="relative" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => setFileSelectorOpen(!fileSelectorOpen)}
                        className="btn-press flex h-7 items-center gap-1.5 px-2.5 rounded-md border border-border bg-background text-xs hover:bg-muted transition-colors max-w-[180px]"
                      >
                        <FileText className="h-3 w-3 shrink-0 text-primary/60" />
                        <span className="truncate">{cleaner.files[cleaner.activeFileIndex]?.name ?? '选择文件'}</span>
                        <ChevronDown className="h-3 w-3 shrink-0 ml-auto text-muted-foreground" />
                      </button>
                      {fileSelectorOpen && (
                        <div className="absolute left-0 top-full mt-1 w-52 rounded-lg border border-border bg-card shadow-lg z-30 py-1 max-h-60 overflow-y-auto">
                          {cleaner.files.map((f, i) => (
                            <div
                              key={f.id}
                              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer hover:bg-muted transition-colors group ${
                                i === cleaner.activeFileIndex ? 'bg-muted/50 font-medium' : ''
                              }`}
                              onClick={() => {
                                cleaner.setActiveFileIndex(i);
                                setFileSelectorOpen(false);
                              }}
                            >
                              <FileText className="h-3 w-3 shrink-0 text-muted-foreground" />
                              <span className="truncate flex-1">{f.name}</span>
                              {f.cleaned && <Check className="h-3 w-3 text-primary shrink-0" />}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  cleaner.removeFileEntry(i);
                                  if (cleaner.files.length <= 1) {
                                    setFileSelectorOpen(false);
                                  }
                                }}
                                className="opacity-0 group-hover:opacity-100 shrink-0 p-0.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all"
                                title="删除此文件"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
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
                  <div className="relative group/upload">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => cleaner.setBatchImportOpen(!cleaner.batchImportOpen)}
                      disabled={cleaner.isCleaning}
                      className={`btn-press h-7 text-xs hover:text-foreground ${cleaner.batchImportOpen ? 'text-primary' : 'text-muted-foreground'}`}
                    >
                      <Upload className="mr-1 h-3 w-3" />
                      上传
                    </Button>
                    <div className="absolute left-1/2 -translate-x-1/2 top-full mt-1 px-2 py-1 rounded bg-foreground text-background text-[11px] whitespace-nowrap opacity-0 group-hover/upload:opacity-100 transition-opacity duration-200 pointer-events-none z-10">
                      批量上传TXT文件
                    </div>
                  </div>
                  {/* 隐藏的单文件上传input保留兼容 */}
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
                    ref={inputTextareaRef}
                    value={cleaner.inputText}
                    onChange={(e) => cleaner.setInputText(e.target.value)}
                    placeholder="在此粘贴或输入需要清洗的日语文本..."
                    className="min-h-[373px] sm:min-h-[453px] max-h-[373px] sm:max-h-[453px] resize-none overflow-y-auto border-0 bg-transparent text-sm leading-relaxed focus-visible:ring-0 focus-visible:border-0 placeholder:text-muted-foreground/40"
                  />
                  {dragOver && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg bg-primary/5">
                      <p className="text-sm text-primary">拖放文件到此处</p>
                    </div>
                  )}
                  {/* 回顶部按钮 */}
                  {inputScrollable && (
                    <button
                      onClick={() => inputTextareaRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                      className="btn-press absolute right-3 bottom-3 flex h-8 w-8 items-center justify-center rounded-full bg-card border border-border shadow-sm text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors"
                      title="回到顶部"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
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
                <div className="relative rounded-lg border border-border bg-card">
                  <Textarea
                    ref={outputTextareaRef}
                    value={cleaner.outputText}
                    onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => cleaner.setOutputText(e.target.value)}
                    placeholder="清洗结果将在此处显示，您也可以直接编辑..."
                    className="min-h-[373px] sm:min-h-[453px] max-h-[373px] sm:max-h-[453px] resize-none overflow-y-auto border-0 bg-transparent text-sm leading-relaxed focus-visible:ring-0 placeholder:text-muted-foreground/40"
                  />
                  {/* 回顶部按钮 */}
                  {outputScrollable && (
                    <button
                      onClick={() => outputTextareaRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                      className="btn-press absolute right-3 bottom-3 flex h-8 w-8 items-center justify-center rounded-full bg-card border border-border shadow-sm text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors"
                      title="回到顶部"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                  )}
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
                        导出TXT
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
                    {cleaner.files.length > 1 ? '批量清洗' : '开始清洗'}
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
                {cleaner.files.length > 1 ? '清空全部' : '全部清空'}
              </Button>
              {cleaner.outputText && cleaner.files.length <= 1 && (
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
                    导出为TXT
                  </Button>
                </>
              )}
              {cleaner.files.length > 1 && cleaner.files.some(f => f.cleaned) && (
                <Button
                  variant="outline"
                  size="default"
                  onClick={cleaner.downloadAllAsZip}
                  className="btn-press gap-1.5 text-sm text-muted-foreground hover:text-foreground rounded-lg"
                >
                  <PackageOpen className="h-3.5 w-3.5" />
                  批量导出ZIP
                </Button>
              )}
              {cleaner.files.length > 1 && cleaner.outputText && (
                <Button
                  variant="outline"
                  size="default"
                  onClick={handleCopy}
                  className="btn-press gap-1.5 text-sm text-muted-foreground hover:text-foreground rounded-lg"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? '已复制' : '复制当前'}
                </Button>
              )}
            </div>

            {/* 错误提示 */}
            {cleaner.error && (
              <div className="flex items-center gap-2 p-3 rounded-lg text-sm bg-destructive/10 border border-destructive/20 text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {cleaner.error}
              </div>
            )}

          </div>

          {/* 右侧：选项面板 */}
          <div className="w-full lg:w-[320px] lg:shrink-0 space-y-4 min-w-0 lg:pt-[56px]">
            {/* 清洗模式选择 */}
            <Card className="py-0 gap-0">
              <CardContent className="px-5 pt-4 pb-5">
                <div className="mb-3 flex items-center gap-2 text-base font-semibold text-foreground">
                  <Zap className="h-4.5 w-4.5 text-primary/70" />
                  清洗模式选择
                </div>
                <div className="space-y-2.5">
                  <Button
                    variant="outline"
                    size="sm"
                    className={`btn-press w-full justify-start gap-2 text-sm font-normal rounded-lg h-auto py-2.5 transition-all duration-200 ${activePreset === 'deep' ? 'bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground' : ''}`}
                    onClick={() => {
                      setActivePreset('deep');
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
                    <Sparkles className="h-4 w-4 shrink-0" />
                    <span className="flex flex-col items-start gap-0.5">
                      <span>深度清洗</span>
                      <span className="text-[11px] opacity-50 leading-snug">（格式优化+单句成行，用于专业文本分析）</span>
                    </span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className={`btn-press w-full justify-start gap-2 text-sm font-normal rounded-lg h-auto py-2.5 transition-all duration-200 ${activePreset === 'standard' ? 'bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground' : ''}`}
                    onClick={() => {
                      setActivePreset('standard');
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
                      cleaner.setOption('sentencePerLine', false);
                      cleaner.setOption('normalizeQuotes', true);
                      cleaner.setOption('normalizeBrackets', true);
                      cleaner.setOption('normalizePunctuation', true);
                      cleaner.setOption('removeBracketContent', true);
                      cleaner.setOption('removeSeparatorBlocks', false);
                      cleaner.setOption('removeHtmlTags', true);
                      cleaner.setOption('normalizeLongVowels', true);
                    }}
                  >
                    <Shield className="h-4 w-4 shrink-0" />
                    <span className="flex flex-col items-start gap-0.5">
                      <span>标准清洗</span>
                      <span className="text-[11px] opacity-50 leading-snug">（字符+文段格式过滤，用于通用文本处理）</span>
                    </span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className={`btn-press w-full justify-start gap-2 text-sm font-normal rounded-lg h-auto py-2.5 transition-all duration-200 ${activePreset === 'light' ? 'bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground' : ''}`}
                    onClick={() => {
                      setActivePreset('light');
                      cleaner.setOption('unicodeNormalize', 'NFKC');
                      cleaner.setOption('fullWidthToHalfWidth', true);
                      cleaner.setOption('halfWidthKatakanaToFull', true);
                      cleaner.setOption('collapseSpaces', true);
                      cleaner.setOption('normalizeLineBreaks', true);
                      cleaner.setOption('removeControlChars', true);
                      cleaner.setOption('removeZeroWidthChars', true);
                      cleaner.setOption('trimLines', true);
                      cleaner.setOption('removeExtraBlankLines', false);
                      cleaner.setOption('removeAllBlankLines', false);
                      cleaner.setOption('sentencePerLine', false);
                      cleaner.setOption('normalizeQuotes', true);
                      cleaner.setOption('normalizeBrackets', true);
                      cleaner.setOption('normalizePunctuation', true);
                      cleaner.setOption('removeBracketContent', false);
                      cleaner.setOption('removeSeparatorBlocks', false);
                      cleaner.setOption('removeHtmlTags', true);
                      cleaner.setOption('normalizeLongVowels', true);
                    }}
                  >
                    <Feather className="h-4 w-4 shrink-0" />
                    <span className="flex flex-col items-start gap-0.5">
                      <span>轻量清洗</span>
                      <span className="text-[11px] opacity-50 leading-snug">（字符层级规范化，用于日常文本阅览优化）</span>
                    </span>
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* 清洗选项 */}
            <Card className="py-0 gap-0">
              <CardContent className="px-5 pt-4 pb-4">
                <div
                  className="flex items-center justify-between cursor-pointer select-none"
                  onClick={() => setOptionsExpanded(!optionsExpanded)}
                >
                  <div className="flex items-center gap-2 text-base font-semibold text-foreground">
                    <Settings2 className="h-4.5 w-4.5 text-primary/70" />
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
  }, []);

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
