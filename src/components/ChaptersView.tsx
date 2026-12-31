import { useState, useMemo } from 'react';
import {
  BookMarked,
  AlertTriangle,
  CheckCircle2,
  Repeat,
  ArrowRight,
  Lock,
  Search,
  Sparkles,
} from 'lucide-react';
import type { Question, SubjectKey, UserProgressState } from '../types/question';
import { SUBJECTS, SUBJECT_MAP, toBanglaDigits } from '../data/exams';

interface ChaptersViewProps {
  questions: Question[];
  progress: UserProgressState;
  onPracticeChapter: (subject: SubjectKey, topic: string) => void;
}

const UPCOMING_CHAPTERS = [
  {
    subjectBn: 'বাংলা সাহিত্য',
    title: 'চর্যাপদ (প্রাচীন যুগ)',
    note: '১১তম–৫০তম বিসিএস যুক্ত হলে এই অধ্যায়ের সব প্রশ্ন একসাথে অনুশীলন করতে পারবেন।',
  },
  {
    subjectBn: 'বাংলা সাহিত্য',
    title: 'মঙ্গলকাব্য ও বৈষ্ণব পদাবলি',
    note: 'মধ্যযুগের সব বিসিএস প্রিলি প্রশ্ন অধ্যায়ভিত্তিকভাবে যুক্ত হবে।',
  },
  {
    subjectBn: 'বাংলাদেশ বিষয়াবলি',
    title: 'ভাষা আন্দোলন ও ১৯৫২–১৯৭০',
    note: 'সকল বিসিএস-এর প্রিলিমিনারি প্রশ্ন ক্রম অনুসারে সাজানো থাকবে।',
  },
  {
    subjectBn: 'আন্তর্জাতিক বিষয়াবলি',
    title: 'পরিবেশ ও জলবায়ু চুক্তি (COP, প্যারিস)',
    note: 'সাম্প্রতিক ও বিগত বিসিএস-এর সব প্রশ্ন এক ক্লিকে রিভিশন।',
  },
];

