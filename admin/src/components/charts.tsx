import type { ReactNode } from 'react'

export interface Series { label: string; color: string }
export interface Column { key: string; name: string; values: number[] }

/** A clean top for the scale, close above the highest column. Whole numbers are even, so the middle line is a whole number too. */
function scaleTop(max: number, whole: boolean) {
  if (max <= 0) return whole ? 2 : 0.02
  const power = 10 ** Math.floor(Math.log10(max))
  const top = [1, 2, 3, 4, 6, 8, 10].map(m => m * power).find(t => t >= max * 0.999) ?? max
  return whole ? Math.max(2, Math.ceil(top / 2) * 2) : top
}

/**
 * One column per day, stacked when there is more than one series. Point at a day for its numbers;
 * the same numbers are in a table for screen readers.
 */
export function Columns({ data, series, label, format = n => n.toLocaleString('en'), whole = true, height = 180, axis }: {
  data: Column[]; series: Series[]; label: string; format?: (n: number) => string; whole?: boolean; height?: number
  /** What to write under the first, middle and last column. */
  axis?: string[]
}) {
  const sums = data.map(d => d.values.reduce((a, b) => a + b, 0))
  const top = scaleTop(Math.max(0, ...sums), whole)
  return (
    <figure style={{ margin: 0, position: 'relative' }}>
      <div className="columns" aria-hidden="true">
        <div className="columns__ticks" style={{ height }}>{[top, top / 2, 0].map(t => <span key={t}>{t === 0 ? '0' : format(t)}</span>)}</div>
        <div className="columns__plot" style={{ height }}>
          {data.map((d, i) => (
            <div className="columns__col" key={d.key}>
              {sums[i] > 0 && (
                <div className="columns__stack" style={{ height: `${(sums[i] / top) * 100}%` }}>
                  {d.values.map((v, j) => v > 0 && <span key={j} style={{ flexGrow: v, background: series[j].color }} />)}
                </div>
              )}
              <div className={`tip${i < data.length / 3 ? ' tip--start' : i >= (data.length * 2) / 3 ? ' tip--end' : ''}`}>
                <b>{d.name}</b>
                {series.map((s, j) => <div key={s.label}><span>{s.label}</span><span>{format(d.values[j])}</span></div>)}
              </div>
            </div>
          ))}
        </div>
        {axis && <div className="columns__axis">{axis.map((a, i) => <span key={i}>{a}</span>)}</div>}
      </div>
      <div className="sr-only"><table>
        <caption>{label}</caption>
        <thead><tr><th>Day</th>{series.map(s => <th key={s.label}>{s.label}</th>)}</tr></thead>
        <tbody>{data.map(d => <tr key={d.key}><th>{d.name}</th>{d.values.map((v, j) => <td key={j}>{format(v)}</td>)}</tr>)}</tbody>
      </table></div>
    </figure>
  )
}

export interface Part extends Series { value: number }

/** One bar split into parts. */
export function Split({ parts, label }: { parts: Part[]; label: string }) {
  return (
    <div className="split" role="img" aria-label={`${label}: ${parts.map(p => `${p.label} ${p.value}`).join(', ')}`}>
      {parts.map(p => p.value > 0 && <span key={p.label} style={{ flexGrow: p.value, background: p.color }} />)}
    </div>
  )
}

export function Legend({ parts, format = n => n.toLocaleString('en') }: { parts: (Series & { value?: number })[]; format?: (n: number) => string }) {
  return (
    <div className="legend">
      {parts.map(p => <span key={p.label}><i style={{ background: p.color }} />{p.label}{p.value !== undefined && <> <b className="num">{format(p.value)}</b></>}</span>)}
    </div>
  )
}

/** Amounts with a bar each, on one scale. */
export function Amounts({ rows }: { rows: { key: string; name: ReactNode; value: number; text: ReactNode; note?: ReactNode }[] }) {
  const max = Math.max(...rows.map(r => r.value), 0) || 1
  return (
    <ul className="amounts">
      {rows.map(r => (
        <li key={r.key}>
          <span className="ellipsis">{r.name}</span>
          <span className="amounts__track">{r.value > 0 && <span className="amounts__bar" style={{ display: 'block', width: `${(r.value / max) * 100}%` }} />}</span>
          <span className="amounts__value">{r.text}{r.note && <span className="faint"> {r.note}</span>}</span>
        </li>
      ))}
    </ul>
  )
}

/** A door per day: lit when it happened. */
export function Doors({ days, label }: { days: { key: string; lit: boolean; title: string }[]; label: string }) {
  return (
    <div className="doors" role="img" aria-label={label}>
      {days.map(d => <span key={d.key} className={`door${d.lit ? ' door--lit' : ''}`} title={d.title} />)}
    </div>
  )
}
