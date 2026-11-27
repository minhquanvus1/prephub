import type { ChartData } from '../../api/schemas';

const COLORS = ['bg-ink', 'bg-accent', 'bg-ok', 'bg-warn'];

/** Grouped horizontal bar chart for Writing Task 1 prompts (pure CSS, scales to any screen). */
export default function ChartView({ chart }: { chart: ChartData }) {
  const max = Math.max(...chart.series.flatMap((s) => s.values), 1);
  return (
    <figure className="rounded-xl border border-ink/10 bg-paper p-4">
      <figcaption className="mb-4 text-sm font-semibold">{chart.title}</figcaption>
      <div className="space-y-3">
        {chart.categories.map((cat, i) => (
          <div key={cat} className="grid grid-cols-[72px_1fr] items-center gap-3 text-xs sm:grid-cols-[96px_1fr]">
            <span className="text-right font-medium text-ink-soft">{cat}</span>
            <div className="space-y-1">
              {chart.series.map((s, j) => (
                <div key={s.label} className="flex items-center gap-2">
                  <div
                    className={`h-4 rounded-r ${COLORS[j % COLORS.length]} transition-[width] duration-700`}
                    style={{ width: `${(s.values[i] / max) * 85}%` }}
                  />
                  <span className="tabular-nums text-ink-soft">
                    {s.values[i]}
                    {chart.unit}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-xs">
        {chart.series.map((s, j) => (
          <span key={s.label} className="flex items-center gap-1.5">
            <span className={`h-3 w-3 rounded-sm ${COLORS[j % COLORS.length]}`} /> {s.label}
          </span>
        ))}
      </div>
      {chart.note && <p className="mt-2 text-[11px] text-ink-faint">{chart.note}</p>}
    </figure>
  );
}
