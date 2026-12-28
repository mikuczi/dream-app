import { useState } from 'react'
import { createPortal } from 'react-dom'
import './SafetyMenu.css'
import { REPORT_REASONS, report, type ReportReason } from '../lib/safety'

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
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Report or block" onClick={e => e.stopPropagation()}>
        {step === 'menu' && <>
          <button className="btn-quiet" onClick={() => setStep('reasons')}>{postId ? 'Report this dream' : `Report ${author.name}`}</button>
          <button className="btn-quiet is-danger" onClick={() => setStep('block')}>Block {author.name}</button>
          <button className="btn-quiet safety-cancel" onClick={close}>Cancel</button>
        </>}
        {(step === 'reasons' || step === 'sending') && <>
          <p className="sheet-title">What’s wrong with it?</p>
          <p className="sheet-sub">{author.name} won’t know it was you.</p>
          {REPORT_REASONS.map(r => (
            <button key={r.id} className="btn-quiet" disabled={step === 'sending'} onClick={() => void send(r.id)}>{r.label}</button>
          ))}
        </>}
        {step === 'sent' && <>
          <p className="sheet-title">Thank you.</p>
          <p className="sheet-sub">Somebody looks at every report. You can also block {author.name}, so you don’t see each other here.</p>
          <button className="btn-primary" onClick={close}>Done</button>
          <button className="btn-quiet is-danger" onClick={() => { close(); onBlock(author.uid, author.name) }}>Block {author.name}</button>
        </>}
        {step === 'failed' && <>
          <p className="sheet-title">That didn’t go through.</p>
          <p className="sheet-sub">Check your connection and try again.</p>
          <button className="btn-primary" onClick={() => setStep('reasons')}>Try again</button>
          <button className="btn-quiet" onClick={close}>Not now</button>
        </>}
        {step === 'block' && <>
          <p className="sheet-title">Block {author.name}?</p>
          <p className="sheet-sub">Their dreams disappear for you, you stop following each other, and they leave your circle. You can undo it in Settings.</p>
          <button className="btn-primary" onClick={close}>Keep seeing them</button>
          <button className="btn-quiet is-danger" onClick={() => { close(); onBlock(author.uid, author.name) }}>Block</button>
        </>}
      </div>
    </div>
  )

  return (
    <>
      <button className="safety-dots" onClick={() => setStep('menu')} aria-label={postId ? 'Report or block' : `Report or block ${author.name}`}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
      </button>
      {sheet && createPortal(sheet, document.querySelector('.app-shell') ?? document.body)}
    </>
  )
}
