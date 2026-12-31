import { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Timer,
  Play,
  Flag,
  CheckCircle2,
  XCircle,
  RotateCcw,
  BookOpenCheck,
  Award,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { ExamSessionResult, Question, SubjectKey } from '../types/question';
import { SUBJECTS, SUBJECT_MAP, toBanglaDigits } from '../data/exams';
import { TriangleDiagram } from './TriangleDiagram';

interface ExamViewProps {
  questions: Question[];
  editionLabelBn?: string;
  history: ExamSessionResult[];
  onFinishExam: (result: ExamSessionResult) => void;
  onRecordAnswer: (questionId: string, optionIndex: number, isCorrect: boolean) => void;
  onReviewQuestion: (questionNumber: number) => void;
}

type ExamPhase = 'setup' | 'running' | 'result';

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ExamView({
  questions,
  editionLabelBn = '১০ম বিসিএস',
  history,
  onFinishExam,
  onRecordAnswer,
  onReviewQuestion,
}: ExamViewProps) {
  const [phase, setPhase] = useState<ExamPhase>('setup');
  const [selectedSubject, setSelectedSubject] = useState<SubjectKey | 'all'>('all');
  const [count, setCount] = useState<number>(20);
  const [negativeMarking, setNegativeMarking] = useState<boolean>(true);
  const [shuffle, setShuffle] = useState<boolean>(false);

  // Active exam state
  const [examQuestions, setExamQuestions] = useState<Question[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<string[]>([]);
  const [totalSec, setTotalSec] = useState(1200);
  const [remainingSec, setRemainingSec] = useState(1200);
  const [latestResult, setLatestResult] = useState<ExamSessionResult | null>(null);

  const availablePool = useMemo(() => {
    const valid = questions.filter((q) => !q.isCancelled);
    if (selectedSubject === 'all') return valid;
    return valid.filter((q) => q.subject === selectedSubject);
  }, [questions, selectedSubject]);

  const effectiveCount = Math.min(count, availablePool.length);

  const startExam = () => {
    const pool = [...availablePool];
    if (shuffle) {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    }
    const chosen = pool.slice(0, effectiveCount);
    // ~36 sec per question (matching 200 MCQ / 120 min BCS timing), min 5 min
    const duration = Math.max(300, Math.round(chosen.length * 36));
    setExamQuestions(chosen);
    setCurrentIdx(0);
    setAnswers({});
    setFlagged([]);
    setTotalSec(duration);
    setRemainingSec(duration);
    setPhase('running');
  };

  const submitExam = () => {
    let correct = 0;
    let wrong = 0;
    let skipped = 0;

    for (const q of examQuestions) {
      const sel = answers[q.id];
      if (sel === undefined) {
        skipped++;
      } else if (sel === q.correctIndex) {
        correct++;
        onRecordAnswer(q.id, sel, true);
      } else {
        wrong++;
        onRecordAnswer(q.id, sel, false);
      }
    }

    const penalty = negativeMarking ? Number((wrong * 0.5).toFixed(2)) : 0;
    const net = Number(Math.max(0, correct - penalty).toFixed(2));
    const subjectTitle =
      selectedSubject === 'all'
        ? `সম্পূর্ণ ${editionLabelBn}`
        : `${editionLabelBn} • ${SUBJECT_MAP[selectedSubject].shortBn}`;

    const result: ExamSessionResult = {
      id: `exam-${Date.now()}`,
      date: Date.now(),
      title: `${subjectTitle} (${toBanglaDigits(examQuestions.length)} প্রশ্ন)`,
      totalQuestions: examQuestions.length,
      answered: correct + wrong,
      correct,
      wrong,
      skipped,
      cancelled: 0,
      negativeMarking,
      negativePenalty: penalty,
      netScore: net,
      maxScore: examQuestions.length,
      timeTakenSec: Math.max(1, totalSec - remainingSec),
      questionIds: examQuestions.map((q) => q.id),
      answers,
    };

    setLatestResult(result);
    onFinishExam(result);
    setPhase('result');
  };

  // Countdown timer
  useEffect(() => {
    if (phase !== 'running') return;
    if (remainingSec <= 0) {
      submitExam();
      return;
    }
    const id = window.setInterval(() => {
      setRemainingSec((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, remainingSec]);

  if (phase === 'setup') {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="surface-card rounded-2xl p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-[#0D6E5E] dark:bg-emerald-900/50 dark:text-emerald-300">
              <Timer className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
                টাইমড মডেল টেস্ট ({editionLabelBn} প্রিলিমিনারি)
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                নিজেকে পরীক্ষার হলে বসে যাচাই করুন। পরীক্ষা শেষে প্রতিটি ভুল ও স্কিপ করা প্রশ্নের
                ৪টি অপশনের বিশ্লেষণ সরাসরি দেখতে পারবেন। (বাতিলকৃত Q9 ও Q79 বাদ রাখা হয়েছে।)
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {/* Subject scope */}
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                বিষয় নির্বাচন করুন
              </label>
              <select
                value={selectedSubject}
                onChange={(e) => {
                  const val = e.target.value as SubjectKey | 'all';
                  setSelectedSubject(val);
                  setCount(val === 'all' ? 20 : 18);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-[#0D6E5E] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="all">
                  সকল বিষয় ({toBanglaDigits(availablePool.length)}টি সক্রিয় প্রশ্ন)
                </option>
                {SUBJECTS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.nameBn}
                  </option>
                ))}
              </select>
            </div>

            {/* Question count */}
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                প্রশ্ন সংখ্যা
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[10, 25, 50, availablePool.length].filter((v, i, a) => a.indexOf(v) === i).map((val) => {
                  const active = effectiveCount === val;
                  const isAll = val === availablePool.length;
                  return (
                    <button
                      key={val}
                      type="button"
                      disabled={val > availablePool.length}
                      onClick={() => setCount(val)}
                      className={`bn-num rounded-xl border py-2.5 text-sm font-bold transition ${
                        active
                          ? 'border-[#0D6E5E] bg-[#0D6E5E] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-[#0D6E5E]/40 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      {isAll ? `সব (${toBanglaDigits(availablePool.length)})` : toBanglaDigits(val)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Toggles */}
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-900/50">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  নেগেটিভ মার্কিং (−০.৫০)
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  আধুনিক বিসিএস প্রিলির মতো প্রতি ভুলে ০.৫০ নম্বর কাটা হবে
                </p>
              </div>
              <input
                type="checkbox"
                checked={negativeMarking}
                onChange={(e) => setNegativeMarking(e.target.checked)}
                className="h-4 w-4 accent-[#0D6E5E]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-900/50">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  প্রশ্ন এলোমেলো করুন (Shuffle)
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  ক্রম মুখস্থ না করে প্রকৃত প্রস্তুতি যাচাই করুন
                </p>
              </div>
              <input
                type="checkbox"
                checked={shuffle}
                onChange={(e) => setShuffle(e.target.checked)}
                className="h-4 w-4 accent-[#0D6E5E]"
              />
            </label>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              নির্বাচিত: <strong>{toBanglaDigits(effectiveCount)}টি প্রশ্ন</strong> • সময়:{' '}
              <strong>
                {toBanglaDigits(Math.round(Math.max(300, Math.round(effectiveCount * 36)) / 60))} মিনিট
              </strong>
            </div>
            <button
              type="button"
              onClick={startExam}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0D6E5E] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#095649]"
            >
              <Play className="h-4 w-4 fill-current" />
              মডেল টেস্ট শুরু করুন
            </button>
          </div>
        </div>

        {/* Past Exam History */}
        {history.length > 0 && (
          <div className="surface-card rounded-2xl p-5">
            <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
              পূর্ববর্তী মডেল টেস্টের ফলাফল
            </h2>
            <div className="space-y-2">
              {history.slice(0, 5).map((h) => (
                <div
                  key={h.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900/40"
                >
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-100">{h.title}</p>
                    <p className="text-slate-500 dark:text-slate-400">
                      {new Date(h.date).toLocaleDateString('bn-BD')} • সময়:{' '}
                      {formatTimer(h.timeTakenSec)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="text-emerald-700 dark:text-emerald-400">
                      সঠিক {toBanglaDigits(h.correct)}
                    </span>
                    <span className="text-rose-700 dark:text-rose-400">
                      ভুল {toBanglaDigits(h.wrong)}
                    </span>
                    <span className="bn-num rounded-lg bg-slate-900 px-2.5 py-1 font-bold text-white dark:bg-slate-700">
                      স্কোর: {toBanglaDigits(h.netScore)}/{toBanglaDigits(h.maxScore)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (phase === 'running') {
    const q = examQuestions[currentIdx];
    const answeredCount = Object.keys(answers).length;
    const isUrgent = remainingSec < 60;

    return (
      <div className="grid gap-4 lg:grid-cols-4">
        {/* Main Question Area */}
        <div className="space-y-4 lg:col-span-3">
          {/* Top Bar */}
          <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white dark:bg-slate-700">
                {toBanglaDigits(currentIdx + 1)} / {toBanglaDigits(examQuestions.length)}
              </span>
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                উত্তর দিয়েছেন: <strong>{toBanglaDigits(answeredCount)}টি</strong>
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`font-mono-math inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-bold ${
                  isUrgent
                    ? 'animate-pulse bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'bg-emerald-50 text-[#0D6E5E] dark:bg-emerald-950/40 dark:text-emerald-300'
                }`}
              >
                <Timer className="h-4 w-4" />
                {formatTimer(remainingSec)}
              </span>
              <button
                type="button"
                onClick={submitExam}
                className="rounded-xl bg-[#0D6E5E] px-4 py-1.5 text-xs font-bold text-white transition hover:bg-[#095649]"
              >
                সাবমিট করুন
              </button>
            </div>
          </div>

          {/* Active Question Card */}
          <div className="surface-card rounded-2xl p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${SUBJECT_MAP[q.subject].badgeClass}`}>
                {SUBJECT_MAP[q.subject].nameBn} • মূল প্রশ্ন{' '}
                <span className="bn-num">{toBanglaDigits(q.number)}</span>
              </span>
              <button
                type="button"
                onClick={() =>
                  setFlagged((prev) =>
                    prev.includes(q.id) ? prev.filter((id) => id !== q.id) : [...prev, q.id]
                  )
                }
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  flagged.includes(q.id)
                    ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                    : 'border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400'
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                {flagged.includes(q.id) ? 'রিভিউতে রাখা' : 'পরে দেখব'}
              </button>
            </div>

            <h2 className="text-lg font-semibold leading-relaxed text-slate-900 dark:text-white">
              {q.question}
            </h2>
            {q.stem && (
              <p className="font-en mt-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                {q.stem}
              </p>
            )}
            {q.diagramId === 'triangle-q39' && <TriangleDiagram />}

            <div className="mt-5 space-y-2.5">
              {q.options.map((opt, idx) => {
                const selected = answers[q.id] === idx;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left transition ${
                      selected
                        ? 'border-[#0D6E5E] bg-emerald-50 ring-1 ring-[#0D6E5E]/20 dark:border-emerald-500 dark:bg-emerald-950/40'
                        : 'border-slate-200 bg-white hover:border-[#0D6E5E]/40 dark:border-slate-700 dark:bg-slate-900/40'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        selected
                          ? 'bg-[#0D6E5E] text-white'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </span>
                    <span className="text-sm font-medium text-slate-800 sm:text-base dark:text-slate-100">
                      {opt.text}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
              >
                <ChevronLeft className="h-4 w-4" />
                পূর্ববর্তী
              </button>
              {answers[q.id] !== undefined && (
                <button
                  type="button"
                  onClick={() =>
                    setAnswers((prev) => {
                      const next = { ...prev };
                      delete next[q.id];
                      return next;
                    })
                  }
                  className="text-xs font-medium text-rose-600 hover:underline dark:text-rose-400"
                >
                  উত্তর মুছুন
                </button>
              )}
              {currentIdx < examQuestions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => Math.min(examQuestions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-700"
                >
                  পরবর্তী
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={submitExam}
                  className="rounded-xl bg-[#0D6E5E] px-4 py-2 text-xs font-bold text-white hover:bg-[#095649]"
                >
                  পরীক্ষা শেষ করুন
                </button>
              )}
            </div>
          </div>
        </div>

        {/* OMR Palette Sidebar */}
        <aside className="surface-card h-fit rounded-2xl p-4">
          <h3 className="mb-3 text-xs font-bold tracking-wide text-slate-600 dark:text-slate-400">
            ওএমআর উত্তরপত্র নেভিগেটর
          </h3>
          <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10 lg:grid-cols-5">
            {examQuestions.map((item, idx) => {
              const isAnswered = answers[item.id] !== undefined;
              const isFlagged = flagged.includes(item.id);
              const isCurrent = idx === currentIdx;
              let cls =
                'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300';
              if (isFlagged) cls = 'bg-amber-400 text-slate-900';
              else if (isAnswered) cls = 'bg-[#0D6E5E] text-white';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`bn-num h-8 rounded-lg text-xs font-bold transition ${cls} ${
                    isCurrent ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white' : ''
                  }`}
                >
                  {toBanglaDigits(idx + 1)}
                </button>
              );
            })}
          </div>
          <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#0D6E5E]" /> উত্তরিত
              </span>
              <strong>{toBanglaDigits(answeredCount)}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> রিভিউ
              </span>
              <strong>{toBanglaDigits(flagged.length)}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-200 dark:bg-slate-700" /> বাকি
              </span>
              <strong>{toBanglaDigits(examQuestions.length - answeredCount)}</strong>
            </div>
          </div>
        </aside>
      </div>
    );
  }

  // RESULT PHASE
  if (!latestResult) return null;

  const accuracy =
    latestResult.answered > 0
      ? Math.round((latestResult.correct / latestResult.answered) * 100)
      : 0;

  const subjBreakdown = SUBJECTS.map((s) => {
    const qs = examQuestions.filter((q) => q.subject === s.key);
    if (qs.length === 0) return null;
    const right = qs.filter((q) => latestResult.answers[q.id] === q.correctIndex).length;
    const wrong = qs.filter(
      (q) => latestResult.answers[q.id] !== undefined && latestResult.answers[q.id] !== q.correctIndex
    ).length;
    return {
      name: s.shortBn,
      correct: right,
      wrong,
      skipped: qs.length - right - wrong,
    };
  }).filter(Boolean) as { name: string; correct: number; wrong: number; skipped: number }[];

  return (
    <div className="space-y-6">
      {/* Score Summary */}
      <div className="surface-card rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-[#0D6E5E] dark:bg-emerald-900/50 dark:text-emerald-300">
              <Award className="h-8 w-8" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
                পরীক্ষার ফলাফল
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {latestResult.title} • সময় লেগেছে {formatTimer(latestResult.timeTakenSec)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              <RotateCcw className="h-4 w-4" />
              আবার পরীক্ষা দিন
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-800/60 dark:bg-emerald-950/30">
            <p className="text-xs text-emerald-700 dark:text-emerald-300">নীট স্কোর</p>
            <p className="bn-num mt-1 text-2xl font-bold text-emerald-900 dark:text-emerald-100">
              {toBanglaDigits(latestResult.netScore)} / {toBanglaDigits(latestResult.maxScore)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/50">
            <p className="text-xs text-slate-500 dark:text-slate-400">সঠিক উত্তর</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {toBanglaDigits(latestResult.correct)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/50">
            <p className="text-xs text-slate-500 dark:text-slate-400">ভুল উত্তর</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
              {toBanglaDigits(latestResult.wrong)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/50">
            <p className="text-xs text-slate-500 dark:text-slate-400">স্কিপ</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-600 dark:text-slate-300">
              {toBanglaDigits(latestResult.skipped)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/50">
            <p className="text-xs text-slate-500 dark:text-slate-400">সঠিকতার হার</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-blue-600 dark:text-blue-400">
              {toBanglaDigits(accuracy)}%
            </p>
          </div>
        </div>
        {latestResult.negativeMarking && (
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            নেগেটিভ মার্কিং কর্তন: −{latestResult.negativePenalty} ({toBanglaDigits(latestResult.wrong)} × ০.৫০)
          </p>
        )}
      </div>

      {/* Subject Breakdown Chart */}
      {subjBreakdown.length > 0 && (
        <div className="surface-card rounded-2xl p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
            বিষয়ভিত্তিক পারফরম্যান্স
          </h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjBreakdown} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} />
                <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                <Bar dataKey="correct" name="সঠিক" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="wrong" name="ভুল" fill="#F43F5E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="skipped" name="স্কিপ" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Answer Review Sheet */}
      <div className="surface-card rounded-2xl p-5">
        <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
          প্রশ্নভিত্তিক রিভিউ (যেকোনো প্রশ্নে ক্লিক করে ৪ অপশনের বিশ্লেষণ পড়ুন)
        </h3>
        <div className="space-y-2">
          {examQuestions.map((q) => {
            const sel = latestResult.answers[q.id];
            const isCorrect = sel === q.correctIndex;
            const isSkipped = sel === undefined;
            return (
              <div
                key={q.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/40"
              >
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  {isSkipped ? (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  ) : isCorrect ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      <span className="bn-num mr-1.5 font-bold">
                        প্রশ্ন {toBanglaDigits(q.number)}.
                      </span>
                      {q.question}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      সঠিক: ({q.options[q.correctIndex].label}) {q.options[q.correctIndex].text}
                      {!isSkipped && !isCorrect && (
                        <span className="ml-2 text-rose-600 dark:text-rose-400">
                          • আপনার উত্তর: ({q.options[sel].label}) {q.options[sel].text}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onReviewQuestion(q.number)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#0D6E5E]/30 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0D6E5E] hover:bg-emerald-50 dark:border-emerald-700 dark:bg-slate-800 dark:text-emerald-300"
                >
                  <BookOpenCheck className="h-3.5 w-3.5" />
                  অপশন বিশ্লেষণ
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
