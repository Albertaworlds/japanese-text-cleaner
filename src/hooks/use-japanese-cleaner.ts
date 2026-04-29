'use client';

import { useState, useCallback } from 'react';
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
  getActiveFileInputText: () => string;
  setActiveFileInputText: (text: string) => void;
  getActiveFileOutputText: () => string;
  setActiveFileOutputText: (text: string) => void;
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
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
      const text = await file.text();
      setInputText(text);
      setError(null);
    } catch {
      setError('文件读取失败');
    }
  }, []);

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

    const newEntries: FileEntry[] = [];
    for (const f of pendingFiles) {
      try {
        const text = await f.text();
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
    }

    setFiles(prev => {
      const combined = [...prev, ...newEntries];
      return combined.slice(0, 20);
    });

    // 设置第一个新文件为活跃文件
    if (newEntries.length > 0) {
      setActiveFileIndex(prev => {
        // 如果之前没有文件，选中第一个新文件
        if (prev === 0 && files.length === 0) {
          setInputText(newEntries[0].originalText);
          setOutputText('');
          setStats(null);
          return 0;
        }
        return prev;
      });
      // 如果之前没有文件
      if (files.length === 0) {
        setActiveFileIndex(0);
        setInputText(newEntries[0].originalText);
        setOutputText('');
        setStats(null);
      }
    }

    setPendingFiles([]);
    setBatchImportOpen(false);
    setError(null);
  }, [pendingFiles, files]);

  const clearBatchFiles = useCallback(() => {
    setFiles([]);
    setActiveFileIndex(0);
    setInputText('');
    setOutputText('');
    setStats(null);
    setPendingFiles([]);
  }, []);

  // 获取当前活跃文件的输入文本
  const getActiveFileInputText = useCallback(() => {
    if (files.length === 0) return inputText;
    return files[activeFileIndex]?.originalText ?? '';
  }, [files, activeFileIndex, inputText]);

  // 设置当前活跃文件的输入文本
  const setActiveFileInputText = useCallback((text: string) => {
    if (files.length > 0) {
      setFiles(prev => prev.map((f, i) => i === activeFileIndex ? { ...f, originalText: text } : f));
    }
    setInputText(text);
  }, [files, activeFileIndex]);

  // 获取当前活跃文件的输出文本
  const getActiveFileOutputText = useCallback(() => {
    if (files.length === 0) return outputText;
    return files[activeFileIndex]?.cleanedText ?? '';
  }, [files, activeFileIndex, outputText]);

  // 设置当前活跃文件的输出文本（手动编辑）
  const setActiveFileOutputText = useCallback((text: string) => {
    if (files.length > 0) {
      setFiles(prev => prev.map((f, i) => i === activeFileIndex ? { ...f, cleanedText: text } : f));
    }
    setOutputText(text);
  }, [files, activeFileIndex]);

  // 批量清洗所有文件
  const cleanAllFiles = useCallback(async () => {
    if (files.length === 0) {
      // 没有批量文件，执行单文件清洗
      await clean();
      return;
    }

    setIsCleaning(true);
    setError(null);

    try {
      const updatedFiles = [...files];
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
      const active = updatedFiles[activeFileIndex];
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
  }, [files, options, activeFileIndex, clean]);

  // 批量导出为 ZIP
  const downloadAllAsZip = useCallback(async () => {
    if (files.length === 0) return;

    const zip = new JSZip();
    for (const entry of files) {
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
  }, [files]);

  return {
    inputText,
    setInputText: setActiveFileInputText,
    outputText,
    setOutputText: setActiveFileOutputText,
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
    setActiveFileIndex,
    batchImportOpen,
    setBatchImportOpen,
    pendingFiles,
    addPendingFiles,
    removePendingFile,
    confirmBatchUpload,
    clearBatchFiles,
    cleanAllFiles,
    downloadAllAsZip,
    getActiveFileInputText,
    setActiveFileInputText,
    getActiveFileOutputText,
    setActiveFileOutputText,
  };
}
