import { canOpenSettings, openPhoneSettings, type VoiceProblem as Problem } from '../lib/voice'

export const PROBLEM_TEXT: Record<Problem, string> = {
  denied: 'The microphone is off for this app.',
  no_microphone: 'There is no microphone right now.',
  unsupported: 'This browser can\'t listen. Try Safari or Chrome.',
}

/** Says what is wrong with the microphone and offers the way out */
export function VoiceProblem({ problem, onRetry }: { problem: Problem; onRetry: () => void }) {
  return (
    <div className="voice-problem" role="alert">
      <p className="voice-problem-title">{PROBLEM_TEXT[problem]}</p>
      {problem === 'denied' && (
        <p className="voice-problem-sub">
          {canOpenSettings ? 'Switch it on in Settings, then come back.' : 'Allow it next to the address bar, then try again.'}
        </p>
      )}
      <div className="voice-problem-actions">
        {problem === 'denied' && canOpenSettings && <button className="btn-primary" onClick={openPhoneSettings}>Open Settings</button>}
        {problem !== 'unsupported' && <button className="btn-quiet" onClick={onRetry}>Try again</button>}
      </div>
    </div>
  )
}
