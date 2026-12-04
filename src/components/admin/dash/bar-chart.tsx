import { fmtNum } from "./format";

type Pt = { day: string; value: number };

/** Dependency-free accessible bar chart (inline SVG) followed by a data table with the same numbers. */
export function BarChart({ title, unit, data, prefix = "" }: { title: string; unit: string; data: Pt[]; prefix?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((a, b) => a + b.value, 0);
  const W = 640, H = 140, gap = 2;
  const bw = Math.max(2, (W - gap * (data.length - 1)) / data.length);
  const id = `chart-${title.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <figure className="rounded-card border border-cream-300 bg-cream-50 p-5">
      <figcaption id={id} className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-lg font-bold text-brown">{title}</span>
        <span className="text-sm text-brown-600">Total {prefix}{fmtNum(total)} {unit}</span>
      </figcaption>
      {total === 0 && <p className="mb-2 text-sm text-brown-600">Nothing recorded in this period.</p>}
      <svg viewBox={`0 0 ${W} ${H + 18}`} role="img" aria-labelledby={id} className="h-auto w-full">
        <line x1="0" y1={H} x2={W} y2={H} stroke="#C9B79A" />
        {data.map((d, i) => {
          const h = Math.round((d.value / max) * (H - 6));
          return (
            <rect key={d.day} x={i * (bw + gap)} y={H - h} width={bw} height={h} rx="1.5" fill="#6B3E26">
              <title>{`${d.day}: ${prefix}${fmtNum(d.value)}`}</title>
            </rect>
          );
        })}
        <text x="0" y={H + 14} fontSize="11" fill="#6B5444">{data[0]?.day}</text>
        <text x={W} y={H + 14} fontSize="11" fill="#6B5444" textAnchor="end">{data.at(-1)?.day}</text>
      </svg>
      <details className="mt-2">
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-brown-500">Show data table</summary>
        <div className="max-h-64 overflow-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{title} per day (IST)</caption>
            <thead><tr><th scope="col" className="border-b border-cream-300 py-1.5">Day</th><th scope="col" className="border-b border-cream-300 py-1.5 text-right">{unit}</th></tr></thead>
            <tbody>
              {data.map((d) => (<tr key={d.day}><td className="border-b border-cream-300/60 py-1">{d.day}</td><td className="border-b border-cream-300/60 py-1 text-right">{prefix}{fmtNum(d.value)}</td></tr>))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
