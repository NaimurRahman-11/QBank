export type SubjectKey =
  | 'bangla'
  | 'english'
  | 'bangladesh'
  | 'international'
  | 'math'
  | 'mental'
  | 'science'
  | 'computer'
  | 'geography'
  | 'ethics';

export type DifficultyLevel = 'easy' | 'medium' | 'hard' | 'disputed';

export type OptionVerdict = 'correct' | 'trap' | 'wrong' | 'disputed';

export interface OptionAnalysis {
  label: 'ক' | 'খ' | 'গ' | 'ঘ';
  text: string;
  verdict: OptionVerdict;
  identity: string;
  reason: string;
  extraFact?: string;
}

export interface LiveMcqStats {
  correctPct: number;
  wrongPct: number;
  skipPct: number;
}

export interface Question {
  id: string;
  examId: string;
  number: number;
  subject: SubjectKey;
  topic: string;
  question: string;
  stem?: string;
  diagramId?: 'triangle-q39';
  correctIndex: number;
  isCancelled?: boolean;
  statusNote?: string;
  options: [OptionAnalysis, OptionAnalysis, OptionAnalysis, OptionAnalysis];
  explanation: string;
  shortcut?: string;
  questionAnalysis: string;
  repeatRisk: 'high' | 'medium' | 'low';
  repeatedIn?: string[];
  repeatNote?: string;
  aliasIds?: string[];
  stats: LiveMcqStats;
  sourceNote?: string;
  /** 'curated' = 10th BCS handcrafted deep 4-option analysis; 'full' = LiveMCQ authentic explanation; 'smart' = cross-BCS smart card */
  analysisDepth?: 'curated' | 'full' | 'smart';
}

export interface SubjectMeta {
  key: SubjectKey;
  nameBn: string;
  nameEn: string;
  shortBn: string;
  shortEn: string;
  color: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  badgeClass: string;
}

export interface BcsEditionMeta {
  id: string;
  number: number;
  labelBn: string;
  labelShortBn: string;
  year: string;
  isSpecial: boolean;
  questionCount: number;
  cancelledCount: number;
  avgCorrectPct: number;
  repeatCount: number;
  withExplanationCount: number;
  analysisLevel: 'curated' | 'full' | 'smart';
  pdfUrl: string | null;
  subjectCounts: Partial<Record<SubjectKey, number>>;
}

export interface BcsManifest {
  generatedAt: string;
  totalEditions: number;
  totalQuestions: number;
  totalWithExplanation: number;
  totalRepeatedQuestions: number;
  missingEditions: number[];
  duplicateAliases?: Record<string, string[]>;
  editions: BcsEditionMeta[];
}

export interface GlobalChapterEntry {
  subject: SubjectKey;
  topic: string;
  totalCount: number;
  repeatCount: number;
  editions: number[];
  questionIds?: string[];
}

export interface ExamEdition {
  id: string;
  track: 'bcs' | 'bank' | 'govt';
  labelBn: string;
  labelEn: string;
  year: string;
  totalMarks: number;
  status: 'active' | 'planned';
  description?: string;
}

export interface UserAnswerRecord {
  selectedIndex: number;
  isCorrect: boolean;
  timestamp: number;
}

export interface QuestionFeedback {
  questionId: string;
  questionNumber: number;
  rating: 'helpful' | 'needs-work';
  category: 'option-analysis' | 'explanation' | 'typo' | 'answer-key' | 'other';
  comment: string;
  timestamp: number;
}

export interface ExamSessionResult {
  id: string;
  date: number;
  title: string;
  totalQuestions: number;
  answered: number;
  correct: number;
  wrong: number;
  skipped: number;
  cancelled: number;
  negativeMarking: boolean;
  negativePenalty: number;
  netScore: number;
  maxScore: number;
  timeTakenSec: number;
  questionIds: string[];
  answers: Record<string, number>;
}

export interface UserProgressState {
  answers: Record<string, UserAnswerRecord>;
  readIds: string[];
  bookmarks: string[];
  notes: Record<string, string>;
  feedback: QuestionFeedback[];
  examHistory: ExamSessionResult[];
}
