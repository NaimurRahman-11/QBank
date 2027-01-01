import { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Eye,
  EyeOff,
  Grid3X3,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  X,
  List,
  Square,
  BookMarked,
} from 'lucide-react';
import type {
  DifficultyLevel,
  Question,
  SubjectKey,
  UserProgressState,
} from '../types/question';
import { SUBJECTS, getDifficulty, getTrapIndex, toBanglaDigits } from '../data/exams';
import { QuestionCard } from './QuestionCard';

export type SortKey = 'number' | 'hardest' | 'trap' | 'skipped';
export type StatusFilter =
  | 'all'
  | 'unread'
  | 'unanswered'
  | 'correct'
  | 'wrong'
  | 'bookmarked'
  | 'repeated';

interface StudyViewProps {
  questions: Question[];
  progress: UserProgressState;
  duplicateAliases?: Record<string, string[]>;
  initialSubject?: SubjectKey | 'all';
  initialTopic?: string;
  initialSort?: SortKey;
  initialStatus?: StatusFilter;
  initialRevealAll?: boolean;
  initialFocusQuestion?: number | null;
  collectionBanner?: { title: string; subtitle: string; onClear: () => void } | null;
  onClearInitialFocus: () => void;
  onSelectOption: (questionId: string, optionIndex: number, isCorrect: boolean) => void;
  onToggleRead: (questionId: string) => void;
  onMarkRead: (questionId: string) => void;
  onClearAnswer: (questionId: string) => void;
  onToggleBookmark: (questionId: string) => void;
  onSaveNote: (questionId: string, text: string) => void;
  onOpenFeedback: (question: Question) => void;
}

const PAGE_SIZE = 10;

