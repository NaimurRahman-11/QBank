import { useState, useEffect, useCallback } from 'react';
import type { UserProgressState, QuestionFeedback, ExamSessionResult } from '../types/question';

export const PROGRESS_KEY = 'proshnolab_progress_v1';
export const PROGRESS_OWNER_KEY = 'proshnolab_progress_owner_v1';
const THEME_KEY = 'proshnolab_theme_v1';

export const DEFAULT_PROGRESS: UserProgressState = {
  answers: {},
  readIds: [],
  bookmarks: [],
  notes: {},
  feedback: [],
  examHistory: [],
};

export type HydrateMode = 'replace' | 'merge';

export function mergeProgressStates(
  local: UserProgressState,
  remote: Partial<UserProgressState>
): UserProgressState {
  // Answers: keep whichever record has the newer timestamp per question
  const mergedAnswers: UserProgressState['answers'] = { ...local.answers };
  for (const [qId, remAns] of Object.entries(remote.answers ?? {})) {
    const locAns = mergedAnswers[qId];
    if (!locAns || (remAns.timestamp ?? 0) >= (locAns.timestamp ?? 0)) {
      mergedAnswers[qId] = remAns;
    }
  }

  // Read IDs & bookmarks: union on initial same-user merge
  const readIds = [...new Set([...local.readIds, ...(remote.readIds ?? [])])];
  const bookmarks = [...new Set([...local.bookmarks, ...(remote.bookmarks ?? [])])];

  // Notes: keep remote values when present, keep local-only notes too
  const notes: Record<string, string> = { ...local.notes, ...(remote.notes ?? {}) };

  // Feedback: dedupe by questionId, keeping newer timestamp
  const feedbackMap = new Map<string, QuestionFeedback>();
  for (const f of [...local.feedback, ...(remote.feedback ?? [])]) {
    const prev = feedbackMap.get(f.questionId);
    if (!prev || (f.timestamp ?? 0) >= (prev.timestamp ?? 0)) {
      feedbackMap.set(f.questionId, f);
    }
  }
  const feedback = [...feedbackMap.values()].sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0));

  // Exam history: dedupe by id, sort newest first, cap at 20
  const examMap = new Map<string, ExamSessionResult>();
  for (const ex of [...local.examHistory, ...(remote.examHistory ?? [])]) {
    const prev = examMap.get(ex.id);
    if (!prev || (ex.date ?? 0) >= (prev.date ?? 0)) {
      examMap.set(ex.id, ex);
    }
  }
  const examHistory = [...examMap.values()]
    .sort((a, b) => (b.date ?? 0) - (a.date ?? 0))
    .slice(0, 20);

  return {
    answers: mergedAnswers,
    readIds,
    bookmarks,
    notes,
    feedback,
    examHistory,
  };
}

export function normalizeRemoteProgress(remote: Partial<UserProgressState>): UserProgressState {
  return {
    answers: remote.answers ?? {},
    readIds: Array.isArray(remote.readIds) ? remote.readIds : [],
    bookmarks: Array.isArray(remote.bookmarks) ? remote.bookmarks : [],
    notes: remote.notes ?? {},
    feedback: Array.isArray(remote.feedback) ? remote.feedback : [],
    examHistory: Array.isArray(remote.examHistory) ? remote.examHistory : [],
  };
}

export function useTheme() {
  const [dark, setDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [dark]);

  return { dark, toggleDark: () => setDark((d) => !d) };
}

export function useProgress() {
  const [progress, setProgress] = useState<UserProgressState>(() => {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (!raw) return DEFAULT_PROGRESS;
      return { ...DEFAULT_PROGRESS, ...JSON.parse(raw) };
    } catch {
      return DEFAULT_PROGRESS;
    }
  });

  // Persist local cache whenever progress changes
  useEffect(() => {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage errors
    }
  }, [progress]);

  // Instant cross-tab sync within the same browser
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === PROGRESS_KEY && e.newValue) {
        try {
          const next = JSON.parse(e.newValue) as Partial<UserProgressState>;
          setProgress(normalizeRemoteProgress(next));
        } catch {
          // ignore malformed JSON
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const recordAnswer = useCallback(
    (questionId: string, selectedIndex: number, isCorrect: boolean) => {
      setProgress((prev) => ({
        ...prev,
        answers: {
          ...prev.answers,
          [questionId]: { selectedIndex, isCorrect, timestamp: Date.now() },
        },
        readIds: prev.readIds.includes(questionId)
          ? prev.readIds
          : [...prev.readIds, questionId],
      }));
    },
    []
  );

  const markRead = useCallback((questionId: string) => {
    setProgress((prev) =>
      prev.readIds.includes(questionId)
        ? prev
        : { ...prev, readIds: [...prev.readIds, questionId] }
    );
  }, []);

  const toggleRead = useCallback((questionId: string) => {
    setProgress((prev) => {
      const exists = prev.readIds.includes(questionId);
      return {
        ...prev,
        readIds: exists
          ? prev.readIds.filter((id) => id !== questionId)
          : [...prev.readIds, questionId],
      };
    });
  }, []);

  const clearAnswer = useCallback((questionId: string) => {
    setProgress((prev) => {
      const nextAnswers = { ...prev.answers };
      delete nextAnswers[questionId];
      return { ...prev, answers: nextAnswers };
    });
  }, []);

  const toggleBookmark = useCallback((questionId: string) => {
    setProgress((prev) => {
      const exists = prev.bookmarks.includes(questionId);
      return {
        ...prev,
        bookmarks: exists
          ? prev.bookmarks.filter((id) => id !== questionId)
          : [...prev.bookmarks, questionId],
      };
    });
  }, []);

  const saveNote = useCallback((questionId: string, text: string) => {
    setProgress((prev) => {
      const nextNotes = { ...prev.notes };
      if (text.trim()) {
        nextNotes[questionId] = text;
      } else {
        delete nextNotes[questionId];
      }
      return { ...prev, notes: nextNotes };
    });
  }, []);

  const addFeedback = useCallback((entry: Omit<QuestionFeedback, 'timestamp'>) => {
    setProgress((prev) => {
      const filtered = prev.feedback.filter((f) => f.questionId !== entry.questionId);
      return {
        ...prev,
        feedback: [{ ...entry, timestamp: Date.now() }, ...filtered],
      };
    });
  }, []);

  const removeFeedback = useCallback((questionId: string) => {
    setProgress((prev) => ({
      ...prev,
      feedback: prev.feedback.filter((f) => f.questionId !== questionId),
    }));
  }, []);

  const addExamResult = useCallback((result: ExamSessionResult) => {
    setProgress((prev) => ({
      ...prev,
      examHistory: [result, ...prev.examHistory].slice(0, 20),
    }));
  }, []);

  const hydrateProgress = useCallback(
    (remote: Partial<UserProgressState>, mode: HydrateMode = 'replace') => {
      setProgress((prev) =>
        mode === 'replace'
          ? normalizeRemoteProgress(remote)
          : mergeProgressStates(prev, remote)
      );
    },
    []
  );

  const resetProgress = useCallback(() => {
    setProgress(DEFAULT_PROGRESS);
    try {
      localStorage.removeItem(PROGRESS_KEY);
    } catch {
      // ignore
    }
  }, []);

  return {
    progress,
    recordAnswer,
    markRead,
    toggleRead,
    clearAnswer,
    toggleBookmark,
    saveNote,
    addFeedback,
    removeFeedback,
    addExamResult,
    hydrateProgress,
    resetProgress,
  };
}