export function ChaptersView({ questions, progress, onPracticeChapter }: ChaptersViewProps) {
  const [selectedSubject, setSelectedSubject] = useState<SubjectKey | 'all'>('all');
  const [search, setSearch] = useState('');
  const [onlyNeedsRevision, setOnlyNeedsRevision] = useState(false);

  const chapters = useMemo(() => {
    const map = new Map<
      string,
      {
        subject: SubjectKey;
        topic: string;
        qs: Question[];
        readCount: number;
        attemptedCount: number;
        correctCount: number;
        wrongCount: number;
        repeatCount: number;
        highRepeatCount: number;
      }
    >();

    for (const q of questions) {
      const key = `${q.subject}::${q.topic}`;
      if (!map.has(key)) {
        map.set(key, {
          subject: q.subject,
          topic: q.topic,
          qs: [],
          readCount: 0,
          attemptedCount: 0,
          correctCount: 0,
          wrongCount: 0,
          repeatCount: 0,
          highRepeatCount: 0,
        });
      }
      const entry = map.get(key)!;
      entry.qs.push(q);
      if (progress.readIds.includes(q.id)) entry.readCount++;
      const ans = progress.answers[q.id];
      if (ans) {
        entry.attemptedCount++;
        if (ans.isCorrect) entry.correctCount++;
        else entry.wrongCount++;
      }
      if (q.repeatedIn && q.repeatedIn.length > 1) entry.repeatCount++;
      if (q.repeatRisk === 'high') entry.highRepeatCount++;
    }

    return Array.from(map.values())
      .map((c) => {
        const accuracy =
          c.attemptedCount > 0 ? Math.round((c.correctCount / c.attemptedCount) * 100) : null;
        const needsRevision = c.wrongCount > 0 && (accuracy ?? 100) < 75;
        return { ...c, accuracy, needsRevision };
      })
      .filter((c) => {
        if (selectedSubject !== 'all' && c.subject !== selectedSubject) return false;
        if (onlyNeedsRevision && !c.needsRevision) return false;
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
        if (a.needsRevision !== b.needsRevision) return a.needsRevision ? -1 : 1;
        if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
        if (b.repeatCount !== a.repeatCount) return b.repeatCount - a.repeatCount;
        return b.qs.length - a.qs.length;
      });
  }, [questions, progress, selectedSubject, search, onlyNeedsRevision]);

  const totalRevisionChapters = useMemo(() => {
    const map = new Map<string, { attempted: number; correct: number; wrong: number }>();
    for (const q of questions) {
      const k = `${q.subject}::${q.topic}`;
      if (!map.has(k)) map.set(k, { attempted: 0, correct: 0, wrong: 0 });
      const ans = progress.answers[q.id];
      if (ans) {
        const e = map.get(k)!;
        e.attempted++;
        if (ans.isCorrect) e.correct++;
        else e.wrong++;
      }
    }
    return Array.from(map.values()).filter(
      (v) => v.wrong > 0 && Math.round((v.correct / v.attempted) * 100) < 75
    ).length;
  }, [questions, progress]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              স্মার্ট অধ্যায়ভিত্তিক অনুশীলন ও রিভিশন
            </div>
            <h1 className="mt-2.5 text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
              টপিক বেছে নিয়ে বিগত বিসিএস প্রশ্ন অনুশীলন করুন
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              কোনো একটি অধ্যায় পড়া শেষ হলে শুধু সেই অধ্যায়ের বিসিএস প্রশ্নগুলো আলাদাভাবে অনুশীলন করুন,
              কতগুলো পড়া হলো দেখুন এবং নিয়মিত ভুল হওয়া অধ্যায়গুলো দ্রুত রিভিশন দিন।
            </p>
          </div>
          <div className="grid shrink-0 grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900">
              <p className="bn-num text-xl font-bold text-slate-900 dark:text-white">
                {toBanglaDigits(chapters.length)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">অধ্যায় / টপিক</p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 dark:border-emerald-800/60 dark:bg-emerald-950/30">
              <p className="bn-num text-xl font-bold text-[#0D6E5E] dark:text-emerald-300">
                {toBanglaDigits(progress.readIds.length)}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">পড়া হয়েছে</p>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2.5 dark:border-rose-800/60 dark:bg-rose-950/30">
              <p className="bn-num text-xl font-bold text-rose-700 dark:text-rose-300">
                {toBanglaDigits(totalRevisionChapters)}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">রিভিশন দরকার</p>
            </div>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="অধ্যায় বা টপিক খুঁজুন (যেমন: বানান শুদ্ধি, মুক্তিযুদ্ধ, মৌলিক সংখ্যা)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 focus:border-[#0D6E5E] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="button"
            onClick={() => setOnlyNeedsRevision((v) => !v)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              onlyNeedsRevision
                ? 'border-rose-500 bg-rose-600 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:border-rose-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            শুধু রিভিশন দরকার ({toBanglaDigits(totalRevisionChapters)})
          </button>
        </div>

        {/* Subject Pills */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedSubject('all')}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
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
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                selectedSubject === s.key
                  ? 'text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
              style={selectedSubject === s.key ? { backgroundColor: s.color } : undefined}
            >
              {s.nameBn}
            </button>
          ))}
        </div>
      </section>

      {/* Active Chapter Cards */}
      {chapters.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center">
          <p className="text-base font-semibold text-slate-800 dark:text-slate-100">
            কোনো অধ্যায় পাওয়া যায়নি
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            অন্য কোনো নাম লিখে খুঁজুন অথবা ‘শুধু রিভিশন দরকার’ ফিল্টারটি বন্ধ করুন।
          </p>
        </div>
      ) : (
        <section className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {chapters.map((c) => {
            const sm = SUBJECT_MAP[c.subject];
            const readPct = Math.round((c.readCount / c.qs.length) * 100);
            return (
              <div
                key={`${c.subject}::${c.topic}`}
                className={`surface-card flex flex-col justify-between rounded-2xl p-4 transition hover:shadow-sm ${
                  c.needsRevision ? 'border-rose-300/90 dark:border-rose-800/70' : ''
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${sm.badgeClass}`}>
                      {sm.nameBn}
                    </span>
                    <div className="flex items-center gap-1">
                      {c.needsRevision && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                          <AlertTriangle className="h-3 w-3" />
                          রিভিশন দরকার
                        </span>
                      )}
                      {c.repeatCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          <Repeat className="h-3 w-3" />
                          পুনরাবৃত্ত
                        </span>
                      )}
                    </div>
                  </div>

                  <h3 className="mt-2.5 flex items-start gap-2 text-base font-bold text-slate-900 dark:text-white">
                    <BookMarked className="mt-0.5 h-4 w-4 shrink-0 text-[#0D6E5E] dark:text-emerald-400" />
                    <span>{c.topic}</span>
                  </h3>

                  <div className="mt-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                      <span>
                        পড়া হয়েছে:{' '}
                        <strong className="bn-num">
                          {toBanglaDigits(c.readCount)} / {toBanglaDigits(c.qs.length)}
                        </strong>
                      </span>
                      <span className="bn-num font-semibold text-[#0D6E5E] dark:text-emerald-400">
                        {toBanglaDigits(readPct)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-[#0D6E5E] transition-all duration-300"
                        style={{ width: `${readPct}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11.5px]">
                      {c.attemptedCount > 0 ? (
                        <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                          সঠিকতা <strong className="bn-num">{toBanglaDigits(c.accuracy ?? 0)}%</strong>
                          {c.wrongCount > 0 && (
                            <span className="text-rose-600 dark:text-rose-400">
                              {' '}
                              (ভুল <span className="bn-num">{toBanglaDigits(c.wrongCount)}</span>টি)
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="text-slate-400">এখনো অনুশীলন হয়নি</span>
                      )}
                      {c.highRepeatCount > 0 && (
                        <span className="text-indigo-600 dark:text-indigo-300">
                          অতি গুরুত্বপূর্ণ
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onPracticeChapter(c.subject, c.topic)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#0D6E5E]/30 bg-emerald-50/70 py-2 text-xs font-bold text-[#0D6E5E] transition hover:bg-[#0D6E5E] hover:text-white dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-700 dark:hover:text-white"
                >
                  এই অধ্যায় অনুশীলন করুন
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* Vision Preview: Upcoming Popular Chapters (Charyapad, etc.) */}
      <section className="surface-card rounded-2xl p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              আসন্ন জনপ্রিয় অধ্যায়সমূহ (১১তম–৫০তম বিসিএস যোগ হলে সক্রিয় হবে)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              যেমন: আপনি ‘চর্যাপদ’ পড়ে শেষ করেই বিগত সব বিসিএস-এর চর্যাপদ সংক্রান্ত প্রশ্ন এক জায়গায় অনুশীলন
              করতে পারবেন।
            </p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {UPCOMING_CHAPTERS.map((u) => (
            <div
              key={u.title}
              className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-900/40"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {u.subjectBn}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                  <Lock className="h-2.5 w-2.5" />
                  পরবর্তী ধাপ
                </span>
              </div>
              <p className="mt-1.5 text-sm font-bold text-slate-800 dark:text-slate-100">
                {u.title}
              </p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500 dark:text-slate-400">
                {u.note}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
