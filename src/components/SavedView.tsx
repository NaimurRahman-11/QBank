import { useState } from 'react';
import { Bookmark, XCircle, StickyNote, Trash2 } from 'lucide-react';
import type { Question, UserProgressState } from '../types/question';
import { toBanglaDigits } from '../data/exams';
import { QuestionCard } from './QuestionCard';

interface SavedViewProps {
  questions: Question[];
  progress: UserProgressState;
  onSelectOption: (questionId: string, optionIndex: number, isCorrect: boolean) => void;
  onToggleRead: (questionId: string) => void;
  onMarkRead: (questionId: string) => void;
  onClearAnswer: (questionId: string) => void;
  onToggleBookmark: (questionId: string) => void;
  onSaveNote: (questionId: string, text: string) => void;
  onOpenFeedback: (question: Question) => void;
  onResetProgress: () => void;
}

type SavedTab = 'bookmarks' | 'wrong' | 'notes';

export function SavedView({
  questions,
  progress,
  onSelectOption,
  onToggleRead,
  onMarkRead,
  onClearAnswer,
  onToggleBookmark,
  onSaveNote,
  onOpenFeedback,
  onResetProgress,
}: SavedViewProps) {
  const [tab, setTab] = useState<SavedTab>('bookmarks');

  const bookmarkedQs = questions.filter((q) => progress.bookmarks.includes(q.id));
  const wrongQs = questions.filter((q) => {
    const a = progress.answers[q.id];
    return a !== undefined && !a.isCorrect;
  });
  const notedQs = questions.filter((q) => Boolean(progress.notes[q.id]));

  const currentList =
    tab === 'bookmarks' ? bookmarkedQs : tab === 'wrong' ? wrongQs : notedQs;

  return (
    <div className="space-y-4">
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('bookmarks')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              tab === 'bookmarks'
                ? 'bg-amber-500 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            বুকমার্ক ({toBanglaDigits(bookmarkedQs.length)})
          </button>
          <button
            type="button"
            onClick={() => setTab('wrong')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              tab === 'wrong'
                ? 'bg-rose-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <XCircle className="h-3.5 w-3.5" />
            ভুল উত্তর ({toBanglaDigits(wrongQs.length)})
          </button>
          <button
            type="button"
            onClick={() => setTab('notes')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              tab === 'notes'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <StickyNote className="h-3.5 w-3.5" />
            ব্যক্তিগত নোট ({toBanglaDigits(notedQs.length)})
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (
              window.confirm(
                'আপনার সব অনুশীলন ইতিহাস, বুকমার্ক ও নোট মুছে ফেলতে চান? (এই কাজটি ফিরিয়ে আনা যাবে না।)'
              )
            ) {
              onResetProgress();
            }
          }}
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
        >
          <Trash2 className="h-3.5 w-3.5" />
          সব অগ্রগতি রিসেট
        </button>
      </div>

      {currentList.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center">
          <p className="text-base font-semibold text-slate-800 dark:text-slate-100">
            এই তালিকায় এখনো কোনো প্রশ্ন নেই
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            ‘পড়া ও বিশ্লেষণ’ বা ‘মডেল টেস্ট’ থেকে প্রশ্ন বুকমার্ক, নোট বা অনুশীলন করলে এখানে স্বয়ংক্রিয়ভাবে
            জমা হবে।
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {currentList.map((q) => (
            <QuestionCard
              key={q.id}
              question={q}
              answer={progress.answers[q.id]}
              isRead={progress.readIds.includes(q.id)}
              isBookmarked={progress.bookmarks.includes(q.id)}
              note={progress.notes[q.id] ?? ''}
              feedback={progress.feedback.find((f) => f.questionId === q.id)}
              forceReveal
              onSelectOption={onSelectOption}
              onToggleRead={onToggleRead}
              onMarkRead={onMarkRead}
              onClearAnswer={onClearAnswer}
              onToggleBookmark={onToggleBookmark}
              onSaveNote={onSaveNote}
              onOpenFeedback={onOpenFeedback}
            />
          ))}
        </div>
      )}
    </div>
  );
}
