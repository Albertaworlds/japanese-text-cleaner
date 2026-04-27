'use client';

import { useState, useCallback } from 'react';
import type { CleanOptions } from '@/lib/japanese-cleaner';
import { DEFAULT_OPTIONS } from '@/lib/japanese-cleaner';

export interface CleanStats {
  originalLength: number;
  cleanedLength: number;
  removedChars: number;
  appliedRules: string[];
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
}

export function useJapaneseCleaner(): UseJapaneseCleanerReturn {
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [options, setOptions] = useState<CleanOptions>({ ...DEFAULT_OPTIONS });
  const [isCleaning, setIsCleaning] = useState(false);
  const [stats, setStats] = useState<CleanStats | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  return {
    inputText,
    setInputText,
    outputText,
    setOutputText,
    options,
    setOption,
    resetOptions,
    isCleaning,
    stats,
    error,
    clean,
    handleFileUpload,
    copyToClipboard,
    downloadResult,
    clearAll,
  };
}
