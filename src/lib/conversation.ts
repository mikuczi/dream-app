// The dream conversation: the reader's newest line writes itself on, then the mic opens for the answer.

/** ms between two words of the write-on, as in onboarding */
export const WORD_STEP = 55

/** When a line has finished writing itself on (the last word's delay plus most of its rise) */
export const writtenAfter = (text: string) => text.split(/\s+/).filter(Boolean).length * WORD_STEP + 700

/** The reader asked something, so an answer is expected */
export const asksSomething = (text: string) => /\?\s*["”’)»]?\s*$/.test(text.trim())
