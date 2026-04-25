"use client";
import { useRef, useState, useCallback, useEffect } from "react";
import { useJapaneseCleaner } from "@/hooks/use-japanese-cleaner";
import type { CleanOptions } from "@/lib/japanese-cleaner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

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
} from "lucide-react";

interface OptionDef {
    key: keyof CleanOptions;
    label: string;
    description: string;
    type: "switch" | "select";
    selectOptions?: {
        value: string;
        label: string;
    }[];
}

const OPTION_GROUPS: {
    title: string;
    options: OptionDef[];
}[] = [{
    title: "字符规范化",

    options: [{
        key: "unicodeNormalize",
        label: "Unicode 正规化",
        description: "统一 Unicode 编码形式，NFKC 最常用",
        type: "select",

        selectOptions: [{
            value: "NFKC",
            label: "NFKC（推荐）"
        }, {
            value: "NFC",
            label: "NFC（标准合成）"
        }, {
            value: "NFD",
            label: "NFD（标准分解）"
        }, {
            value: "NFKD",
            label: "NFKD（兼容分解）"
        }, {
            value: "none",
            label: "不执行"
        }]
    }, {
        key: "fullWidthToHalfWidth",
        label: "全角→半角（英数字）",
        description: "将全角英数字转换为半角",
        type: "switch"
    }, {
        key: "halfWidthKatakanaToFull",
        label: "半角片假名→全角",
        description: "将半角片假名（ｶﾀｶﾅ）转换为全角",
        type: "switch"
    }, {
        key: "normalizeLongVowels",
        label: "统一长音符号",
        description: "将各种长音符号统一为「ー」",
        type: "switch"
    }]
}, {
    title: "空白与换行",

    options: [{
        key: "normalizeLineBreaks",
        label: "规范化换行",
        description: "将 CRLF/CR 统一为 LF",
        type: "switch"
    }, {
        key: "trimLines",
        label: "去除行首尾空白",
        description: "移除每行开头和末尾的空白字符",
        type: "switch"
    }, {
        key: "collapseSpaces",
        label: "合并连续空格",
        description: "将多个连续空格合并为一个",
        type: "switch"
    }, {
        key: "removeExtraBlankLines",
        label: "移除多余空行",
        description: "连续空行仅保留一个",
        type: "switch"
    }, {
        key: "removeAllBlankLines",
        label: "移除所有空行",
        description: "删除文本中的所有空行",
        type: "switch"
    }, {
        key: "sentencePerLine",
        label: "单句成行",
        description: "句末标点后换行，每句顶格",
        type: "switch"
    }]
}, {
    title: "标点与符号",

    options: [{
        key: "normalizeQuotes",
        label: "规范化引号",
        description: "统一为日文引号「」",
        type: "switch"
    }, {
        key: "normalizeBrackets",
        label: "规范化括号",
        description: "统一为全角形式",
        type: "switch"
    }, {
        key: "normalizePunctuation",
        label: "规范化标点",
        description: "统一为日文规范形式",
        type: "switch"
    }, {
        key: "removeBracketContent",
        label: "删除非日文括号内容",
        description: "删除【】、《》、[]、{}等括号及内容",
        type: "switch"
    }, {
        key: "removeSeparatorBlocks",
        label: "删除分隔线块",
        description: "删除由横线围起来的备注块",
        type: "switch"
    }]
}, {
    title: "高级清理",

    options: [{
        key: "removeControlChars",
        label: "移除控制字符",
        description: "移除不可见的控制字符",
        type: "switch"
    }, {
        key: "removeZeroWidthChars",
        label: "移除零宽字符",
        description: "移除零宽空格等不可见字符",
        type: "switch"
    }, {
        key: "removeHtmlTags",
        label: "移除 HTML 标签",
        description: "去除 HTML/XML 标签",
        type: "switch"
    }]
}];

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

function useScrollReveal() {
    useEffect(() => {
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("is-visible");
                }
            });
        }, {
            threshold: 0.08,
            rootMargin: "0px 0px -40px 0px"
        });

        const items = document.querySelectorAll(".reveal-item");
        items.forEach(el => observer.observe(el));
        return () => observer.disconnect();
    }, []);
}

