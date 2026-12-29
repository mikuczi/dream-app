// A hand-written reading in the exact shape Claude is asked for, used by the tests and by
// reading-mock.js to look at the design when the API key isn't on this machine.
// Dream: "I was in a supermarket with my brother, the shelves were empty except for blue
// oranges. The cashier knew my name and gave me a small key. When I turned around my brother
// was a kid again and the shop was my old school gym."
export const SAMPLE_READING = {
  title: 'The Key at the Checkout',
  mood: 'strange',
  tags: ['supermarket', 'blue oranges', 'cashier', 'key', 'school gym'],
  interpretations: {
    jungian: {
      gist: 'Something in you that sees the whole picture is handing you a key before you know which door it fits.',
      figures: [
        { in_dream: 'The cashier who knows your name', archetype: 'The Self', why: 'A stranger who already knows you, giving without being asked, is how the whole of you often appears.' },
        { in_dream: 'Your brother as a child', archetype: 'The Child', why: 'He goes back in time so you can meet a younger, less finished version of both of you.' },
        { in_dream: 'The blue oranges', archetype: 'The Trickster', why: 'Food in an impossible colour breaks the rules of the shop and makes you look twice.' },
      ],
      shadow: 'Empty shelves may show a hunger you don’t admit to by day: wanting to be recognised, not just to be useful.',
      compensation: { waking: 'Getting on with it, sure of what belongs where', dream_adds: 'A gift you didn’t earn and can’t yet explain' },
      question: 'Which part of you knows your name better than you do?',
    },
    freudian: {
      gist: 'The dream dresses an old wish in the wrong colour so it can get past you.',
      wish: 'A wish to be recognised and let in without having to ask.',
      disguises: [
        { dreamt: 'Blue oranges', stands_for: 'Something you want, made strange', mechanism: 'displacement' },
        { dreamt: 'The cashier who knows your name', stands_for: 'A parent and a crush in one', mechanism: 'condensation' },
        { dreamt: 'The small key', stands_for: 'Permission', mechanism: 'symbolisation' },
        { dreamt: 'Empty shelves', stands_for: 'Plenty you won’t let yourself take', mechanism: 'reversal' },
      ],
      day_residue: 'Maybe a shop queue, a till or a name said aloud yesterday, small enough to forget by evening.',
      censored: 'What the key opens. The dream ends before you have to find out.',
    },
    symbolic: {
      gist: 'Plenty, an opening and a return: the dream offers you something and sends you back to where you first wanted it.',
      symbols: [
        { symbol: 'Key', lore: [{ source: 'European folk dream books', meaning: 'A new opening, a secret kept, sometimes a marriage.' }, { source: 'Artemidorus', meaning: 'Good for those who want to keep or gain something.' }], for_you: 'Something is being trusted to you before you asked for it.' },
        { symbol: 'Oranges', lore: [{ source: 'Chinese tradition', meaning: 'Gold, luck and plenty, given at the new year.' }], for_you: 'Good fortune you don’t recognise, because it isn’t the colour you expect.' },
        { symbol: 'Market', lore: [{ source: 'Artemidorus', meaning: 'A place of noise and trade; busy times ahead.' }], for_you: 'An exchange: what are you being offered, and what does it cost?' },
        { symbol: 'School gym', lore: [{ source: 'Folklore', meaning: 'Being tested in front of others.' }], for_you: 'The old place where you learned to be seen.' },
      ],
      thread: 'Together they say: an offer is on the table, and it reminds you of the first time you were picked.',
    },
    neuroscience: {
      gist: 'Your brain was likely filing a recent errand next to much older memories of your brother and school.',
      processes: [
        { kind: 'association', from_dream: 'The shop turning into the gym', text: 'Research suggests REM sleep links new memories to old ones that feel alike. Two big echoing rooms are an easy match.' },
        { kind: 'memory', from_dream: 'Your brother as a kid', text: 'People you know well are stored as many memories from many ages. The dream can pull any of them.' },
        { kind: 'emotion', from_dream: 'A stranger knowing your name', text: 'Being recognised is a strong social feeling. Dreams often replay what carried feeling during the day.' },
      ],
      stage: { stage: 'rem', why: 'Sudden scene changes, impossible colours and a clear story are typical of REM dreams.' },
      charge: 'medium',
      fact: 'Research suggests the brain’s reality checks are quieter in REM sleep, so blue oranges don’t seem odd until you wake.',
    },
    narrative: {
      gist: 'Sent shopping for nothing, you are handed a key and dropped back into your childhood.',
      beats: [
        { act: 'opening', text: 'You and your brother stand in a supermarket with empty shelves.' },
        { act: 'rising', text: 'The only food is oranges, and they are blue.' },
        { act: 'turn', text: 'The cashier says your name and gives you a small key.' },
        { act: 'climax', text: 'You turn around: your brother is a kid, and the shop is your old school gym.' },
        { act: 'cut off', text: 'The dream stops there. There is no door for the key.' },
      ],
      turning_point: 'The cashier says your name and puts a key in your hand.',
      other_ending: 'You walk your little brother to the gym’s back door, and the key fits. Outside it is the street you live on now.',
      your_story: 'Maybe: “I get handed things before I’m ready for them.”',
    },
  },
  reflection: 'What have you been handed lately that you haven’t found the door for yet?',
  support_note: '',
}
