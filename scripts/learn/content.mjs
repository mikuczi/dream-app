// Everything the Learn hub, the Academy and the course page say. Built into pages by scripts/learn/build.mjs.
// Facts carry a source in `more`. Anything that is our own suggestion is written as one.

export const SAMPLE = 'I was flying. The whole city was asleep and I could hear it breathing. Then I was running, with horses, and I wasn’t riding one, I was one of them. Then I was really small. The flowers were taller than our house. And then I was home, but underwater, and the lamp was still on.'

const NINDS = ['Brain Basics: Understanding Sleep, US National Institute of Neurological Disorders and Stroke', 'https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-understanding-sleep']
const YOUGOV = ['What do Americans dream about? YouGov poll of 1,000 US adults, 2022', 'https://yougov.com/en-us/articles/44813-what-do-americans-dream-about-yougov-poll']
const NIELSEN = ['Nielsen et al., The Typical Dreams of Canadian University Students, Dreaming, 2003', 'https://link.springer.com/article/10.1023/B:DREM.0000003144.40929.0b']
const TEETH = ['Rozen and Soffer-Dudek, Dreams of Teeth Falling Out, Frontiers in Psychology, 2018', 'https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2018.01812/full']
const REVONSUO = ['Revonsuo, The reinterpretation of dreams, Behavioral and Brain Sciences, 2000', 'https://www.cambridge.org/core/journals/behavioral-and-brain-sciences/article/reinterpretation-of-dreams-an-evolutionary-hypothesis-of-the-function-of-dreaming/EE0E7DB39E361540D2DDA79C262EDA7E']
const HOBSON = ['Activation-synthesis hypothesis, Wikipedia', 'https://en.wikipedia.org/wiki/Activation-synthesis_hypothesis']
const DOMHOFF = ['Domhoff on the continuity between dreams and waking life, Dreaming, 2017', 'https://dreams.ucsc.edu/Library/domhoff_2017.html']
const AASM = ['Position paper on nightmare disorder in adults, American Academy of Sleep Medicine, 2018', 'https://pubmed.ncbi.nlm.nih.gov/29852917/']
const SCIAM = ['Why do we forget so many of our dreams? Scientific American', 'https://www.scientificamerican.com/article/why-do-we-forget-so-many-of-our-dreams/']

