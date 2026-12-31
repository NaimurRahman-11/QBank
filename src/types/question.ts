export type SubjectKey =
  | 'english'
  | 'bangla'
  | 'math'
  | 'bangladesh'
  | 'international'
  | 'science';

export type DifficultyLevel = 'easy' | 'medium' | 'hard' | 'disputed';

export type OptionVerdict = 'correct' | 'trap' | 'wrong' | 'disputed';

export interface OptionAnalysis {
  label: 'ক' | 'খ' | 'গ' | 'ঘ';
  text: string;
  verdict: OptionVerdict;
  /** What this option actually is, means, or refers to */
  identity: string;
  /** Why it is right or why it is wrong in this question */
  reason: string;
  /** Extra high-yield exam fact about this option (often tested in later BCS!) */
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
  /** Optional secondary line (e.g., sentence stem / context) */
  stem?: string;
  /** Optional custom diagram key (e.g. 'triangle-q39') */
  diagramId?: 'triangle-q39';
  /** Index 0–3, or -1 if officially cancelled/disputed */
  correctIndex: number;
  /** True if officially cancelled by PSC/LiveMCQ or has no single valid option */
  isCancelled?: boolean;
  /** Optional short badge for disputed/updated historical questions */
  statusNote?: string;
  options: [OptionAnalysis, OptionAnalysis, OptionAnalysis, OptionAnalysis];
  /** Core explanation of the correct answer */
  explanation: string;
  /** Quick shortcut, formula, or memory mnemonic */
  shortcut?: string;
  /** Deeper question-level insight: trends, historical updates, exam trap note */
  questionAnalysis: string;
  /** Repeat frequency indicator for BCS/Bank/Govt exams */
  repeatRisk: 'high' | 'medium' | 'low';
  /** Verified BCS editions where this question appeared (including 10th BCS) */
  repeatedIn?: string[];
  /** Short Bengali context note on repetition / exam importance */
  repeatNote?: string;
  /** Real LiveMCQ candidate statistics */
  stats: LiveMcqStats;
  /** Optional note if LiveMCQ PDF had a typo or updated option */
  sourceNote?: string;
}

export interface SubjectMeta {
  key: SubjectKey;
  nameBn: string;
  nameEn: string;
  shortEn: string;
  color: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  badgeClass: string;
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
