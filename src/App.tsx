import { useState, useCallback, useMemo, useEffect, lazy, Suspense } from 'react';
import { Loader2, Ban, LogOut } from 'lucide-react';
import type { Question, SubjectKey } from './types/question';
import { useProgress, useTheme } from './hooks/useLocalStorage';
import { useBcsBank } from './hooks/useBcsBank';
import { useAuth } from './hooks/useAuth';
import { toBanglaDigits } from './data/exams';
import { Navbar, type AppTab } from './components/Navbar';
import { LoginGate } from './components/LoginGate';
import type { SortKey, StatusFilter } from './components/StudyView';

// Lazy-loaded views for optimal bundle splitting & fast mobile startup
const DashboardView = lazy(() =>
  import('./components/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const ChaptersView = lazy(() =>
  import('./components/ChaptersView').then((m) => ({ default: m.ChaptersView }))
);
const StudyView = lazy(() =>
  import('./components/StudyView').then((m) => ({ default: m.StudyView }))
);
const ExamView = lazy(() =>
  import('./components/ExamView').then((m) => ({ default: m.ExamView }))
);
const SavedView = lazy(() =>
  import('./components/SavedView').then((m) => ({ default: m.SavedView }))
);
const FeedbackModal = lazy(() =>
  import('./components/FeedbackModal').then((m) => ({ default: m.FeedbackModal }))
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const AdminPanel = lazy(() =>
  import('./components/AdminPanel').then((m) => ({ default: m.AdminPanel }))
);

function ViewFallback() {
  return (
    <div className="flex min-h-[260px] flex-col items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-400">
      <Loader2 className="h-6 w-6 animate-spin text-[#0D6E5E]" />
      <span>লোড হচ্ছে...</span>
    </div>
  );
}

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
    hydrateProgress,
    resetProgress,
  } = useProgress();

  const auth = useAuth(progress, hydrateProgress, resetProgress);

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

  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    if (typeof window !== 'undefined') {
      if (window.location.pathname === '/admin' || window.location.hash === '#/admin') {
        return 'admin';
      }
    }
    return 'dashboard';
  });

  // Sync browser back/forward for /admin route
  useEffect(() => {
    const onPop = () => {
      if (window.location.pathname === '/admin' || window.location.hash === '#/admin') {
        setActiveTab('admin');
      } else if (activeTab === 'admin') {
        setActiveTab('dashboard');
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [activeTab]);

  const navigateTab = useCallback((tab: AppTab) => {
    setActiveTab(tab);
    if (tab === 'admin') {
      window.history.pushState({}, '', '/admin');
    } else if (window.location.pathname === '/admin') {
      window.history.pushState({}, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const [customCollection, setCustomCollection] = useState<{
    title: string;
    subtitle: string;
    questions: Question[];
  } | null>(null);

  const [studySubject, setStudySubject] = useState<SubjectKey | 'all'>('all');
  const [studyTopic, setStudyTopic] = useState<string>('');
  const [studySort, setStudySort] = useState<SortKey>('number');
  const [studyStatus, setStudyStatus] = useState<StatusFilter>('all');
  const [studyRevealAll, setStudyRevealAll] = useState(false);
  const [focusQuestion, setFocusQuestion] = useState<number | null>(null);

  const [authOpen, setAuthOpen] = useState(false);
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
        navigateTab('study');
      }
    },
    [selectEdition, navigateTab]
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
      navigateTab('study');
    },
    [navigateTab]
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
      navigateTab('study');
    },
    [loadChapterQuestions, navigateTab]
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
    navigateTab('study');
  }, [loadAllRepeatedQuestions, navigateTab]);

  const handleReviewQuestion = useCallback(
    (questionNumber: number) => {
      setCustomCollection(null);
      setStudySubject('all');
      setStudyTopic('');
      setStudySort('number');
      setStudyStatus('all');
      setStudyRevealAll(true);
      setFocusQuestion(questionNumber);
      navigateTab('study');
    },
    [navigateTab]
  );

  const openFeedback = useCallback((q: Question | null) => {
    setFeedbackTarget(q);
    setFeedbackOpen(true);
  }, []);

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

  // Loading session check — avoids flashing login screen to signed-in users
  if (auth.authLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-sm text-slate-600 dark:text-slate-300">
        <Loader2 className="h-7 w-7 animate-spin text-[#0D6E5E]" />
        <span>অ্যাকাউন্ট যাচাই করা হচ্ছে...</span>
      </div>
    );
  }

  // Strict auth gate: show NOTHING before login
  if (!auth.currentUser) {
    return (
      <LoginGate
        dark={dark}
        initialError={auth.authError}
        onToggleDark={toggleDark}
        onGoogleLogin={auth.signInWithGoogle}
        onEmailLogin={auth.signInWithEmail}
        onEmailSignUp={auth.signUpWithEmail}
      />
    );
  }

  // Blocked user enforcement screen
  if (auth.currentUser.status === 'blocked') {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="surface-card max-w-md rounded-2xl p-8 text-center shadow-lg">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
            <Ban className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
            আপনার অ্যাকাউন্টটি সাময়িকভাবে ব্লক করা হয়েছে
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            অ্যাক্সেস পুনরায় চালু করতে অনুগ্রহ করে প্রশ্নল্যাব অ্যাডমিনের সাথে যোগাযোগ করুন।
          </p>
          <button
            type="button"
            onClick={() => auth.signOut()}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white dark:bg-slate-700"
          >
            <LogOut className="h-4 w-4" />
            লগআউট করুন
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col pb-20 lg:pb-0">
      <Navbar
        activeTab={activeTab}
        onTabChange={navigateTab}
        editions={manifest?.editions ?? []}
        selectedEdition={selectedEdition}
        onSelectEdition={(num) => handleSelectEdition(num, activeTab === 'study')}
        dark={dark}
        onToggleDark={toggleDark}
        bookmarkCount={progress.bookmarks.length}
        feedbackCount={progress.feedback.length}
        currentUser={auth.currentUser}
        syncStatus={auth.syncStatus}
        isRealtimeLive={auth.isRealtimeLive}
        onSyncNow={auth.syncNow}
        onOpenAuth={() => setAuthOpen(true)}
        onSignOut={auth.signOut}
        onOpenAdmin={() => navigateTab('admin')}
        onOpenFeedback={() => openFeedback(null)}
      />

      {loading && (
        <div className="sticky top-[56px] z-30 flex items-center justify-center gap-2 border-b border-emerald-200 bg-emerald-50/95 px-4 py-2 text-xs font-semibold text-[#0D6E5E] backdrop-blur-xs dark:border-emerald-800 dark:bg-emerald-950/90 dark:text-emerald-200">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>{loadingMessage || 'তথ্য লোড হচ্ছে...'}</span>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 sm:px-6 sm:py-8">
        <Suspense fallback={<ViewFallback />}>
          {activeTab === 'dashboard' && (
            <DashboardView
              questions={editionQuestions}
              currentEditionMeta={currentEditionMeta}
              manifest={manifest}
              progress={progress}
              onSelectEdition={handleSelectEdition}
              onJumpToStudy={handleJumpToStudy}
              onOpenAllRepeats={handleOpenAllRepeats}
              onOpenChapters={() => navigateTab('chapters')}
              onStartExam={() => navigateTab('exam')}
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

          {activeTab === 'admin' && auth.currentUser.role === 'admin' && (
            <AdminPanel
              isSupabaseConfigured={auth.isSupabaseConfigured}
              currentUser={auth.currentUser}
              users={auth.users}
              invitations={auth.invitations}
              onBack={() => navigateTab('dashboard')}
              onRefresh={auth.refreshAdminData}
              onUpdateRole={auth.updateUserRole}
              onToggleBlock={auth.toggleBlockUser}
              onDeleteUser={auth.deleteUser}
              onInviteUser={auth.inviteUser}
              onDeleteInvitation={auth.deleteInvitation}
            />
          )}

          {activeTab === 'admin' && auth.currentUser.role !== 'admin' && (
            <div className="mx-auto max-w-md py-16 text-center">
              <div className="surface-card rounded-2xl p-8">
                <Ban className="mx-auto h-10 w-10 text-rose-500" />
                <h1 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
                  প্রবেশাধিকার নেই
                </h1>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  এই প্যানেলটি শুধুমাত্র অ্যাডমিনের জন্য সংরক্ষিত।
                </p>
                <button
                  type="button"
                  onClick={() => navigateTab('dashboard')}
                  className="mt-5 rounded-xl bg-[#0D6E5E] px-4 py-2 text-xs font-bold text-white"
                >
                  ড্যাশবোর্ডে ফিরুন
                </button>
              </div>
            </div>
          )}
        </Suspense>
      </main>

      <footer className="border-t border-slate-200/80 bg-white/60 py-5 text-center text-xs text-slate-600 dark:border-slate-800/80 dark:bg-[#0D1217]/60 dark:text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6">
          <p className="bn-num">
            <strong>প্রশ্নল্যাব</strong> — ১০ম–৫০তম বিসিএস প্রিলিমিনারি (
            {toBanglaDigits(manifest?.totalEditions ?? 37)}টি পরীক্ষা •{' '}
            {toBanglaDigits(manifest?.totalQuestions ?? 5010)}টি প্রশ্ন)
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

      <Suspense fallback={null}>
        {authOpen && (
          <AuthModal
            open={authOpen}
            onClose={() => setAuthOpen(false)}
            onGoogleLogin={auth.signInWithGoogle}
            onEmailLogin={auth.signInWithEmail}
            onEmailSignUp={auth.signUpWithEmail}
          />
        )}

        {feedbackOpen && (
          <FeedbackModal
            open={feedbackOpen}
            targetQuestion={feedbackTarget}
            allFeedback={progress.feedback}
            onClose={() => setFeedbackOpen(false)}
            onAddFeedback={addFeedback}
            onRemoveFeedback={removeFeedback}
          />
        )}
      </Suspense>
    </div>
  );
}
