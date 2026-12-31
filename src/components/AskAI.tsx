import './SafetyMenu.css'
import './AskAI.css'
import { t } from '../lib/i18n'

/** iPhone only: asked once, before anything goes to an AI service (lib/aiPermission). Can be changed in Settings. */
export function AskAI({ onAnswer }: { onAnswer: (yes: boolean) => void }) {
  return (
    <div className="sheet-scrim safety-scrim">
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="ask-ai">
        <p className="sheet-title" id="ask-ai">{t('May an AI read your dreams?')}</p>
        <div className="ask-ai-text">
          <p>{t('To talk with you about a dream, we send what you say to Claude, an AI made by Anthropic. That’s your dreams with their date and mood, what you tell us about yourself and in the chat, and your birthday if you gave one.')}</p>
          <p>{t('For a picture, the dream’s title and words go to Higgsfield, or to OpenAI if Higgsfield can’t draw it.')}</p>
          <p>{t('We don’t send your name or email. If you say no, you can still tell and keep every dream. You can change this in Settings.')}</p>
        </div>
        <button className="btn-primary" onClick={() => onAnswer(true)}>{t('Yes, that’s fine')}</button>
        <button className="btn-quiet" onClick={() => onAnswer(false)}>{t('No, keep them here')}</button>
      </div>
    </div>
  )
}
