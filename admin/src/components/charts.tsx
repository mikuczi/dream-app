import type { ReactNode } from 'react'
import { motion } from 'motion/react'

const EASE = [0.22, 1, 0.36, 1] as const

export interface BarDatum { key: string; values: number[]; tip: ReactNode }

/** Stacked columns that grow up from the baseline, one after another. */
export function Bars({ data, colors, label }: { data: BarDatum[]; colors: string[]; label: string }) {
  const sums = data.map(d => d.values.reduce((a, b) => a + b, 0))
  const max = Math.max(1, ...sums)
  return (
    <div className="bars" role="img" aria-label={label}>
      {data.map((d, i) => (
        <div className="bars__col" key={d.key}>
          {sums[i] === 0 ? (
            <span className="bars__seg bars__seg--empty" />
          ) : (
            <motion.div
              className="bars__stack"
              style={{ height: `${(sums[i] / max) * 100}%` }}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ duration: 0.75, ease: EASE, delay: 0.12 + i * 0.014 }}
            >
              {d.values.map((v, j) => v > 0 && (
                <span key={j} className="bars__seg" style={{ flexGrow: v, background: colors[j] }} />
              ))}
            </motion.div>
          )}
          <span className={`bars__tip${i < data.length / 3 ? ' bars__tip--start' : i >= (data.length * 2) / 3 ? ' bars__tip--end' : ''}`}>{d.tip}</span>
        </div>
      ))}
    </div>
  )
}

export interface Part { label: string; value: number; color: string }

/** One bar split into parts, drawn left to right. */
export function Split({ parts, label }: { parts: Part[]; label: string }) {
  return (
    <div className="split" role="img" aria-label={`${label}: ${parts.map(p => `${p.label} ${p.value}`).join(', ')}`}>
      {parts.map((p, i) => p.value > 0 && (
        <motion.span
          key={p.label}
          style={{ flexGrow: p.value, flexBasis: 0, background: p.color }}
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.2 + i * 0.1 }}
        />
      ))}
    </div>
  )
}

export function Legend({ parts }: { parts: Part[] }) {
  return (
    <div className="legend">
      {parts.map(p => (
        <span key={p.label}>
          <i style={{ background: p.color }} />
          {p.label} <b className="num" style={{ fontWeight: 600, color: 'var(--text)' }}>{p.value.toLocaleString('en')}</b>
        </span>
      ))}
    </div>
  )
}
