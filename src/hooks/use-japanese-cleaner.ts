'use client';

import { useState, useCallback, useRef } from 'react';
import JSZip from 'jszip';
import type { CleanOptions } from '@/lib/japanese-cleaner';
import { DEFAULT_OPTIONS } from '@/lib/japanese-cleaner';

export interface CleanStats {
  originalLength: number;
  cleanedLength: number;
  removedChars: number;
  appliedRules: string[];
}

export interface FileEntry {
  id: string;
  name: string;
  originalText: string;
  cleanedText: string;
  stats: CleanStats | null;
  cleaned: boolean;
}

export type UploadEncoding = 'utf-8' | 'shift_jis';

interface UseJapaneseCleanerReturn {
  inputText: string;
  setInputText: (text: string) => void;
  outputText: string;
  setOutputText: (text: string) => void;
  options: CleanOptions;
  setOption: <K extends keyof CleanOptions>(key: K, value: CleanOptions[K]) => void;
  resetOptions: () => void;
  isCleaning: boolean;
  stats: CleanStats | null;
  error: string | null;
  clean: () => Promise<void>;
  handleFileUpload: (file: File) => Promise<void>;
  copyToClipboard: () => Promise<boolean>;
  downloadResult: () => void;
  clearAll: () => void;
  // 多文件批量
  files: FileEntry[];
  activeFileIndex: number;
  setActiveFileIndex: (index: number) => void;
  batchImportOpen: boolean;
  setBatchImportOpen: (open: boolean) => void;
  pendingFiles: File[];
  addPendingFiles: (files: File[]) => void;
  removePendingFile: (index: number) => void;
  confirmBatchUpload: () => Promise<void>;
  clearBatchFiles: () => void;
  cleanAllFiles: () => Promise<void>;
  downloadAllAsZip: () => Promise<void>;
  removeFileEntry: (index: number) => void;
  // 编码与进度
  uploadEncoding: UploadEncoding;
  setUploadEncoding: (enc: UploadEncoding) => void;
  uploadProgress: number;
  isUploading: boolean;
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ─── 编码自动检测 ───

function detectEncoding(buffer: ArrayBuffer): 'utf-8' | 'shift_jis' {
  const bytes = new Uint8Array(buffer);

  // 1. UTF-8 BOM
  if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
    return 'utf-8';
  }

  // 2. 尝试严格 UTF-8 解码
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    decoder.decode(buffer);
    // 严格模式成功 = 有效 UTF-8
    return 'utf-8';
  } catch {
    // 不是有效 UTF-8，尝试 ShiftJIS
  }

  // 3. 尝试 ShiftJIS 解码
  try {
    const sjisText = new TextDecoder('shift_jis', { fatal: false }).decode(buffer);
    // 检查是否包含日文字符
    if (/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/.test(sjisText)) {
      return 'shift_jis';
    }
  } catch {
    // ignore
  }

  // 4. 默认 UTF-8
  return 'utf-8';
}

// 自动检测编码并解码文件
async function readFileWithAutoDetect(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const encoding = detectEncoding(buffer);
  const decoder = new TextDecoder(encoding, { fatal: false });
  return decoder.decode(buffer);
}

// 使用指定编码解码文件（如果指定编码失败则自动检测）
async function readFileWithEncoding(file: File, targetEnc: UploadEncoding): Promise<string> {
  const buffer = await file.arrayBuffer();

  // 先尝试用指定编码解码
  try {
    if (targetEnc === 'utf-8') {
      // UTF-8 严格模式验证
      const decoder = new TextDecoder('utf-8', { fatal: true });
      const text = decoder.decode(buffer);
      return text;
    } else {
      // ShiftJIS 解码
      const decoder = new TextDecoder('shift_jis', { fatal: false });
      const text = decoder.decode(buffer);
      // 检查结果是否包含日文字符（验证解码成功）
      if (/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF\uFF00-\uFFEF]/.test(text)) {
        return text;
      }
      // 如果结果不包含日文，可能编码不匹配，回退自动检测
    }
  } catch {
    // 指定编码解码失败，回退自动检测
  }

  // 回退：自动检测编码
  return readFileWithAutoDetect(file);
}

