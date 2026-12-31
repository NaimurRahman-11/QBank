import type { Question } from '../../../types/question';
import { bcs10English } from './english';
import { bcs10Bangla } from './bangla';
import { bcs10Math } from './math';
import { bcs10Bangladesh } from './bangladesh';
import { bcs10International } from './international';
import { bcs10Science } from './science';

export const BCS_10_QUESTIONS: Question[] = [
  ...bcs10English,
  ...bcs10Bangla,
  ...bcs10Math,
  ...bcs10Bangladesh,
  ...bcs10International,
  ...bcs10Science,
].sort((a, b) => a.number - b.number);
