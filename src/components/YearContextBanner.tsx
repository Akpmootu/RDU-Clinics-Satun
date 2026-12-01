interface YearContextBannerProps {
  fiscalYear: number;
  currentFiscalYear: number;
  onBackToCurrent: () => void;
}

/** Thin notice shown while someone browses a fiscal year other than the current one. */
export function YearContextBanner({ fiscalYear, currentFiscalYear, onBackToCurrent }: YearContextBannerProps) {
  if (fiscalYear === currentFiscalYear) return null;
  return (
    <div role="status" className="t-fade-in flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-950">
      <span className="flex items-center gap-2 font-semibold">
        <i className="fa-solid fa-clock-rotate-left text-amber-600" aria-hidden="true"></i>
        <span>{`กำลังดูข้อมูลปีงบ ${fiscalYear}`}</span>
      </span>
      <button type="button" onClick={onBackToCurrent} className="min-h-11 rounded-xl px-3 text-sm font-bold text-amber-900 underline-offset-2 hover:bg-amber-100 hover:underline">
        {`กลับไปปีปัจจุบัน (${currentFiscalYear})`}
      </button>
    </div>
  );
}
