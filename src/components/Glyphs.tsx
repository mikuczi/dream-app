import type { CSSProperties } from 'react'

/** Four-point sparkle star, the reference's ✦, drawn so it can twinkle */
export function Sparkle({ size = 56, className = '', style }: { size?: number; className?: string; style?: CSSProperties }) {
  return (
    <svg className={className} style={style} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <path d="M50 0 C53 30 70 47 100 50 C70 53 53 70 50 100 C47 70 30 53 0 50 C30 47 47 30 50 0 Z" fill="currentColor" />
    </svg>
  )
}

/** Thin-line starburst, like an engraved sun */
export function Starburst({ size = 88, rays = 28, className = '', style }: { size?: number; rays?: number; className?: string; style?: CSSProperties }) {
  const lines = Array.from({ length: rays }, (_, i) => {
    const a = (i / rays) * Math.PI * 2
    const inner = i % 2 === 0 ? 10 : 18
    return (
      <line key={i}
        x1={50 + Math.cos(a) * inner} y1={50 + Math.sin(a) * inner}
        x2={50 + Math.cos(a) * 48} y2={50 + Math.sin(a) * 48}
        stroke="currentColor" strokeWidth={0.8} strokeLinecap="round" />
    )
  })
  return (
    <svg className={className} style={style} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">{lines}</svg>
  )
}

/** Halftone sphere: dots that grow toward a lit centre */
export function HalftoneOrb({ size = 120, className = '', style }: { size?: number; className?: string; style?: CSSProperties }) {
  const dots: JSX.Element[] = []
  const step = 6
  for (let y = 3; y < 100; y += step) {
    for (let x = 3; x < 100; x += step) {
      const d = Math.hypot(x - 50, y - 50)
      if (d > 48) continue
      const light = Math.hypot(x - 42, y - 40) // light comes from upper left
      const r = Math.max(0.25, 2.7 * (1 - light / 62))
      dots.push(<circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="currentColor" />)
    }
  }
  return (
    <svg className={className} style={style} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">{dots}</svg>
  )
}

/** Splits a headline into words that arrive one after another (uses .word from system.css) */
export function Words({ text, start = 0, step = 55 }: { text: string; start?: number; step?: number }) {
  const parts = text.split(/(\s+)/)
  let n = 0
  return (
    <>
      {parts.map((p, i) => {
        if (p === '\n') return <br key={i} />
        if (/^\s+$/.test(p)) return p.includes('\n') ? <br key={i} /> : ' '
        const d = start + n++ * step
        return <span key={i} className="word" style={{ '--d': `${d}ms` } as CSSProperties}>{p}</span>
      })}
    </>
  )
}
