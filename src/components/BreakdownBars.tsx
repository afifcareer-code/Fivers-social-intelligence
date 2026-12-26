import type { BreakdownRow } from '../types/uripTani';
import type { Lang } from '../utils/i18n';
import { insightLabel } from '../utils/insightLabels';

/** A ranked list with each row's share of the total. */
export function BreakdownBars({ title, rows, lang }: { title: string; rows: BreakdownRow[]; lang: Lang }) {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  if (total <= 0) return null;
  return (
    <div className="space-y-2">
      <div className="text-xs font-semibold text-slate-900">{title}</div>
      {rows.slice(0, 6).map((row) => {
        const share = (row.value / total) * 100;
        return (
          <div key={row.label} className="space-y-1">
            <div className="flex justify-between gap-3 text-[11px] text-slate-600">
              <span className="truncate">{insightLabel(row.label, lang)}</span>
              <span className="font-mono-num shrink-0">{share.toFixed(share < 10 ? 1 : 0)}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-emerald-500" style={{ width: `${share}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
