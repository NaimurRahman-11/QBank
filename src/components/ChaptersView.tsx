import { useState, useMemo, useRef, useCallback } from 'react';
import {
  BookMarked,
  AlertTriangle,
  Repeat,
  ArrowRight,
  Search,
  Sparkles,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
} from 'lucide-react';
import type {
  GlobalChapterEntry,
  Question,
  SubjectKey,
  UserProgressState,
} from '../types/question';
import { SUBJECTS, SUBJECT_MAP, toBanglaDigits } from '../data/exams';

// Serialized study order: Literature first, then Grammar (for both Bangla & English)
const CHAPTER_SUBGROUPS: Partial<
  Record<
    SubjectKey,
    { label: string; isEn?: boolean; topics: string[] }[]
  >
> = {
  bangla: [
    {
      label: 'বাংলা সাহিত্য (Literature)',
      topics: [
        'চর্যাপদ ও প্রাচীন যুগ',
        'মধ্যযুগ ও মঙ্গলকাব্য',
        'রবীন্দ্রনাথ ঠাকুর',
        'কাজী নজরুল ইসলাম',
        'আধুনিক বাংলা সাহিত্য ও লেখক',
      ],
    },
    {
      label: 'বাংলা ব্যাকরণ ও ভাষা (Grammar)',
      topics: [
        'শব্দভান্ডার ও ধ্বনিতত্ত্ব',
        'বানান ও বাক্য শুদ্ধি',
        'সন্ধি বিচ্ছেদ',
        'উপসর্গ, প্রত্যয় ও ধাতু',
        'সমাস',
        'কারক ও বিভক্তি',
        'বাংলা ব্যাকরণ ও বাক্যতত্ত্ব',
        'বাগধারা, প্রবাদ ও এককথায় প্রকাশ',
      ],
    },
  ],
  english: [
    {
      label: 'English Literature',
      isEn: true,
      topics: ['English Literature'],
    },
    {
      label: 'English Language & Grammar',
      isEn: true,
      topics: [
        'Parts of Speech',
        'Tense & Conditionals',
        'Voice & Narration',
        'Prepositions',
        'Grammar & Usage',
        'Sentence Correction',
        'Spelling',
        'Synonyms & Antonyms',
        'Idioms & Phrases',
      ],
    },
  ],
};

interface ChaptersViewProps {
  globalChapters: GlobalChapterEntry[];
  editionQuestions: Question[];
  selectedEdition: number;
  progress: UserProgressState;
  duplicateAliases?: Record<string, string[]>;
  onPracticeGlobalChapter: (subject: SubjectKey, topic: string) => void;
}

