import { useState, useEffect, useCallback, useRef } from 'react';
import type {
  BcsManifest,
  GlobalChapterEntry,
  Question,
  SubjectKey,
} from '../types/question';
import { BCS_10_QUESTIONS } from '../data/bcs/bcs10';

export function useBcsBank(initialEdition = 10) {
  const [manifest, setManifest] = useState<BcsManifest | null>(null);
  const [chapters, setChapters] = useState<GlobalChapterEntry[]>([]);
  const [selectedEdition, setSelectedEdition] = useState<number>(initialEdition);
  const [editionQuestions, setEditionQuestions] = useState<Question[]>(
    initialEdition === 10 ? BCS_10_QUESTIONS : []
  );
  const [loading, setLoading] = useState<boolean>(initialEdition !== 10);
  const [loadingMessage, setLoadingMessage] = useState<string>(
    initialEdition !== 10 ? `${initialEdition}তম বিসিএস প্রশ্ন লোড হচ্ছে...` : ''
  );

  // In-memory edition cache
  const cacheRef = useRef<Map<number, Question[]>>(new Map([[10, BCS_10_QUESTIONS]]));

  useEffect(() => {
    let active = true;
    const tasks: Promise<unknown>[] = [
      fetch('/data/bcs/manifest.json').then((r) => r.json() as Promise<BcsManifest>),
      fetch('/data/bcs/chapters.json').then((r) => r.json() as Promise<GlobalChapterEntry[]>),
    ];
    if (initialEdition !== 10) {
      tasks.push(
        fetch(`/data/bcs/bcs-${initialEdition}.json`).then((r) =>
          r.ok ? (r.json() as Promise<Question[]>) : BCS_10_QUESTIONS
        )
      );
    }
    Promise.all(tasks)
      .then(([m, c, initQs]) => {
        if (!active) return;
        setManifest(m as BcsManifest);
        setChapters(c as GlobalChapterEntry[]);
        if (initialEdition !== 10 && Array.isArray(initQs)) {
          cacheRef.current.set(initialEdition, initQs as Question[]);
          setEditionQuestions(initQs as Question[]);
          setLoading(false);
          setLoadingMessage('');
        }
      })
      .catch(() => {
        if (active && initialEdition !== 10) {
          setEditionQuestions(BCS_10_QUESTIONS);
          setSelectedEdition(10);
          setLoading(false);
          setLoadingMessage('');
        }
      });
    return () => {
      active = false;
    };
  }, [initialEdition]);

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