export function useJapaneseCleaner(): UseJapaneseCleanerReturn {
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [options, setOptions] = useState<CleanOptions>({ ...DEFAULT_OPTIONS });
  const [isCleaning, setIsCleaning] = useState(false);
  const [stats, setStats] = useState<CleanStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 多文件状态
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const [batchImportOpen, setBatchImportOpen] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);

  // 编码与进度
  const [uploadEncoding, setUploadEncoding] = useState<UploadEncoding>('utf-8');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);

  // 用 ref 跟踪最新的 files 和 activeFileIndex，避免闭包陷阱
  const filesRef = useRef(files);
  filesRef.current = files;
  const activeFileIndexRef = useRef(activeFileIndex);
  activeFileIndexRef.current = activeFileIndex;

  const setOption = useCallback(<K extends keyof CleanOptions>(key: K, value: CleanOptions[K]) => {
    setOptions(prev => ({ ...prev, [key]: value }));
  }, []);

  const resetOptions = useCallback(() => {
    setOptions({ ...DEFAULT_OPTIONS });
  }, []);

  const clean = useCallback(async () => {
    if (!inputText.trim()) {
      setError('请输入需要清洗的文本');
      return;
    }

    setIsCleaning(true);
    setError(null);

    try {
      const response = await fetch('/api/clean', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: inputText, options }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || '清洗失败');
      }

      setOutputText(result.data.cleaned);
      setStats(result.data.stats);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '清洗过程中发生错误';
      setError(message);
    } finally {
      setIsCleaning(false);
    }
  }, [inputText, options]);

  const handleFileUpload = useCallback(async (file: File) => {
    if (!file.name.endsWith('.txt') && !file.type.startsWith('text/')) {
      setError('仅支持 .txt 文本文件');
      return;
    }

    try {
      const text = await readFileWithEncoding(file, uploadEncoding);
      setInputText(text);
      setError(null);
    } catch {
      setError('文件读取失败');
    }
  }, [uploadEncoding]);

  const copyToClipboard = useCallback(async (): Promise<boolean> => {
    if (!outputText) return false;
    try {
      await navigator.clipboard.writeText(outputText);
      return true;
    } catch {
      return false;
    }
  }, [outputText]);

  const downloadResult = useCallback(() => {
    if (!outputText) return;

    const blob = new Blob([outputText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cleaned.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [outputText]);

  const clearAll = useCallback(() => {
    setInputText('');
    setOutputText('');
    setStats(null);
    setError(null);
  }, []);

  // ─── 批量文件功能 ───

  const addPendingFiles = useCallback((newFiles: File[]) => {
    setPendingFiles(prev => {
      const combined = [...prev];
      for (const f of newFiles) {
        if (combined.length >= 20) break;
        if (f.name.endsWith('.txt') || f.type.startsWith('text/')) {
          combined.push(f);
        }
      }
      return combined.slice(0, 20);
    });
  }, []);

  const removePendingFile = useCallback((index: number) => {
    setPendingFiles(prev => prev.filter((_, i) => i !== index));
  }, []);

  const confirmBatchUpload = useCallback(async () => {
    if (pendingFiles.length === 0) return;

    setIsUploading(true);
    setUploadProgress(0);

    const newEntries: FileEntry[] = [];
    const total = pendingFiles.length;

    for (let i = 0; i < total; i++) {
      const f = pendingFiles[i];
      try {
        const text = await readFileWithEncoding(f, uploadEncoding);
        newEntries.push({
          id: generateId(),
          name: f.name.replace(/\.txt$/i, ''),
          originalText: text,
          cleanedText: '',
          stats: null,
          cleaned: false,
        });
      } catch {
        // skip unreadable files
      }
      setUploadProgress(Math.round(((i + 1) / total) * 100));
    }

    // 计算新文件的起始索引
    const currentFilesCount = filesRef.current.length;

    // 合并到文件列表
    setFiles(prev => [...prev, ...newEntries].slice(0, 20));

    // 清空待上传列表和关闭导入卡片
    setPendingFiles([]);
    setBatchImportOpen(false);
    setError(null);

    // 始终选中第一个新上传的文件
    if (newEntries.length > 0) {
      const firstNewIndex = currentFilesCount;
      setActiveFileIndex(firstNewIndex);
      setInputText(newEntries[0].originalText);
      setOutputText(newEntries[0].cleanedText);
      setStats(newEntries[0].stats);
    }

    // 延迟重置进度条
    setTimeout(() => {
      setUploadProgress(0);
      setIsUploading(false);
    }, 500);
  }, [pendingFiles, uploadEncoding]);

  const clearBatchFiles = useCallback(() => {
    setFiles([]);
    setActiveFileIndex(0);
    setInputText('');
    setOutputText('');
    setStats(null);
    setPendingFiles([]);
  }, []);

  // 删除单个已上传的文件
  const removeFileEntry = useCallback((index: number) => {
    const currentFiles = filesRef.current;
    const next = currentFiles.filter((_, i) => i !== index);

    // 计算新的活跃文件索引
    let newIdx: number;
    if (index < activeFileIndexRef.current) {
      newIdx = activeFileIndexRef.current - 1;
    } else if (index === activeFileIndexRef.current) {
      newIdx = Math.min(activeFileIndexRef.current, next.length - 1);
      newIdx = Math.max(0, newIdx);
    } else {
      newIdx = activeFileIndexRef.current;
    }

    // 更新文件列表和活跃索引
    setFiles(next);
    setActiveFileIndex(newIdx);

    // 更新显示文本
    const entry = next[newIdx];
    if (entry) {
      setInputText(entry.originalText);
      setOutputText(entry.cleanedText);
      setStats(entry.stats);
    } else {
      setInputText('');
      setOutputText('');
      setStats(null);
    }
  }, []);

  // 切换活跃文件（由页面调用）
  const handleSetActiveFileIndex = useCallback((index: number) => {
    const entry = filesRef.current[index];
    if (entry) {
      // 先保存当前编辑到旧索引
      const oldIdx = activeFileIndexRef.current;
      if (oldIdx !== index) {
        // 保存当前 inputText/outputText 到旧文件
        setFiles(prev => prev.map((f, i) => {
          if (i === oldIdx) {
            return { ...f, originalText: inputText, cleanedText: outputText };
          }
          return f;
        }));
      }

      setActiveFileIndex(index);
      setInputText(entry.originalText);
      setOutputText(entry.cleanedText);
      setStats(entry.stats);
    }
  }, [inputText, outputText]);

  const cleanAllFiles = useCallback(async () => {
    const currentFiles = filesRef.current;
    if (currentFiles.length === 0) {
      await clean();
      return;
    }

    setIsCleaning(true);
    setError(null);

    try {
      const updatedFiles = [...currentFiles];
      for (let i = 0; i < updatedFiles.length; i++) {
        const entry = updatedFiles[i];
        if (!entry.originalText.trim()) continue;

        const response = await fetch('/api/clean', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: entry.originalText, options }),
        });

        const result = await response.json();
        if (response.ok && result.success) {
          updatedFiles[i] = {
            ...entry,
            cleanedText: result.data.cleaned,
            stats: result.data.stats,
            cleaned: true,
          };
        }
      }

      setFiles(updatedFiles);

      // 更新当前活跃文件的显示
      const activeIdx = activeFileIndexRef.current;
      const active = updatedFiles[activeIdx];
      if (active) {
        setOutputText(active.cleanedText);
        setStats(active.stats);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '批量清洗过程中发生错误';
      setError(message);
    } finally {
      setIsCleaning(false);
    }
  }, [options, clean]);

  // 批量导出为 ZIP
  const downloadAllAsZip = useCallback(async () => {
    const currentFiles = filesRef.current;
    if (currentFiles.length === 0) return;

    const zip = new JSZip();
    for (const entry of currentFiles) {
      if (entry.cleanedText) {
        zip.file(`${entry.name}_cleaned.txt`, entry.cleanedText);
      }
    }

    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cleaned_batch.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, []);

  return {
    inputText,
    setInputText: (text: string) => {
      setInputText(text);
      // 同步更新 files 中当前活跃文件
      const idx = activeFileIndexRef.current;
      if (filesRef.current.length > 0) {
        setFiles(prev => prev.map((f, i) => i === idx ? { ...f, originalText: text } : f));
      }
    },
    outputText,
    setOutputText: (text: string) => {
      setOutputText(text);
      // 同步更新 files 中当前活跃文件
      const idx = activeFileIndexRef.current;
      if (filesRef.current.length > 0) {
        setFiles(prev => prev.map((f, i) => i === idx ? { ...f, cleanedText: text } : f));
      }
    },
    options,
    setOption,
    resetOptions,
    isCleaning,
    stats,
    error,
    clean: cleanAllFiles,
    handleFileUpload,
    copyToClipboard,
    downloadResult,
    clearAll: files.length > 0 ? clearBatchFiles : clearAll,
    files,
    activeFileIndex,
    setActiveFileIndex: handleSetActiveFileIndex,
    batchImportOpen,
    setBatchImportOpen,
    pendingFiles,
    addPendingFiles,
    removePendingFile,
    confirmBatchUpload,
    clearBatchFiles,
    cleanAllFiles,
    downloadAllAsZip,
    removeFileEntry,
    uploadEncoding,
    setUploadEncoding,
    uploadProgress,
    isUploading,
  };
}