export function ChaptersView({
  globalChapters,
  editionQuestions,
  selectedEdition,
  progress,
  duplicateAliases,
  onPracticeGlobalChapter,
}: ChaptersViewProps) {
  const [selectedSubject, setSelectedSubject] = useState<SubjectKey | 'all'>('all');
  const [search, setSearch] = useState('');
  const [onlyRepeats, setOnlyRepeats] = useState(false);
  // Exclusive single-drawer accordion: only one subject open at a time!
  const [expandedSubject, setExpandedSubject] = useState<SubjectKey | null>('bangla');
  const cardRefs = useRef<Partial<Record<SubjectKey, HTMLDivElement | null>>>({});

  const scrollCardIntoView = useCallback((key: SubjectKey) => {
    // Wait for React to commit the collapse of the previous drawer before measuring target Y
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = cardRefs.current[key];
        if (!el) return;
        const navOffset = 76; // clears sticky header with breathing room
        const rect = el.getBoundingClientRect();
        const targetTop = Math.max(0, rect.top + window.scrollY - navOffset);
        window.scrollTo({ top: targetTop, behavior: 'smooth' });
      });
    });
  }, []);

  const allEntries: GlobalChapterEntry[] = useMemo(() => {
    if (globalChapters.length > 0) return globalChapters;
    const m = new Map<string, GlobalChapterEntry>();
    for (const q of editionQuestions) {
      const k = `${q.subject}::${q.topic}`;
      if (!m.has(k)) {
        m.set(k, {
          subject: q.subject,
          topic: q.topic,
          totalCount: 0,
          repeatCount: 0,
          editions: [selectedEdition],
        });
      }
      const e = m.get(k)!;
      e.totalCount++;
      if (q.repeatedIn && q.repeatedIn.length > 1) e.repeatCount++;
    }
    return [...m.values()];
  }, [globalChapters, editionQuestions, selectedEdition]);

  const readSet = useMemo(() => new Set(progress.readIds), [progress.readIds]);

  // Count a question as read if it OR any exact repeat copy across all 37 BCS editions was read
  const isReadAnyEdition = useCallback(
    (id: string) => {
      if (readSet.has(id) || progress.answers[id] !== undefined) return true;
      const aliases = duplicateAliases?.[id];
      if (!aliases) return false;
      return aliases.some((aid) => readSet.has(aid) || progress.answers[aid] !== undefined);
    },
    [readSet, progress.answers, duplicateAliases]
  );

  // Group chapters cleanly under official BCS subjects
  const subjectGroups = useMemo(() => {
    const term = search.trim().toLowerCase();
    return SUBJECTS.map((meta) => {
      if (selectedSubject !== 'all' && meta.key !== selectedSubject) return null;
      const items = allEntries
        .filter((c) => {
          if (c.subject !== meta.key) return false;
          if (onlyRepeats && c.repeatCount === 0) return false;
          if (term) {
            return (
              c.topic.toLowerCase().includes(term) ||
              meta.nameBn.toLowerCase().includes(term) ||
              meta.nameEn.toLowerCase().includes(term) ||
              meta.shortBn.toLowerCase().includes(term)
            );
          }
          return true;
        })
        .sort((a, b) => {
          if (b.repeatCount !== a.repeatCount) return b.repeatCount - a.repeatCount;
          return b.totalCount - a.totalCount;
        });

      if (items.length === 0) return null;

      const totalQuestions = items.reduce((s, c) => s + c.totalCount, 0);
      const totalRepeats = items.reduce((s, c) => s + c.repeatCount, 0);
      const totalRead = items.reduce((s, c) => {
        if (c.questionIds) {
          return s + c.questionIds.filter((id) => isReadAnyEdition(id)).length;
        }
        return s + editionQuestions.filter((q) => q.subject === c.subject && q.topic === c.topic && isReadAnyEdition(q.id)).length;
      }, 0);
      return { meta, items, totalQuestions, totalRepeats, totalRead };
    }).filter(Boolean) as {
      meta: (typeof SUBJECTS)[number];
      items: GlobalChapterEntry[];
      totalQuestions: number;
      totalRepeats: number;
      totalRead: number;
    }[];
  }, [allEntries, search, selectedSubject, onlyRepeats, isReadAnyEdition, editionQuestions]);

  const toggleSubject = (key: SubjectKey) => {
    setExpandedSubject((prev) => {
      const next = prev === key ? null : key;
      if (next) scrollCardIntoView(next);
      return next;
    });
  };

  const totalQs = allEntries.reduce((s, c) => s + c.totalCount, 0);
  const charyapadEntry = allEntries.find((c) => c.topic.includes('চর্যাপদ'));

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="surface-card rounded-2xl p-4 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              বিষয়ভিত্তিক সাজানো অধ্যায়সমূহ (১০ম–৫০তম বিসিএস)
            </div>
            <h1 className="mt-2.5 text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
              বিষয় খুলে পছন্দের অধ্যায়ের সব বিসিএস প্রশ্ন অনুশীলন করুন
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-400">
              সবগুলো অধ্যায়কে ১০টি মূল বিষয়ের ভেতর সুন্দরভাবে সাজানো হয়েছে। কোনো বিষয় খুললেই তার সব
              অধ্যায় ও পুনরাবৃত্ত প্রশ্ন সংখ্যা দেখা যাবে।
            </p>
            {charyapadEntry && (
              <button
                type="button"
                onClick={() => onPracticeGlobalChapter(charyapadEntry.subject, charyapadEntry.topic)}
                className="bn-num mt-3 inline-flex items-center gap-2 rounded-xl bg-[#0D6E5E] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#095649]"
              >
                <BookMarked className="h-4 w-4" />
                দ্রুত শুরু: চর্যাপদ ও প্রাচীন যুগ ({toBanglaDigits(charyapadEntry.totalCount)}টি •{' '}
                {toBanglaDigits(charyapadEntry.editions.length)}টি বিসিএস) →
              </button>
            )}
          </div>

          <div className="grid shrink-0 grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900">
              <p className="bn-num text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
                {toBanglaDigits(allEntries.length)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">মোট অধ্যায়</p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 dark:border-emerald-800/60 dark:bg-emerald-950/30">
              <p className="bn-num text-lg font-bold text-[#0D6E5E] sm:text-xl dark:text-emerald-300">
                {toBanglaDigits(totalQs)}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">মোট প্রশ্ন</p>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2.5 dark:border-blue-800/60 dark:bg-blue-950/30">
              <p className="bn-num text-lg font-bold text-blue-700 sm:text-xl dark:text-blue-300">
                {toBanglaDigits(progress.readIds.length)}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">পড়া হয়েছে</p>
            </div>
          </div>
        </div>

        {/* Search & Controls */}
        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="chapter-search"
              name="chapterSearch"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="অধ্যায় বা টপিক খুঁজুন (যেমন: চর্যাপদ, সংবিধান, মুক্তিযুদ্ধ, সমাস)..."
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#0D6E5E] focus:bg-white focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyRepeats((v) => !v)}
              className={`inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition sm:flex-initial ${
                onlyRepeats
                  ? 'border-amber-500 bg-amber-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-amber-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Repeat className="h-3.5 w-3.5" />
              পুনরাবৃত্ত
            </button>
          </div>
        </div>

        {/* Subject Filter Pills (single clean scrollable row on mobile!) */}
        <div className="no-scrollbar mt-3 flex flex-nowrap gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
          <button
            type="button"
            onClick={() => setSelectedSubject('all')}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition sm:py-1 ${
              selectedSubject === 'all'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            সব বিষয়
          </button>
          {SUBJECTS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => {
                setSelectedSubject(s.key);
                setExpandedSubject(s.key);
                scrollCardIntoView(s.key);
              }}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition sm:py-1 ${
                selectedSubject === s.key
                  ? 'text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
              style={selectedSubject === s.key ? { backgroundColor: s.color } : undefined}
            >
              {s.shortBn}
            </button>
          ))}
        </div>
      </section>

      {/* SUBJECT-BASED ORGANIZED ACCORDIONS */}
      {subjectGroups.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center">
          <AlertTriangle className="mx-auto h-7 w-7 text-amber-500" />
          <p className="mt-2 text-base font-semibold text-slate-800 dark:text-slate-100">
            কোনো অধ্যায় পাওয়া যায়নি
          </p>
        </div>
      ) : (
        <section className="space-y-3">
          {subjectGroups.map(({ meta, items, totalQuestions, totalRepeats, totalRead }) => {
            const isOpen =
              search.trim().length > 0 ||
              selectedSubject !== 'all' ||
              expandedSubject === meta.key;
            const subjPct = totalQuestions > 0 ? Math.round((totalRead / totalQuestions) * 100) : 0;

            return (
              <div
                key={meta.key}
                ref={(el) => {
                  cardRefs.current[meta.key] = el;
                }}
                className="surface-card scroll-mt-20 overflow-hidden rounded-2xl transition-shadow hover:shadow-xs sm:scroll-mt-24"
              >
                {/* Accordion Subject Header */}
                <button
                  type="button"
                  onClick={() => toggleSubject(meta.key)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50/80 sm:px-5 sm:py-4 dark:hover:bg-slate-900/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white shadow-xs ${
                        meta.key === 'english' ? 'font-en' : ''
                      }`}
                      style={{ backgroundColor: meta.color }}
                    >
                      {meta.key === 'english' ? 'E' : meta.shortBn.charAt(0)}
                    </span>
                    <div className="min-w-0">
                      <h2
                        className={`truncate text-sm font-bold text-slate-900 sm:text-base dark:text-white ${
                          meta.key === 'english' ? 'font-en' : ''
                        }`}
                      >
                        {meta.key === 'english' ? 'English Language & Literature' : meta.nameBn}
                      </h2>
                      <p className="bn-num mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{toBanglaDigits(items.length)}টি অধ্যায়</span>
                        <span>•</span>
                        <span>{toBanglaDigits(totalQuestions)}টি প্রশ্ন</span>
                        {totalRead > 0 && (
                          <>
                            <span>•</span>
                            <span className="font-semibold text-[#0D6E5E] dark:text-emerald-400">
                              পড়া হয়েছে {toBanglaDigits(totalRead)}টি ({toBanglaDigits(subjPct)}%)
                            </span>
                          </>
                        )}
                        {totalRepeats > 0 && (
                          <>
                            <span>•</span>
                            <span className="font-semibold text-amber-700 dark:text-amber-400">
                              পুনরাবৃত্ত {toBanglaDigits(totalRepeats)}টি
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-slate-400">
                    <span className="hidden text-xs font-medium sm:inline">
                      {isOpen ? 'বন্ধ করুন' : 'দেখুন'}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="h-5 w-5" />
                    ) : (
                      <ChevronDown className="h-5 w-5" />
                    )}
                  </div>
                </button>

                {/* Chapters Inside Subject */}
                {isOpen && (
                  <div className="animate-panel-reveal border-t border-slate-100 bg-slate-50/50 p-3 sm:p-4 dark:border-slate-800 dark:bg-slate-900/30">
                    {(() => {
                      const renderCard = (c: GlobalChapterEntry) => {
                        const firstEd = c.editions[0];
                        const lastEd = c.editions[c.editions.length - 1];
                        const readCount = c.questionIds
                          ? c.questionIds.filter((id) => isReadAnyEdition(id)).length
                          : editionQuestions.filter(
                              (q) => q.subject === c.subject && q.topic === c.topic && isReadAnyEdition(q.id)
                            ).length;
                        const pct = c.totalCount > 0 ? Math.min(100, Math.round((readCount / c.totalCount) * 100)) : 0;
                        const isComplete = c.totalCount > 0 && readCount >= c.totalCount;

                        return (
                          <button
                            key={`${c.subject}::${c.topic}`}
                            type="button"
                            onClick={() => onPracticeGlobalChapter(c.subject, c.topic)}
                            className={`group flex flex-col justify-between rounded-xl border bg-white p-3.5 text-left transition hover:-translate-y-0.5 hover:shadow-xs dark:bg-[#151C24] ${
                              isComplete
                                ? 'border-emerald-300/90 hover:border-emerald-500 dark:border-emerald-700/70 dark:hover:border-emerald-500'
                                : 'border-slate-200 hover:border-[#0D6E5E]/50 dark:border-slate-800 dark:hover:border-emerald-600/60'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <h3
                                className={`text-sm font-bold leading-snug text-slate-900 group-hover:text-[#0D6E5E] dark:text-white dark:group-hover:text-emerald-300 ${
                                  c.subject === 'english' ? 'font-en' : ''
                                }`}
                              >
                                {c.topic}
                              </h3>
                              {isComplete ? (
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#0D6E5E] dark:group-hover:text-emerald-400" />
                              )}
                            </div>
                            <div className="bn-num mt-2.5 flex flex-wrap items-center justify-between gap-1.5 text-[11.5px] text-slate-500 dark:text-slate-400">
                              <span className="font-semibold text-slate-700 dark:text-slate-300">
                                {toBanglaDigits(c.totalCount)}টি প্রশ্ন •{' '}
                                {toBanglaDigits(firstEd)}–{toBanglaDigits(lastEd)}তম
                              </span>
                              {c.repeatCount > 0 && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                  <Repeat className="h-2.5 w-2.5" />
                                  {toBanglaDigits(c.repeatCount)}
                                </span>
                              )}
                            </div>
                            {/* Per-topic reading completeness progress bar */}
                            <div className="mt-3">
                              <div className="bn-num mb-1 flex items-center justify-between text-[10.5px] font-medium">
                                <span
                                  className={
                                    isComplete
                                      ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                                      : readCount > 0
                                      ? 'text-[#0D6E5E] dark:text-emerald-300'
                                      : 'text-slate-400 dark:text-slate-500'
                                  }
                                >
                                  {isComplete
                                    ? 'সম্পূর্ণ পড়া হয়েছে'
                                    : `${toBanglaDigits(readCount)} / ${toBanglaDigits(c.totalCount)} পড়া হয়েছে`}
                                </span>
                                <span
                                  className={`font-bold ${
                                    isComplete
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : readCount > 0
                                      ? 'text-slate-700 dark:text-slate-300'
                                      : 'text-slate-400 dark:text-slate-500'
                                  }`}
                                >
                                  {toBanglaDigits(pct)}%
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    isComplete ? 'bg-emerald-500' : 'bg-[#0D6E5E] dark:bg-emerald-500'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </button>
                        );
                      };

                      const subgroups = CHAPTER_SUBGROUPS[meta.key];
                      if (!subgroups) {
                        return <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">{items.map(renderCard)}</div>;
                      }

                      const byTopic = new Map(items.map((it) => [it.topic, it]));
                      const placed = new Set<string>();
                      const renderedGroups = subgroups
                        .map((g) => {
                          const groupItems = g.topics
                            .map((t) => byTopic.get(t))
                            .filter((x): x is GlobalChapterEntry => Boolean(x));
                          for (const gi of groupItems) placed.add(gi.topic);
                          return { ...g, groupItems };
                        })
                        .filter((g) => g.groupItems.length > 0);

                      const leftovers = items.filter((it) => !placed.has(it.topic));
                      if (leftovers.length > 0) {
                        renderedGroups.push({
                          label: meta.key === 'english' ? 'Other Topics' : 'অন্যান্য অধ্যায়',
                          isEn: meta.key === 'english',
                          topics: leftovers.map((x) => x.topic),
                          groupItems: leftovers,
                        });
                      }

                      return (
                        <div className="space-y-4">
                          {renderedGroups.map((g) => {
                            const gTotal = g.groupItems.reduce((s, c) => s + c.totalCount, 0);
                            return (
                              <div key={g.label} className="space-y-2">
                                <div className="flex items-center justify-between gap-2 px-0.5">
                                  <h3
                                    className={`text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 ${
                                      g.isEn ? 'font-en' : ''
                                    }`}
                                  >
                                    {g.label}
                                  </h3>
                                  <span className="bn-num rounded-full bg-slate-200/70 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                    {toBanglaDigits(g.groupItems.length)}টি অধ্যায় • {toBanglaDigits(gTotal)}টি প্রশ্ন
                                  </span>
                                </div>
                                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                                  {g.groupItems.map(renderCard)}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}

// Keep reference lint-clean
void SUBJECT_MAP;
