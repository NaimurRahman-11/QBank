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
} from 'lucide-react';
import type { BcsEditionMeta } from '../types/question';
import { toBanglaDigits } from '../data/exams';

export type AppTab = 'dashboard' | 'chapters' | 'study' | 'exam' | 'saved';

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
  onOpenFeedback: () => void;
}

const NAV_ITEMS: { key: AppTab; labelBn: string; icon: typeof LayoutDashboard }[] = [
  { key: 'dashboard', labelBn: 'ড্যাশবোর্ড', icon: LayoutDashboard },
  { key: 'chapters', labelBn: 'অধ্যায়ভিত্তিক', icon: BookMarked },
  { key: 'study', labelBn: 'পড়া ও বিশ্লেষণ', icon: BookOpenCheck },
  { key: 'exam', labelBn: 'মডেল টেস্ট', icon: Timer },
  { key: 'saved', labelBn: 'সংরক্ষিত', icon: Bookmark },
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
  onOpenFeedback,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/92 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0D1217]/92">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 px-4 py-2.5 sm:px-6">
        {/* Brand + Edition Switcher */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onTabChange('dashboard')}
            className="flex items-center gap-2 text-left transition-opacity hover:opacity-85"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0D6E5E] to-[#11998E] text-white shadow-sm">
              <Layers className="h-5 w-5" />
            </div>
            <div className="hidden leading-tight sm:block">
              <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                প্রশ্নল্যাব
              </span>
              <p className="bn-num text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                ১০ম–৫০তম বিসিএস ব্যাংক
              </p>
            </div>
          </button>

          {/* Compact BCS Edition Switcher */}
          <div className="relative">
            <select
              aria-label="বিসিএস সংস্করণ নির্বাচন করুন"
              value={selectedEdition}
              onChange={(e) => onSelectEdition(Number(e.target.value))}
              className="bn-num appearance-none rounded-lg border border-emerald-200 bg-emerald-50/90 py-1.5 pl-2.5 pr-7 text-xs font-bold text-[#0D6E5E] focus:border-[#0D6E5E] focus:outline-none dark:border-emerald-700/70 dark:bg-emerald-950/50 dark:text-emerald-200"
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
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#0D6E5E] dark:text-emerald-300" />
          </div>
        </div>

        {/* Desktop Nav */}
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

        {/* Actions */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenFeedback}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#0D6E5E]/40 hover:text-[#0D6E5E] sm:px-3 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500/40 dark:hover:text-emerald-300"
          >
            <MessageSquarePlus className="h-4 w-4" />
            <span className="hidden sm:inline">ফিডব্যাক</span>
            {feedbackCount > 0 && (
              <span className="bn-num inline-flex h-4 min-w-[18px] items-center justify-center rounded-full bg-[#0D6E5E] px-1 text-[10px] font-bold text-white">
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
        </div>
      </div>

      {/* Tablet / Mobile Nav */}
      <nav className="flex items-center justify-around border-t border-slate-200/70 bg-white/95 px-1 py-1.5 lg:hidden dark:border-slate-800/70 dark:bg-[#0D1217]/95">
        {NAV_ITEMS.map(({ key, labelBn, icon: Icon }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onTabChange(key)}
              className={`relative flex flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[10.5px] font-medium transition-colors ${
                active
                  ? 'text-[#0D6E5E] dark:text-emerald-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{labelBn}</span>
              {key === 'saved' && bookmarkCount > 0 && (
                <span className="bn-num absolute right-1 top-0.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-amber-500 px-0.5 text-[9px] font-bold text-white">
                  {toBanglaDigits(bookmarkCount)}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
