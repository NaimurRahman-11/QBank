import type {
  ExamEdition,
  Question,
  DifficultyLevel,
  SubjectKey,
  SubjectMeta,
} from '../types/question';

export const SUBJECTS: SubjectMeta[] = [
  {
    key: 'bangla',
    nameBn: 'বাংলা ভাষা ও সাহিত্য',
    nameEn: 'Bangla Language & Lit.',
    shortBn: 'বাংলা',
    shortEn: 'Bangla',
    color: '#0D6E5E',
    bgClass: 'bg-emerald-50 dark:bg-emerald-950/40',
    textClass: 'text-emerald-800 dark:text-emerald-300',
    borderClass: 'border-emerald-200 dark:border-emerald-800/60',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200',
  },
  {
    key: 'english',
    nameBn: 'ইংরেজি ভাষা ও সাহিত্য',
    nameEn: 'English Language & Lit.',
    shortBn: 'ইংরেজি',
    shortEn: 'English',
    color: '#2563EB',
    bgClass: 'bg-blue-50 dark:bg-blue-950/40',
    textClass: 'text-blue-700 dark:text-blue-300',
    borderClass: 'border-blue-200 dark:border-blue-800/60',
    badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200',
  },
  {
    key: 'bangladesh',
    nameBn: 'বাংলাদেশ বিষয়াবলি',
    nameEn: 'Bangladesh Affairs',
    shortBn: 'বাংলাদেশ',
    shortEn: 'Bangladesh',
    color: '#0F766E',
    bgClass: 'bg-teal-50 dark:bg-teal-950/40',
    textClass: 'text-teal-800 dark:text-teal-300',
    borderClass: 'border-teal-200 dark:border-teal-800/60',
    badgeClass: 'bg-teal-100 text-teal-800 dark:bg-teal-900/50 dark:text-teal-200',
  },
  {
    key: 'international',
    nameBn: 'আন্তর্জাতিক বিষয়াবলি',
    nameEn: 'International Affairs',
    shortBn: 'আন্তর্জাতিক',
    shortEn: 'International',
    color: '#D97706',
    bgClass: 'bg-amber-50 dark:bg-amber-950/40',
    textClass: 'text-amber-800 dark:text-amber-300',
    borderClass: 'border-amber-200 dark:border-amber-800/60',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200',
  },
  {
    key: 'math',
    nameBn: 'গাণিতিক যুক্তি',
    nameEn: 'Mathematical Reasoning',
    shortBn: 'গণিত',
    shortEn: 'Math',
    color: '#7C3AED',
    bgClass: 'bg-violet-50 dark:bg-violet-950/40',
    textClass: 'text-violet-700 dark:text-violet-300',
    borderClass: 'border-violet-200 dark:border-violet-800/60',
    badgeClass: 'bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-200',
  },
  {
    key: 'mental',
    nameBn: 'মানসিক দক্ষতা',
    nameEn: 'Mental Ability',
    shortBn: 'মানসিক',
    shortEn: 'Mental',
    color: '#4F46E5',
    bgClass: 'bg-indigo-50 dark:bg-indigo-950/40',
    textClass: 'text-indigo-700 dark:text-indigo-300',
    borderClass: 'border-indigo-200 dark:border-indigo-800/60',
    badgeClass: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-200',
  },
  {
    key: 'science',
    nameBn: 'সাধারণ বিজ্ঞান',
    nameEn: 'General Science',
    shortBn: 'বিজ্ঞান',
    shortEn: 'Science',
    color: '#E11D48',
    bgClass: 'bg-rose-50 dark:bg-rose-950/40',
    textClass: 'text-rose-700 dark:text-rose-300',
    borderClass: 'border-rose-200 dark:border-rose-800/60',
    badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200',
  },
  {
    key: 'computer',
    nameBn: 'কম্পিউটার ও তথ্যপ্রযুক্তি',
    nameEn: 'Computer & ICT',
    shortBn: 'কম্পিউটার',
    shortEn: 'ICT',
    color: '#0284C7',
    bgClass: 'bg-sky-50 dark:bg-sky-950/40',
    textClass: 'text-sky-700 dark:text-sky-300',
    borderClass: 'border-sky-200 dark:border-sky-800/60',
    badgeClass: 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200',
  },
  {
    key: 'geography',
    nameBn: 'ভূগোল, পরিবেশ ও দুর্যোগ',
    nameEn: 'Geography & Environment',
    shortBn: 'ভূগোল',
    shortEn: 'Geography',
    color: '#059669',
    bgClass: 'bg-emerald-50 dark:bg-emerald-950/40',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    borderClass: 'border-emerald-200 dark:border-emerald-800/60',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200',
  },
  {
    key: 'ethics',
    nameBn: 'নৈতিকতা, মূল্যবোধ ও সুশাসন',
    nameEn: 'Ethics & Governance',
    shortBn: 'নৈতিকতা',
    shortEn: 'Ethics',
    color: '#9333EA',
    bgClass: 'bg-purple-50 dark:bg-purple-950/40',
    textClass: 'text-purple-700 dark:text-purple-300',
    borderClass: 'border-purple-200 dark:border-purple-800/60',
    badgeClass: 'bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-200',
  },
];

