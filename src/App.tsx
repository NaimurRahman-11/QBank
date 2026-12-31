import { useState, useCallback, useMemo } from 'react';
import { Loader2 } from 'lucide-react';
import type { Question, SubjectKey } from './types/question';
import { useProgress, useTheme } from './hooks/useLocalStorage';
import { useBcsBank } from './hooks/useBcsBank';
import { toBanglaDigits } from './data/exams';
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

  const {
    manifest,
    chapters,
    selectedEdition,
    currentEditionMeta,
    editionQuestions,
    loading,
    loadingMessage,
    selectEdition,
    loadChapterQuestions,
    loadAllCachedQuestions,
    loadAllRepeatedQuestions,
  } = useBcsBank();

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');

  // Optional cross-BCS custom collection (e.g. Charyapad across 10th-50th, or All Repeats)
  const [customCollection, setCustomCollection] = useState<{
    title: string;
    subtitle: string;
    questions: Question[];
  } | null>(null);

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

  const handleSelectEdition = useCallback(
    async (num: number, openStudy = false) => {
      setCustomCollection(null);
      await selectEdition(num);
      setStudySubject('all');
      setStudyTopic('');
      setStudySort('number');
      setStudyStatus('all');
      if (openStudy) {
        setActiveTab('study');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [selectEdition]
  );

  const handleJumpToStudy = useCallback(
    (opts?: {
      subject?: SubjectKey | 'all';
      topic?: string;
      questionNumber?: number;
      sort?: SortKey;
      status?: StatusFilter;
      revealAll?: boolean;
    }) => {
      setCustomCollection(null);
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

  const handlePracticeGlobalChapter = useCallback(
    async (subject: SubjectKey, topic: string) => {
      const qs = await loadChapterQuestions(subject, topic);
      setCustomCollection({
        title: `অধ্যায়ভিত্তিক অনুশীলন: ${topic}`,
        subtitle: `১০ম–৫০তম বিসিএস থেকে মোট ${toBanglaDigits(qs.length)}টি প্রশ্ন একত্র করা হয়েছে (নতুন থেকে পুরোনো ক্রমে)`,
        questions: qs,
      });
      setStudySubject('all');
      setStudyTopic('');
      setStudySort('number');
      setStudyStatus('all');
      setStudyRevealAll(false);
      setActiveTab('study');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [loadChapterQuestions]
  );

  const handleOpenAllRepeats = useCallback(async () => {
    const qs = await loadAllRepeatedQuestions();
    setCustomCollection({
      title: 'সকল পুনরাবৃত্ত বিসিএস প্রশ্ন (১০ম–৫০তম)',
      subtitle: `একাধিক বিসিএস প্রিলিমিনারি পরীক্ষায় সরাসরি আসা মোট ${toBanglaDigits(qs.length)}টি অতি গুরুত্বপূর্ণ প্রশ্ন`,
      questions: qs,
    });
    setStudySubject('all');
    setStudyTopic('');
    setStudySort('number');
    setStudyStatus('all');
    setStudyRevealAll(true);
    setActiveTab('study');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [loadAllRepeatedQuestions]);

  const handleReviewQuestion = useCallback((questionNumber: number) => {
    setCustomCollection(null);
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

  // SavedView searches across all loaded/cached editions so bookmarks from any BCS appear!
  const savedQuestionsPool = useMemo(() => {
    const cached = loadAllCachedQuestions();
    const map = new Map<string, Question>();
    for (const q of cached) map.set(q.id, q);
    if (customCollection) {
      for (const q of customCollection.questions) map.set(q.id, q);
    }
    return [...map.values()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editionQuestions, customCollection, loadAllCachedQuestions]);

  const activeStudyQuestions = customCollection ? customCollection.questions : editionQuestions;

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        editions={manifest?.editions ?? []}
        selectedEdition={selectedEdition}
        onSelectEdition={(num) => handleSelectEdition(num, activeTab === 'study')}
        dark={dark}
        onToggleDark={toggleDark}
        bookmarkCount={progress.bookmarks.length}
        feedbackCount={progress.feedback.length}
        onOpenFeedback={() => openFeedback(null)}
      />

      {loading && (
        <div className="sticky top-[62px] z-30 flex items-center justify-center gap-2 border-b border-emerald-200 bg-emerald-50/95 px-4 py-2 text-xs font-semibold text-[#0D6E5E] backdrop-blur-xs dark:border-emerald-800 dark:bg-emerald-950/90 dark:text-emerald-200">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>{loadingMessage || 'তথ্য লোড হচ্ছে...'}</span>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {activeTab === 'dashboard' && (
          <DashboardView
            questions={editionQuestions}
            currentEditionMeta={currentEditionMeta}
            manifest={manifest}
            progress={progress}
            onSelectEdition={handleSelectEdition}
            onJumpToStudy={handleJumpToStudy}
            onOpenAllRepeats={handleOpenAllRepeats}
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
            globalChapters={chapters}
            editionQuestions={editionQuestions}
            selectedEdition={selectedEdition}
            progress={progress}
            onPracticeGlobalChapter={handlePracticeGlobalChapter}
          />
        )}

        {activeTab === 'study' && (
          <StudyView
            questions={activeStudyQuestions}
            progress={progress}
            initialSubject={studySubject}
            initialTopic={studyTopic}
            initialSort={studySort}
            initialStatus={studyStatus}
            initialRevealAll={studyRevealAll}
            initialFocusQuestion={focusQuestion}
            collectionBanner={
              customCollection
                ? {
                    title: customCollection.title,
                    subtitle: customCollection.subtitle,
                    onClear: () => setCustomCollection(null),
                  }
                : null
            }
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
            questions={editionQuestions}
            editionLabelBn={currentEditionMeta?.labelBn ?? '১০ম বিসিএস'}
            history={progress.examHistory}
            onFinishExam={addExamResult}
            onRecordAnswer={recordAnswer}
            onReviewQuestion={handleReviewQuestion}
          />
        )}

        {activeTab === 'saved' && (
          <SavedView
            questions={savedQuestionsPool}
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
            <strong>প্রশ্নল্যাব</strong> — ১০ম–৫০তম বিসিএস প্রিলিমিনারি (
            {toBanglaDigits(manifest?.totalEditions ?? 38)}টি পরীক্ষা •{' '}
            {toBanglaDigits(manifest?.totalQuestions ?? 5108)}টি প্রশ্ন)
          </p>
          <p className="flex flex-wrap items-center justify-center gap-3">
            {currentEditionMeta?.pdfUrl && (
              <a
                href={currentEditionMeta.pdfUrl}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                {currentEditionMeta.labelBn} মূল PDF
              </a>
            )}
            <span>
              উৎস:{' '}
              <a
                href="https://web.livemcq.com"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-[#0D6E5E] hover:underline dark:text-emerald-400"
              >
                LiveMCQ আর্কাইভ
              </a>
            </span>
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
