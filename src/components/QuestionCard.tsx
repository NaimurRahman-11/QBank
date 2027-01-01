import { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Bookmark,
  Lightbulb,
  Sparkles,
  BookOpen,
  Info,
  StickyNote,
  MessageSquarePlus,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Repeat,
  Check,
} from 'lucide-react';
import type { OptionVerdict, Question, QuestionFeedback, UserAnswerRecord } from '../types/question';
import {
  SUBJECT_MAP,
  examIdToLabelBn,
  getDifficulty,
  getDifficultyLabel,
  getTrapIndex,
  toBanglaDigits,
} from '../data/exams';
import { LiveMcqBar } from './LiveMcqBar';
import { TriangleDiagram } from './TriangleDiagram';

interface QuestionCardProps {
  question: Question;
  displayNumber?: number;
  answer?: UserAnswerRecord;
  isRead: boolean;
  isBookmarked: boolean;
  note: string;
  feedback?: QuestionFeedback;
  forceReveal?: boolean;
  onSelectOption: (questionId: string, optionIndex: number, isCorrect: boolean) => void;
  onToggleRead: (questionId: string) => void;
  onMarkRead: (questionId: string) => void;
  onClearAnswer: (questionId: string) => void;
  onToggleBookmark: (questionId: string) => void;
  onSaveNote: (questionId: string, text: string) => void;
  onOpenFeedback: (question: Question) => void;
}

const VERDICT_META: Record<
  OptionVerdict,
  {
    label: string;
    cardClass: string;
    badgeClass: string;
    icon: typeof CheckCircle2;
  }
> = {
  correct: {
    label: 'সঠিক উত্তর',
    cardClass:
      'border-emerald-300 bg-emerald-50/75 dark:border-emerald-700/70 dark:bg-emerald-950/30',
    badgeClass: 'bg-emerald-600 text-white',
    icon: CheckCircle2,
  },
  trap: {
    label: 'বিভ্রান্তিকর ফাঁদ',
    cardClass:
      'border-amber-300 bg-amber-50/75 dark:border-amber-700/70 dark:bg-amber-950/30',
    badgeClass: 'bg-amber-600 text-white',
    icon: AlertTriangle,
  },
  wrong: {
    label: 'ভুল অপশন',
    cardClass:
      'border-slate-200 bg-slate-50/80 dark:border-slate-700/80 dark:bg-slate-900/50',
    badgeClass: 'bg-slate-600 text-white dark:bg-slate-700',
    icon: XCircle,
  },
  disputed: {
    label: 'সঠিক/বিতর্কিত',
    cardClass:
      'border-purple-300 bg-purple-50/75 dark:border-purple-700/70 dark:bg-purple-950/30',
    badgeClass: 'bg-purple-600 text-white',
    icon: AlertTriangle,
  },
};

