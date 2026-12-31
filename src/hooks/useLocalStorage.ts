import { useState, useEffect, useCallback } from 'react';
import type { UserProgressState, QuestionFeedback, ExamSessionResult } from '../types/question';

const PROGRESS_KEY = 'proshnolab_progress_v1';
const THEME_KEY = 'proshnolab_theme_v1';

const DEFAULT_PROGRESS: UserProgressState = {
  answers: {},
  readIds: [],
  bookmarks: [],
  notes: {},
  feedback: [],
  examHistory: [],
};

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

  useEffect(() => {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage errors
    }
  }, [progress]);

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

  const hydrateProgress = useCallback((remote: Partial<UserProgressState>) => {
    setProgress((prev) => ({
      answers: { ...prev.answers, ...(remote.answers ?? {}) },
      readIds: [...new Set([...prev.readIds, ...(remote.readIds ?? [])])],
      bookmarks: [...new Set([...prev.bookmarks, ...(remote.bookmarks ?? [])])],
      notes: { ...prev.notes, ...(remote.notes ?? {}) },
      feedback: remote.feedback && remote.feedback.length > 0 ? remote.feedback : prev.feedback,
      examHistory:
        remote.examHistory && remote.examHistory.length > 0
          ? remote.examHistory
          : prev.examHistory,
    }));
  }, []);

  const resetProgress = useCallback(() => {
    setProgress(DEFAULT_PROGRESS);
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
