import { useState, useEffect } from 'react';
import { X, Copy, Check, Trash2, ThumbsUp, AlertTriangle, MessageSquare } from 'lucide-react';
import type { Question, QuestionFeedback } from '../types/question';
import { toBanglaDigits } from '../data/exams';

interface FeedbackModalProps {
  open: boolean;
  targetQuestion: Question | null;
  allFeedback: QuestionFeedback[];
  onClose: () => void;
  onAddFeedback: (entry: Omit<QuestionFeedback, 'timestamp'>) => void;
  onRemoveFeedback: (questionId: string) => void;
}

const CATEGORY_LABELS: Record<QuestionFeedback['category'], string> = {
  'option-analysis': 'অপশন বিশ্লেষণ',
  explanation: 'মূল ব্যাখ্যা',
  'answer-key': 'সঠিক উত্তর যাচাই',
  typo: 'বানান / টাইপো',
  other: 'অন্যান্য / ডিজাইন',
};

export function FeedbackModal({
  open,
  targetQuestion,
  allFeedback,
  onClose,
  onAddFeedback,
  onRemoveFeedback,
}: FeedbackModalProps) {
  const [rating, setRating] = useState<'helpful' | 'needs-work'>('needs-work');
  const [category, setCategory] = useState<QuestionFeedback['category']>('option-analysis');
  const [comment, setComment] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (targetQuestion) {
      const existing = allFeedback.find((f) => f.questionId === targetQuestion.id);
      if (existing) {
        setRating(existing.rating);
        setCategory(existing.category);
        setComment(existing.comment);
      } else {
        setRating('needs-work');
        setCategory('option-analysis');
        setComment('');
      }
    } else {
      setComment('');
    }
  }, [open, targetQuestion, allFeedback]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    onAddFeedback({
      questionId: targetQuestion ? targetQuestion.id : `general-${Date.now()}`,
      questionNumber: targetQuestion ? targetQuestion.number : 0,
      rating,
      category,
      comment: comment.trim(),
    });
    setComment('');
    if (targetQuestion) {
      onClose();
    }
  };

  const handleCopyMarkdown = async () => {
    const lines = [
      '### 10th BCS Question Bank Feedback',
      '',
      ...allFeedback.map((f) => {
        const ref = f.questionNumber > 0 ? `Q${f.questionNumber}` : 'General';
        return `- **${ref}** [${f.rating === 'helpful' ? 'Helpful' : 'Needs Work'} • ${CATEGORY_LABELS[f.category]}]: ${f.comment}`;
      }),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback ignored
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="surface-card flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-[#0D6E5E] dark:text-emerald-400" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {targetQuestion
                  ? `প্রশ্ন ${toBanglaDigits(targetQuestion.number)}-এর ফিডব্যাক`
                  : 'ফিডব্যাক ও ১১তম–৫০তম বিসিএস প্রস্তুতি'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                মতামত সংরক্ষণ করে কপি করুন এবং পরবর্তী বিসিএস যোগ করার আগে আমাদের জানান
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {targetQuestion && (
            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-900 dark:text-slate-300">
              <strong className="bn-num">প্রশ্ন {toBanglaDigits(targetQuestion.number)}:</strong>{' '}
              {targetQuestion.question}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRating('helpful')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                  rating === 'helpful'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                <ThumbsUp className="h-3.5 w-3.5" />
                ভালো লেগেছে
              </button>
              <button
                type="button"
                onClick={() => setRating('needs-work')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                  rating === 'needs-work'
                    ? 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                উন্নতি দরকার
              </button>
            </div>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as QuestionFeedback['category'])}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#0D6E5E] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  ক্যাটাগরি: {v}
                </option>
              ))}
            </select>

            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              required
              placeholder="উদাহরণ: অপশন বিশ্লেষণে আরও সংক্ষিপ্ত বুলেট পয়েন্ট চাই / ইংরেজি অংশের ব্যাখ্যা ইংরেজিতেও দিলে ভালো হয়..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-[#0D6E5E] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />

            <button
              type="submit"
              className="w-full rounded-xl bg-[#0D6E5E] py-2.5 text-sm font-semibold text-white transition hover:bg-[#095649]"
            >
              ফিডব্যাক যোগ করুন
            </button>
          </form>

          {/* Saved Feedback List */}
          {allFeedback.length > 0 && (
            <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  সংরক্ষিত ফিডব্যাক ({toBanglaDigits(allFeedback.length)}টি)
                </h3>
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-700 dark:bg-slate-700"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'কপি হয়েছে!' : 'Markdown কপি করুন'}
                </button>
              </div>
              <div className="space-y-2">
                {allFeedback.map((f) => (
                  <div
                    key={f.questionId}
                    className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-900/50"
                  >
                    <div>
                      <span className="bn-num font-bold text-slate-900 dark:text-white">
                        {f.questionNumber > 0
                          ? `প্রশ্ন ${toBanglaDigits(f.questionNumber)}`
                          : 'সাধারণ'}
                      </span>{' '}
                      <span className="text-slate-500">
                        • {CATEGORY_LABELS[f.category]}
                      </span>
                      <p className="mt-0.5 text-slate-700 dark:text-slate-300">{f.comment}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveFeedback(f.questionId)}
                      className="text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
