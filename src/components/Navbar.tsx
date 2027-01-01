import {
  LayoutDashboard,
  BookOpenCheck,
  BookMarked,
  Timer,
  Bookmark,
  Moon,
  Sun,
  MessageSquarePlus,
  Layers,
  ChevronDown,
  Shield,
  LogIn,
  LogOut,
  CloudCheck,
  CloudOff,
  RefreshCw,
} from 'lucide-react';
import type { BcsEditionMeta } from '../types/question';
import type { AppUserProfile } from '../hooks/useAuth';
import { toBanglaDigits } from '../data/exams';

export type AppTab = 'dashboard' | 'chapters' | 'study' | 'exam' | 'saved' | 'admin';

interface NavbarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  editions: BcsEditionMeta[];
  selectedEdition: number;
  onSelectEdition: (num: number) => void;
  dark: boolean;
  onToggleDark: () => void;
  bookmarkCount: number;
  feedbackCount: number;
  currentUser: AppUserProfile | null;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  isRealtimeLive?: boolean;
  onSyncNow?: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onOpenAdmin: () => void;
  onOpenFeedback: () => void;
}

const NAV_ITEMS: { key: AppTab; labelBn: string; shortBn: string; icon: typeof LayoutDashboard }[] = [
  { key: 'dashboard', labelBn: 'ড্যাশবোর্ড', shortBn: 'হোম', icon: LayoutDashboard },
  { key: 'chapters', labelBn: 'অধ্যায়ভিত্তিক', shortBn: 'অধ্যায়', icon: BookMarked },
  { key: 'study', labelBn: 'পড়া ও বিশ্লেষণ', shortBn: 'পড়া', icon: BookOpenCheck },
  { key: 'exam', labelBn: 'মডেল টেস্ট', shortBn: 'টেস্ট', icon: Timer },
  { key: 'saved', labelBn: 'সংরক্ষিত', shortBn: 'সেভড', icon: Bookmark },
];

