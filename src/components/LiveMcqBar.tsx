import type { LiveMcqStats } from '../types/question';
import { toBanglaDigits } from '../data/exams';
import { AlertTriangle } from 'lucide-react';

interface LiveMcqBarProps {
  stats: LiveMcqStats;
  trapIndex: number;
  isCancelled?: boolean;
  compact?: boolean;
}

export function LiveMcqBar({ stats, trapIndex, isCancelled, compact }: LiveMcqBarProps) {
  if (isCancelled) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-xs font-medium text-purple-700 dark:border-purple-800/60 dark:bg-purple-950/40 dark:text-purple-300">
        <AlertTriangle className="h-3.5 w-3.5" />
        <span>বাতিলকৃত প্রশ্ন (পরিসংখ্যান প্রযোজ্য নয়)</span>
      </div>
    );
  }

  const total = Math.max(1, stats.correctPct + stats.wrongPct + stats.skipPct);
  const cWidth = (stats.correctPct / total) * 100;
  const wWidth = (stats.wrongPct / total) * 100;
  const sWidth = (stats.skipPct / total) * 100;

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>
              সঠিক <span className="bn-num">{toBanglaDigits(stats.correctPct)}%</span>
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-400">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            <span>
              ভুল <span className="bn-num">{toBanglaDigits(stats.wrongPct)}%</span>
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-400">
            <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" />
            <span>
              উত্তর করেননি <span className="bn-num">{toBanglaDigits(stats.skipPct)}%</span>
            </span>
          </span>
        </div>
        {trapIndex >= 22 && (
          <span
            title="যারা উত্তর দিয়েছেন তাদের মধ্যে ভুল উত্তরদাতার হার"
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              trapIndex >= 35
                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
            }`}
          >
            <AlertTriangle className="h-3 w-3" />
            <span>
              ফাঁদের হার <span className="bn-num">{toBanglaDigits(trapIndex)}%</span>
            </span>
          </span>
        )}
      </div>
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className="h-full bg-emerald-500 transition-all duration-300"
          style={{ width: `${cWidth}%` }}
          title={`সঠিক: ${toBanglaDigits(stats.correctPct)}%`}
        />
        <div
          className="h-full bg-rose-500 transition-all duration-300"
          style={{ width: `${wWidth}%` }}
          title={`ভুল: ${toBanglaDigits(stats.wrongPct)}%`}
        />
        <div
          className="h-full bg-slate-300 dark:bg-slate-600 transition-all duration-300"
          style={{ width: `${sWidth}%` }}
          title={`উত্তর করেননি: ${toBanglaDigits(stats.skipPct)}%`}
        />
      </div>
    </div>
  );
}