export const SUBJECT_MAP: Record<SubjectKey, SubjectMeta> = SUBJECTS.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<SubjectKey, SubjectMeta>
);

export const EXAM_EDITIONS: ExamEdition[] = [
  {
    id: 'bcs-10-50',
    track: 'bcs',
    labelBn: '১০ম–৫০তম বিসিএস',
    labelEn: '10th–50th BCS',
    year: '1989–2026',
    totalMarks: 5108,
    status: 'active',
    description: '৩৮টি বিসিএস প্রিলিমিনারি পরীক্ষার ৫,১০৮টি প্রশ্ন ও ৪০০টি গভীর ১০ম বিসিএস অপশন বিশ্লেষণ',
  },
  {
    id: 'bank-bb',
    track: 'bank',
    labelBn: 'বাংলাদেশ ব্যাংক ও সমন্বিত ব্যাংক',
    labelEn: 'Bangladesh Bank AD',
    year: 'পরবর্তী ধাপ',
    totalMarks: 100,
    status: 'planned',
  },
  {
    id: 'govt-primary',
    track: 'govt',
    labelBn: 'প্রাথমিক শিক্ষক ও NTRCA',
    labelEn: 'Primary & NTRCA',
    year: 'পরবর্তী ধাপ',
    totalMarks: 80,
    status: 'planned',
  },
];

export function getDifficulty(q: Question): DifficultyLevel {
  if (q.isCancelled || q.correctIndex === -1) return 'disputed';
  const c = q.stats.correctPct;
  if (c >= 75) return 'easy';
  if (c >= 55) return 'medium';
  return 'hard';
}

export function getDifficultyLabel(d: DifficultyLevel): { bn: string; en: string; className: string } {
  switch (d) {
    case 'easy':
      return {
        bn: 'সহজ',
        en: 'Easy',
        className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
      };
    case 'medium':
      return {
        bn: 'মাঝারি',
        en: 'Medium',
        className: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
      };
    case 'hard':
      return {
        bn: 'কঠিন',
        en: 'Hard',
        className: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
      };
    case 'disputed':
      return {
        bn: 'বাতিল / বিতর্কিত',
        en: 'Disputed',
        className: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800/60',
      };
  }
}

export function getTrapIndex(q: Question): number {
  if (q.isCancelled) return 0;
  const denom = q.stats.correctPct + q.stats.wrongPct;
  if (denom <= 0) return 0;
  return Math.round((q.stats.wrongPct / denom) * 100);
}

export function toBanglaDigits(value: number | string): string {
  const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(value).replace(/\d/g, (d) => digits[Number(d)]);
}

export function examIdToLabelBn(examId: string): string {
  const m = examId.match(/bcs-(\d+)/);
  if (!m) return examId;
  const num = Number(m[1]);
  if (num === 10) return '১০ম বিসিএস';
  return `${toBanglaDigits(num)}তম বিসিএস`;
}
