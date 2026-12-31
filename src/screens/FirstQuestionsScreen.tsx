import { useState } from 'react'
import './FirstQuestionsScreen.css'
import { Tick } from '../components/Tick'
import { haptic } from '../lib/haptics'
import { t } from '../lib/i18n'
import type { OnboardingResult } from './OnboardingScreen'

/** How often they remember a dream, on the onboarding's scale (0 hardly ever … 4 every morning) */
const RECALL = [
  { value: 3, label: 'Most mornings' },
  { value: 2, label: 'A few times a week' },
  { value: 1, label: 'Now and then' },
]
const GOALS = [
  { id: 'meaning', label: 'What they might mean', sub: 'Readings when you ask for one' },
  { id: 'pictures', label: 'A picture of each one', sub: 'Like the one you just saw' },
  { id: 'journal', label: 'Just a journal', sub: 'Somewhere to keep them' },
]

/**
 * After the first dream was kept: two quick questions, both skippable, instead of the long onboarding.
 * The answers go where the onboarding's would (App.tsx handleOnboardingDone).
 */
export function FirstQuestionsScreen({ onDone }: { onDone: (data: OnboardingResult) => void }) {
  const [step, setStep] = useState<0 | 1>(0)
  const [recall, setRecall] = useState<number | null>(null)
  const [goals, setGoals] = useState<string[]>(['meaning', 'pictures'])

  const finish = (withGoals: boolean) => onDone({ ...(recall !== null && { recall }), ...(withGoals && { goals }) })

  return (
    <div className="fq-screen">
      <div className="fq-page screen-enter" key={step}>
        <header className="fq-top">
          <div className="fq-steps" aria-label={t('Question {n} of 2', { n: step + 1 })}>
            <i className="is-on" /><i className={step === 1 ? 'is-on' : ''} />
          </div>
          <button className="fq-skip" onClick={() => finish(step === 1)}>{t('Skip')}</button>
        </header>

        {step === 0 ? (
          <>
            <p className="fq-label">{t('Saved. Two quick ones.')}</p>
            <h1 className="fq-headline">{t('How often do you remember a dream?')}</h1>
            <div className="fq-opts" role="radiogroup">
              {RECALL.map(r => (
                <button key={r.value} role="radio" aria-checked={recall === r.value} className={`fq-opt ${recall === r.value ? 'is-on' : ''}`}
                  onClick={() => { haptic('selection'); setRecall(r.value); setTimeout(() => setStep(1), 260) }}>
                  <span>{t(r.label)}</span><Tick on={recall === r.value} />
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <p className="fq-label">{t('Pick any.')}</p>
            <h1 className="fq-headline">{t('What do you want from your dreams?')}</h1>
            <div className="fq-opts">
              {GOALS.map(g => {
                const on = goals.includes(g.id)
                return (
                  <button key={g.id} role="checkbox" aria-checked={on} className={`fq-opt ${on ? 'is-on' : ''}`}
                    onClick={() => { haptic('selection'); setGoals(list => (on ? list.filter(x => x !== g.id) : [...list, g.id])) }}>
                    <span>{t(g.label)}<small>{t(g.sub)}</small></span><Tick on={on} />
                  </button>
                )
              })}
            </div>
            <button className="btn-primary fq-done" onClick={() => finish(true)}>{t('Open my journal')}</button>
          </>
        )}
      </div>
    </div>
  )
}