function LandingPage(
    {
        onEnter
    }: {
        onEnter: () => void;
    }
) {
    const [leaving, setLeaving] = useState(false);

    const handleEnter = useCallback(() => {
        setLeaving(true);
        setTimeout(onEnter, 500);
    }, [onEnter]);

    return (
        <div
            className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-background transition-opacity duration-500 ${leaving ? "opacity-0 pointer-events-none" : "opacity-100"}`}>
            <div className="flex flex-col items-center gap-8">
                <div className="flex flex-col items-center gap-4 animate-fade-in">
                    <div
                        className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 ring-1 ring-primary/20">
                        <FileText className="h-8 w-8 text-primary" />
                    </div>
                    <h1
                        className="text-3xl font-semibold tracking-tight sm:text-4xl"
                        style={{
                            fontFamily: "\"Noto Serif SC\", serif"
                        }}>日语文本清洗工具
                                  </h1>
                    <p
                        className="max-w-sm text-center text-sm text-muted-foreground leading-relaxed">自动清洗原始日语 TXT 文本<br data-inspector-line="169" data-inspector-column="12" data-inspector-relative-path="src/app/page.tsx">全角半角转换 / Unicode 正规化 / 标点规范化<br />全角半角转换 / Unicode 正规化 / 标点规范化
                                  </p>
                </div>
                <Button
                    size="lg"
                    onClick={handleEnter}
                    className="btn-press mt-4 gap-2 px-8 animate-slide-up rounded-full text-sm font-medium">开启
                              <ArrowRight className="h-4 w-4" />
                </Button>
            </div>
        </div>
    );
}

function CleanerPage() {
    const cleaner = useJapaneseCleaner();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [copied, setCopied] = useState(false);
    const [optionsExpanded, setOptionsExpanded] = useState(true);
    const [dragOver, setDragOver] = useState(false);
    const [activeTab, setActiveTab] = useState("input");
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
        setActiveTab("output");
    }, [cleaner]);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files[0];

        if (file)
            cleaner.handleFileUpload(file);
    }, [cleaner]);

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

    const charDiff = cleaner.stats ? cleaner.stats.originalLength - cleaner.stats.cleanedLength : 0;
    const reductionPercent = cleaner.stats ? cleaner.stats.originalLength > 0 ? (charDiff / cleaner.stats.originalLength * 100).toFixed(1) : "0.0" : null;

    return (
        <div className="min-h-screen bg-background">
            {}
            <header
                className="sticky top-0 z-30 border-b border-border/50 bg-background/80 backdrop-blur-xl">
                <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
                    <div className="flex items-center gap-3">
                        <div
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                            <FileText className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                            <h1 className="text-base font-semibold tracking-tight">日语文本清洗工具</h1>
                        </div>
                    </div>
                </div>
            </header>
            <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
                <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
                    {}
                    <div className="space-y-4 min-w-0">
                        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                            <div className="flex items-center justify-between gap-2">
                                <TabsList className="bg-muted/50">
                                    <TabsTrigger value="input" className="text-xs sm:text-sm">输入
                                                            {cleaner.inputText && <Badge variant="outline" className="ml-1.5 text-[10px] px-1.5 py-0">
                                            {cleaner.inputText.length.toLocaleString()}
                                        </Badge>}
                                    </TabsTrigger>
                                    <TabsTrigger value="output" className="text-xs sm:text-sm">输出
                                                            {cleaner.outputText && <Badge variant="outline" className="ml-1.5 text-[10px] px-1.5 py-0">
                                            {cleaner.outputText.length.toLocaleString()}
                                        </Badge>}
                                    </TabsTrigger>
                                </TabsList>
                                <div className="flex items-center gap-2">
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={loadSample}
                                        disabled={cleaner.isCleaning}
                                        className="btn-press h-8 text-xs">载入示例
                                                          </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={cleaner.isCleaning}
                                        className="btn-press h-8 text-xs">
                                        <Upload className="mr-1 h-3.5 w-3.5" />上传
                                                          </Button>
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept=".txt,text/plain"
                                        className="hidden"
                                        onChange={e => {
                                            const file = e.target.files?.[0];

                                            if (file)
                                                cleaner.handleFileUpload(file);

                                            e.target.value = "";
                                        }} />
                                </div>
                            </div>
                            <TabsContent value="input" className="mt-3">
                                <div
                                    className={`relative rounded-lg border transition-colors ${dragOver ? "border-primary bg-primary/5" : "border-border"}`}
                                    onDrop={handleDrop}
                                    onDragOver={handleDragOver}
                                    onDragLeave={handleDragLeave}>
                                    <Textarea
                                        value={cleaner.inputText}
                                        onChange={e => cleaner.setInputText(e.target.value)}
                                        placeholder="在此粘贴或输入日语文本，也可以拖放 TXT 文件..."
                                        className="min-h-[300px] resize-y border-0 bg-transparent text-sm leading-relaxed focus-visible:ring-0 focus-visible:border-0 placeholder:text-muted-foreground/50" />
                                    {dragOver && <div
                                        className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg bg-primary/10">
                                        <p className="text-sm font-medium text-primary">松开鼠标上传文件</p>
                                    </div>}
                                </div>
                                {cleaner.inputText && <div className="mt-1.5 flex items-center justify-between">
                                    <p className="text-[11px] text-muted-foreground">
                                        {cleaner.inputText.length.toLocaleString()}字 / {cleaner.inputText.split("\n").length.toLocaleString()}行
                                                            </p>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => cleaner.setInputText("")}
                                        className="btn-press h-6 text-[11px] text-muted-foreground hover:text-foreground">
                                        <Trash2 className="mr-1 h-3 w-3" />清空
                                                            </Button>
                                </div>}
                            </TabsContent>
                            <TabsContent value="output" className="mt-3">
                                <div className="relative">
                                    <Textarea
                                        value={cleaner.outputText}
                                        readOnly
                                        placeholder="清洗结果将在此显示..."
                                        className="min-h-[300px] resize-y border border-border bg-muted/20 text-sm leading-relaxed focus-visible:ring-0 placeholder:text-muted-foreground/50" />
                                </div>
                                {cleaner.outputText && <div className="mt-1.5 flex items-center justify-between">
                                    <p className="text-[11px] text-muted-foreground">
                                        {cleaner.outputText.length.toLocaleString()}字 / {cleaner.outputText.split("\n").length.toLocaleString()}行
                                                            </p>
                                    <div className="flex gap-1">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={handleCopy}
                                            className="btn-press h-6 text-[11px]">
                                            {copied ? <Check className="mr-1 h-3 w-3 text-green-500" /> : <Copy className="mr-1 h-3 w-3" />}
                                            {copied ? "已复制" : "复制"}
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={cleaner.downloadResult}
                                            className="btn-press h-6 text-[11px]">
                                            <Download className="mr-1 h-3 w-3" />下载
                                                                  </Button>
                                    </div>
                                </div>}
                            </TabsContent>
                        </Tabs>
                        {}
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                onClick={handleClean}
                                disabled={cleaner.isCleaning || !cleaner.inputText.trim()}
                                size="default"
                                className="btn-press gap-2 rounded-full px-6">
                                {cleaner.isCleaning ? <>
                                    <span
                                        className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />清洗中...
                                                      </> : <>
                                    <Sparkles className="h-4 w-4" />开始清洗
                                                      </>}
                            </Button>
                            <Button
                                variant="ghost"
                                size="default"
                                onClick={cleaner.clearAll}
                                disabled={cleaner.isCleaning}
                                className="btn-press gap-1.5 text-muted-foreground hover:text-foreground">
                                <Trash2 className="h-4 w-4" />清空
                                              </Button>
                            {cleaner.outputText && <>
                                <Button
                                    variant="ghost"
                                    size="default"
                                    onClick={handleCopy}
                                    className="btn-press gap-1.5 text-muted-foreground hover:text-foreground">
                                    {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                                    {copied ? "已复制" : "复制"}
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="default"
                                    onClick={cleaner.downloadResult}
                                    className="btn-press gap-1.5 text-muted-foreground hover:text-foreground">
                                    <Download className="h-4 w-4" />下载
                                                      </Button>
                            </>}
                        </div>
                        {}
                        {cleaner.error && <div
                            className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            {cleaner.error}
                        </div>}
                        {}
                        {cleaner.stats && <Card className="reveal-item border-border/50 bg-card/50">
                            <CardContent className="p-4">
                                <div className="mb-3 flex items-center gap-2 text-sm font-medium">
                                    <ArrowRightLeft className="h-4 w-4 text-muted-foreground" />清洗统计
                                                      </div>
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                    <div className="space-y-0.5">
                                        <p className="text-[11px] text-muted-foreground">原始</p>
                                        <p className="text-lg font-semibold tabular-nums">{cleaner.stats.originalLength.toLocaleString()}</p>
                                    </div>
                                    <div className="space-y-0.5">
                                        <p className="text-[11px] text-muted-foreground">清洗后</p>
                                        <p className="text-lg font-semibold tabular-nums">{cleaner.stats.cleanedLength.toLocaleString()}</p>
                                    </div>
                                    <div className="space-y-0.5">
                                        <p className="text-[11px] text-muted-foreground">移除</p>
                                        <p className="text-lg font-semibold tabular-nums text-destructive">-{charDiff.toLocaleString()}</p>
                                    </div>
                                    <div className="space-y-0.5">
                                        <p className="text-[11px] text-muted-foreground">压缩率</p>
                                        <p className="text-lg font-semibold tabular-nums text-primary">{reductionPercent}%</p>
                                    </div>
                                </div>
                                {cleaner.stats.appliedRules.length > 0 && <div className="mt-3">
                                    <div className="flex flex-wrap gap-1">
                                        {cleaner.stats.appliedRules.map(
                                            rule => <Badge key={rule} variant="secondary" className="text-[10px] font-normal">
                                                {rule}
                                            </Badge>
                                        )}
                                    </div>
                                </div>}
                            </CardContent>
                        </Card>}
                    </div>
                    {}
                    <div className="space-y-4 min-w-0">
                        {}
                        <Card className="reveal-item border-border/50 bg-card/50">
                            <CardContent className="p-4">
                                <div className="mb-3 flex items-center gap-2 text-sm font-medium">
                                    <Zap className="h-4 w-4 text-muted-foreground" />快速预设
                                                    </div>
                                <div className="space-y-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="btn-press w-full justify-start gap-2 text-xs font-normal"
                                        onClick={() => {
                                            cleaner.setOption("unicodeNormalize", "NFKC");
                                            cleaner.setOption("fullWidthToHalfWidth", true);
                                            cleaner.setOption("halfWidthKatakanaToFull", true);
                                            cleaner.setOption("collapseSpaces", false);
                                            cleaner.setOption("normalizeLineBreaks", true);
                                            cleaner.setOption("removeControlChars", true);
                                            cleaner.setOption("removeZeroWidthChars", true);
                                            cleaner.setOption("trimLines", true);
                                            cleaner.setOption("removeExtraBlankLines", true);
                                            cleaner.setOption("removeAllBlankLines", false);
                                            cleaner.setOption("sentencePerLine", false);
                                            cleaner.setOption("normalizeQuotes", true);
                                            cleaner.setOption("normalizeBrackets", true);
                                            cleaner.setOption("normalizePunctuation", true);
                                            cleaner.setOption("removeBracketContent", false);
                                            cleaner.setOption("removeSeparatorBlocks", false);
                                            cleaner.setOption("removeHtmlTags", false);
                                            cleaner.setOption("normalizeLongVowels", false);
                                        }}>
                                        <Shield className="h-3.5 w-3.5 text-muted-foreground" />标准清洗（推荐）
                                                          </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="btn-press w-full justify-start gap-2 text-xs font-normal"
                                        onClick={() => {
                                            cleaner.setOption("unicodeNormalize", "NFKC");
                                            cleaner.setOption("fullWidthToHalfWidth", true);
                                            cleaner.setOption("halfWidthKatakanaToFull", true);
                                            cleaner.setOption("collapseSpaces", false);
                                            cleaner.setOption("normalizeLineBreaks", true);
                                            cleaner.setOption("removeControlChars", true);
                                            cleaner.setOption("removeZeroWidthChars", true);
                                            cleaner.setOption("trimLines", true);
                                            cleaner.setOption("removeExtraBlankLines", false);
                                            cleaner.setOption("removeAllBlankLines", true);
                                            cleaner.setOption("sentencePerLine", true);
                                            cleaner.setOption("normalizeQuotes", true);
                                            cleaner.setOption("normalizeBrackets", true);
                                            cleaner.setOption("normalizePunctuation", true);
                                            cleaner.setOption("removeBracketContent", true);
                                            cleaner.setOption("removeSeparatorBlocks", true);
                                            cleaner.setOption("removeHtmlTags", true);
                                            cleaner.setOption("normalizeLongVowels", true);
                                        }}>
                                        <Sparkles className="h-3.5 w-3.5 text-muted-foreground" />深度清洗（全部开启）
                                                          </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="btn-press w-full justify-start gap-2 text-xs font-normal"
                                        onClick={() => {
                                            cleaner.setOption("unicodeNormalize", "none");
                                            cleaner.setOption("fullWidthToHalfWidth", false);
                                            cleaner.setOption("halfWidthKatakanaToFull", false);
                                            cleaner.setOption("collapseSpaces", true);
                                            cleaner.setOption("normalizeLineBreaks", true);
                                            cleaner.setOption("removeControlChars", true);
                                            cleaner.setOption("removeZeroWidthChars", true);
                                            cleaner.setOption("trimLines", true);
                                            cleaner.setOption("removeExtraBlankLines", true);
                                            cleaner.setOption("removeAllBlankLines", false);
                                            cleaner.setOption("sentencePerLine", false);
                                            cleaner.setOption("normalizeQuotes", false);
                                            cleaner.setOption("normalizeBrackets", false);
                                            cleaner.setOption("normalizePunctuation", false);
                                            cleaner.setOption("removeBracketContent", false);
                                            cleaner.setOption("removeSeparatorBlocks", false);
                                            cleaner.setOption("removeHtmlTags", false);
                                            cleaner.setOption("normalizeLongVowels", false);
                                        }}>
                                        <Feather className="h-3.5 w-3.5 text-muted-foreground" />轻量清洗（仅空白）
                                                          </Button>
                                </div>
                            </CardContent>
                        </Card>
                        {}
                        <Card className="reveal-item border-border/50 bg-card/50">
                            <CardContent className="p-4">
                                <div
                                    className="flex items-center justify-between cursor-pointer select-none"
                                    onClick={() => setOptionsExpanded(!optionsExpanded)}>
                                    <div className="flex items-center gap-2 text-sm font-medium">
                                        <Settings2 className="h-4 w-4 text-muted-foreground" />清洗选项
                                                          </div>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={e => {
                                                e.stopPropagation();
                                                cleaner.resetOptions();
                                            }}
                                            className="btn-press h-6 text-[11px] text-muted-foreground hover:text-foreground">
                                            <RotateCcw className="mr-1 h-3 w-3" />重置
                                                                </Button>
                                        {optionsExpanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                                    </div>
                                </div>
                                {optionsExpanded && <div className="mt-4 space-y-5">
                                    {OPTION_GROUPS.map((group, gi) => <div key={group.title}>
                                        {gi > 0 && <Separator className="mb-4 bg-border/50" />}
                                        <h3
                                            className="mb-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                                            {group.title}
                                        </h3>
                                        <div className="space-y-3">
                                            {group.options.map(opt => <div key={opt.key} className="space-y-1">
                                                {opt.type === "switch" ? <div className="flex items-center justify-between">
                                                    <Label
                                                        htmlFor={opt.key}
                                                        className="cursor-pointer text-sm font-normal leading-tight">
                                                        {opt.label}
                                                    </Label>
                                                    <Switch
                                                        id={opt.key}
                                                        checked={cleaner.options[opt.key] as boolean}
                                                        onCheckedChange={checked => cleaner.setOption(opt.key, checked as CleanOptions[typeof opt.key])} />
                                                </div> : <div className="space-y-1">
                                                    <Label className="text-sm font-normal">{opt.label}</Label>
                                                    <Select
                                                        value={cleaner.options[opt.key] as string}
                                                        onValueChange={val => cleaner.setOption(opt.key, val as CleanOptions[typeof opt.key])}>
                                                        <SelectTrigger className="h-8 text-xs">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {opt.selectOptions?.map(so => <SelectItem key={so.value} value={so.value} className="text-xs">
                                                                {so.label}
                                                            </SelectItem>)}
                                                        </SelectContent>
                                                    </Select>
                                                </div>}
                                                <p className="text-[11px] text-muted-foreground/70 leading-relaxed">
                                                    {opt.description}
                                                </p>
                                            </div>)}
                                        </div>
                                    </div>)}
                                </div>}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </main>
        </div>
    );
}

export default function HomePage() {
    const [entered, setEntered] = useState(false);

    return (
        <>
            {!entered && <LandingPage onEnter={() => setEntered(true)} />}
            {entered && <div className="page-enter">
                <CleanerPage />
            </div>}
        </>
    );
}