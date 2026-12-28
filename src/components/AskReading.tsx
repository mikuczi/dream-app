import './SafetyMenu.css'

/** Asked once, before the first dream goes to the AI. Can be changed in Settings. */
export function AskReading({ onAnswer }: { onAnswer: (yes: boolean) => void }) {
  return (
    <div className="sheet-scrim safety-scrim">
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="ask-reading">
        <p className="sheet-title" id="ask-reading">May an AI read and picture your dreams?</p>
        <p className="sheet-sub">
          To write down what a dream might mean, we send its words, date and mood, whether it was lucid, and your birthday if you gave one, to Claude, an AI made by Anthropic.
          To make its picture, we send its title and words to Higgsfield, a service that draws with AI.
          Your name isn’t sent. If you say no, everything else works the same. You can change this in Settings.
        </p>
        <button className="btn-primary" onClick={() => onAnswer(true)}>Yes, that’s fine</button>
        <button className="btn-quiet" onClick={() => onAnswer(false)}>No, keep them here</button>
      </div>
    </div>
  )
}
