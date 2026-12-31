import { useState, useMemo } from 'react';
import {
  BookMarked,
  AlertTriangle,
  Repeat,
  ArrowRight,
  Search,
  Sparkles,
} from 'lucide-react';
import type {
  GlobalChapterEntry,
  Question,
  SubjectKey,
  UserProgressState,
} from '../types/question';
import { SUBJECTS, SUBJECT_MAP, toBanglaDigits } from '../data/exams';

interface ChaptersViewProps {
  globalChapters: GlobalChapterEntry[];
  editionQuestions: Question[];
  selectedEdition: number;
  progress: UserProgressState;
  onPracticeGlobalChapter: (subject: SubjectKey, topic: string) => void;
}

export function ChaptersView({
  globalChapters,
  editionQuestions,
  selectedEdition,
  progress,
  onPracticeGlobalChapter,
}: ChaptersViewProps) {
  const [selectedSubject, setSelectedSubject] = useState<SubjectKey | 'all'>('all');
  const [search, setSearch] = useState('');
  const [onlyRepeats, setOnlyRepeats] = useState(false);

  // Merge live user progress (readIds / wrong counts) onto the global chapter index
  const chapters = useMemo(() => {
    const source: GlobalChapterEntry[] =
      globalChapters.length > 0
        ? globalChapters
        : (() => {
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
          })();

    return source
      .filter((c) => {
        if (selectedSubject !== 'all' && c.subject !== selectedSubject) return false;
        if (onlyRepeats && c.repeatCount === 0) return false;
        if (search.trim()) {
          const term = search.trim().toLowerCase();
          return (
            c.topic.toLowerCase().includes(term) ||
            SUBJECT_MAP[c.subject].nameBn.toLowerCase().includes(term)
          );
        }
        return true;
      })
      .sort((a, b) => {
        // Prioritize Charyapad match on search, else repeat richness + size
        if (b.repeatCount !== a.repeatCount) return b.repeatCount - a.repeatCount;
        return b.totalCount - a.totalCount;
      });
  }, [globalChapters, editionQuestions, selectedEdition, selectedSubject, search, onlyRepeats]);

  const totalQs = globalChapters.reduce((s, c) => s + c.totalCount, 0) || editionQuestions.length;
  const charyapadEntry = globalChapters.find((c) => c.topic.includes('চর্যাপদ'));

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              সকল বিসিএস (১০ম–৫০তম) মিলিয়ে অধ্যায়ভিত্তিক অনুশীলন
            </div>
            <h1 className="mt-2.5 text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
              যে অধ্যায় পড়েছেন, শুধু সেই অধ্যায়ের সব বিসিএস প্রশ্ন অনুশীলন করুন
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              যেমন: ‘চর্যাপদ’ পড়া শেষ হলে নিচের বাটনে ক্লিক করলেই ১৭তম থেকে ৫০তম বিসিএস পর্যন্ত সকল
              চর্যাপদ সংক্রান্ত প্রশ্ন একসাথে খুলে যাবে!
            </p>
            {charyapadEntry && (
              <button
                type="button"
                onClick={() => onPracticeGlobalChapter(charyapadEntry.subject, charyapadEntry.topic)}
                className="bn-num mt-3 inline-flex items-center gap-2 rounded-xl bg-[#0D6E5E] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#095649]"
              >
                <BookMarked className="h-4 w-4" />
                চর্যাপদ ও প্রাচীন যুগের সব প্রশ্ন ({toBanglaDigits(charyapadEntry.totalCount)}টি •{' '}
                {toBanglaDigits(charyapadEntry.editions.length)}টি বিসিএস) →
              </button>
            )}
          </div>

          <div className="grid shrink-0 grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900">
              <p className="bn-num text-xl font-bold text-slate-900 dark:text-white">
                {toBanglaDigits(globalChapters.length || chapters.length)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">মোট অধ্যায়</p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 dark:border-emerald-800/60 dark:bg-emerald-950/30">
              <p className="bn-num text-xl font-bold text-[#0D6E5E] dark:text-emerald-300">
                {toBanglaDigits(totalQs)}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">মোট প্রশ্ন</p>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2.5 dark:border-blue-800/60 dark:bg-blue-950/30">
              <p className="bn-num text-xl font-bold text-blue-700 dark:text-blue-300">
                {toBanglaDigits(progress.readIds.length)}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">পড়া হয়েছে</p>
            </div>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="chapter-search"
              name="chapterSearch"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="অধ্যায় বা টপিক খুঁজুন (যেমন: চর্যাপদ, সংবিধান, মুক্তিযুদ্ধ, শেক্সপিয়র, সমাস)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 focus:border-[#0D6E5E] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="button"
            onClick={() => setOnlyRepeats((v) => !v)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              onlyRepeats
                ? 'border-amber-500 bg-amber-600 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:border-amber-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" />
            শুধু পুনরাবৃত্ত অধ্যায়
          </button>
        </div>

        {/* Subject Pills */}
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
              onClick={() => setSelectedSubject(s.key)}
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

      {/* Global Chapter Grid */}
      {chapters.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center">
          <AlertTriangle className="mx-auto h-7 w-7 text-amber-500" />
          <p className="mt-2 text-base font-semibold text-slate-800 dark:text-slate-100">
            কোনো অধ্যায় পাওয়া যায়নি
          </p>
        </div>
      ) : (
        <section className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {chapters.slice(0, 90).map((c) => {
            const sm = SUBJECT_MAP[c.subject];
            const firstEd = c.editions[0];
            const lastEd = c.editions[c.editions.length - 1];
            return (
              <div
                key={`${c.subject}::${c.topic}`}
                className="surface-card flex flex-col justify-between rounded-2xl p-4 transition hover:-translate-y-0.5 hover:border-[#0D6E5E]/40 hover:shadow-sm"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${sm.badgeClass}`}>
                      {sm.shortBn}
                    </span>
                    {c.repeatCount > 0 && (
                      <span className="bn-num inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        <Repeat className="h-3 w-3" />
                        {toBanglaDigits(c.repeatCount)}টি পুনরাবৃত্ত
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2.5 flex items-start gap-2 text-base font-bold text-slate-900 dark:text-white">
                    <BookMarked className="mt-0.5 h-4 w-4 shrink-0 text-[#0D6E5E] dark:text-emerald-400" />
                    <span>{c.topic}</span>
                  </h3>

                  <div className="bn-num mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                      মোট {toBanglaDigits(c.totalCount)}টি প্রশ্ন
                    </span>
                    <span className="text-[11.5px] text-slate-500 dark:text-slate-400">
                      {toBanglaDigits(c.editions.length)}টি বিসিএস (
                      {toBanglaDigits(firstEd)}–{toBanglaDigits(lastEd)})
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onPracticeGlobalChapter(c.subject, c.topic)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#0D6E5E]/30 bg-emerald-50/70 py-2 text-xs font-bold text-[#0D6E5E] transition hover:bg-[#0D6E5E] hover:text-white dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-700 dark:hover:text-white"
                >
                  সব বিসিএস প্রশ্ন অনুশীলন করুন
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
