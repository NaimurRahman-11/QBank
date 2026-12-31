import { useState, useCallback } from 'react';
import { BCS_10_QUESTIONS } from './data/bcs/bcs10';
import type { Question, SubjectKey } from './types/question';
import { useProgress, useTheme } from './hooks/useLocalStorage';
import { Navbar, type AppTab } from './components/Navbar';
import { DashboardView } from './components/DashboardView';
import { ChaptersView } from './components/ChaptersView';
import { StudyView, type SortKey, type StatusFilter } from './components/StudyView';
import { ExamView } from './components/ExamView';
import { SavedView } from './components/SavedView';
import { FeedbackModal } from './components/FeedbackModal';

export default function App() {
  const { dark, toggleDark } = useTheme();
  const {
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
    resetProgress,
  } = useProgress();

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');

  // Navigation presets for StudyView
  const [studySubject, setStudySubject] = useState<SubjectKey | 'all'>('all');
  const [studyTopic, setStudyTopic] = useState<string>('');
  const [studySort, setStudySort] = useState<SortKey>('number');
  const [studyStatus, setStudyStatus] = useState<StatusFilter>('all');
  const [studyRevealAll, setStudyRevealAll] = useState(false);
  const [focusQuestion, setFocusQuestion] = useState<number | null>(null);

  // Feedback modal state
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackTarget, setFeedbackTarget] = useState<Question | null>(null);

  const handleJumpToStudy = useCallback(
    (opts?: {
      subject?: SubjectKey | 'all';
      topic?: string;
      questionNumber?: number;
      sort?: SortKey;
      status?: StatusFilter;
      revealAll?: boolean;
    }) => {
      setStudySubject(opts?.subject ?? 'all');
      setStudyTopic(opts?.topic ?? '');
      setStudySort(opts?.sort ?? 'number');
      setStudyStatus(opts?.status ?? 'all');
      setStudyRevealAll(opts?.revealAll ?? false);
      setFocusQuestion(opts?.questionNumber ?? null);
      setActiveTab('study');
      if (!opts?.questionNumber) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    []
  );

  const handleReviewQuestion = useCallback((questionNumber: number) => {
    setStudySubject('all');
    setStudyTopic('');
    setStudySort('number');
    setStudyStatus('all');
    setStudyRevealAll(true);
    setFocusQuestion(questionNumber);
    setActiveTab('study');
  }, []);

  const openFeedback = useCallback((q: Question | null) => {
    setFeedbackTarget(q);
    setFeedbackOpen(true);
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        dark={dark}
        onToggleDark={toggleDark}
        bookmarkCount={progress.bookmarks.length}
        feedbackCount={progress.feedback.length}
        onOpenFeedback={() => openFeedback(null)}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {activeTab === 'dashboard' && (
          <DashboardView
            questions={BCS_10_QUESTIONS}
            progress={progress}
            onJumpToStudy={handleJumpToStudy}
            onOpenChapters={() => {
              setActiveTab('chapters');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onStartExam={() => {
              setActiveTab('exam');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeTab === 'chapters' && (
          <ChaptersView
            questions={BCS_10_QUESTIONS}
            progress={progress}
            onPracticeChapter={(subject, topic) =>
              handleJumpToStudy({ subject, topic, sort: 'number' })
            }
          />
        )}

        {activeTab === 'study' && (
          <StudyView
            questions={BCS_10_QUESTIONS}
            progress={progress}
            initialSubject={studySubject}
            initialTopic={studyTopic}
            initialSort={studySort}
            initialStatus={studyStatus}
            initialRevealAll={studyRevealAll}
            initialFocusQuestion={focusQuestion}
            onClearInitialFocus={() => setFocusQuestion(null)}
            onSelectOption={recordAnswer}
            onToggleRead={toggleRead}
            onMarkRead={markRead}
            onClearAnswer={clearAnswer}
            onToggleBookmark={toggleBookmark}
            onSaveNote={saveNote}
            onOpenFeedback={(q) => openFeedback(q)}
          />
        )}

        {activeTab === 'exam' && (
          <ExamView
            questions={BCS_10_QUESTIONS}
            history={progress.examHistory}
            onFinishExam={addExamResult}
            onRecordAnswer={recordAnswer}
            onReviewQuestion={handleReviewQuestion}
          />
        )}

        {activeTab === 'saved' && (
          <SavedView
            questions={BCS_10_QUESTIONS}
            progress={progress}
            onSelectOption={recordAnswer}
            onToggleRead={toggleRead}
            onMarkRead={markRead}
            onClearAnswer={clearAnswer}
            onToggleBookmark={toggleBookmark}
            onSaveNote={saveNote}
            onOpenFeedback={(q) => openFeedback(q)}
            onResetProgress={resetProgress}
          />
        )}
      </main>

      <footer className="border-t border-slate-200/80 bg-white/60 py-5 text-center text-xs text-slate-600 dark:border-slate-800/80 dark:bg-[#0D1217]/60 dark:text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6">
          <p className="bn-num">
            <strong>প্রশ্নল্যাব</strong> — ১০ম বিসিএস প্রিলিমিনারি (১০০টি প্রশ্ন × ৪টি অপশন = ৪০০টি
            বিশ্লেষণ)
          </p>
          <p>
            প্রশ্ন ও পরিসংখ্যানের উৎস:{' '}
            <a
              href="https://web.livemcq.com/blog/10th-bcs-question-solution-pdf"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-[#0D6E5E] hover:underline dark:text-emerald-400"
            >
              LiveMCQ ১০ম বিসিএস আর্কাইভ
            </a>
          </p>
        </div>
      </footer>

      <FeedbackModal
        open={feedbackOpen}
        targetQuestion={feedbackTarget}
        allFeedback={progress.feedback}
        onClose={() => setFeedbackOpen(false)}
        onAddFeedback={addFeedback}
        onRemoveFeedback={removeFeedback}
      />
    </div>
  );
}
