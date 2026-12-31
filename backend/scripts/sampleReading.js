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
      gist: 'You are given the means before anyone tells you what they are for.',
      reading: 'You come for something ordinary and there is nothing to take: the shelves are empty before you choose anything. From then on you stop deciding. The cashier does, and she knows your name while you don’t know hers. What she gives you isn’t what you came for, it’s a key, and a key is a task. The moment you hold it you are the older one again, with a brother small enough to need you. It may be that something was handed to you lately that looks like trust and feels like a duty.',
      beats: [
        { act: 'opening', text: 'You and your brother face empty shelves.', means: 'You arrive wanting something, and the dream takes the choice away at once.' },
        { act: 'turn', text: 'The cashier says your name and gives you a small key.', means: 'From here on she holds the reins. You are picked, not asked.' },
        { act: 'cut off', text: 'Your brother is a kid, and the shop is your old gym.', means: 'With the key comes the old job of looking after him. The dream stops before you find out whether you want it.' },
      ],
      left_open: 'You stand in the gym with a key and no door. Nobody has said what it opens, and you haven’t asked.',
      your_story: 'This plot may be running wherever you are given things to take care of before you were asked.',
      other_ending: 'You could turn back to the cashier and ask her what the key is for.',
    },
  },
  reflection: 'What have you been handed lately that you haven’t found the door for yet?',
  support_note: '',
}
