/**
 * WhatsApp → journal.
 *
 * Connecting a number: the app asks POST /whatsapp/link-code for a short code and opens
 * WhatsApp with "LINK <code>" typed in. Sending it proves the number belongs to the
 * person signed in to the app, so nobody can route someone else's dreams.
 *
 * Dreams: a voice note (transcribed) or a typed message of a few words or more.
 * Connected numbers: a placeholder appears in users/{uid}/dreams straight away (the app's
 * journal listens to it live), moving through status transcribing → reading → ready.
 * An image step (status 'imaging') will slot in before 'ready' once image generation exists. Numbers not yet connected: kept in whatsapp_inbox and moved into
 * the journal when the number connects.
 */
import { randomUUID, randomInt } from 'crypto'

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no 0/O or 1/I
const CODE_TTL_MS = 15 * 60 * 1000
const MIN_DREAM_WORDS = 6
const THUMBNAILS = [
  '/photos/Dream1.jpg', '/photos/Dream2.jpg', '/photos/Dream3.jpg', '/photos/Dream4.jpg',
  '/photos/Dream5.jpg', '/photos/Dream6.jpg', '/photos/Dream7.jpg', '/photos/Dream8.jpg',
  '/photos/dream9.jpg', '/photos/dream10.jpg', '/photos/dream11.jpg',
]

export const REPLIES = {
  received: 'Got it. Reading your dream…',
  help: 'Send a voice note (or type a few sentences) about your dream and it goes straight into your journal.',
  linked: 'WhatsApp is connected. Send a voice note whenever you wake up from a dream.',
  badCode: 'That code didn\'t work or has expired. Open the app → WhatsApp → Connect to get a new one.',
  notLinked: 'Your dream is saved. To see it in your journal, open Speak with Dreams → WhatsApp → Connect, and send the code from this chat.',
  saved: (title, reflection) => `"${title}" is in your journal.${reflection ? `\n\n${reflection}` : ''}\n\nOpen the app to read it through five lenses.`,
  savedNoReading: 'Your dream is in your journal. You\'ve used up your readings for now, so this one is saved without a reading.',
  failed: 'Something went wrong saving that dream. Please try sending it again.',
}

export function makeLinkCode() {
  return Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('')
}

export function parseLinkCommand(text) {
  const m = text.trim().match(/^link\s+([a-z0-9]{6})$/i)
  return m ? m[1].toUpperCase() : null
}

/** A dream in the shape the app's journal expects. Firestore rejects undefined, so empty fields are left out. */
export function toJournalDream({ id, transcript, createdAt, reading, status = 'ready' }) {
  const now = new Date().toISOString()
  const dream = {
    id,
    createdAt,
    title: reading?.title ?? (status === 'ready' ? 'Dream from WhatsApp' : 'New dream'),
    transcript,
    mood: reading?.mood ?? 'strange',
    lucid: false,
    clarity: 3,
    recurring: false,
    tags: reading?.tags ?? [],
    sleepQuality: 3,
    visibility: 'private',          // WhatsApp dreams start private; the dreamer can share later
    inStory: false,
    inFeed: false,
    source: 'whatsapp',
    status,
    thumbnailUrl: THUMBNAILS[randomInt(THUMBNAILS.length)],
    ...(reading ? {
      interpretations: reading.interpretations.map(i => ({ id: `${id}-${i.framework}`, framework: i.framework, text: i.text, createdAt: now })),
      reflection: reading.reflection || undefined,
      supportNote: reading.supportNote || undefined,
    } : {}),
  }
  return Object.fromEntries(Object.entries(dream).filter(([, v]) => v !== undefined))
}

/**
 * @param {object} d  dependencies (Firestore-backed in server.js, fakes in tests)
 *   send(to, text), download(mediaId) → {buffer,mimeType}, transcribe(buffer,mimeType) → text,
 *   interpret(dream) → reading, claimMessage(msgId) → bool (false if already handled),
 *   findLink(from) → {uid}|null, saveLink(from, uid), takeCode(code) → {uid}|null,
 *   saveDream(uid, dream), updateDream(uid, id, fields), saveInbox(from, dream), takeInbox(from) → dream[],
 *   canRead(uid) → bool, countRead(uid),
 *   makeImage(dream, reading) → url  (optional: until an image provider is chosen, dreams keep a stock photo)
 */