export function StudyView({
  questions,
  progress,
  duplicateAliases,
  initialSubject = 'all',
  initialTopic = '',
  initialSort = 'number',
  initialStatus = 'all',
  initialRevealAll = false,
  initialFocusQuestion = null,
  collectionBanner = null,
  onClearInitialFocus,
  onSelectOption,
  onToggleRead,
  onMarkRead,
  onClearAnswer,
  onToggleBookmark,
  onSaveNote,
  onOpenFeedback,
}: StudyViewProps) {
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState<SubjectKey | 'all'>(initialSubject);
  const [topic, setTopic] = useState<string>(initialTopic);
  const [difficulty, setDifficulty] = useState<DifficultyLevel | 'all'>('all');
  const [status, setStatus] = useState<StatusFilter>(initialStatus);
  const [sortBy, setSortBy] = useState<SortKey>(initialSort);
  const [revealAll, setRevealAll] = useState(initialRevealAll);
  const [layoutMode, setLayoutMode] = useState<'list' | 'single'>('list');
  const [page, setPage] = useState(1);
  const [singleIndex, setSingleIndex] = useState(0);
  const [jumpOpen, setJumpOpen] = useState(true);
  // Keep questions in place right after answering / marking read so users can inspect correctness & explanations!
  const [pinnedIds, setPinnedIds] = useState<Set<string>>(() => new Set());

  const pinQuestion = (id: string) => {
    setPinnedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  // Sync incoming navigation triggers
  useEffect(() => {
    setSubject(initialSubject);
    setTopic(initialTopic);
    setSortBy(initialSort);
    setStatus(initialStatus);
    setRevealAll(initialRevealAll);
    setPage(1);
    setSingleIndex(0);
    setPinnedIds(new Set());
  }, [initialSubject, initialTopic, initialSort, initialStatus, initialRevealAll, questions]);

  // Resolve effective answer & read status (including exact repeat copies completed across any of the 37 BCS editions!)
  const readSet = useMemo(() => new Set(progress.readIds), [progress.readIds]);

  const getEffectiveStatus = (q: Question) => {
    const directAns = progress.answers[q.id];
    const directRead = readSet.has(q.id);
    if (directAns || directRead) {
      return { ans: directAns, isRead: directRead || Boolean(directAns), viaAlias: null as string | null };
    }
    const aliases = duplicateAliases?.[q.id] ?? [];
    for (const aid of aliases) {
      const aAns = progress.answers[aid];
      const aRead = readSet.has(aid);
      if (aAns || aRead) {
        return { ans: aAns, isRead: true, viaAlias: aid };
      }
    }
    return { ans: undefined, isRead: false, viaAlias: null as string | null };
  };

  const filtered = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    const list = questions.filter((q) => {
      if (subject !== 'all' && q.subject !== subject) return false;
      if (topic && q.topic !== topic) return false;
      if (difficulty !== 'all' && getDifficulty(q) !== difficulty) return false;

      const eff = getEffectiveStatus(q);
      const ans = eff.ans;
      const bookmarked = progress.bookmarks.includes(q.id);
      const isRead = eff.isRead;
      const isPinned = pinnedIds.has(q.id);
      if (!isPinned) {
        if (status === 'unread' && isRead) return false;
        if (status === 'unanswered' && ans !== undefined) return false;
        if (status === 'correct' && !ans?.isCorrect) return false;
        if (status === 'wrong' && (ans === undefined || ans.isCorrect)) return false;
        if (status === 'bookmarked' && !bookmarked) return false;
      }
      if (status === 'repeated' && !(q.repeatedIn && q.repeatedIn.length > 1)) return false;

      if (qLower) {
        const hay = [
          String(q.number),
          toBanglaDigits(q.number),
          q.question,
          q.stem ?? '',
          q.topic,
          q.explanation,
          ...q.options.map((o) => `${o.text} ${o.identity} ${o.reason}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(qLower)) return false;
      }

      return true;
    });

    if (sortBy === 'number') {
      if (!collectionBanner) {
        list.sort((a, b) => a.number - b.number);
      }
    } else if (sortBy === 'hardest') {
      list.sort((a, b) => {
        if (a.isCancelled !== b.isCancelled) return a.isCancelled ? 1 : -1;
        return a.stats.correctPct - b.stats.correctPct;
      });
    } else if (sortBy === 'trap') {
      list.sort((a, b) => getTrapIndex(b) - getTrapIndex(a));
    } else if (sortBy === 'skipped') {
      list.sort((a, b) => b.stats.skipPct - a.stats.skipPct);
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions, search, subject, topic, difficulty, status, sortBy, progress, collectionBanner, pinnedIds, readSet, duplicateAliases]);

  useEffect(() => {
    if (initialFocusQuestion === null) return;
    const idx = filtered.findIndex((q) => q.number === initialFocusQuestion);
    if (idx >= 0) {
      const targetQ = filtered[idx];
      setPage(Math.floor(idx / PAGE_SIZE) + 1);
      setSingleIndex(idx);
      setTimeout(() => {
        const el =
          document.getElementById(`question-${targetQ.id}`) ||
          document.querySelector(`[data-qnum="${initialFocusQuestion}"]`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
    onClearInitialFocus();
  }, [initialFocusQuestion, filtered, onClearInitialFocus]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const safeSingleIndex = Math.min(singleIndex, Math.max(0, filtered.length - 1));
  const visibleList =
    layoutMode === 'single'
      ? filtered.slice(safeSingleIndex, safeSingleIndex + 1)
      : filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const resetFilters = () => {
    setSearch('');
    setSubject('all');
    setTopic('');
    setDifficulty('all');
    setStatus('all');
    setSortBy('number');
    setPage(1);
    setSingleIndex(0);
    setPinnedIds(new Set());
  };

  const hasActiveFilters =
    search.trim() !== '' ||
    subject !== 'all' ||
    topic !== '' ||
    difficulty !== 'all' ||
    status !== 'all' ||
    sortBy !== 'number';

  const jumpToQuestion = (q: Question, idxInAll: number) => {
    setSubject('all');
    setTopic('');
    setDifficulty('all');
    setStatus('all');
    setSearch('');
    setSortBy('number');
    setPinnedIds(new Set());
    if (idxInAll >= 0) {
      setPage(Math.floor(idxInAll / PAGE_SIZE) + 1);
      setSingleIndex(idxInAll);
      setTimeout(() => {
        document
          .getElementById(`question-${q.id}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
  };

  // Summary counts & overall coverage bar for the color-coded question grid legend
  const gridStats = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    let readOnly = 0;
    let cancelled = 0;
    for (const q of questions) {
      if (q.isCancelled) {
        cancelled++;
        continue;
      }
      const { ans, isRead } = getEffectiveStatus(q);
      if (ans?.isCorrect) correct++;
      else if (ans && !ans.isCorrect) wrong++;
      else if (isRead) readOnly++;
    }
    const validTotal = Math.max(0, questions.length - cancelled);
    const covered = correct + wrong + readOnly;
    const coveragePct = validTotal > 0 ? Math.min(100, Math.round((covered / validTotal) * 100)) : 0;
    return { correct, wrong, readOnly, cancelled, covered, validTotal, coveragePct };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions, progress.answers, readSet, duplicateAliases]);

  return (
    <div className="space-y-4">
      {/* Active Collection / Chapter Banner */}
      {collectionBanner && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#0D6E5E]/30 bg-emerald-50/85 px-4 py-3 text-sm dark:border-emerald-700/60 dark:bg-emerald-950/40">
          <div className="flex items-start gap-2">
            <BookMarked className="mt-0.5 h-4 w-4 shrink-0 text-[#0D6E5E] dark:text-emerald-300" />
            <div>
              <p className="font-bold text-[#0D6E5E] dark:text-emerald-200">
                {collectionBanner.title}
              </p>
              <p className="bn-num text-xs text-slate-600 dark:text-slate-300">
                {collectionBanner.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={collectionBanner.onClear}
            className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
            বর্তমান সংস্করণে ফিরুন
          </button>
        </div>
      )}

      {/* Active Chapter Banner */}
      {!collectionBanner && topic && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#0D6E5E]/30 bg-emerald-50/80 px-4 py-3 text-sm dark:border-emerald-700/60 dark:bg-emerald-950/35">
          <div className="flex items-center gap-2 font-semibold text-[#0D6E5E] dark:text-emerald-300">
            <BookMarked className="h-4 w-4" />
            <span>অধ্যায়ভিত্তিক অনুশীলন: {topic}</span>
          </div>
          <button
            type="button"
            onClick={() => setTopic('')}
            className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
            সব অধ্যায় দেখান
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="surface-card rounded-2xl p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="study-search"
              name="studySearch"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
                setSingleIndex(0);
              }}
              placeholder="প্রশ্ন, অপশন, টপিক বা নম্বর খুঁজুন..."
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-9 text-base text-slate-900 caret-[#0D6E5E] placeholder:text-slate-400 focus:border-[#0D6E5E] focus:bg-white focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:caret-emerald-400"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setRevealAll((r) => !r)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                revealAll
                  ? 'border-[#0D6E5E] bg-[#0D6E5E] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-[#0D6E5E]/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {revealAll ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {revealAll ? 'সব বিশ্লেষণ খোলা' : 'সব বিশ্লেষণ দেখান'}
            </button>

            <div className="inline-flex overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setLayoutMode('list')}
                title="তালিকা ভিউ"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                  layoutMode === 'list'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">তালিকা</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLayoutMode('single');
                  setSingleIndex(0);
                }}
                title="একটি করে প্রশ্ন ভিউ"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                  layoutMode === 'single'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Square className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">ফোকাস</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setJumpOpen((o) => !o)}
              className="bn-num inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-[#0D6E5E]/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              ১–{toBanglaDigits(questions.length)}
            </button>
          </div>
        </div>

        {/* Subject Pills */}
        <div className="no-scrollbar mt-3 flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
          <button
            type="button"
            onClick={() => {
              setSubject('all');
              setTopic('');
              setPage(1);
              setSingleIndex(0);
            }}
            className={`bn-num shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition sm:py-1 ${
              subject === 'all'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            সব বিষয় ({toBanglaDigits(questions.length)})
          </button>
          {SUBJECTS.map((s) => {
            const count = questions.filter((q) => q.subject === s.key).length;
            const active = subject === s.key;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => {
                  setSubject(s.key);
                  setTopic('');
                  setPage(1);
                  setSingleIndex(0);
                }}
                className={`bn-num shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition sm:py-1 ${
                  active
                    ? 'text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
                style={active ? { backgroundColor: s.color } : undefined}
              >
                {s.shortBn} ({toBanglaDigits(count)})
              </button>
            );
          })}
        </div>

        {/* Secondary Filter Selects */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
            <select
              id="study-difficulty"
              name="difficulty"
              value={difficulty}
              onChange={(e) => {
                setDifficulty(e.target.value as DifficultyLevel | 'all');
                setPage(1);
                setSingleIndex(0);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-[#0D6E5E] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="all">সব কাঠিন্য</option>
              <option value="easy">সহজ (৭৫%+)</option>
              <option value="medium">মাঝারি (৫৫–৭৪%)</option>
              <option value="hard">কঠিন (&lt;৫৫%)</option>
              <option value="disputed">বাতিল / বিতর্কিত</option>
            </select>

            <select
              id="study-status"
              name="status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as StatusFilter);
                setPinnedIds(new Set());
                setPage(1);
                setSingleIndex(0);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-[#0D6E5E] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="all">সব অবস্থা</option>
              <option value="repeated">শুধু পুনরাবৃত্ত প্রশ্ন</option>
              <option value="unread">পড়া বাকি আছে</option>
              <option value="unanswered">অনুত্তরিত</option>
              <option value="correct">সঠিক দিয়েছি</option>
              <option value="wrong">ভুল দিয়েছি</option>
              <option value="bookmarked">বুকমার্ক করা</option>
            </select>

            <select
              id="study-sort"
              name="sortBy"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as SortKey);
                setPage(1);
                setSingleIndex(0);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-[#0D6E5E] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="number">
                {collectionBanner ? 'ক্রম: নতুন থেকে পুরোনো' : `ক্রম: প্রশ্ন ১–${toBanglaDigits(questions.length)}`}
              </option>
              <option value="trap">সর্বোচ্চ ফাঁদ আগে</option>
              <option value="hardest">সবচেয়ে কঠিন আগে</option>
              <option value="skipped">সবচেয়ে বেশি স্কিপ আগে</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="font-semibold text-rose-600 hover:underline dark:text-rose-400"
              >
                ফিল্টার রিসেট
              </button>
            )}
          </div>

          <span className="bn-num text-xs font-medium text-slate-600 dark:text-slate-400">
            দেখানো হচ্ছে <strong>{toBanglaDigits(filtered.length)}</strong>টি প্রশ্ন
          </span>
        </div>

        {/* Color-Coded Question Jump Grid */}
        {jumpOpen && questions.length > 0 && (
          <div className="animate-panel-reveal mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
              <div className="bn-num flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  সরাসরি প্রশ্নে যেতে বক্সে ক্লিক করুন:
                </span>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-[#0D6E5E] dark:bg-emerald-950/50 dark:text-emerald-300">
                  কভারেজ: {toBanglaDigits(gridStats.covered)} / {toBanglaDigits(gridStats.validTotal)} ({toBanglaDigits(gridStats.coveragePct)}%)
                </span>
              </div>
              <div className="bn-num flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> সঠিক ({toBanglaDigits(gridStats.correct)})
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> ভুল ({toBanglaDigits(gridStats.wrong)})
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> পড়া ({toBanglaDigits(gridStats.readOnly)})
                </span>
                {gridStats.cancelled > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-purple-500" /> বাতিল ({toBanglaDigits(gridStats.cancelled)})
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-slate-200 dark:bg-slate-700" /> বাকি
                </span>
              </div>
            </div>
            {/* Compact BCS-edition coverage bar */}
            <div className="mb-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-[#0D6E5E] transition-all duration-500 dark:bg-emerald-500"
                style={{ width: `${gridStats.coveragePct}%` }}
              />
            </div>
            <div className="grid max-h-[168px] grid-cols-[repeat(auto-fill,minmax(36px,1fr))] gap-1.5 overflow-y-auto pr-0.5 sm:max-h-[200px]">
              {questions.map((q, idx) => {
                const { ans, isRead, viaAlias } = getEffectiveStatus(q);
                const isBookmarked = progress.bookmarks.includes(q.id);
                const displayNum = collectionBanner ? idx + 1 : q.number;
                const isCurrent =
                  layoutMode === 'single' && filtered[safeSingleIndex]?.id === q.id;
                const aliasEd = viaAlias ? viaAlias.match(/^bcs(\d+)-/)?.[1] : null;

                let cls =
                  'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700';
                if (q.isCancelled) {
                  cls = 'bg-purple-500 text-white hover:bg-purple-600';
                } else if (ans?.isCorrect) {
                  cls = 'bg-emerald-500 text-white hover:bg-emerald-600';
                } else if (ans && !ans.isCorrect) {
                  cls = 'bg-rose-500 text-white hover:bg-rose-600';
                } else if (isRead) {
                  cls = 'bg-sky-500 text-white hover:bg-sky-600';
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    title={`${collectionBanner ? `প্রশ্ন ${toBanglaDigits(displayNum)} (${q.examId.replace('bcs-', '')}তম • মূল ${toBanglaDigits(q.number)})` : `প্রশ্ন ${toBanglaDigits(q.number)}`}${aliasEd ? ` • ${toBanglaDigits(aliasEd)}তম বিসিএস/অধ্যায় থেকে সম্পন্ন` : ''}${isBookmarked ? ' • বুকমার্ক করা' : ''}`}
                    onClick={() => jumpToQuestion(q, idx)}
                    className={`bn-num relative flex h-8 items-center justify-center rounded-lg text-[11.5px] font-bold transition hover:scale-105 ${cls} ${
                      isCurrent
                        ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white dark:ring-offset-[#151C24]'
                        : ''
                    }`}
                  >
                    {toBanglaDigits(displayNum)}
                    {isBookmarked && (
                      <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-amber-300 ring-1 ring-amber-600" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Questions List */}
      {visibleList.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center">
          <p className="text-base font-semibold text-slate-800 dark:text-slate-100">
            কোনো প্রশ্ন পাওয়া যায়নি
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            সার্চ বা ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 rounded-xl bg-[#0D6E5E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#095649]"
          >
            সব প্রশ্ন দেখুন
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleList.map((q, idx) => {
            const eff = getEffectiveStatus(q);
            return (
              <QuestionCard
                key={q.id}
                question={q}
                displayNumber={
                  collectionBanner
                    ? layoutMode === 'single'
                      ? safeSingleIndex + 1
                      : (safePage - 1) * PAGE_SIZE + idx + 1
                    : undefined
                }
                answer={eff.ans}
                isRead={eff.isRead}
                isBookmarked={progress.bookmarks.includes(q.id)}
                note={progress.notes[q.id] ?? ''}
                feedback={progress.feedback.find((f) => f.questionId === q.id)}
                forceReveal={revealAll}
                onSelectOption={(qId, selectedIdx, isCorrect) => {
                  pinQuestion(qId);
                  onSelectOption(qId, selectedIdx, isCorrect);
                }}
                onToggleRead={(qId) => {
                  pinQuestion(qId);
                  onToggleRead(eff.viaAlias ?? qId);
                }}
                onMarkRead={(qId) => {
                  pinQuestion(qId);
                  onMarkRead(qId);
                }}
                onClearAnswer={(qId) => {
                  pinQuestion(qId);
                  onClearAnswer(eff.viaAlias ?? qId);
                }}
                onToggleBookmark={onToggleBookmark}
                onSaveNote={onSaveNote}
                onOpenFeedback={onOpenFeedback}
              />
            );
          })}
        </div>
      )}

      {/* Pagination / Focus Nav */}
      {filtered.length > 0 && (
        <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
          {layoutMode === 'single' ? (
            <>
              <button
                type="button"
                disabled={safeSingleIndex <= 0}
                onClick={() => {
                  setSingleIndex((i) => Math.max(0, i - 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-4 w-4" />
                পূর্ববর্তী প্রশ্ন
              </button>
              <span className="bn-num text-xs font-semibold text-slate-600 dark:text-slate-300">
                {toBanglaDigits(safeSingleIndex + 1)} / {toBanglaDigits(filtered.length)}
              </span>
              <button
                type="button"
                disabled={safeSingleIndex >= filtered.length - 1}
                onClick={() => {
                  setSingleIndex((i) => Math.min(filtered.length - 1, i + 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-[#0D6E5E] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#095649] disabled:cursor-not-allowed disabled:opacity-40"
              >
                পরবর্তী প্রশ্ন
                <ChevronRight className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <span className="bn-num text-xs text-slate-600 dark:text-slate-400">
                পৃষ্ঠা <strong>{toBanglaDigits(safePage)}</strong> /{' '}
                {toBanglaDigits(totalPages)} ({toBanglaDigits((safePage - 1) * PAGE_SIZE + 1)}–
                {toBanglaDigits(Math.min(safePage * PAGE_SIZE, filtered.length))})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
                >
                  <ChevronLeft className="h-4 w-4" />
                  আগের
                </button>
                <div className="hidden items-center gap-1 sm:flex">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setPage(p);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`bn-num h-8 w-8 rounded-lg text-xs font-semibold transition ${
                        p === safePage
                          ? 'bg-[#0D6E5E] text-white'
                          : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {toBanglaDigits(p)}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => {
                    setPage((p) => Math.min(totalPages, p + 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
                >
                  পরের
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