export const LESSONS = [
  {
    slug: 'why-do-we-dream', nav: 'Why do we dream?', title: 'Why do we dream?',
    seo: 'Why do we dream? Five ideas from science',
    desc: 'Nobody knows for certain why we dream. Here are the main ideas in plain words, what the evidence says, and why some dreams stay with you all day.',
    line: 'What science knows, and where it is still guessing.',
    pic: 'garden-lamp.jpg', at: '49%', alt: 'Tall plants at night with a small lamp glowing far away between them',
    answer: 'Nobody knows for certain. The main ideas are that dreaming helps a sleeping brain sort memories, work through feelings or practise for danger, or that it is the story the brain makes up from its own signals. More than one of them can be true.',
    body: [
      ['What happens when you dream', `<p>Most dreaming happens in REM sleep, the part of the night when your eyes move quickly under closed lids and your brain is almost as busy as when you’re awake. The first round starts about ninety minutes after you fall asleep. The rounds get longer towards morning, which is why the dream you wake up from can feel like a whole film.</p><p>While it’s going on, the muscles in your arms and legs are switched off for a while. That keeps you from acting it out. You can dream in other stages of sleep too, only less often.</p>`],
      ['Idea one: your brain tells itself a story', `<p>In 1977 two Harvard psychiatrists, Allan Hobson and Robert McCarley, suggested that dreams begin deep in the brainstem. During REM sleep it sends signals upwards, and the rest of the brain does what it always does with signals: it tries to make sense of them. A kitchen becomes a train, the train becomes your old school, and nobody in the dream finds that odd.</p><p>That would explain why dreams jump. It doesn’t explain why the same school keeps coming back.</p>`],
      ['Idea two: you are practising for danger', `<p>In 2000 the Finnish researcher Antti Revonsuo proposed that dreams rehearse threats. If you can run from something at night without getting hurt, you may be a little quicker in the day. When people are asked which dreams they’ve had, being chased comes first in more than one study.</p><p>Not everyone is convinced. Nobody has shown directly that dreaming of danger helps anyone survive it, and plenty of dreams have no danger in them at all.</p>`],
      ['Idea three: you are sorting memories and feelings', `<p>In a 2010 study people learned their way through a maze and then took a nap. Those who dreamed about the maze did much better at it afterwards than those who slept but didn’t. The dream may have been a sign of the brain going over what it had just learned.</p><p>Something similar may happen with feelings. Several researchers think dreams help take the edge off difficult days. The evidence is mixed, so treat it as a good guess.</p>`],
      ['Idea four: your life just carries on', `<p>The psychologist Calvin Hall collected dreams and counted what was in them. The people, places and worries were mostly the ones the dreamers had when they were awake. He called it the continuity hypothesis. On this view a dream has no secret purpose. It’s what your mind does with your life when nothing interrupts it.</p>`],
      ['Idea five: the older answers', `<p>Long before sleep labs, people were sure dreams were for something. The ancient Greeks read them as news. <a href="/academy/freud">Freud</a> thought they were wishes in disguise. <a href="/academy/jung">Jung</a> thought they brought back whatever your day leaves out. These are ways of reading a dream more than theories you can test, and they still give people good questions to ask. You can compare eight of them in <a href="/academy">the Academy</a>.</p>`],
      ['So do dreams mean anything?', `<p>There is no dictionary where water always means one thing. A dream is made from your people, your places and your week, so the meaning depends on you. If you want to find it, ask questions: who was there, how did it feel, where do you know that place from? If one dream says little, a month of them often says more.</p>`],
      ['Why you forget them so fast', `<p>During REM sleep the brain runs low on noradrenaline, a chemical that helps new memories stick. If you sleep on into the next stage, the dream is usually gone. People who remember a lot of dreams also tend to wake up more during the night, which gives them more chances to catch one.</p><p>So the best moment is the first minute after waking, before you move or look at anything. There’s a short lesson on <a href="/learn/remember-your-dreams">how to remember your dreams</a>.</p>`],
    ],
    faq: [
      ['Does a dream tell the future?', 'There is no good evidence that it does. A dream can show you something you already half know, and that can feel like a prediction when it turns out to be true.'],
      ['Why are dreams so strange?', 'One explanation is that the sleeping brain links things that don’t belong together and doesn’t stop to check. The jumps feel normal until you wake up.'],
      ['Why do I dream more in the morning?', 'REM sleep comes in rounds that get longer through the night, so the last hours of sleep hold the longest dreams. If you cut your sleep short, you cut those first.'],
      ['Why do I keep having the same dream?', 'Dreams tend to follow what’s on your mind, so a worry that stays can bring the same picture back. Write down each one and look at what was going on in your life that week.'],
    ],
    more: [NINDS, HOBSON, REVONSUO, ['Wamsley et al., Dreaming of a Learning Task, Current Biology, 2010', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2869395'], ['The Functional Role of Dreaming in Emotional Processes, Frontiers in Psychology, 2019', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6428732'], DOMHOFF, SCIAM],
  },
  {
    slug: 'remember-your-dreams', nav: 'Remember your dreams', title: 'How to remember your dreams',
    seo: 'How to remember your dreams: the first minute',
    desc: 'Most dreams are gone within minutes. What to do before you fall asleep, and in the first minute after you wake up, to keep them.',
    line: 'It comes down to the first minute after waking.',
    pic: 'bed.jpg', at: '72%', alt: 'Someone half asleep in bed, telling a dream to their phone',
    answer: 'Decide before you sleep that you want to remember. When you wake, stay still, keep your eyes closed and say whatever is left out loud, even if it’s only a colour or a feeling. Do it every morning and more comes back.',
    body: [
      ['Before you fall asleep', `<p>Put your phone where your hand can find it. Tell yourself, in words, that you’ll remember a dream tonight. It sounds too simple, but paying attention to your dreams is most of the trick: people who start a dream diary usually remember more, above all those who hardly remembered any.</p><p>Then sleep long enough. The longest dreams come in the last hours of the night, and a short night cuts them off.</p>`],
      ['The first minute', `<ol><li>Don’t move yet. Keep your eyes closed and stay in the position you woke up in.</li><li>Ask yourself what you were just doing. Start with the last picture and go backwards.</li><li>Say it out loud in any order. “Something with stairs. I was angry. Red coat.”</li><li>Don’t fix it. Gaps, wrong names and jumps are part of the dream.</li><li>Only then open your eyes and look at messages.</li></ol>`],
      ['When there is nothing there', `<p>Say that too. “Nothing, but I woke up sad” is worth keeping. One feeling often pulls a picture up behind it an hour later, in the shower or on the bus. Add it then.</p>`],
      ['Give it two weeks', `<p>In a 2022 poll about one in four Americans said they usually or always remember their dreams, so most people don’t. Keep going for a couple of weeks before you decide you’re one of them.</p>`],
    ],
    more: [NINDS, SCIAM, YOUGOV, ['Aspy, Findings from the International Lucid Dream Induction Study, on dream diaries and recall, 2020', 'https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2020.01746/full']],
  },
  {
    slug: 'common-dreams', nav: 'Common dreams', title: 'Common dreams, and what to ask them',
    seo: 'Common dreams: falling, teeth, water and being chased',
    desc: 'Falling, being chased, losing teeth, water, an old house, someone who died. How common these dreams are, and good questions to ask yours.',
    line: 'Falling, teeth, water, the exam you never took.',
    pic: 'fly.jpg', at: '50%', alt: 'A small figure flying above the clouds over a city at night',
    answer: 'Some dreams turn up in almost everyone. That makes them ordinary, but it doesn’t give them one fixed meaning. Below are twelve of them, each with a question that gets you further than a dream dictionary would.',
    body: [
      ['Being chased', `<p>The most common one in several studies: about eight in ten students in a large Canadian study had dreamt it, and 67% of Americans say they have. Research links it to the idea that dreams rehearse danger.</p><p class="ask">What would happen if you stopped and turned round?</p>`, 'chased'],
      ['Falling', `<p>About three in four of the same students had dreamt of falling. It often ends with a jolt as you wake up.</p><p class="ask">Did you slip, jump, or let go?</p>`, 'falling'],
      ['Teeth falling out', `<p>27% of Americans say they’ve had this one. When researchers looked into it, it went together with tension in the teeth, gums or jaw on waking, and had nothing to do with distress.</p><p class="ask">How does your jaw feel this morning? If it’s sore often, tell your dentist.</p>`, 'teeth'],
      ['Flying', `<p>For many people the best dream there is. Some notice in the middle of it that they must be dreaming, which is the start of a <a href="/learn/lucid-dreams">lucid dream</a>.</p><p class="ask">What looked small from up there?</p>`, 'flying'],
      ['Water', `<p>A flood, a calm sea, a kitchen with a tide. People often tell the water and the feeling in one breath, so start with the feeling.</p><p class="ask">How deep was it, and were you worried?</p>`, 'water'],
      ['A house you know', `<p>62% of Americans have dreamt of a house they lived in or visited. Often there’s a room that was never there.</p><p class="ask">Who were you when you lived there? Which room didn’t you go into?</p>`, 'house'],
      ['An exam, or being late', `<p>School, teachers and studying turned up for two in three students in the Canadian study. Plenty of people still dream it decades after their last test.</p><p class="ask">Who is marking you these days?</p>`, 'exam'],
      ['Someone who died', `<p>Six in ten Americans have dreamt of a family member who died. It can be lovely, or hard, or both. There’s nothing wrong with you.</p><p class="ask">What did they say, or how did it feel to be near them? Keep that first. Explain later, or never.</p>`, 'gone'],
      ['Naked in public', `<p>23% of Americans say yes to this one. The odd part is how rarely anybody in the dream seems to mind.</p><p class="ask">Did they look at you, or did you only think so?</p>`, 'naked'],
      ['Animals', `<p>A dog you had, a snake in the hallway, horses. It matters whether you were afraid of it, looked after it, or were it.</p><p class="ask">What could it do that you don’t allow yourself?</p>`, 'animal'],
      ['Being lost', `<p>A station, a hotel, a city that keeps changing. You’re usually on the way to something.</p><p class="ask">Where were you trying to get to?</p>`, 'lost'],
      ['Someone from the past', `<p>62% of Americans have dreamt of a former relationship. It doesn’t have to mean you want it back.</p><p class="ask">Do you miss them, or who you were then?</p>`, 'past'],
    ],
    more: [NIELSEN, YOUGOV, TEETH, REVONSUO],
  },
  {
    slug: 'nightmares', nav: 'Nightmares', title: 'Nightmares, and what helps',
    seo: 'Nightmares in adults: what helps, and when to talk to a doctor',
    desc: 'Why bad dreams come back, the method sleep doctors recommend for changing one, and when it’s time to get help.',
    line: 'You can change the ending while you’re awake.',
    pic: 'tall-grass.jpg', at: '49%', alt: 'A small figure in a patch of light, seen through tall dark grass',
    answer: 'A nightmare now and then is normal. If one keeps coming back, you can practise a new version of it while you’re awake. Sleep doctors call this image rehearsal therapy, and it’s what they recommend for adults whose nightmares won’t stop.',
    body: [
      ['Change the dream while you’re awake', `<ol><li>Choose a bad dream, though not the worst one you have.</li><li>Change it any way you like. The door opens. The dog sits down. Somebody you trust walks in. It doesn’t have to be realistic.</li><li>Say the new version out loud from start to finish.</li><li>Go through it in your mind for ten to twenty minutes a day. Practise the new dream and leave the old one alone.</li><li>Keep going for a few weeks and note which nights are quieter.</li></ol><p>The American Academy of Sleep Medicine recommends this for adults with nightmare disorder, on its own or with a therapist.</p>`],
      ['Right after a bad one', `<p>Sit up, put a light on, and name five things in the room. If you want to record it, start with where you are now and that you’re safe, then tell the dream. You don’t have to record it at all.</p>`],
      ['When to get help', `<p>Talk to a doctor or a therapist if nightmares come every week, if you’re afraid to go to sleep, if they began after something terrible happened, or if they started with a new medicine. This can be treated, and you don’t need to wait until it’s unbearable.</p><p>If you ever think about hurting yourself, contact your local emergency number or a crisis line straight away.</p>`],
    ],
    more: [AASM, ['New position paper on nightmare disorder, AASM news, 2018', 'https://aasm.org/new-position-paper-recommends-treatment-options-for-nightmare-disorder-in-adults/']],
  },
  {
    slug: 'lucid-dreams', nav: 'Lucid dreams', title: 'Lucid dreams: knowing you’re dreaming',
    seo: 'How to have a lucid dream: the MILD method',
    desc: 'A lucid dream is one where you know you’re dreaming. How the MILD method works, how often it really succeeds, and who should leave it alone.',
    line: 'What the best method is, and how often it works.',
    pic: 'above-clouds.jpg', at: '50%', alt: 'A figure with open arms high above the clouds',
    answer: 'In a lucid dream you know that you’re dreaming while it’s happening, and sometimes you can steer. You can learn to have them more often. It takes practice, and it doesn’t work every night.',
    body: [
      ['The method that was tested', `<p>It’s called MILD. You use the hour before morning, when dreams are longest.</p><ol><li>Set an alarm for about five hours after you fall asleep.</li><li>When it rings, get up for a few minutes and remember the dream you were in.</li><li>Go back to bed. Say to yourself: next time I’m dreaming, I’ll remember that I’m dreaming.</li><li>Imagine being back in the dream and noticing it.</li><li>Fall asleep with that sentence in your head.</li></ol>`],
      ['What to expect', `<p>In an Australian study, people who combined this with a wake-up in the night and small reality checks in the day had lucid dreams on 17% of nights in one week. When they fell asleep within five minutes of doing it, it worked almost half the time. So fall back asleep quickly, and don’t be hard on yourself.</p>`],
      ['When it happens', `<p>Most people get excited and wake up. Stay calm, look at your hands or touch a wall, and choose one small thing to do. Flying is popular.</p>`],
      ['Who should skip it', `<p>Leave it if you’re already short of sleep, because the method costs you some. If you live with psychosis, or sometimes find it hard to tell dreams from waking life, talk to your doctor first.</p>`],
    ],
    more: [['Want to control your dreams? Here’s how, University of Adelaide, 2017', 'https://www.sciencedaily.com/releases/2017/10/171019100812.htm'], ['Aspy, Findings from the International Lucid Dream Induction Study, 2020', 'https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2020.01746/full']],
  },
]

