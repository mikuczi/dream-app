// Under a reading: what it took to be true about you, one sentence at a time.
// It keeps the reader honest: a yes goes into the portrait, a no is never said again, and "that's anybody" catches the
// sentences that feel right only because they fit everyone (lib/dreamerProfile answerClaim).
import type { ClaimAnswer, ReadingClaim } from '../types/dream'
import { t } from '../lib/i18n'
import './ReadingClaims.css'

const FROM: Record<ReadingClaim['from'], string> = { told: 'From what you told me', dream: 'From the dream', guess: 'My guess' }
const ANSWERS: { id: ClaimAnswer; label: string }[] = [{ id: 'yes', label: 'That’s me' }, { id: 'no', label: 'Not me' }, { id: 'anybody', label: 'That’s anybody' }]
const SAID: Record<ClaimAnswer, string> = {
  yes: 'I’ll remember that for your next dream.',
  no: 'I won’t say that again. Tell me below what it is instead.',
  anybody: 'Fair. I’ll be more exact next time.',
}

export function ReadingClaims({ claims, onAnswer }: { claims: ReadingClaim[]; onAnswer: (index: number, answer: ClaimAnswer) => void }) {
  // The least comfortable answer is the one worth replying to
  const worst = (['no', 'anybody', 'yes'] as const).find(a => claims.some(c => c.answer === a))
  return (
    <section className="rc" aria-label={t('Is this you?')}>
      <h3 className="rc-title">{t('Is this you?')}</h3>
      <ul className="rc-list">
        {claims.map((c, i) => (
          <li key={i} className={`rc-claim ${c.answer === 'no' ? 'is-no' : ''}`}>
            <p className="rc-text">{c.text}</p>
            <p className="rc-from">{t(FROM[c.from])}</p>
            <div className="rc-answers" role="group" aria-label={c.text}>
              {ANSWERS.map(a => (
                <button key={a.id} className={c.answer === a.id ? 'is-on' : ''} aria-pressed={c.answer === a.id} onClick={() => onAnswer(i, a.id)}>{t(a.label)}</button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {worst && <p className="rc-note" role="status">{t(SAID[worst])}</p>}
    </section>
  )
}