export function Navbar({
  activeTab,
  onTabChange,
  editions,
  selectedEdition,
  onSelectEdition,
  dark,
  onToggleDark,
  bookmarkCount,
  feedbackCount,
  currentUser,
  syncStatus,
  isRealtimeLive,
  onSyncNow,
  onOpenAuth,
  onSignOut,
  onOpenAdmin,
  onOpenFeedback,
}: NavbarProps) {
  const showAdminBtn = currentUser?.role === 'admin';

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0D1217]/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          {/* Brand + Edition Switcher */}
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onTabChange('dashboard')}
              className="flex shrink-0 items-center gap-2 text-left transition-opacity hover:opacity-85"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0D6E5E] to-[#11998E] text-white shadow-sm sm:h-9 sm:w-9">
                <Layers className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="hidden leading-tight md:block">
                <span className="text-base font-bold tracking-tight text-slate-900 sm:text-lg dark:text-white">
                  প্রশ্নল্যাব
                </span>
                <p className="bn-num text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                  ১০ম–৫০তম বিসিএস ব্যাংক
                </p>
              </div>
            </button>

            {/* Compact BCS Edition Switcher */}
            <div className="relative min-w-0">
              <select
                id="navbar-edition-select"
                name="editionSelect"
                aria-label="বিসিএস সংস্করণ নির্বাচন করুন"
                value={selectedEdition}
                onChange={(e) => onSelectEdition(Number(e.target.value))}
                className="bn-num max-w-[140px] appearance-none truncate rounded-lg border border-emerald-200 bg-emerald-50/90 py-1.5 pl-2.5 pr-6 text-xs font-bold text-[#0D6E5E] focus:border-[#0D6E5E] focus:outline-none sm:max-w-none sm:pr-7 dark:border-emerald-700/70 dark:bg-emerald-950/50 dark:text-emerald-200"
              >
                {editions.length > 0 ? (
                  editions.map((ed) => (
                    <option key={ed.id} value={ed.number}>
                      {ed.labelBn} ({toBanglaDigits(ed.questionCount)})
                    </option>
                  ))
                ) : (
                  <option value={10}>১০ম বিসিএস (১০০)</option>
                )}
              </select>
              <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#0D6E5E] dark:text-emerald-300" />
            </div>
          </div>

          {/* Desktop Center Nav */}
          <nav className="hidden items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 lg:flex dark:border-slate-800 dark:bg-slate-900/80">
            {NAV_ITEMS.map(({ key, labelBn, icon: Icon }) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onTabChange(key)}
                  className={`relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-all ${
                    active
                      ? 'bg-white text-[#0D6E5E] shadow-xs dark:bg-slate-800 dark:text-emerald-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{labelBn}</span>
                  {key === 'saved' && bookmarkCount > 0 && (
                    <span className="bn-num ml-0.5 inline-flex h-4 min-w-[18px] items-center justify-center rounded-full bg-amber-100 px-1 text-[10px] font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                      {toBanglaDigits(bookmarkCount)}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex shrink-0 items-center gap-1.5">
            {currentUser && (
              <button
                type="button"
                onClick={onSyncNow}
                title={
                  syncStatus === 'syncing'
                    ? 'অগ্রগতি সিঙ্ক হচ্ছে...'
                    : syncStatus === 'error'
                    ? 'সিঙ্ক করতে সমস্যা হয়েছে — আবার চেষ্টা করতে ক্লিক করুন'
                    : isRealtimeLive
                    ? 'রিয়েলটাইম সিঙ্ক চালু আছে (সব ডিভাইসে তাৎক্ষণিক আপডেট)'
                    : 'ক্লাউডে সিঙ্কড — এখনই রিফ্রেশ করতে ক্লিক করুন'
                }
                aria-label="সিঙ্ক অবস্থা"
                className={`inline-flex h-8 items-center justify-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition ${
                  syncStatus === 'error'
                    ? 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-400'
                    : syncStatus === 'syncing'
                    ? 'border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-400'
                    : 'border-emerald-200/80 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300'
                }`}
              >
                {syncStatus === 'syncing' ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : syncStatus === 'error' ? (
                  <CloudOff className="h-3.5 w-3.5" />
                ) : (
                  <CloudCheck className="h-3.5 w-3.5" />
                )}
                <span className="hidden xl:inline">
                  {syncStatus === 'syncing'
                    ? 'সিঙ্ক হচ্ছে'
                    : syncStatus === 'error'
                    ? 'পুনঃচেষ্টা'
                    : isRealtimeLive
                    ? 'লাইভ সিঙ্ক'
                    : 'সিঙ্কড'}
                </span>
              </button>
            )}

            {showAdminBtn && (
              <button
                type="button"
                onClick={onOpenAdmin}
                title="অ্যাডমিন প্যানেল"
                className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-semibold transition ${
                  activeTab === 'admin'
                    ? 'border-purple-500 bg-purple-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-purple-400 hover:text-purple-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">অ্যাডমিন</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenFeedback}
              title="ফিডব্যাক"
              aria-label="ফিডব্যাক দিন"
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-[#0D6E5E]/40 hover:text-[#0D6E5E] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <MessageSquarePlus className="h-4 w-4" />
              {feedbackCount > 0 && (
                <span className="bn-num absolute -right-1 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0D6E5E] px-1 text-[9px] font-bold text-white">
                  {toBanglaDigits(feedbackCount)}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleDark}
              aria-label="থিম পরিবর্তন করুন"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {currentUser ? (
              <button
                type="button"
                onClick={onSignOut}
                title={`${currentUser.fullName} — লগআউট করুন`}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2 text-xs font-semibold text-[#0D6E5E] transition hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0D6E5E] text-[10px] font-bold text-white">
                  {currentUser.fullName.charAt(0)}
                </span>
                <LogOut className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#0D6E5E] px-2.5 text-xs font-bold text-white transition hover:bg-[#095649] sm:px-3"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>লগইন</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Fixed Bottom Mobile App Navigation (Thumb-friendly!) */}
      <nav
        aria-label="মোবাইল নেভিগেশন"
        className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-slate-200/90 bg-white/95 px-1 pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-[#0D1217]/95"
      >
        {NAV_ITEMS.map(({ key, shortBn, icon: Icon }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onTabChange(key)}
              className={`relative flex min-h-[46px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] font-semibold transition-colors ${
                active
                  ? 'bg-emerald-50 text-[#0D6E5E] dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-4.5 w-4.5" />
              <span>{shortBn}</span>
              {key === 'saved' && bookmarkCount > 0 && (
                <span className="bn-num absolute right-1.5 top-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-amber-500 px-0.5 text-[9px] font-bold text-white">
                  {toBanglaDigits(bookmarkCount)}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </>
  );
}