export function createPipeline(d) {
  async function readAndSave(uid, dream) {
    await d.updateDream(uid, dream.id, { transcript: dream.transcript, status: 'reading' })
    let reading = null
    if (await d.canRead(uid)) {
      reading = await d.interpret({ transcript: dream.transcript, dreamDate: dream.createdAt.slice(0, 10) }).catch(err => {
        console.warn('[whatsapp] reading failed:', err.code ?? err.message)
        return null
      })
      if (reading) await d.countRead(uid)
    }
    let imageUrl = null
    if (reading && d.makeImage) {
      await d.updateDream(uid, dream.id, { status: 'imaging', title: reading.title })
      imageUrl = await d.makeImage(dream, reading).catch(err => {
        console.warn('[whatsapp] image failed:', err.message)
        return null
      })
    }
    const saved = toJournalDream({ ...dream, reading })
    await d.saveDream(uid, imageUrl ? { ...saved, thumbnailUrl: imageUrl } : saved)
    return reading
  }

  async function handleMessage(msg) {
    const from = msg.from
    if (!from || !msg.id) return
    if (!(await d.claimMessage(msg.id))) return // Meta retried a message we already handled

    try {
      const createdAt = new Date(Number(msg.timestamp) * 1000 || Date.now()).toISOString()
      const id = randomUUID()
      let transcript = ''
      let link = null
      if (msg.type === 'text') {
        const text = msg.text?.body ?? ''
        const code = parseLinkCommand(text)
        if (code) {
          const owner = await d.takeCode(code)
          if (!owner) return d.send(from, REPLIES.badCode)
          await d.saveLink(from, owner.uid)
          await d.send(from, REPLIES.linked)
          // Dreams sent before connecting move into the journal now.
          for (const dream of await d.takeInbox(from)) await d.saveDream(owner.uid, toJournalDream(dream))
          return
        }
        if (text.trim().split(/\s+/).length < MIN_DREAM_WORDS) return d.send(from, REPLIES.help)
        transcript = text.trim()
        link = await d.findLink(from)
        if (link) await d.saveDream(link.uid, toJournalDream({ id, transcript: transcript, createdAt, status: 'reading' }))
      } else if (msg.type === 'audio' && msg.audio?.id) {
        await d.send(from, REPLIES.received).catch(() => {})
        link = await d.findLink(from)
        // Show the dream in the app right away, before the slow steps.
        if (link) await d.saveDream(link.uid, toJournalDream({ id, transcript: '', createdAt, status: 'transcribing' }))
        try {
          const { buffer, mimeType } = await d.download(msg.audio.id)
          transcript = (await d.transcribe(buffer, mimeType)).trim()
        } catch (err) {
          if (link) await d.updateDream(link.uid, id, { status: 'failed' }).catch(() => {})
          throw err
        }
        if (!transcript) {
          if (link) await d.updateDream(link.uid, id, { status: 'failed' }).catch(() => {})
          return d.send(from, 'I couldn\'t hear a dream in that voice note. Try again a little closer to the mic?')
        }
      } else {
        return d.send(from, REPLIES.help)
      }

      const dream = { id, transcript, createdAt }
      if (!link) {
        await d.saveInbox(from, dream)
        return d.send(from, REPLIES.notLinked)
      }
      const reading = await readAndSave(link.uid, dream)
      await d.send(from, reading ? REPLIES.saved(reading.title, reading.reflection) : REPLIES.savedNoReading)
    } catch (err) {
      console.error('[whatsapp] message failed:', err)
      await d.send(from, REPLIES.failed).catch(() => {})
    }
  }

  return {
    /** Handles one webhook body. Safe to call after the 200 has been sent. */
    async handleWebhook(body) {
      for (const entry of body?.entry ?? []) {
        for (const change of entry.changes ?? []) {
          for (const msg of change.value?.messages ?? []) await handleMessage(msg)
        }
      }
    },
  }
}

export { CODE_TTL_MS }
