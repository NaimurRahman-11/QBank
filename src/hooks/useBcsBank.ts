import { useState, useEffect, useCallback, useRef } from 'react';
import type {
  BcsManifest,
  GlobalChapterEntry,
  Question,
  SubjectKey,
} from '../types/question';
import { BCS_10_QUESTIONS } from '../data/bcs/bcs10';

const DEPTH_RANK: Record<string, number> = { curated: 3, full: 2, smart: 1 };

function normalizeDedupText(s: string): string {
  return String(s || '')
    .normalize('NFC')
    .replace(/\u09BC/g, '')
    .replace(/য়/g, 'য')
    .replace(/ড়/g, 'ড')
    .replace(/ঢ়/g, 'ঢ')
    .replace(/\u200c|\u200d/g, '')
    .replace(/মুহাম্মদ/g, 'মুহম্মদ')
    .toLowerCase()
    .replace(/['’‘"“”`—–\-:;,.?!()[\]{}_।…/\\]/g, '')
    .replace(/\s+/g, '')
    .trim();
}

function examNumOf(q: Question): number {
  return Number(q.examId.replace('bcs-', '')) || 0;
}

/** Deduplicate exact repeated questions for chapter-wise & repeats collections, keeping the richest/newest copy and preserving all repeatedIn badges. */
export function dedupeCollectionQuestions(list: Question[]): Question[] {
  const groups = new Map<string, Question[]>();
  for (const q of list) {
    const ansText = q.options[q.correctIndex]?.text ?? '';
    const key = `${normalizeDedupText(q.question)}::${normalizeDedupText(ansText)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(q);
  }

  const out: Question[] = [];
  for (const group of groups.values()) {
    if (group.length === 1) {
      out.push(group[0]);
      continue;
    }
    group.sort(
      (a, b) =>
        (DEPTH_RANK[b.analysisDepth ?? 'smart'] ?? 0) -
          (DEPTH_RANK[a.analysisDepth ?? 'smart'] ?? 0) ||
        examNumOf(b) - examNumOf(a)
    );
    const best = group[0];
    // Merge all repeatedIn labels across the duplicate copies so no edition badge is lost
    const mergedSet = new Set<string>();
    for (const item of group) {
      for (const r of item.repeatedIn ?? []) mergedSet.add(r);
    }
    const mergedRepeatedIn =
      mergedSet.size > 0
        ? [...mergedSet].sort((a, b) => {
            const na = parseInt(a.replace(/[০-৯]/g, (c) => String('০১২৩৪৫৬৭৮৯'.indexOf(c))), 10);
            const nb = parseInt(b.replace(/[০-৯]/g, (c) => String('০১২৩৪৫৬৭৮৯'.indexOf(c))), 10);
            return (isNaN(na) ? 999 : na) - (isNaN(nb) ? 999 : nb);
          })
        : best.repeatedIn;

    out.push({
      ...best,
      ...(mergedRepeatedIn && mergedRepeatedIn.length > 1
        ? {
            repeatedIn: mergedRepeatedIn,
            repeatRisk: 'high' as const,
            repeatNote:
              best.repeatNote ||
              `এই প্রশ্নটি ${mergedRepeatedIn.join(', ')} বিসিএস প্রিলিমিনারি পরীক্ষায় সরাসরি পুনরাবৃত্ত হয়েছে।`,
          }
        : {}),
    });
  }
  return out;
}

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

  // In-memory edition cache (always loads canonical JSONs — BCS_10_QUESTIONS is only an offline fallback!)
  const cacheRef = useRef<Map<number, Question[]>>(new Map());

  useEffect(() => {
    let active = true;
    const tasks: Promise<unknown>[] = [
      fetch('/data/bcs/manifest.json').then((r) => r.json() as Promise<BcsManifest>),
      fetch('/data/bcs/chapters.json').then((r) => r.json() as Promise<GlobalChapterEntry[]>),
      fetch(`/data/bcs/bcs-${initialEdition}.json`).then((r) =>
        r.ok ? (r.json() as Promise<Question[]>) : BCS_10_QUESTIONS
      ),
    ];
    Promise.all(tasks)
      .then(([m, c, initQs]) => {
        if (!active) return;
        setManifest(m as BcsManifest);
        setChapters(c as GlobalChapterEntry[]);
        if (Array.isArray(initQs)) {
          cacheRef.current.set(initialEdition, initQs as Question[]);
          setEditionQuestions(initQs as Question[]);
        }
        setLoading(false);
        setLoadingMessage('');
      })
      .catch(() => {
        if (active) {
          cacheRef.current.set(10, BCS_10_QUESTIONS);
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
        const idSet = entry?.questionIds ? new Set(entry.questionIds) : null;
        const matched = dedupeCollectionQuestions(
          chunks
            .flat()
            .filter((q) => (idSet ? idSet.has(q.id) : q.subject === subject && q.topic === topic))
        );
        // Sort newest BCS first, then question number
        matched.sort((a, b) => examNumOf(b) - examNumOf(a) || a.number - b.number);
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
      return dedupeCollectionQuestions(
        chunks.flat().filter((q) => q.repeatedIn && q.repeatedIn.length > 1)
      ).sort((a, b) => {
        const ra = a.repeatedIn?.length ?? 0;
        const rb = b.repeatedIn?.length ?? 0;
        if (rb !== ra) return rb - ra;
        return examNumOf(b) - examNumOf(a) || a.number - b.number;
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
