import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  ArrowRight,
  AlertTriangle,
  BookOpenCheck,
  BookMarked,
  CheckCircle2,
  Bookmark,
  Sparkles,
  Lock,
  Timer,
  TrendingUp,
  Layers,
  Repeat,
  Eye,
} from 'lucide-react';
import {
  EXAM_EDITIONS,
  SUBJECTS,
  SUBJECT_MAP,
  getDifficulty,
  getTrapIndex,
  toBanglaDigits,
} from '../data/exams';
import type {
  BcsEditionMeta,
  BcsManifest,
  GlobalChapterEntry,
  Question,
  SubjectKey,
  UserProgressState,
} from '../types/question';

interface DashboardViewProps {
  questions: Question[];
  chapters: GlobalChapterEntry[];
  currentEditionMeta: BcsEditionMeta | null;
  manifest: BcsManifest | null;
  progress: UserProgressState;
  onSelectEdition: (num: number, openStudy?: boolean) => void;
  onJumpToStudy: (opts?: {
    subject?: SubjectKey | 'all';
    topic?: string;
    questionNumber?: number;
    sort?: 'number' | 'hardest' | 'trap' | 'skipped';
    status?: 'all' | 'unanswered' | 'correct' | 'wrong' | 'bookmarked' | 'repeated';
    revealAll?: boolean;
  }) => void;
  onOpenAllRepeats: () => void;
  onOpenChapters: () => void;
  onPracticeChapter: (subject: SubjectKey, topic: string) => void;
  onStartExam: () => void;
}

