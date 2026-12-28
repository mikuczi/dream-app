import './Tick.css'

/** Chosen or not: an empty ring that fills with light */
export function Tick({ on }: { on: boolean }) {
  return (
    <svg className={`tick ${on ? 'is-on' : ''}`} width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle className="tick-ring" cx="12" cy="12" r="11" />
      <circle className="tick-light" cx="12" cy="12" r="12" />
      <path className="tick-mark" d="M7 12.4l3.4 3.4L17 9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
