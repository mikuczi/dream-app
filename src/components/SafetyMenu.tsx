import { useState } from 'react'
import { createPortal } from 'react-dom'
import './SafetyMenu.css'
import { REPORT_REASONS, report, type ReportReason } from '../lib/safety'
import { t } from '../lib/i18n'

interface SafetyMenuProps {
  me: string
  author: { uid: string; name: string }
  /** The dream this is about. Without it, the menu is about the person. */
  postId?: string
  onBlock: (uid: string, name: string) => void
}

type Step = 'closed' | 'menu' | 'reasons' | 'sending' | 'sent' | 'failed' | 'block'

/** The ••• next to somebody else's dream or name: report it, or block them. */
export function SafetyMenu({ me, author, postId, onBlock }: SafetyMenuProps) {
  const [step, setStep] = useState<Step>('closed')
  const close = () => setStep('closed')

  async function send(reason: ReportReason) {
    setStep('sending')
    try {
      await report(me, { authorId: author.uid, postId }, reason)
      setStep('sent')
    } catch (err) {
      console.error('[report] not sent:', err)
      setStep('failed')
    }
  }

  const sheet = step !== 'closed' && (
    <div className="sheet-scrim safety-scrim" onClick={close}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={t('Report or block')} onClick={e => e.stopPropagation()}>
        {step === 'menu' && <>
          <button className="btn-quiet" onClick={() => setStep('reasons')}>{postId ? t('Report this dream') : t('Report {name}', { name: author.name })}</button>
          <button className="btn-quiet is-danger" onClick={() => setStep('block')}>{t('Block {name}', { name: author.name })}</button>
          <button className="btn-quiet safety-cancel" onClick={close}>{t('Cancel')}</button>
        </>}
        {(step === 'reasons' || step === 'sending') && <>
          <p className="sheet-title">{t('What’s wrong with it?')}</p>
          <p className="sheet-sub">{t('{name} won’t know it was you.', { name: author.name })}</p>
          {REPORT_REASONS.map(r => (
            <button key={r.id} className="btn-quiet" disabled={step === 'sending'} onClick={() => void send(r.id)}>{t(r.label)}</button>
          ))}
        </>}
        {step === 'sent' && <>
          <p className="sheet-title">{t('Thank you.')}</p>
          <p className="sheet-sub">{t('Somebody looks at every report. You can also block {name}, so you don’t see each other here.', { name: author.name })}</p>
          <button className="btn-primary" onClick={close}>{t('Done')}</button>
          <button className="btn-quiet is-danger" onClick={() => { close(); onBlock(author.uid, author.name) }}>{t('Block {name}', { name: author.name })}</button>
        </>}
        {step === 'failed' && <>
          <p className="sheet-title">{t('That didn’t go through.')}</p>
          <p className="sheet-sub">{t('Check your connection and try again.')}</p>
          <button className="btn-primary" onClick={() => setStep('reasons')}>{t('Try again')}</button>
          <button className="btn-quiet" onClick={close}>{t('Not now')}</button>
        </>}
        {step === 'block' && <>
          <p className="sheet-title">{t('Block {name}?', { name: author.name })}</p>
          <p className="sheet-sub">{t('Their dreams disappear for you, you stop following each other, and they leave your circle. You can undo it in Settings.')}</p>
          <button className="btn-primary" onClick={close}>{t('Keep seeing them')}</button>
          <button className="btn-quiet is-danger" onClick={() => { close(); onBlock(author.uid, author.name) }}>{t('Block')}</button>
        </>}
      </div>
    </div>
  )

  return (
    <>
      <button className="safety-dots" onClick={() => setStep('menu')} aria-label={postId ? t('Report or block') : t('Report or block {name}', { name: author.name })}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
      </button>
      {sheet && createPortal(sheet, document.querySelector('.app-shell') ?? document.body)}
    </>
  )
}