export function DashboardView({
  questions,
  chapters,
  currentEditionMeta,
  manifest,
  progress,
  onSelectEdition,
  onJumpToStudy,
  onOpenAllRepeats,
  onOpenChapters,
  onPracticeChapter,
  onStartExam,
}: DashboardViewProps) {
  const [pieMode, setPieMode] = useState<'progress' | 'difficulty'>('progress');

  const validQuestions = questions.filter((q) => !q.isCancelled);
  const cancelledCount = questions.length - validQuestions.length;

  const totalBankQuestions = manifest?.totalQuestions ?? questions.length;
  const attemptedIds = Object.keys(progress.answers);
  const attemptedCount = attemptedIds.length;
  const correctCount = attemptedIds.filter((id) => progress.answers[id]?.isCorrect).length;
  const wrongCount = attemptedCount - correctCount;
  const readSet = useMemo(() => new Set(progress.readIds), [progress.readIds]);
  const readCount = readSet.size;
  const editionReadCount = questions.filter((q) => readSet.has(q.id)).length;
  const readOnlyCount = Math.max(
    0,
    progress.readIds.filter((id) => progress.answers[id] === undefined).length
  );
  const remainingCount = Math.max(0, totalBankQuestions - Math.max(readCount, attemptedCount));
  const userAccuracy =
    attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;

  // Map every question ID across ALL 37 editions (10th-50th) to its canonical subject & topic
  const questionMetaMap = useMemo(() => {
    const m = new Map<string, { subject: SubjectKey; topic: string }>();
    for (const c of chapters) {
      if (c.questionIds) {
        for (const qid of c.questionIds) {
          m.set(qid, { subject: c.subject, topic: c.topic });
        }
      }
    }
    for (const q of questions) {
      if (!m.has(q.id)) m.set(q.id, { subject: q.subject, topic: q.topic });
    }
    return m;
  }, [chapters, questions]);

  const avgLiveCorrect = Math.round(
    validQuestions.reduce((acc, q) => acc + q.stats.correctPct, 0) /
      Math.max(1, validQuestions.length)
  );

  // Verified multi-BCS repeats in current edition
  const verifiedRepeats = questions.filter((q) => q.repeatedIn && q.repeatedIn.length > 1);

  // Frequent error topics across ALL 37 editions (10th–50th) — never misses chapter practice errors!
  const weakTopics = useMemo(() => {
    const map = new Map<
      string,
      { subject: SubjectKey; topic: string; attempted: number; correct: number; wrong: number }
    >();
    for (const [qid, ans] of Object.entries(progress.answers)) {
      const meta = questionMetaMap.get(qid);
      if (!meta) continue;
      const key = `${meta.subject}::${meta.topic}`;
      if (!map.has(key)) {
        map.set(key, {
          subject: meta.subject,
          topic: meta.topic,
          attempted: 0,
          correct: 0,
          wrong: 0,
        });
      }
      const item = map.get(key)!;
      item.attempted++;
      if (ans.isCorrect) item.correct++;
      else item.wrong++;
    }
    return Array.from(map.values())
      .filter((t) => t.wrong > 0)
      .map((t) => ({
        ...t,
        accuracy: Math.round((t.correct / t.attempted) * 100),
      }))
      .sort((a, b) => b.wrong - a.wrong || a.accuracy - b.accuracy)
      .slice(0, 5);
  }, [progress.answers, questionMetaMap]);

  // Subject breakdown combining current edition LiveMCQ avg + ALL-TIME user progress!
  const subjectData = useMemo(() => {
    return SUBJECTS.map((s) => {
      const qs = questions.filter((q) => q.subject === s.key);
      const valid = qs.filter((q) => !q.isCancelled && q.stats.correctPct > 0);
      const avgLive =
        valid.length > 0
          ? Math.round(valid.reduce((sum, q) => sum + q.stats.correctPct, 0) / valid.length)
          : 0;

      // All-time progress for this subject across all 5,010 questions
      const totalAllTime = chapters
        .filter((c) => c.subject === s.key)
        .reduce((sum, c) => sum + c.totalCount, 0);
      let attemptedAll = 0;
      let correctAll = 0;
      for (const [qid, ans] of Object.entries(progress.answers)) {
        if (questionMetaMap.get(qid)?.subject === s.key) {
          attemptedAll++;
          if (ans.isCorrect) correctAll++;
        }
      }
      let readAll = 0;
      for (const qid of readSet) {
        if (questionMetaMap.get(qid)?.subject === s.key) readAll++;
      }
      const myPct = attemptedAll > 0 ? Math.round((correctAll / attemptedAll) * 100) : 0;

      return {
        key: s.key,
        name: s.shortBn,
        nameBn: s.nameBn,
        count: totalAllTime > 0 ? totalAllTime : qs.length,
        editionCount: qs.length,
        avgLive,
        attempted: attemptedAll,
        read: readAll,
        myPct,
        color: s.color,
      };
    });
  }, [questions, chapters, progress.answers, readSet, questionMetaMap]);

  // Live all-time user progress donut
  const userProgressPieData = [
    { name: 'সঠিক উত্তর', value: correctCount, color: '#10B981' },
    { name: 'ভুল উত্তর', value: wrongCount, color: '#F43F5E' },
    { name: 'পড়া হয়েছে', value: readOnlyCount, color: '#0EA5E9' },
    { name: 'বাকি আছে', value: remainingCount, color: '#CBD5E1' },
  ].filter((d) => d.value > 0);

  // Difficulty distribution for current edition
  const diffCounts = { easy: 0, medium: 0, hard: 0, disputed: 0 };
  for (const q of questions) {
    diffCounts[getDifficulty(q)] += 1;
  }
  const difficultyData = [
    { name: 'সহজ (৭৫%+)', value: diffCounts.easy, color: '#10B981' },
    { name: 'মাঝারি (৫৫–৭৪%)', value: diffCounts.medium, color: '#F59E0B' },
    { name: 'কঠিন (<৫৫%)', value: diffCounts.hard, color: '#F43F5E' },
    { name: 'বাতিল / বিতর্কিত', value: diffCounts.disputed, color: '#8B5CF6' },
  ];

  // Top 5 Trap questions
  const topTraps = [...validQuestions]
    .map((q) => ({ q, trap: getTrapIndex(q) }))
    .sort((a, b) => b.trap - a.trap)
    .slice(0, 5);

  // Top 3 most skipped
  const mostSkipped = [...validQuestions]
    .sort((a, b) => b.stats.skipPct - a.stats.skipPct)
    .slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-emerald-900/15 bg-gradient-to-br from-[#0D6E5E] via-[#0B5A4D] to-[#083E35] p-6 text-white shadow-sm sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 right-1/3 h-48 w-48 rounded-full bg-emerald-300/15 blur-2xl" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              <span>আমাদের বিশেষত্ব: প্রতিটি প্রশ্নের ৪টি অপশনেরই গভীর বাংলা বিশ্লেষণ</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {currentEditionMeta ? currentEditionMeta.labelBn : '১০ম বিসিএস'} প্রিলিমিনারি প্রশ্ন ব্যাংক ও স্মার্ট বিশ্লেষণ
            </h1>
            <p className="text-sm leading-relaxed text-emerald-50/90 sm:text-base">
              {manifest
                ? `১০ম থেকে ৫০তম বিসিএস-এর মোট ${toBanglaDigits(manifest.totalEditions)}টি পরীক্ষার ${toBanglaDigits(manifest.totalQuestions)}টি প্রশ্ন, ${toBanglaDigits(manifest.totalRepeatedQuestions)}টি স্বয়ংক্রিয়ভাবে শনাক্তকৃত পুনরাবৃত্ত প্রশ্ন এবং অধ্যায়ভিত্তিক রিভিশন—সব এক প্ল্যাটফর্মে।`
                : '১০০টি আসল প্রশ্ন, পরীক্ষার্থীদের প্রকৃত পরিসংখ্যান, অধ্যায়ভিত্তিক অনুশীলন ও স্মার্ট রিভিশন—সব এক প্ল্যাটফর্মে।'}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => onJumpToStudy({ subject: 'all', sort: 'number' })}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#0D6E5E] shadow-sm transition hover:bg-emerald-50"
              >
                <BookOpenCheck className="h-4 w-4" />
                পড়া ও অপশন বিশ্লেষণ শুরু করুন
              </button>
              <button
                type="button"
                onClick={onOpenChapters}
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
              >
                <BookMarked className="h-4 w-4" />
                অধ্যায়ভিত্তিক অনুশীলন
              </button>
              <button
                type="button"
                onClick={onStartExam}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-300/40 bg-amber-400/20 px-4 py-2.5 text-sm font-semibold text-amber-100 backdrop-blur-xs transition hover:bg-amber-400/30"
              >
                <Timer className="h-4 w-4" />
                মডেল টেস্ট দিন
              </button>
            </div>
          </div>

          {/* Mini highlight card */}
          <div className="grid shrink-0 grid-cols-2 gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm sm:min-w-[270px]">
            <div>
              <p className="text-xs text-emerald-100/80">মোট প্রশ্ন (১০ম–৫০তম)</p>
              <p className="bn-num text-2xl font-bold">
                {toBanglaDigits(manifest?.totalQuestions ?? questions.length)}
              </p>
            </div>
            <div>
              <p className="text-xs text-emerald-100/80">মোট বিসিএস সংস্করণ</p>
              <p className="bn-num text-2xl font-bold">
                {toBanglaDigits(manifest?.totalEditions ?? 1)}টি
              </p>
            </div>
            <div>
              <p className="text-xs text-emerald-100/80">পুনরাবৃত্ত প্রশ্ন</p>
              <button
                type="button"
                onClick={onOpenAllRepeats}
                className="bn-num text-left text-base font-bold text-amber-200 underline decoration-amber-300/60 underline-offset-2 hover:text-white"
              >
                {toBanglaDigits(manifest?.totalRepeatedQuestions ?? verifiedRepeats.length)}টি প্রশ্ন
              </button>
            </div>
            <div>
              <p className="text-xs text-emerald-100/80">বর্তমান সংস্করণ</p>
              <p className="bn-num text-base font-semibold">
                {toBanglaDigits(questions.length)}টি • বাতিল {toBanglaDigits(cancelledCount)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="surface-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              পড়া সম্পন্ন
            </span>
            <Eye className="h-4 w-4 text-[#0D6E5E] dark:text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="bn-num text-2xl font-bold text-slate-900 dark:text-white">
              {toBanglaDigits(readCount)}
            </span>
            <span className="bn-num text-sm text-slate-500">/ {toBanglaDigits(totalBankQuestions)}</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-[#0D6E5E] transition-all duration-500"
              style={{
                width: `${Math.min(100, (readCount / Math.max(1, totalBankQuestions)) * 100)}%`,
              }}
            />
          </div>
          <p className="bn-num mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            বর্তমান সংস্করণ: {toBanglaDigits(editionReadCount)} / {toBanglaDigits(questions.length)}
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              আপনার অনুশীলন ও সঠিকতা
            </span>
            <TrendingUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="bn-num text-2xl font-bold text-slate-900 dark:text-white">
              {toBanglaDigits(userAccuracy)}%
            </span>
            <span className="bn-num text-xs text-slate-500 dark:text-slate-400">
              ({toBanglaDigits(correctCount)} সঠিক • {toBanglaDigits(wrongCount)} ভুল)
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            LiveMCQ গড়:{' '}
            <strong className="bn-num">{toBanglaDigits(avgLiveCorrect)}%</strong>
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              পুনরাবৃত্ত প্রশ্ন
            </span>
            <Repeat className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="bn-num text-2xl font-bold text-slate-900 dark:text-white">
              {toBanglaDigits(verifiedRepeats.length)}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">একাধিক বিসিএস-এ</span>
          </div>
          <button
            type="button"
            onClick={() => onJumpToStudy({ status: 'repeated', revealAll: true })}
            className="mt-2 text-xs font-semibold text-amber-700 hover:underline dark:text-amber-400"
          >
            পুনরাবৃত্ত প্রশ্নগুলো দেখুন →
          </button>
        </div>

        <div className="surface-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              সংরক্ষিত ও নোট
            </span>
            <Bookmark className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="bn-num text-2xl font-bold text-slate-900 dark:text-white">
              {toBanglaDigits(progress.bookmarks.length)}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">বুকমার্ক</span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            ব্যক্তিগত নোট:{' '}
            <strong className="bn-num">
              {toBanglaDigits(Object.keys(progress.notes).length)}টি
            </strong>
          </p>
        </div>
      </section>

      {/* SMART REVISION ENGINE: Frequent Errors + Verified Repeats */}
      <section className="grid gap-4 lg:grid-cols-2">
        {/* Frequent Errors & Revision Recommendations */}
        <div className="surface-card rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <AlertTriangle className="h-4 w-4 text-rose-500" />
                নিয়মিত ভুল ও রিভিশন পরামর্শ
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                যেসব অধ্যায়ে আপনি সবচেয়ে বেশি ভুল করছেন—আগে সেগুলো রিভিশন দিন
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenChapters}
              className="text-xs font-semibold text-[#0D6E5E] hover:underline dark:text-emerald-400"
            >
              সব অধ্যায় →
            </button>
          </div>

          {weakTopics.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-5 text-center dark:border-slate-700 dark:bg-slate-900/40">
              <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-500" />
              <p className="mt-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
                {attemptedCount === 0
                  ? 'এখনো কোনো ভুল রেকর্ড হয়নি'
                  : 'দারুণ! কোনো অধ্যায়েই ভুল নেই'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                প্রশ্ন অনুশীলন বা মডেল টেস্ট দিলে আপনার দুর্বল অধ্যায় ও নিয়মিত ভুলগুলো এখানে স্বয়ংক্রিয়ভাবে
                দেখাবে।
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {weakTopics.map((t) => (
                <button
                  key={`${t.subject}::${t.topic}`}
                  type="button"
                  onClick={() => onPracticeChapter(t.subject, t.topic)}
                  className="group flex w-full items-center justify-between gap-3 rounded-xl border border-rose-200/80 bg-rose-50/45 p-3 text-left transition hover:border-rose-400 dark:border-rose-900/60 dark:bg-rose-950/20"
                >
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {SUBJECT_MAP[t.subject].nameBn}
                    </span>
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {t.topic}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <div className="text-right text-xs">
                      <p className="bn-num font-bold text-rose-600 dark:text-rose-400">
                        ভুল {toBanglaDigits(t.wrong)}টি
                      </p>
                      <p className="bn-num text-[11px] text-slate-500 dark:text-slate-400">
                        সঠিকতা {toBanglaDigits(t.accuracy)}%
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-rose-400 transition group-hover:translate-x-0.5" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Verified Multi-BCS Repeated Questions */}
        <div className="surface-card rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Repeat className="h-4 w-4 text-amber-600" />
                প্রমাণিত পুনরাবৃত্ত প্রশ্ন (একাধিক বিসিএস)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                ১০ম বিসিএস-এর যেসব প্রশ্ন পরবর্তী বিসিএস পরীক্ষাতেও সরাসরি বা অনুরূপভাবে এসেছে
              </p>
            </div>
            <button
              type="button"
              onClick={() => onJumpToStudy({ status: 'repeated', revealAll: true })}
              className="text-xs font-semibold text-amber-700 hover:underline dark:text-amber-400"
            >
              সব দেখুন →
            </button>
          </div>

          <div className="space-y-2">
            {verifiedRepeats.slice(0, 5).map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() =>
                  onJumpToStudy({ subject: 'all', questionNumber: q.number, revealAll: true })
                }
                className="group flex w-full items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-amber-50/45 p-2.5 text-left transition hover:border-amber-400 dark:border-amber-800/60 dark:bg-amber-950/20"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="bn-num rounded bg-slate-900 px-1.5 py-0.5 text-[10.5px] font-bold text-white dark:bg-slate-700">
                      প্রশ্ন {toBanglaDigits(q.number)}
                    </span>
                    <span className="rounded bg-amber-200/80 px-1.5 py-0.5 text-[10.5px] font-bold text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
                      {q.repeatedIn!.join(', ')} বিসিএস
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-1 text-xs font-semibold text-slate-800 sm:text-sm dark:text-slate-100">
                    {q.question}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-amber-600 transition group-hover:translate-x-0.5" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Subject Quick Chips */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {subjectData.map((s) => {
          const meta = SUBJECT_MAP[s.key];
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => onJumpToStudy({ subject: s.key, sort: 'number' })}
              className="surface-card group flex flex-col justify-between rounded-xl p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#0D6E5E]/40 hover:shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                <span className="bn-num text-[11px] font-semibold text-slate-500 group-hover:text-[#0D6E5E] dark:group-hover:text-emerald-400">
                  {toBanglaDigits(s.count)}টি প্রশ্ন →
                </span>
              </div>
              <div className="mt-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {s.nameBn}
                </p>
                <p className="bn-num mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {s.attempted > 0
                    ? `পড়া ${toBanglaDigits(s.read)} • সঠিক ${toBanglaDigits(s.myPct)}%`
                    : s.avgLive > 0
                    ? `গড় সঠিক: ${toBanglaDigits(s.avgLive)}%`
                    : 'অনুশীলন শুরু করুন'}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Charts Row */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="surface-card rounded-2xl p-5 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                বিষয়ভিত্তিক LiveMCQ গড় সঠিকতা ও আপনার অগ্রগতি
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                প্রতিটি বিষয়ে পরীক্ষার্থীদের গড় পারফরম্যান্স (%) বনাম আপনার সঠিকতার হার (%)
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#0D6E5E]" />
                LiveMCQ গড়
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-blue-500" />
                আপনার স্কোর
              </span>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectData} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11.5, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => toBanglaDigits(v)}
                  tick={{ fontSize: 11.5, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                    backgroundColor: '#ffffff',
                    color: '#0f172a',
                  }}
                  formatter={(value: unknown, name: unknown) => [
                    `${toBanglaDigits(String(value))}%`,
                    name === 'avgLive' ? 'LiveMCQ গড় সঠিক' : 'আপনার সঠিকতার হার',
                  ]}
                />
                <Bar dataKey="avgLive" fill="#0D6E5E" radius={[6, 6, 0, 0]} maxBarSize={32} />
                <Bar dataKey="myPct" fill="#3B82F6" radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Progress / Difficulty Donut Chart */}
        <div className="surface-card rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {pieMode === 'progress' ? 'আপনার সামগ্রিক অগ্রগতি' : 'প্রশ্নের কাঠিন্যের বিন্যাস'}
              </h2>
              <p className="bn-num text-xs text-slate-500 dark:text-slate-400">
                {pieMode === 'progress'
                  ? `১০ম–৫০তম বিসিএস (${toBanglaDigits(totalBankQuestions)}টি প্রশ্ন)`
                  : `${currentEditionMeta?.labelBn ?? '১০ম বিসিএস'}-এর ${toBanglaDigits(questions.length)}টি প্রশ্ন`}
              </p>
            </div>
            <div className="flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setPieMode('progress')}
                className={`rounded-md px-2 py-1 transition ${
                  pieMode === 'progress'
                    ? 'bg-white text-[#0D6E5E] shadow-xs dark:bg-slate-800 dark:text-emerald-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                অগ্রগতি
              </button>
              <button
                type="button"
                onClick={() => setPieMode('difficulty')}
                className={`rounded-md px-2 py-1 transition ${
                  pieMode === 'difficulty'
                    ? 'bg-white text-[#0D6E5E] shadow-xs dark:bg-slate-800 dark:text-emerald-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                কাঠিন্য
              </button>
            </div>
          </div>
          <div className="mt-2 h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieMode === 'progress' ? userProgressPieData : difficultyData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={76}
                  paddingAngle={3}
                  stroke="none"
                >
                  {(pieMode === 'progress' ? userProgressPieData : difficultyData).map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: unknown) => [`${toBanglaDigits(String(val))}টি প্রশ্ন`, 'সংখ্যা']}
                  contentStyle={{
                    borderRadius: '10px',
                    fontSize: '12px',
                    border: '1px solid #e2e8f0',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5">
            {(pieMode === 'progress' ? userProgressPieData : difficultyData).map((d) => (
              <div key={d.name} className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                  {d.name}
                </span>
                <span className="bn-num font-semibold text-slate-900 dark:text-white">
                  {toBanglaDigits(d.value)}টি
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Top Trap Questions & Most Skipped */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="surface-card rounded-2xl p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <AlertTriangle className="h-4 w-4 text-rose-500" />
                {currentEditionMeta?.labelBn ?? '১০ম বিসিএস'}-এর শীর্ষ ৫টি ‘ফাঁদ’ প্রশ্ন
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                যারা উত্তর দিয়েছেন তাদের মধ্যে সবচেয়ে বেশি প্রার্থী যেসব প্রশ্নে ভুল করেছেন
              </p>
            </div>
            <button
              type="button"
              onClick={() => onJumpToStudy({ sort: 'trap', revealAll: true })}
              className="text-xs font-semibold text-[#0D6E5E] hover:underline dark:text-emerald-400"
            >
              সব দেখুন →
            </button>
          </div>
          <div className="space-y-2.5">
            {topTraps.map(({ q, trap }) => {
              const sm = SUBJECT_MAP[q.subject];
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() =>
                    onJumpToStudy({ subject: 'all', questionNumber: q.number, revealAll: true })
                  }
                  className="group flex w-full items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-left transition hover:border-rose-300 hover:bg-rose-50/40 dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-rose-800/70"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="bn-num inline-flex h-5 items-center rounded bg-slate-900 px-1.5 text-[11px] font-bold text-white dark:bg-slate-700">
                        প্রশ্ন {toBanglaDigits(q.number)}
                      </span>
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${sm.badgeClass}`}>
                        {sm.shortBn}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {q.topic}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                      {q.question}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <div className="text-right">
                      <div className="bn-num text-xs font-bold text-rose-600 dark:text-rose-400">
                        ফাঁদ {toBanglaDigits(trap)}%
                      </div>
                      <div className="bn-num text-[10.5px] text-slate-500 dark:text-slate-400">
                        সঠিক {toBanglaDigits(q.stats.correctPct)}% • ভুল{' '}
                        {toBanglaDigits(q.stats.wrongPct)}%
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-rose-500" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Most Skipped */}
        <div className="surface-card rounded-2xl p-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            সবচেয়ে বেশি স্কিপ করা প্রশ্ন
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            পরীক্ষার্থীরা যেসব প্রশ্ন সবচেয়ে বেশি এড়িয়ে গেছেন
          </p>
          <div className="mt-4 space-y-3">
            {mostSkipped.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() =>
                  onJumpToStudy({ subject: 'all', questionNumber: q.number, revealAll: true })
                }
                className="block w-full rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-left transition hover:border-violet-300 dark:border-slate-800 dark:bg-slate-900/50"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="bn-num font-bold text-slate-900 dark:text-white">
                    প্রশ্ন {toBanglaDigits(q.number)} ({SUBJECT_MAP[q.subject].shortBn})
                  </span>
                  <span className="bn-num rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                    স্কিপ {toBanglaDigits(q.stats.skipPct)}%
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                  {q.question}
                </p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Scalability Roadmap */}
      {manifest && manifest.editions.length > 0 && (
        <section className="surface-card rounded-2xl p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Layers className="h-4 w-4 text-[#0D6E5E] dark:text-emerald-400" />
                সকল বিসিএস প্রিলিমিনারি আর্কাইভ (১০ম–৫০তম বিসিএস)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                যেকোনো বিসিএস-এ ক্লিক করে সরাসরি অনুশীলন করুন (১৬, ২১, ২৩ ও ২৭তম বাদে বাকি ৩৭টি সংস্করণ সংযুক্ত)
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAllRepeats}
              className="bn-num rounded-xl bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900 transition hover:bg-amber-200 dark:bg-amber-950/60 dark:text-amber-200"
            >
              সব পুনরাবৃত্ত প্রশ্ন ({toBanglaDigits(manifest.totalRepeatedQuestions)}) →
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
            {manifest.editions.map((ed) => {
              const isCurrent = currentEditionMeta?.number === ed.number;
              return (
                <button
                  key={ed.id}
                  type="button"
                  onClick={() => onSelectEdition(ed.number, true)}
                  className={`rounded-xl border p-2.5 text-left transition hover:-translate-y-0.5 hover:shadow-xs ${
                    isCurrent
                      ? 'border-[#0D6E5E] bg-emerald-50 ring-1 ring-[#0D6E5E]/20 dark:border-emerald-500 dark:bg-emerald-950/40'
                      : 'border-slate-200 bg-slate-50/60 hover:border-[#0D6E5E]/50 dark:border-slate-800 dark:bg-slate-900/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="bn-num text-xs font-bold text-slate-900 dark:text-white">
                      {ed.labelShortBn}
                    </span>
                    {ed.analysisLevel === 'curated' ? (
                      <span className="h-2 w-2 rounded-full bg-[#0D6E5E]" title="হাতে তৈরি ৪-অপশন গভীর বিশ্লেষণ" />
                    ) : ed.analysisLevel === 'full' ? (
                      <span className="h-2 w-2 rounded-full bg-blue-500" title="পূর্ণ LiveMCQ বাংলা ব্যাখ্যাসহ" />
                    ) : null}
                  </div>
                  <p className="bn-num mt-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">
                    {toBanglaDigits(ed.questionCount)}টি • {ed.year.split(' ')[0]}
                  </p>
                  {ed.repeatCount > 0 && (
                    <p className="bn-num mt-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                      পুনরাবৃত্ত {toBanglaDigits(ed.repeatCount)}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#0D6E5E]" /> গভীর ৪-অপশন বিশ্লেষণ (১০ম বিসিএস)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-blue-500" /> পূর্ণ LiveMCQ বাংলা ব্যাখ্যাসহ (৪৭–৫০তম)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" /> স্মার্ট অপশন কার্ড ও পরিসংখ্যান
            </span>
          </div>
        </section>
      )}

      <section className="surface-card rounded-2xl p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <Layers className="h-4 w-4 text-[#0D6E5E] dark:text-emerald-400" />
              প্ল্যাটফর্ম রোডম্যাপ (১০ম বিসিএস → ৫০তম বিসিএস, ব্যাংক ও অন্যান্য চাকরি)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              পরবর্তী বিসিএসগুলো যুক্ত হলে স্বয়ংক্রিয়ভাবে সব পুনরাবৃত্ত প্রশ্ন ও অধ্যায়ভিত্তিক সংকলন তৈরি হবে
            </p>
          </div>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {EXAM_EDITIONS.map((ed) => (
            <div
              key={ed.id}
              className={`rounded-xl border p-3.5 ${
                ed.status === 'active'
                  ? 'border-[#0D6E5E]/40 bg-emerald-50/70 dark:border-emerald-700/60 dark:bg-emerald-950/30'
                  : 'border-dashed border-slate-200 bg-slate-50/60 opacity-80 dark:border-slate-800 dark:bg-slate-900/40'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  {ed.track === 'bcs' ? 'বিসিএস' : ed.track === 'bank' ? 'ব্যাংক' : 'সরকারি চাকরি'}
                </span>
                {ed.status === 'active' ? (
                  <span className="bn-num rounded-full bg-[#0D6E5E] px-2 py-0.5 text-[10px] font-semibold text-white">
                    সক্রিয় ({toBanglaDigits(manifest?.totalQuestions ?? 5108)}টি)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                    <Lock className="h-2.5 w-2.5" />
                    পরবর্তী ধাপ
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                {ed.labelBn}
              </p>
              <p className="bn-num mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {toBanglaDigits(ed.year)} • {toBanglaDigits(ed.totalMarks)} নম্বর
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
