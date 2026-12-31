interface TriangleDiagramProps {
  showSolution?: boolean;
}

export function TriangleDiagram({ showSolution = false }: TriangleDiagramProps) {
  return (
    <div className="my-4 rounded-xl border border-violet-200 bg-violet-50/50 p-4 dark:border-violet-800/60 dark:bg-violet-950/20">
      <div className="mb-2 flex items-center justify-between text-xs font-medium text-violet-700 dark:text-violet-300">
        <span>জ্যামিতিক চিত্র (প্রশ্ন ৩৯): BE = EF = FC</span>
        <span className="font-mono-math">
          {showSolution ? '△ABC = ৩ × △ABE' : 'প্রদত্ত: △AEC = ৪৮ বর্গফুট'}
        </span>
      </div>
      <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center sm:gap-8">
        <svg
          viewBox="0 0 320 185"
          className="h-44 w-full max-w-[320px] overflow-visible"
          role="img"
          aria-label="Triangle ABC divided into 3 equal base segments BE, EF, FC with AEC shaded"
        >
          {/* Shaded △AEC (2 parts) */}
          <polygon
            points="150,24 123,148 283,148"
            className="fill-violet-500/20 dark:fill-violet-400/25"
          />
          {/* Lightly shaded △ABE (1 part) */}
          <polygon
            points="150,24 43,148 123,148"
            className={
              showSolution
                ? 'fill-emerald-500/15 dark:fill-emerald-400/15'
                : 'fill-slate-400/5 dark:fill-slate-400/5'
            }
          />
          {/* Outer triangle ABC */}
          <polygon
            points="150,24 43,148 283,148"
            className="fill-none stroke-slate-800 dark:stroke-slate-200"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Internal lines AE and AF */}
          <line
            x1="150"
            y1="24"
            x2="123"
            y2="148"
            className="stroke-violet-600 dark:stroke-violet-400"
            strokeWidth="2"
          />
          <line
            x1="150"
            y1="24"
            x2="203"
            y2="148"
            className="stroke-violet-400/80 dark:stroke-violet-400/60"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
          {/* Equal segment tick marks on BC */}
          <line x1="83" y1="143" x2="83" y2="153" className="stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="2" />
          <line x1="163" y1="143" x2="163" y2="153" className="stroke-violet-600 dark:stroke-violet-400" strokeWidth="2" />
          <line x1="243" y1="143" x2="243" y2="153" className="stroke-violet-600 dark:stroke-violet-400" strokeWidth="2" />
          {/* Vertices */}
          <circle cx="150" cy="24" r="3.5" className="fill-slate-900 dark:fill-white" />
          <circle cx="43" cy="148" r="3.5" className="fill-slate-900 dark:fill-white" />
          <circle cx="123" cy="148" r="3.5" className="fill-violet-600 dark:fill-violet-400" />
          <circle cx="203" cy="148" r="3.5" className="fill-violet-600 dark:fill-violet-400" />
          <circle cx="283" cy="148" r="3.5" className="fill-slate-900 dark:fill-white" />
          {/* Labels */}
          <text x="150" y="14" textAnchor="middle" className="fill-slate-900 text-[14px] font-bold dark:fill-white">
            A
          </text>
          <text x="32" y="160" textAnchor="end" className="fill-slate-900 text-[14px] font-bold dark:fill-white">
            B
          </text>
          <text x="123" y="169" textAnchor="middle" className="fill-violet-700 text-[14px] font-bold dark:fill-violet-300">
            E
          </text>
          <text x="203" y="169" textAnchor="middle" className="fill-violet-700 text-[14px] font-bold dark:fill-violet-300">
            F
          </text>
          <text x="294" y="160" textAnchor="start" className="fill-slate-900 text-[14px] font-bold dark:fill-white">
            C
          </text>
          {/* Area tags inside */}
          <text x="103" y="122" textAnchor="middle" className="fill-emerald-700 text-[12px] font-semibold dark:fill-emerald-300">
            {showSolution ? '২৪' : '?'}
          </text>
          <text x="158" y="122" textAnchor="middle" className="fill-violet-700 text-[12px] font-semibold dark:fill-violet-300">
            {showSolution ? '২৪' : '×'}
          </text>
          <text x="218" y="122" textAnchor="middle" className="fill-violet-700 text-[12px] font-semibold dark:fill-violet-300">
            {showSolution ? '২৪' : '×'}
          </text>
          {/* Bracket under EC */}
          <path d="M 125 174 L 281 174" className="stroke-violet-500" strokeWidth="1.4" />
          <text x="203" y="185" textAnchor="middle" className="fill-violet-700 text-[10px] font-semibold dark:fill-violet-300">
            {showSolution ? '△AEC = ২৪ + ২৪ = ৪৮ বর্গফুট' : '△AEC = ৪৮ বর্গফুট'}
          </text>
        </svg>
        <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <span className="inline-block h-3 w-3 rounded-sm border border-violet-500/60 bg-violet-500/35" />
            <span>
              △AEC = ২ সমান অংশ = <strong>৪৮ বর্গফুট</strong>
            </span>
          </div>
          {showSolution ? (
            <>
              <div className="flex items-center gap-2">
                <span className="inline-block h-3 w-3 rounded-sm border border-emerald-500/60 bg-emerald-500/30" />
                <span>
                  △ABE = ১ সমান অংশ = <strong>২৪ বর্গফুট</strong>
                </span>
              </div>
              <div className="pt-1 font-semibold text-slate-900 dark:text-white">
                মোট △ABC = ২৪ × ৩ = ৭২ বর্গফুট
              </div>
            </>
          ) : (
            <div className="pt-1 text-slate-500 dark:text-slate-400">
              BE = EF = FC (ভূমি ৩টি সমান ভাগে বিভক্ত)। পুরো △ABC-এর ক্ষেত্রফল নির্ণয় করুন।
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
