import { useState, useEffect, useCallback, useRef } from 'react';
import type {
  BcsManifest,
  GlobalChapterEntry,
  Question,
  SubjectKey,
} from '../types/question';
import { BCS_10_QUESTIONS } from '../data/bcs/bcs10';

export function useBcsBank() {
  const [manifest, setManifest] = useState<BcsManifest | null>(null);
  const [chapters, setChapters] = useState<GlobalChapterEntry[]>([]);
  const [selectedEdition, setSelectedEdition] = useState<number>(10);
  const [editionQuestions, setEditionQuestions] = useState<Question[]>(BCS_10_QUESTIONS);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingMessage, setLoadingMessage] = useState<string>('');

  // In-memory edition cache
  const cacheRef = useRef<Map<number, Question[]>>(new Map([[10, BCS_10_QUESTIONS]]));

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/data/bcs/manifest.json').then((r) => r.json() as Promise<BcsManifest>),
      fetch('/data/bcs/chapters.json').then((r) => r.json() as Promise<GlobalChapterEntry[]>),
    ])
      .then(([m, c]) => {
        if (!active) return;
        setManifest(m);
        setChapters(c);
      })
      .catch(() => {
        // Fallback keeps 10th BCS working offline
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchEdition = useCallback(async (num: number): Promise<Question[]> => {
    const cached = cacheRef.current.get(num);
    if (cached) return cached;
    const res = await fetch(`/data/bcs/bcs-${num}.json`);
    if (!res.ok) return [];
    const data = (await res.json()) as Question[];
    cacheRef.current.set(num, data);
    return data;
  }, []);

  const selectEdition = useCallback(
    async (num: number) => {
      setSelectedEdition(num);
      const cached = cacheRef.current.get(num);
      if (cached) {
        setEditionQuestions(cached);
        return cached;
      }
      setLoading(true);
      setLoadingMessage(`${num}তম বিসিএস প্রশ্ন লোড হচ্ছে...`);
      try {
        const data = await fetchEdition(num);
        setEditionQuestions(data);
        return data;
      } finally {
        setLoading(false);
        setLoadingMessage('');
      }
    },
    [fetchEdition]
  );

  const loadChapterQuestions = useCallback(
    async (subject: SubjectKey, topic: string): Promise<Question[]> => {
      const entry = chapters.find((c) => c.subject === subject && c.topic === topic);
      const targetEds = entry ? entry.editions : [selectedEdition];
      setLoading(true);
      setLoadingMessage(`‘${topic}’ অধ্যায়ের সব বিসিএস প্রশ্ন সংগ্রহ হচ্ছে...`);
      try {
        const chunks = await Promise.all(targetEds.map((n) => fetchEdition(n)));
        const matched = chunks
          .flat()
          .filter((q) => q.subject === subject && q.topic === topic);
        // Sort newest BCS first, then question number
        matched.sort((a, b) => {
          const ea = Number(a.examId.replace('bcs-', '')) || 0;
          const eb = Number(b.examId.replace('bcs-', '')) || 0;
          return eb - ea || a.number - b.number;
        });
        return matched;
      } finally {
        setLoading(false);
        setLoadingMessage('');
      }
    },
    [chapters, selectedEdition, fetchEdition]
  );

  const loadAllCachedQuestions = useCallback((): Question[] => {
    const out: Question[] = [];
    for (const arr of cacheRef.current.values()) {
      out.push(...arr);
    }
    return out;
  }, []);

  const loadAllRepeatedQuestions = useCallback(async (): Promise<Question[]> => {
    if (!manifest) return editionQuestions.filter((q) => q.repeatedIn && q.repeatedIn.length > 1);
    const edsWithRepeats = manifest.editions
      .filter((e) => e.repeatCount > 0)
      .map((e) => e.number);
    setLoading(true);
    setLoadingMessage('১০ম–৫০তম বিসিএস-এর সকল পুনরাবৃত্ত প্রশ্ন একত্র করা হচ্ছে...');
    try {
      const chunks = await Promise.all(edsWithRepeats.map((n) => fetchEdition(n)));
      return chunks
        .flat()
        .filter((q) => q.repeatedIn && q.repeatedIn.length > 1)
        .sort((a, b) => {
          const ra = a.repeatedIn?.length ?? 0;
          const rb = b.repeatedIn?.length ?? 0;
          if (rb !== ra) return rb - ra;
          const ea = Number(a.examId.replace('bcs-', '')) || 0;
          const eb = Number(b.examId.replace('bcs-', '')) || 0;
          return ea - eb || a.number - b.number;
        });
    } finally {
      setLoading(false);
      setLoadingMessage('');
    }
  }, [manifest, editionQuestions, fetchEdition]);

  const currentEditionMeta =
    manifest?.editions.find((e) => e.number === selectedEdition) ?? null;

  return {
    manifest,
    chapters,
    selectedEdition,
    currentEditionMeta,
    editionQuestions,
    loading,
    loadingMessage,
    selectEdition,
    fetchEdition,
    loadChapterQuestions,
    loadAllCachedQuestions,
    loadAllRepeatedQuestions,
  };
}
