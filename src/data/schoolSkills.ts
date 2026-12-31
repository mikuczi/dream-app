// Made from the SKILL.md files by backend/scripts/build-schools.mjs (npm run schools). Don't edit here.

/** How well research supports a school: strong, mixed, weak, or a tradition that never claimed to be science */
export type Evidence = 'strong' | 'mixed' | 'weak' | 'tradition'

export interface SchoolSkill {
  id: string
  /** Its name on a card */
  label: string
  /** On the button */
  chip: string
  /** What the dreamer says when they tap it */
  ask: string
  /** While its reading is written */
  wait: string
  when: string
  /** The one question this school asks of every dream */
  question: string
  looksAt: string
  /** What it has to know before it can say anything, in the reader's words */
  needs: string
  /** Asked once before its reading, when the dreamer hasn't said anything about this dream yet. stop: the answer after which nothing is read, and what is said instead. */
  first?: { ask: string; quick: string[]; stop?: { on: string; say: string } }
  evidence: Evidence
  evidenceLine: string
}

export const SCHOOL_SKILLS: SchoolSkill[] = [
  {
    "id": "jungian",
    "label": "Jungian",
    "chip": "The Jungian way",
    "ask": "Read it the Jungian way",
    "wait": "Reading it the Jungian way",
    "when": "Dreams that come back, unknown people, animals, and dreams that feel bigger than your day",
    "question": "What does this dream add that your days leave out?",
    "looksAt": "Archetypes, the shadow and what your days leave out",
    "needs": "What the strangest thing in it reminds you of, and how you are about that when you’re awake",
    "first": {
      "ask": "One thing first. What does the strangest part of it remind you of? Say the first thing that comes.",
      "quick": []
    },
    "evidence": "weak",
    "evidenceLine": "Hardly tested. Research finds that dreams mostly go along with waking life, not against it. What looks promising is that what you can do in your dreams changes as you do."
  },
  {
    "id": "freudian",
    "label": "Freudian",
    "chip": "The Freudian way",
    "ask": "Read it the Freudian way",
    "wait": "Reading it the Freudian way",
    "when": "Family, embarrassment, somebody from the past, and dreams with a detail that seems not to matter",
    "question": "What is it hiding, and what would you rather not say?",
    "looksAt": "Wishes, disguises and what was left over from the day",
    "needs": "What from the day before is in it, and the first thing each part makes you think of",
    "first": {
      "ask": "One thing first. What from yesterday, or the day before, could have slipped in there?",
      "quick": []
    },
    "evidence": "mixed",
    "evidenceLine": "About half of dreams hold something clear from the day before, and thoughts pushed away before sleep do come back. That every dream hides a wish has no support."
  },
  {
    "id": "symbolic",
    "label": "The old dream books",
    "chip": "The old dream books",
    "ask": "Read it like the old dream books",
    "wait": "Looking it up in the old dream books",
    "when": "Strong single pictures: teeth, water, a snake, fire, flying",
    "question": "What have people always said about these pictures?",
    "looksAt": "What these pictures have meant across cultures",
    "needs": "Nothing. It gets closer when you say what the picture reminds you of",
    "evidence": "tradition",
    "evidenceLine": "A tradition, not a finding. The books disagree with each other, and the oldest one says it depends on who is dreaming."
  },
  {
    "id": "neuroscience",
    "label": "Sleep science",
    "chip": "Sleep science",
    "ask": "What would sleep science say?",
    "wait": "Asking sleep science",
    "when": "Dreams nearly everybody has, very wild dreams, bad nights, and doubters",
    "question": "What was your sleeping brain busy with?",
    "looksAt": "What sleep research suggests",
    "needs": "How the night was: late, hot, ill, or woken up in the middle",
    "first": {
      "ask": "One thing first. How was your night?",
      "quick": [
        "A normal one",
        "I slept badly",
        "I woke up in the middle",
        "I slept in"
      ]
    },
    "evidence": "strong",
    "evidenceLine": "What it says about sleep is well tested. What one dream means is something it can’t tell you, and it says so."
  },
  {
    "id": "narrative",
    "label": "As a story",
    "chip": "As a story",
    "ask": "Read it as a story",
    "wait": "Reading it as a story",
    "when": "Long dreams with a plot, and dreams that stop before the end",
    "question": "What do you want in it, and who decides?",
    "looksAt": "What you want in it, who decides and where it turns",
    "needs": "Nothing more than the dream. It gets better when you say where it stopped",
    "evidence": "weak",
    "evidenceLine": "Sleeping minds do tell stories, and how people tell their own lives matters. That a dream’s plot shows your life story is an idea, not a finding."
  },
  {
    "id": "gestalt",
    "label": "Every part is you",
    "chip": "Let the parts speak",
    "ask": "Let the parts of it speak",
    "wait": "Letting the parts speak",
    "when": "A thing or an animal that won’t leave your mind, and dreams with two sides in them. Not for terror",
    "question": "What would each part of it say, if it could talk?",
    "looksAt": "Every person and thing in the dream as a side of you",
    "needs": "Which part of it you’d least like to be",
    "first": {
      "ask": "One thing first. Which part of it would you least like to be?",
      "quick": []
    },
    "evidence": "weak",
    "evidenceLine": "Speaking for the parts of a dream hasn’t been tested by itself. Talking between two chairs, where it comes from, has, with results from small to large."
  },
  {
    "id": "adlerian",
    "label": "A rehearsal",
    "chip": "As a rehearsal",
    "ask": "What am I practising for?",
    "wait": "Watching the rehearsal",
    "when": "Exams, being late, falling, failing in front of others, and the nights before something big",
    "question": "What are you getting ready for?",
    "looksAt": "The task ahead, your usual move, and the feeling you wake up with",
    "needs": "The feeling you woke up with, and what is coming up",
    "first": {
      "ask": "One thing first. What feeling did you wake up with?",
      "quick": [
        "Worried",
        "Relieved",
        "Sad",
        "Ready for something"
      ]
    },
    "evidence": "weak",
    "evidenceLine": "That you dream in the style you live in holds up. That a dream prepares the answer to a problem has hardly any proof."
  },
  {
    "id": "continuity",
    "label": "The dream and your days",
    "chip": "Next to my days",
    "ask": "Compare it with my days",
    "wait": "Putting it next to your days",
    "when": "When you’ve told a few dreams, and something in them keeps coming back",
    "question": "What from your days is in here, and what keeps coming back?",
    "looksAt": "What carries over from the day, and what is usual or new for you",
    "needs": "What mattered to you in the last week, and at least a few other dreams",
    "first": {
      "ask": "One thing first. Did something that mattered to you in the last week slip in there?",
      "quick": []
    },
    "evidence": "strong",
    "evidenceLine": "The best tested idea about dreams. What people care about in the day is what they dream about, and it shows best over many dreams."
  },
  {
    "id": "existential",
    "label": "The dream as a place",
    "chip": "Without symbols",
    "ask": "Read it without symbols",
    "wait": "Looking round the place",
    "when": "Being lost, shut in or on the way, houses, and dreams that are mostly a mood",
    "question": "How much room did you have in there?",
    "looksAt": "What could reach you, how you met it, and what stayed shut",
    "needs": "How that place felt, and where you could or couldn’t go",
    "first": {
      "ask": "One thing first. How much room did you have in there: could you leave, speak, go where you wanted?",
      "quick": []
    },
    "evidence": "weak",
    "evidenceLine": "Never tested as a treatment. It also claims the least: nothing hidden, only how you stood in there, and that fits what research finds."
  },
  {
    "id": "group",
    "label": "If it were my dream",
    "chip": "Three other people",
    "ask": "What would three other people see in it?",
    "wait": "Asking round the table",
    "when": "When you’re stuck on one meaning, or don’t like being told what your dream means",
    "question": "What would it mean if it were somebody else’s?",
    "looksAt": "What three different people would see in it if it were theirs",
    "needs": "Nothing. It’s the only way that doesn’t need to know you",
    "evidence": "mixed",
    "evidenceLine": "People who talk a dream over in a group say they learn something from it, also when it is compared with talking about a day. The studies are small."
  },
  {
    "id": "nightmare",
    "label": "Another ending",
    "chip": "Change the ending",
    "ask": "Help me change the ending",
    "wait": "Looking for another way out",
    "when": "Nightmares, and bad dreams that keep coming back",
    "question": "Where could it have gone another way?",
    "looksAt": "The moment before it turns bad, and other ways on from there",
    "needs": "That nothing like it really happened to you",
    "first": {
      "ask": "Before we change anything. Did something like this really happen to you?",
      "quick": [
        "No",
        "A bit like it",
        "Yes, it did"
      ],
      "stop": {
        "on": "Yes, it did",
        "say": "Then I’ll leave it as it is. A dream that brings back something that really happened is not for an app. A doctor or a trauma therapist can help with exactly this kind of dream, and it is worth asking. If you’re in danger now, call your local emergency number. I’m still here to listen if you want to talk about something else."
      }
    },
    "evidence": "strong",
    "evidenceLine": "Changing a nightmare and practising the new version awake is the best tested thing to do about nightmares. It helps many people, not everybody."
  },
  {
    "id": "stars",
    "label": "Your stars",
    "chip": "Against my stars",
    "ask": "Read it against my stars",
    "wait": "Looking up the sky of that night",
    "when": "When you like your sign, or want to hear it said differently",
    "question": "What does the sky you were born under say to it?",
    "looksAt": "The dream against the sky you were born under",
    "needs": "Your birthday. The hour and the place make it finer",
    "evidence": "tradition",
    "evidenceLine": "A tradition, not a finding. When star signs were tested against people’s character, nothing was found. Take it as a mirror."
  }
]