// The schools themselves (names, dates, questions) live in src/data/schools.ts
export const ACADEMY = {
  artemidorus: {
    title: 'How the ancient Greeks read dreams', pic: 'horses-mist.jpg', at: '62%', alt: 'Horses running through mist',
    desc: 'Artemidorus wrote five books on dreams in the 2nd century. Before he read a dream he asked who was dreaming. How to use his method today.',
    idea: `<p>In the 2nd century a man called Artemidorus travelled through Greece, Italy and Asia Minor and talked with the diviners in the marketplaces about dreams and what came of them. He put it into five books, the <i>Oneirocritica</i>. It’s the oldest Greek dream book we still have.</p><p>He thought some dreams only repeat the day. Hungry people dream of food and frightened people dream of what they fear. Those he put aside. The others, he believed, pointed at something still to come.</p><p>What still works is what he did first. He wanted to know who had the dream: their work, their health, their place in the world, their habits, their age. The same dream could mean one thing for one person and something else for the next.</p>`,
    steps: ['Sort it. Is this only yesterday with the lights off? If you went to bed hungry and dreamt of bread, you’re done.', 'Say one line about your life this week: work, health, money, home.', 'Take the main picture and ask what it does in real life. Water carries, cleans, drowns and feeds.', 'Put the two together. What does that picture do for somebody in your week?'],
    sample: 'Start with who is dreaming. Flying over a sleeping city is one thing for somebody who has just been promoted and another for somebody who has just been let go. Then the house: who lives there, and are they all right? The lamp is still on, so something at home is holding.',
    care: 'Artemidorus believed dreams could tell the future. There’s no good evidence that they do. Keep his questions and leave the predictions.',
    more: [['Oneirocritica, Wikipedia', 'https://en.wikipedia.org/wiki/Oneirocritica'], ['Divine Reverie: dream interpretation and teeth in antiquity, The Appendix, 2014', 'https://theappendix.net/issues/2014/7/divine-reverie-revelation-dream-interpretation-and-teeth-in-antiquity'], ['Artemidorus, The Interpretation of Dreams, translated by Robert J. White, 1975']],
  },
  'islamic-tradition': {
    title: 'How the Islamic tradition reads dreams', pic: 'mist.jpg', at: '50%', alt: 'Mist over a field at first light',
    desc: 'Three kinds of dreams, whom to tell, and what to do with a bad one. A short introduction to dreams in the Islamic tradition and to Ibn Sirin.',
    idea: `<p>In Islam people have been reading dreams for more than a thousand years, and they still do. The hadith, the reports of what the Prophet Muhammad said, describe three kinds: good news from God, whatever is on your own mind, and bad dreams that come to frighten you.</p><p>The name you’ll hear most is Ibn Sirin, a scholar from Basra who died in 728. The thick dream books sold under his name were put together much later. Historians doubt that he wrote one himself, though his readings were passed on by word of mouth.</p>`,
    steps: ['Ask which of the three it was: good news, your own day, or a fright.', 'If it was good, tell it only to somebody who loves you or wishes you well.', 'If it was bad, the tradition says to seek refuge in God, not to pass it around, and to let it go.', 'If it was your own day still talking, leave it at that.'],
    sample: 'It could be the day’s own leftovers: a film, a ride, a tap that drips. If it left you calm and hopeful, tell it to one person who wishes you well. If it frightened you, this tradition says you don’t have to carry it around.',
    care: 'This is a faith, and we’re describing it from the outside. An app can’t give you a religious reading. For that, ask somebody who knows the tradition and knows you.',
    more: [['Sunan Ibn Majah 3906, on the three kinds of dreams', 'https://sunnah.com/ibnmajah:3906'], ['Sahih Muslim, the Book of Dreams, on good and bad dreams', 'https://sunnah.com/muslim/42'], ['Dreams, Encyclopedia of Religion', 'https://www.encyclopedia.com/religion/encyclopedias-almanacs-transcripts-and-maps/dreams-1'], ['John C. Lamoreaux, The Early Muslim Tradition of Dream Interpretation, SUNY Press', 'https://sunypress.edu/Books/T/The-Early-Muslim-Tradition-of-Dream-Interpretation2']],
  },
  freud: {
    title: 'How Freud read dreams', pic: 'lamp-room.jpg', at: '70%', alt: 'A room under water with a chair, papers floating and light from a window',
    desc: 'Freud thought a dream is a wish in disguise. How free association works, how to try it on your own dream, and what hasn’t held up.',
    idea: `<p><i>The Interpretation of Dreams</i> came out in November 1899 with the year 1900 printed on it. The first 600 copies took eight years to sell.</p><p>Freud thought a dream is a wish in disguise. What you remember is the surface. Under it are the thoughts it was made from. On the way up, sleep presses several thoughts into one picture, and moves the strong feeling away from what matters onto something harmless beside it.</p><p>His way back down was free association. You take one piece of the dream at a time and say whatever comes, however silly, rude or boring it is.</p>`,
    steps: ['Break the dream into pieces and forget the story.', 'Take one piece. Say the first thing that comes to mind, then the next, for a minute. Out loud is easiest.', 'Notice where you slow down, laugh or change the subject.', 'Do the next piece. See if two of them end up with the same person or worry.', 'Ask what you’d have wanted in that dream if nobody were listening.'],
    sample: 'Horses. Breathing. Flowers. The lamp. Say what each one brings up, one after another. Maybe the lamp leads to somebody who used to wait up for you. That is where Freud would ask you to go on.',
    care: 'The claim that every dream hides a wish hasn’t held up, and Freud later made exceptions himself. There’s no fixed list of symbols either. The associations are the useful part, because they’re yours.',
    more: [['The Interpretation of Dreams, Wikipedia', 'https://en.wikipedia.org/wiki/The_Interpretation_of_Dreams'], ['Freud on the dream-work, chapter six, Classics in the History of Psychology', 'https://psychclassics.yorku.ca/Freud/Dreams/dreams6a.htm']],
  },
  jung: {
    title: 'How Jung read dreams', pic: 'horses.jpg', at: '56%', alt: 'Three horses running through long grass',
    desc: 'For Jung a dream hides nothing. It brings back what your day leaves out. How to stay with a picture and read a dream his way.',
    idea: `<p>Carl Jung worked with Freud and then went his own way. For him a dream doesn’t hide anything. The picture is the message, and you don’t need to look behind it.</p><p>What a dream does, he thought, is balance. It brings up whatever your waking self leaves out. He called that compensation, and said himself that it was a hypothesis. The people in a dream may be themselves. Often they’re also a side of you.</p><p>Freud followed a picture away to the next thought. Jung stayed with it and added to it: what it means to you, and where it turns up in stories, paintings and old beliefs.</p>`,
    steps: ['Describe the picture as if to somebody who has never seen one. What is a horse?', 'Add what you know: a story, a film, a song, something your grandmother said.', 'Look at the people. What do you see in them that you’d never say about yourself?', 'Ask what you were all day yesterday, and what the opposite would be.', 'Wait for the next dream. A row of them tells you more than one.'],
    sample: 'By day you may be the one who holds the reins. At night you aren’t riding the horse, you are one of them. Then you’re tiny, and home is under water with the light still on. Jung would ask what your days are too tidy for.',
    care: 'Shared symbols are hard to test, and you can find a myth in almost anything. If a meaning doesn’t click with you, drop it.',
    more: [['Dreams in analytical psychology, Wikipedia', 'https://en.wikipedia.org/wiki/Dreams_in_analytical_psychology'], ['Freud vs. Jung, lecture notes, University of California, Santa Cruz', 'https://dreams.ucsc.edu/Library/lecture_notes_freud_vs_jung.html'], ['On the three phases of Jung’s dream theory, Behavioral Sciences, 2013', 'https://www.mdpi.com/2076-328X/3/4/662']],
  },
  counting: {
    title: 'Reading dreams by counting them', pic: 'city.jpg', at: '50%', alt: 'City lights at night seen through clouds',
    desc: 'Calvin Hall stopped asking what a dream means and started counting what was in it. How to read a month of your own dreams.',
    idea: `<p>In 1966 the psychologists Calvin Hall and Robert Van de Castle published a system for counting what’s in dreams: places, people, objects, kind acts, unkind acts, feelings. Researchers still use it.</p><p>What came out was almost ordinary. Dreams mostly carry on with what you think about when you’re awake, with the same people and the same worries. Hall and his co-authors called this the continuity hypothesis in the early 1970s.</p>`,
    steps: ['Keep the words as you said them and don’t interpret yet.', 'Wait until you have about ten dreams.', 'For each one, note who was there, where it was, who was kind or unkind to whom, and the feeling.', 'Count. Who turns up most? Are you the one who does things, or do things happen to you?', 'Hold it next to your month and see what fits, and what doesn’t.'],
    sample: 'Four places. No strangers. Nobody unkind. Horses once, home twice. That is all one dream can say. Put it next to last month’s and see whether home keeps flooding.',
    care: 'Counting shows you what is there. It won’t tell you why. For that you need one of the other doors.',
    more: [DOMHOFF, ['Calvin S. Hall, Wikipedia', 'https://en.wikipedia.org/wiki/Calvin_S._Hall']],
    app: 'Patterns in the app does the counting for you: how many nights, and which things keep returning.',
  },
  gestalt: {
    title: 'The Gestalt way to read a dream', pic: 'lamp.jpg', at: '50%', alt: 'A small lamp glowing in a dark room under water',
    desc: 'Fritz Perls asked people to speak as every part of their dream. How to do it alone, out loud, in five minutes.',
    idea: `<p>Fritz Perls was one of the founders of Gestalt therapy. His book <i>Gestalt Therapy Verbatim</i>, from 1969, comes from recordings of weekend dream seminars he led at Esalen in California.</p><p>He said that every piece of a dream is a piece of you, often one you’d rather not own. So he didn’t ask what the train meant. He asked you to be the train and say something.</p>`,
    steps: ['Tell the dream again in the present: “I’m running.”', 'Pick one thing in it. Small, odd things work best.', 'Speak as that thing for a minute: “I am the lamp. I…”', 'Let two parts talk to each other, the lamp and the water.', 'Notice which voice is hard to do. Stay there a little longer.'],
    sample: '“I am the lamp. I’m under water and I’m still on. Nobody asked me to be.” Now the water. What does it say to the lamp?',
    care: 'This can bring up strong feelings quickly. Stop whenever you like. With a nightmare or a loss, do it with a therapist.',
    more: [['What is Gestalt dream analysis? Psychology Today, 2023', 'https://www.psychologytoday.com/au/blog/making-the-whole-beautiful/202312/what-is-gestalt-dream-analysis'], ['Frederick S. Perls, Gestalt Therapy Verbatim, Real People Press, 1969']],
  },
  'sleep-lab': {
    title: 'What sleep science says about your dream', pic: 'bed.jpg', at: '72%', alt: 'Someone asleep with a line of light across the bed',
    desc: 'Dreams from the brain’s side: activation-synthesis, threat rehearsal, and how to spot what your body put into last night’s dream.',
    idea: `<p>In 1977 Allan Hobson and Robert McCarley, psychiatrists at Harvard, proposed that dreams start in the brainstem. In REM sleep it sends out signals, and the rest of the brain tries to make a story out of them. They called it activation-synthesis, and it upset a lot of people.</p><p>In 2000 the Finnish researcher Antti Revonsuo suggested that dreams rehearse danger. Others look at memory, or feelings. Nobody has settled it. There’s more in <a href="/learn/why-do-we-dream">Why do we dream?</a></p>`,
    steps: ['Look for something real: an alarm, heat, a noise outside, a sore jaw.', 'Go back over the day before. What did you see, read or worry about?', 'Let the jumps be jumps. They may not need a reason.', 'Ask what you practised, if anything.', 'Notice what changed: a short night, a fever, a new medicine. If a medicine gives you wild dreams, tell your doctor.'],
    sample: 'Was somebody breathing next to you? Did the blanket slip off before you went under water? Flying, running and shrinking are three ways to move while your arms and legs are switched off, which in REM sleep they are.',
    care: 'Knowing how a dream starts doesn’t tell you whether it matters to you. It can be brain signals and still be about your mother.',
    more: [HOBSON, REVONSUO, NINDS, TEETH],
  },
  'dream-group': {
    title: 'How to read a dream together', pic: 'garden.jpg', at: '50%', alt: 'A small child in a pool of light among flowers taller than a house',
    desc: '“If it were my dream…” The psychiatrist Montague Ullman’s way to read a dream with friends, step by step, with no expert in the room.',
    idea: `<p>Montague Ullman was a psychiatrist who set up a dream laboratory at a hospital in Brooklyn. Later he left the lab for the living room and led small groups where ordinary people read each other’s dreams.</p><p>He had one rule that changes everything. Nobody tells you what your dream means. They may only say what it would mean if it were theirs.</p>`,
    steps: ['One person tells a dream. Nobody interrupts.', 'The others ask only simple questions. Whose house was it? Was it day or night?', 'Now the group borrows the dream. Everybody starts with “If it were my dream…” and talks about themselves. The dreamer only listens.', 'The dreamer answers, as much or as little as they like.', 'The dreamer has the last word. Next time, they say what came to them later.'],
    sample: '“If it were my dream, I’d be so happy about the horses that I’d forget the house.” “If it were my dream, the lamp would be my mum.” You listen, and one of them lands.',
    care: 'Do it with people you trust, and tell only what you want to. You can stop at any step.',
    more: [['Montague Ullman, Appreciating Dreams: A Group Approach, 1996'], ['A simple method for group dream sharing, Psychology Today, 2023', 'https://www.psychologytoday.com/ie/blog/dreaming-in-the-digital-age/202301/a-simple-method-for-group-dream-sharing'], ['Montague Ullman, Wikipedia', 'https://en.wikipedia.org/wiki/Montague_Ullman']],
    app: 'In the app you can share one dream with the circle of people you chose. Everything else stays private.',
  },
}

export const COURSE = [
  ['Catch it', 'Remember more of your nights, starting with the first minute after waking.'],
  ['Sort it', 'Tell yesterday’s leftovers from a dream worth sitting with. The Greeks and the sleep lab both help here.'],
  ['Follow it', 'Free association, Freud’s way, out loud and without tidying.'],
  ['Stay with it', 'Hold on to one picture until it opens, the way Jung did.'],
  ['Be it', 'Speak as the lamp, the water and the one who chased you.'],
  ['Share it', 'Run a dream evening with friends where nobody plays the expert.'],
  ['Count it', 'Lay out a month of your own dreams and see who and what keeps returning.'],
  ['Change it', 'Write a new ending for a bad dream and practise it while you’re awake.'],
]