export function QuestionCard({
  question,
  displayNumber,
  answer,
  isRead,
  isBookmarked,
  note,
  feedback,
  forceReveal = false,
  onSelectOption,
  onToggleRead,
  onMarkRead,
  onClearAnswer,
  onToggleBookmark,
  onSaveNote,
  onOpenFeedback,
}: QuestionCardProps) {
  const [analysisOverride, setAnalysisOverride] = useState<boolean | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [draftNote, setDraftNote] = useState(note);

  const sm = SUBJECT_MAP[question.subject];
  const diff = getDifficulty(question);
  const diffMeta = getDifficultyLabel(diff);
  const trapIndex = getTrapIndex(question);
  const isVerifiedRepeat = Boolean(question.repeatedIn && question.repeatedIn.length > 1);
  const hasStats =
    question.stats.correctPct + question.stats.wrongPct + question.stats.skipPct > 0;

  const isRevealed =
    analysisOverride !== null
      ? analysisOverride
      : forceReveal || answer !== undefined || Boolean(question.isCancelled);
  const showOptionResults =
    !question.isCancelled && (forceReveal || answer !== undefined || isRevealed);

  const isLocked = answer !== undefined && !question.isCancelled;

  const handleOptionClick = (idx: number) => {
    if (question.isCancelled) {
      setAnalysisOverride(true);
      onMarkRead(question.id);
      return;
    }
    if (answer !== undefined) return; // Require clicking "আবার চেষ্টা করুন" before re-answering
    setAnalysisOverride(null);
    const isCorrect = idx === question.correctIndex;
    onSelectOption(question.id, idx, isCorrect);
  };

  const handleRetry = () => {
    onClearAnswer(question.id);
    setAnalysisOverride(null);
  };

  const handleRevealToggle = () => {
    const next = !isRevealed;
    setAnalysisOverride(next);
    if (next) onMarkRead(question.id);
  };

  const handleSaveNoteClick = () => {
    onSaveNote(question.id, draftNote);
    setNoteOpen(false);
  };

  return (
    <article
      id={`question-${question.id}`}
      data-qnum={question.number}
      className="surface-card scroll-mt-32 overflow-hidden rounded-2xl shadow-xs transition-shadow hover:shadow-sm"
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/60 px-4 py-3 sm:px-5 dark:border-slate-800/80 dark:bg-slate-900/40">
        <div className="flex flex-wrap items-center gap-2">
          <span className="bn-num inline-flex h-6 min-w-[2.25rem] items-center justify-center rounded-lg bg-slate-900 px-2 text-xs font-bold text-white dark:bg-slate-700">
            {toBanglaDigits(displayNumber ?? question.number)}
          </span>
          <span className="bn-num rounded-md bg-slate-200/80 px-2 py-0.5 text-[11px] font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
            {examIdToLabelBn(question.examId)}
            {displayNumber !== undefined && ` • মূল প্রশ্ন ${toBanglaDigits(question.number)}`}
          </span>
          <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${sm.badgeClass}`}>
            {sm.shortBn}
          </span>
          <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {question.topic}
          </span>
          <span
            className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${diffMeta.className}`}
          >
            {diffMeta.bn}
          </span>
          {isVerifiedRepeat ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200">
              <Repeat className="h-3 w-3" />
              <span>পুনরাবৃত্ত: {question.repeatedIn!.join(', ')} বিসিএস</span>
            </span>
          ) : question.repeatRisk === 'high' ? (
            <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
              অতি গুরুত্বপূর্ণ
            </span>
          ) : null}
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleRead(question.id)}
            title={isRead ? 'পড়া সম্পন্ন হিসেবে চিহ্নিত' : 'পড়া সম্পন্ন চিহ্নিত করুন'}
            className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition ${
              isRead
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700/70 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-500 hover:border-emerald-300 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            <Check className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{isRead ? 'পড়া হয়েছে' : 'পড়া বাকি'}</span>
          </button>

          {answer && (
            <button
              type="button"
              onClick={() => {
                onClearAnswer(question.id);
                setAnalysisOverride(null);
              }}
              title="উত্তর রিসেট করুন"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onToggleBookmark(question.id)}
            aria-label="প্রশ্ন সংরক্ষণ করুন"
            title={isBookmarked ? 'বুকমার্ক সরান' : 'বুকমার্ক করুন'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
              isBookmarked
                ? 'border-amber-300 bg-amber-50 text-amber-600 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                : 'border-transparent text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              setDraftNote(note);
              setNoteOpen((o) => !o);
            }}
            title="ব্যক্তিগত নোট লিখুন"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
              note
                ? 'border-blue-300 bg-blue-50 text-blue-600 dark:border-blue-700 dark:bg-blue-950/40 dark:text-blue-400'
                : 'border-transparent text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <StickyNote className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onOpenFeedback(question)}
            title="এই প্রশ্নে ফিডব্যাক দিন"
            className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-medium transition ${
              feedback
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-transparent text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <MessageSquarePlus className="h-4 w-4" />
            {feedback && <span className="hidden sm:inline">মতামত</span>}
          </button>
        </div>
      </div>

      {/* Question Body */}
      <div className="p-4 sm:p-6">
        {/* Verified multi-BCS repeat callout */}
        {isVerifiedRepeat && question.repeatNote && (
          <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs font-medium text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
            <Repeat className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
            <span>
              <strong>অতি গুরুত্বপূর্ণ ও পুনরাবৃত্ত প্রশ্ন ({question.repeatedIn!.join(', ')} বিসিএস):</strong>{' '}
              {question.repeatNote}
            </span>
          </div>
        )}

        {/* Status / historical notice */}
        {question.statusNote && (
          <div className="mb-3 flex items-start gap-2 rounded-xl border border-purple-200 bg-purple-50/80 px-3 py-2 text-xs font-medium text-purple-800 dark:border-purple-800/60 dark:bg-purple-950/30 dark:text-purple-200">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{question.statusNote}</span>
          </div>
        )}

        <h3 className="text-base font-semibold leading-relaxed text-slate-900 sm:text-lg dark:text-white">
          {question.question}
        </h3>
        {question.stem && (
          <p className="font-en mt-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 sm:text-base dark:border-slate-700/80 dark:bg-slate-900/60 dark:text-slate-200">
            {question.stem}
          </p>
        )}

        {/* Custom diagram for Q39 */}
        {question.diagramId === 'triangle-q39' && <TriangleDiagram showSolution={isRevealed} />}

        {/* Interactive Options Grid */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {question.options.map((opt, idx) => {
            const isSelected = answer?.selectedIndex === idx;
            const isCorrect = idx === question.correctIndex;
            const showResult = showOptionResults;

            let optionStyle = isLocked
              ? 'cursor-default border-slate-200 bg-white dark:border-slate-700/80 dark:bg-slate-900/40'
              : 'border-slate-200 bg-white hover:border-[#0D6E5E]/50 hover:bg-emerald-50/30 dark:border-slate-700/80 dark:bg-slate-900/40 dark:hover:border-emerald-600/50';

            if (question.isCancelled) {
              optionStyle =
                opt.verdict === 'disputed'
                  ? 'border-purple-300 bg-purple-50/70 dark:border-purple-700/70 dark:bg-purple-950/30'
                  : 'border-slate-200 bg-slate-50/70 dark:border-slate-700/80 dark:bg-slate-900/40';
            } else if (showResult) {
              if (isCorrect) {
                optionStyle =
                  'cursor-default border-emerald-500 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-500/20 dark:border-emerald-500/80 dark:bg-emerald-950/45 dark:text-emerald-100';
              } else if (isSelected && !isCorrect) {
                optionStyle =
                  'cursor-default border-rose-400 bg-rose-50 text-rose-950 ring-1 ring-rose-400/20 dark:border-rose-600 dark:bg-rose-950/45 dark:text-rose-100';
              } else {
                optionStyle =
                  'cursor-default border-slate-200/80 bg-slate-50/50 opacity-85 dark:border-slate-800 dark:bg-slate-900/30';
              }
            }

            return (
              <button
                key={opt.label}
                type="button"
                disabled={isLocked}
                aria-disabled={isLocked}
                onClick={() => handleOptionClick(idx)}
                className={`group flex items-start justify-between gap-2.5 rounded-xl border p-3.5 text-left transition-all ${optionStyle}`}
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                      showResult && isCorrect
                        ? 'bg-emerald-600 text-white'
                        : showResult && isSelected && !isCorrect
                        ? 'bg-rose-600 text-white'
                        : question.isCancelled && opt.verdict === 'disputed'
                        ? 'bg-purple-600 text-white'
                        : isLocked
                        ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        : 'bg-slate-100 text-slate-700 group-hover:bg-[#0D6E5E] group-hover:text-white dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </span>
                  <span className="bn-num text-sm font-medium leading-snug text-slate-800 sm:text-[15px] dark:text-slate-100">
                    {opt.text}
                  </span>
                </div>

                {showResult && isCorrect && (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                )}
                {showResult && isSelected && !isCorrect && (
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                )}
                {isRevealed && opt.verdict === 'trap' && !isSelected && (
                  <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
                    ফাঁদ
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Reveal / Status Controls */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {answer && !question.isCancelled ? (
            <div className="flex flex-wrap items-center gap-2">
              <div
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  answer.isCorrect
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                }`}
              >
                {answer.isCorrect ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    দারুণ! আপনার উত্তর সঠিক।
                  </>
                ) : (
                  <>
                    <XCircle className="h-3.5 w-3.5" />
                    ভুল হয়েছে — সঠিক উত্তর ({question.options[question.correctIndex].label}){' '}
                    {question.options[question.correctIndex].text}
                  </>
                )}
              </div>
              {!answer.isCorrect && (
                <button
                  type="button"
                  onClick={handleRetry}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-xs font-bold text-rose-700 transition hover:bg-rose-50 dark:border-rose-700/70 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/40"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  আবার চেষ্টা করুন
                </button>
              )}
            </div>
          ) : (
            <span className="text-xs text-slate-600 dark:text-slate-400">
              {question.isCancelled
                ? 'এই প্রশ্নটি একাধিক সঠিক উত্তর বা সঠিক অপশন না থাকায় বাতিলকৃত।'
                : isRevealed
                ? 'বিশ্লেষণ খোলা আছে — সঠিক উত্তর ও ৪টি অপশনের বিশ্লেষণ নিচে দেখুন।'
                : 'নিজেকে যাচাই করতে একটি অপশনে ক্লিক করুন, অথবা সরাসরি বিশ্লেষণ দেখুন →'}
            </span>
          )}

          {!forceReveal && !question.isCancelled && (
            <button
              type="button"
              onClick={handleRevealToggle}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D6E5E]/30 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-[#0D6E5E] transition hover:bg-emerald-100 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50"
            >
              {isRevealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {isRevealed ? 'বিশ্লেষণ লুকান' : 'উত্তর ও ৪ অপশন বিশ্লেষণ দেখুন'}
              {isRevealed ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>

        {/* Personal Note Editor */}
        {noteOpen && (
          <div className="animate-panel-reveal mt-4 rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 dark:border-blue-800/60 dark:bg-blue-950/20">
            <label className="mb-1.5 block text-xs font-semibold text-blue-800 dark:text-blue-300">
              আপনার ব্যক্তিগত নোট (স্বয়ংক্রিয়ভাবে ব্রাউজারে সংরক্ষিত থাকবে)
            </label>
            <textarea
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
              rows={2}
              placeholder="যেমন: এই অপশনটির সাথে পরের বিসিএস-এ আসা তথ্য মিলিয়ে পড়ব..."
              className="w-full rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none dark:border-blue-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <div className="mt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNoteOpen(false)}
                className="rounded-lg px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleSaveNoteClick}
                className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700"
              >
                নোট সংরক্ষণ করুন
              </button>
            </div>
          </div>
        )}

        {/* Saved Note Preview */}
        {!noteOpen && note && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-blue-200/80 bg-blue-50/40 px-3 py-2 text-xs text-blue-900 dark:border-blue-800/50 dark:bg-blue-950/20 dark:text-blue-200">
            <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
            <span>
              <strong>আমার নোট:</strong> {note}
            </span>
          </div>
        )}

        {/* EXPANDED DEEP ANALYSIS SECTION */}
        {isRevealed && (
          <div className="animate-panel-reveal mt-5 space-y-4 border-t border-slate-200/80 pt-5 dark:border-slate-800">
            {/* LiveMCQ Candidate Analytics (only shown when real stats exist) */}
            {hasStats && (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    পরীক্ষার্থীদের উত্তর পরিসংখ্যান (LiveMCQ)
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    আসল লাইভ পরীক্ষার উপাত্ত
                  </span>
                </div>
                <LiveMcqBar
                  stats={question.stats}
                  trapIndex={trapIndex}
                  isCancelled={question.isCancelled}
                />
              </div>
            )}

            {/* Core Explanation & Shortcut */}
            <div className="grid gap-3 md:grid-cols-3">
              <div
                className={`rounded-xl border border-emerald-200/90 bg-emerald-50/50 p-4 dark:border-emerald-800/60 dark:bg-emerald-950/20 ${
                  question.shortcut ? 'md:col-span-2' : 'md:col-span-3'
                }`}
              >
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0D6E5E] dark:text-emerald-300">
                  <BookOpen className="h-4 w-4" />
                  মূল ব্যাখ্যা
                </div>
                <p className="bn-num whitespace-pre-line text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                  {question.explanation}
                </p>
              </div>

              {question.shortcut ? (
                <div className="rounded-xl border border-amber-200/90 bg-amber-50/60 p-4 dark:border-amber-800/60 dark:bg-amber-950/20">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                    <Lightbulb className="h-4 w-4" />
                    মনে রাখার কৌশল ও শর্টকাট
                  </div>
                  <p className="bn-num text-sm font-medium leading-relaxed text-amber-950 dark:text-amber-100">
                    {question.shortcut}
                  </p>
                </div>
              ) : null}
            </div>

            {/* Question-level Insight */}
            <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/45 p-3.5 dark:border-indigo-800/50 dark:bg-indigo-950/20">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-indigo-800 dark:text-indigo-300">
                <Sparkles className="h-3.5 w-3.5" />
                প্রশ্ন বিশ্লেষণ ও পরীক্ষার প্রবণতা
              </div>
              <p className="bn-num text-xs leading-relaxed text-slate-700 sm:text-sm dark:text-slate-300">
                {question.questionAnalysis}
              </p>
            </div>

            {/* THE USP: OPTION-BY-OPTION DEEP ANALYSIS MATRIX */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <span
                    className={`inline-flex h-5 items-center rounded px-2 text-[10px] font-bold text-white ${
                      question.analysisDepth === 'curated'
                        ? 'bg-[#0D6E5E]'
                        : question.analysisDepth === 'full'
                        ? 'bg-blue-600'
                        : 'bg-slate-600'
                    }`}
                  >
                    {question.analysisDepth === 'curated'
                      ? 'গভীর ৪-অপশন বিশ্লেষণ'
                      : question.analysisDepth === 'full'
                      ? 'ব্যাখ্যাসহ অপশন কার্ড'
                      : 'স্মার্ট অপশন কার্ড'}
                  </span>
                  প্রতিটি অপশনের বিশ্লেষণ
                </h4>
                <span className="text-[11.5px] text-slate-600 dark:text-slate-400">
                  কেন সঠিক, কেন ভুল এবং প্রাসঙ্গিক তথ্য
                </span>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {question.options.map((opt) => {
                  const vm = VERDICT_META[opt.verdict];
                  const Icon = vm.icon;
                  return (
                    <div
                      key={opt.label}
                      className={`flex flex-col rounded-xl border p-3.5 transition ${vm.cardClass}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-slate-900 shadow-xs ring-1 ring-slate-200 dark:bg-slate-800 dark:text-white dark:ring-slate-700">
                            {opt.label}
                          </span>
                          <span className="bn-num text-sm font-bold text-slate-900 dark:text-white">
                            {opt.text}
                          </span>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${vm.badgeClass}`}
                        >
                          <Icon className="h-3 w-3" />
                          {vm.label}
                        </span>
                      </div>

                      <div className="bn-num mt-2.5 space-y-1.5 text-xs leading-relaxed">
                        {opt.identity && (
                          <p className="text-slate-700 dark:text-slate-200">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {/বিসিএস-এ সঠিক উত্তর:|বিসিএস প্রশ্নে উল্লিখিত:|বিসিএস পরীক্ষায় অপশন হিসেবে এসেছে|অন্য কোনো বিসিএস/.test(
                                opt.identity
                              )
                                ? 'বিসিএস তথ্য: '
                                : 'পরিচিতি: '}
                            </span>
                            {opt.identity}
                          </p>
                        )}
                        {opt.reason && (
                          <p className="text-slate-700 dark:text-slate-200">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {opt.verdict === 'correct' ? 'কেন সঠিক: ' : 'প্রাসঙ্গিক ব্যাখ্যা: '}
                            </span>
                            {opt.reason}
                          </p>
                        )}
                        {opt.extraFact && (
                          <div className="mt-2 rounded-lg bg-white/75 px-2.5 py-1.5 text-[11.5px] text-slate-700 ring-1 ring-slate-200/70 dark:bg-slate-900/60 dark:text-slate-300 dark:ring-slate-700/70">
                            <span className="font-bold text-[#0D6E5E] dark:text-emerald-400">
                              পরীক্ষার বাড়তি তথ্য:{' '}
                            </span>
                            {opt.extraFact}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {question.sourceNote && (
              <p className="flex items-start gap-1.5 text-[11.5px] text-slate-600 dark:text-slate-400">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>উৎস নোট: {question.sourceNote}</span>
              </p>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
