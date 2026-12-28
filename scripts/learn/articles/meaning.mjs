import { AASM, DOMHOFF, NINDS, REVONSUO, SHARING } from './sources.mjs'

const SYMBOLS = ['Domhoff, on symbols and dream theories, 2002', 'https://dreams.ucsc.edu/Library/domhoff_2002a.html']
const TALMUD = ['Berakhot 55b, Sefaria', 'https://www.sefaria.org/Berakhot.55b']
const AWL = ['The Library of Dreams, on Artemidorus, The Awl', 'https://www.theawl.com/?p=48382']

export default [
  {
    slug: 'how-to-analyze-dreams', school: 'freud',
    title: 'How to analyze your own dream in ten minutes',
    seo: 'How to analyze your dreams: five steps, ten minutes',
    desc: 'Tell it, name the feeling, pick the odd thing, ask what it reminds you of, do one small thing. Five steps, an example, and what research supports.',
    line: 'Five steps, and no dictionary.',
    at: '55%', alt: 'A small key, a toy horse, a leaf and a red glove in a row on an unmade bed',
    answer: 'Write the dream down before you explain it. Name the feeling. Pick the oddest thing in it and ask what it reminds you of, not what it means in general. Look for something in your week that feels the same. Then do one small thing about it. You decide if it fits. Nobody else can.',
    body: [
      ['Five steps', `<ol><li><strong>Tell it as if it’s happening.</strong> “I’m in a school. The floor is water.” Don’t tidy it up and don’t explain. If it’s already fading, <a href="/learn/remember-your-dreams">start here</a>.</li><li><strong>Name the feeling.</strong> One word, and not the plot. Two people can dream of the same flood, and one of them is having a lovely swim.</li><li><strong>Pick the odd thing.</strong> The one that has no business being there. Leave the rest alone for now.</li><li><strong>Ask what it reminds you of.</strong> Say the first three things that come, including the silly one. This is Freud’s old method, and you don’t need the couch for it.</li><li><strong>Look for it in your week.</strong> What in the last few days felt like that? If something fits, decide on one small thing to do. If nothing fits, write it down and go and have breakfast.</li></ol>`],
      ['An example', `<p>We made this one up, so nobody has to blush. You’re at a station with a suitcase full of gloves. They’re all for the left hand. The train is coming.</p><p>The feeling is hurry, with a bit of shame. The odd thing is the missing right hands. What do they remind you of? Losing gloves at school. Your aunt, who sewed them on a string. And the three things you’ve half finished this month and haven’t told anyone about.</p><p>There it is, maybe. You’ll know by the small “oh”. The thing to do is finish one of the three. You don’t need to find out what trains stand for.</p>`],
      ['What the research supports', `<p>The best evidence is for doing this with a therapist, in three steps: explore the dream, understand something, decide what to do. In a review of eight studies with 514 people, that made sessions deeper and helped people understand themselves better.</p><p>In a very small study, 11 people learned more about themselves from talking about a recent dream than from talking about a recent event. But in a group like that, with help, dreamers could trace only about 14% of the dream back to their waking lives. So if most of yours stays a mystery, you’re doing it right.</p>`],
      ['The trap', `<p>We like the dreams that agree with us. Over six studies, people gave more weight to a dream when it fitted what they already believed. A dream in which your friend is mean means more if you were cross with that friend anyway.</p><p>So be a bit suspicious when a dream says exactly what you were hoping for. And don’t quit, marry or accuse anybody because of one night.</p>`],
      ['One dream is a poor witness', `<p>Researchers who count dreams say it takes 100 or more reports before you get close to the usual pattern of a group. You don’t need that many to learn something about yourself, but ten beat one. What keeps coming back is worth more than what came once. That’s also the dull part, and the part an app is good at. <a href="/blog/how-to-start-a-dream-journal">A journal</a> does it too.</p>`],
      ['Or do it with somebody', `<p>Tell it to someone who can listen for five minutes. The one rule is that they start every sentence with “if it were my dream”. In a study of 27 pairs, listeners felt more empathy for the dreamer after they had talked about a dream together. There was no comparison group, but it costs you a cup of coffee to check.</p>`],
      ['When to stop', `<p>If the dream replays something bad that really happened to you, or you feel worse the longer you look, put it down. That isn’t a puzzle to solve alone at the kitchen table. A doctor or a trauma therapist can help, and <a href="/learn/nightmares">nightmares can be treated</a>.</p>`],
    ],
    faq: [
      ['How do I find out what my dream means?', 'Name the feeling, pick the oddest thing and ask what it reminds you of. Then look for something in your week that feels the same. If it fits, you’ll notice. If it doesn’t, it doesn’t have to.'],
      ['Can I analyze my own dreams?', 'Yes. You’re the only one who knows what your grandmother’s kitchen smelled like. It’s easy to hear only what you want, though, so a second person or a few weeks of notes helps.'],
      ['Do I need a dream dictionary?', 'No. There’s no good evidence that a symbol means the same for everyone. What it reminds you of is a better start.'],
    ],
    more: [
      ['Spangler and Sim, a review of working with dreams in therapy, 2023', 'https://pubmed.ncbi.nlm.nih.gov/37104805/'], ['Edwards et al., Dreaming and insight, Frontiers in Psychology, 2013', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3872037/'],
      ['Edwards et al., comparing a recent dream with a recent event, Frontiers in Psychology, 2015', 'https://www.frontiersin.org/articles/10.3389/fpsyg.2015.00831/full'], ['Morewedge and Norton, When dreaming is believing, 2009', 'https://doi.org/10.1037/a0013264'],
      ['Domhoff on how many dream reports you need, 1998', 'https://dreams.ucsc.edu/Library/domhoff_1998a.html'], SHARING,
    ],
    read: ['schools-of-dream-interpretation', 'dream-dictionaries', 'recurring-dreams'],
    words: 'analyze analyse analysis interpret interpretation meaning steps method guide decode jak analizować sny interpretacja znaczenie',
    end: ['Try it on last night’s.', 'Say it out loud and three schools ask you the questions. You do the answering. It’s free.'],
  },
  {
    slug: 'what-dreams-can-tell-you', school: 'counting',
    title: 'What dreams can tell you, and what they can’t',
    seo: 'What can dreams tell you? What studies support',
    desc: 'Your worries, yes. The lottery numbers, no. What studies say dreams show about your life and health, what they can’t show, and why we dream at all.',
    line: 'Your worries, yes. The lottery numbers, no.',
    at: '50%', alt: 'A person in pale pyjamas seen from behind in a dark corridor, with a small lamp and a mirror at the far end',
    answer: 'Dreams can show what’s on your mind: what fills your days, and how worried or calm you are. They don’t predict the future and they don’t come with fixed meanings. Nobody knows for certain why we dream. The main ideas are sorting memories, working through feelings and practising for danger.',
    body: [
      ['What they show quite well', `<p>Your days. People who spend more time on something dream about it more often. Work that needs a lot of focus, such as reading, turns up less than it should.</p><p>And your mood. In one study people kept a diary for three weeks. The more anxious ones had more bad feelings in their dreams, and the ones with more peace of mind had more good ones. Nobody needs a dream to find out that they’re worried. But it can show you that you’re more worried than you’ve been saying.</p>`],
      ['The exam that went wrong', `<p>Researchers in Paris asked students about the night before the entrance exam for medical school. Of the 719 who answered, six in ten had dreamt about it. In almost eight out of ten of those dreams it went badly. Mostly they were late, or the answers were gone.</p><p>The ones who had dreamt about the exam did slightly better in it. That doesn’t prove the dream helped. Maybe they simply cared more. But it’s a good thing to know at 5 in the morning on the day.</p>`],
      ['What they can’t do', `<ul><li><strong>Tell the future.</strong> In an experiment, people remembered the dreams that matched a later event better than the ones that didn’t. That’s how <a href="/blog/prophetic-dreams">a prophecy gets made</a>.</li><li><strong>Prove anything about somebody else.</strong> If <a href="/blog/partner-cheated-in-my-dream">your partner cheated in your dream</a>, it was your dream.</li><li><strong>Mean the same for everyone.</strong> We’ve found no good evidence for <a href="/blog/dream-dictionaries">dictionaries of symbols</a>.</li></ul>`],
      ['When a dream is about your health', `<p>One sign is well studied, and it isn’t what you dream but what you do. Most people lie still in dream sleep. If somebody regularly punches, kicks, shouts or falls out of bed while dreaming, a doctor should know. When a sleep study confirms it, it can be an early sign of Parkinson’s or a related illness, years ahead. A bad dream on its own is not that sign.</p><p>You may have seen the headline that weekly nightmares triple the risk of dying early. It comes from a talk at a conference in 2025. When we looked in December 2026 we couldn’t find it published in a reviewed journal.</p>`],
      ['If the nightmares keep coming', `<p>Nightmares every week are worth telling a doctor about. In large studies they go together with thoughts of suicide, and they can be treated. If you’re having thoughts like that, please don’t wait for an appointment. Tell someone you trust now, or call a crisis line or your local emergency number.</p>`],
      ['So why do we dream?', `<p>The US National Institutes of Health says the exact purpose isn’t known. These are the ideas with something behind them.</p><dl><div><dt>Sorting memories</dt><dd>People who dreamt about a maze game they had just learned were better at it the next morning.</dd></div><div><dt>Working through feelings</dt><dd>In a small study, the parts of the day that got into dreams were the more emotional ones.</dd></div><div><dt>Practising for danger</dt><dd>Dreams are full of threats. Whether they make us better at escaping is still argued about.</dd></div><div><dt>Shaking things up</dt><dd>A newer idea: odd dreams stop the brain from learning the day too literally. It hasn’t been properly tested yet.</dd></div></dl><p>More than one can be true. <a href="/learn/why-do-we-dream">The longer version</a> has the older answers too.</p>`],
      ['How to use this', `<p>Don’t ask what will happen. Ask what in your week feels like this dream. That’s the question they’re good at, and <a href="/blog/how-to-analyze-dreams">it takes ten minutes</a>.</p>`],
    ],
    faq: [
      ['Do dreams actually mean anything?', 'They reflect your life more than chance would: your activities, your worries and your mood show up in them. That’s different from carrying a hidden message with one right meaning.'],
      ['Can dreams warn you about illness?', 'Acting out dreams, again and again, can be an early sign of some brain diseases and is a reason to see a doctor. What you dream about isn’t a reliable warning.'],
      ['Why do we dream?', 'Nobody knows for certain. The main ideas are that it helps with memory and feelings, that it’s practice for danger, or that it keeps the brain flexible.'],
    ],
    more: [
      ['Schredl and Hofmann, on waking and dream activities, 2003', 'https://pubmed.ncbi.nlm.nih.gov/12763010/'], ['Sikka et al., on peace of mind, anxiety and dreams, 2018', 'https://pubmed.ncbi.nlm.nih.gov/30143673/'],
      ['Arnulf et al., on dreaming of an exam the night before, 2014', 'https://pubmed.ncbi.nlm.nih.gov/25108280/'], ['Watt et al., on precognitive dream experiences, 2014', 'https://www.pure.ed.ac.uk/ws/portalfiles/portal/15020439/WattIJoDRAuthorVersion.pdf'],
      ['Postuma et al., on acting out dreams and later illness, Brain, 2019', 'https://pubmed.ncbi.nlm.nih.gov/30789229/'], ['Pigeon et al., on sleep problems and suicidal thoughts, 2012', 'https://pubmed.ncbi.nlm.nih.gov/23059158/'],
      ['Frequent nightmares and early death, Imperial College London, 2025', 'https://www.imperial.ac.uk/news/265753/frequent-nightmares-triple-risk-early-death/'], NINDS,
      ['Wamsley and Stickgold, on dreaming of a learning task, 2019', 'https://pubmed.ncbi.nlm.nih.gov/30091247/'], ['Eichenlaub et al., on what gets into dreams, 2018', 'https://pubmed.ncbi.nlm.nih.gov/29868897/'],
      REVONSUO, ['Hoel, The overfitted brain, Patterns, 2021', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8134940/'], DOMHOFF,
    ],
    read: ['dreams-past-present-future', 'how-to-analyze-dreams', 'prophetic-dreams'],
    words: 'why do we dream purpose meaning reflect health parkinson anxiety stress tell reveal dlaczego śnimy co mówią sny',
    end: ['What’s in yours this week?', 'Say one dream out loud and three schools ask about it. It’s free.'],
  },
  {
    slug: 'recurring-dreams', school: 'counting',
    title: 'Recurring dreams: why the same one again?',
    seo: 'Recurring dreams: why you keep having the same dream',
    desc: 'The exam, the toilet you can’t find, a hole in the sky for 30 years. Why some dreams come back, what they have in common, and how to change the ending.',
    line: 'Some people have been on the same stairs for thirty years.',
    at: '50%', alt: 'A tiny figure on a spiral staircase that winds down and down to one small light',
    answer: 'Nearly two in three people say they have recurring dreams. They tend to turn up in stressful times, and the usual ones are being chased, falling, being late and an exam you didn’t study for. They don’t predict anything. If yours is a nightmare, you can practise a new ending while you’re awake.',
    body: [
      ['The reruns', `<p>Somebody asked on Reddit what people keep dreaming. Here’s what came back.</p><ul><li>There’s an exam today. You remember that you never went to a single class.</li><li>You need a toilet. It’s a mall, or a school, and there isn’t one.</li><li>It’s an emergency. You try to dial 911 and hit the wrong numbers, over and over.</li><li>Your flat has a room you never noticed. Once there was a carousel horse in it. This one has been running for over thirty years.</li><li>Every night, for months, you build a monolith. Asleep, you know exactly what it’s for. In the morning you only remember the lifting. The next night it’s gone and you start again.</li><li>There’s a hole in the sky. You know what it is, and you tell your family not to look at it. Thirty years, same hole.</li></ul>`],
      ['What they have in common', `<p>Trouble, mostly. In a study of 212 recurring dreams, two thirds had a threat in them. It was usually aimed at the dreamer, and the dreamer seldom got away. But it was hardly ever a danger you’d really meet. Under 15 in 100 were realistic life or death.</p><p>There are good ones too. Some people fly. Some people get the extra room.</p>`],
      ['The monsters move out', `<p>In a study from 1992, 91 students compared the recurring dreams of their childhood with their recent ones. The old ones often had monsters or witches in them. The new ones had none. By then, presumably, there were exams.</p>`],
      ['Why the same one?', `<p>Nobody has proved it. What’s known is that they go together with stress and with feeling less well. In one study of 200 students, the ones who felt less free, less capable or less close to others had more unpleasant recurring dreams. When the researchers followed people’s daily dreams, only part of that held up.</p><p>Sometimes it may be simpler. In 210 students, <a href="/learn/common-dreams#teeth">dreams of teeth falling out</a> went with a tense jaw or sore teeth on waking, and not with being unhappy. It’s only one study. But if it’s always the teeth, ask your dentist before you ask Freud.</p>`],
      ['When it stops', `<p>Adults whose recurring dream had been gone for at least a year felt better than people who had never had one. It doesn’t tell us which came first. Still, if you notice one day that the stairs haven’t been back for a while, that may be good news.</p>`],
      ['What to do with yours', `<ol><li>Write down the date each time. Next to it, one line about the week you’re having.</li><li>Look for the difference. Reruns are rarely exact. Which part changed, and what changed in your life?</li><li>Ask what in your day has the same feeling. Not the same plot.</li><li>If it’s a bad one, change it by daylight. Pick a new ending, any ending, and go through it in your head for a few minutes a day. For adults with nightmares that won’t stop, it’s what sleep doctors recommend. <a href="/learn/nightmares">Here’s how it goes.</a></li></ol><p>It doesn’t work for everyone, and in studies that compared it with other help the advantage got smaller. It’s still the best-tested thing you can start on your own.</p>`],
      ['When to get help', `<p>If the dream replays something that really happened to you, comes every week, or makes you afraid of going to bed, talk to a doctor or a trauma therapist. You don’t have to wait until it has been thirty years.</p>`],
    ],
    talk: { h: 'What’s your rerun?', p: 'The one that keeps coming back, in three sentences. And since when.', button: 'Send my rerun', hint: 'It’s my wedding and I can’t find the other shoe. Since 2009.' },
    faq: [
      ['Is it bad to have the same dream over and over?', 'It’s common. Nearly two in three people say they have recurring dreams. It’s worth attention if it’s a nightmare, comes every week or replays something that happened to you.'],
      ['What is the most common recurring dream?', 'Being chased, falling, being unprepared for an exam and arriving late are among the usual ones.'],
      ['How do I stop a recurring nightmare?', 'Think up a new version while you’re awake and go through it in your head for a few minutes a day. It’s called imagery rehearsal. If the nightmares are frequent or come from something that happened, do it with a professional.'],
    ],
    more: [
      ['What science says about recurring dreams, by Picard-Deland and Nielsen, Neuroscience News', 'https://neurosciencenews.com/being-chased-losing-your-teeth-or-falling-down-what-science-says-about-recurring-dreams/'], ['People share their strange recurring dreams from Reddit, Upworthy, 2022', 'https://www.upworthy.com/13-recurring-dreams-bizarre'],
      ['Zadra et al., on threats in recurrent dreams, 2006', 'https://pubmed.ncbi.nlm.nih.gov/16720254/'], ['A comparison of childhood and recent recurrent dreams, 1992', 'https://doi.org/10.2190/wpdm-99ay-tl2u-jqng'],
      ['Weinstein et al., on psychological needs and recurring dreams, 2018', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5775982/'], ['Rozen and Soffer-Dudek, Dreams of Teeth Falling Out, 2018', 'https://pubmed.ncbi.nlm.nih.gov/30319507/'],
      ['Gauchat et al., on recurrent dreams and wellbeing, 2009', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4072653/'], AASM, ['Casement and Swanson, on how well imagery rehearsal works, 2012', 'https://pubmed.ncbi.nlm.nih.gov/22819998/'],
    ],
    read: ['how-to-analyze-dreams', 'most-boring-dreams', 'dreaming-about-your-ex'],
    words: 'recurring recurrent repeating same dream again every night exam toilet bathroom chased late stairs powtarzające się sny ten sam sen',
    end: ['Tell the one that keeps coming back.', 'Say it out loud and three schools read it. Keep it, and you’ll see when it returns. It’s free.'],
  },
  {
    slug: 'schools-of-dream-interpretation', school: 'artemidorus',
    title: 'Eight schools of dream reading, compared',
    seo: 'Schools of dream interpretation: eight, compared',
    desc: 'Ancient Greek, Islamic, Freud, Jung, Gestalt, counting, sleep lab and dream group: the question each one asks, what it’s good for and where it goes wrong.',
    line: 'Same dream, eight questions. Which one is yours?',
    at: '50%', alt: 'A dark corridor with doors on both sides, each a little open with light behind it',
    answer: 'There are eight main ways people read dreams. The old ones ask what the dream says about the world. Freud, Jung and Gestalt ask what it says about you. The sleep lab and the counters ask how it was made and what repeats. None has been proved right, so pick the question that helps.',
    body: [
      ['One dream, twenty-four readers', `<p>The Talmud tells of a rabbi who had a dream and took it to twenty-four dream readers in Jerusalem. He got twenty-four different answers. And all of them, he said, came true.</p><p>You can take that as a story about magic, or as the most honest thing anybody has said about reading dreams. What you hear depends on whom you ask. So it’s worth knowing who’s asking.</p>`],
      ['The eight, side by side', `<div class="wide"><table><thead><tr><th scope="col">School</th><th scope="col">What it asks</th><th scope="col">Good when</th><th scope="col">Watch out for</th></tr></thead><tbody>
<tr><th scope="row"><a href="/academy/artemidorus">Ancient Greek</a></th><td>Who is dreaming?</td><td>Your life is changing</td><td>Fortune telling</td></tr>
<tr><th scope="row"><a href="/academy/islamic-tradition">Islamic tradition</a></th><td>Where did it come from?</td><td>You want calm after a bad dream</td><td>Old dream books with borrowed names</td></tr>
<tr><th scope="row"><a href="/academy/freud">Freud</a></th><td>What does it remind you of?</td><td>You have only a scrap</td><td>Finding the same wish everywhere</td></tr>
<tr><th scope="row"><a href="/academy/jung">Jung</a></th><td>What is missing from your day?</td><td>One picture won’t leave you</td><td>Big words for small dreams</td></tr>
<tr><th scope="row"><a href="/academy/counting">Counting</a></th><td>What keeps coming back?</td><td>You have a month of dreams</td><td>It says little about one night</td></tr>
<tr><th scope="row"><a href="/academy/gestalt">Gestalt</a></th><td>What if every part is you?</td><td>There’s one odd object</td><td>Feeling silly. Do it anyway</td></tr>
<tr><th scope="row"><a href="/academy/sleep-lab">Sleep lab</a></th><td>What was your brain doing?</td><td>You were ill, hot or hung over</td><td>It explains how, not what for</td></tr>
<tr><th scope="row"><a href="/academy/dream-group">Dream group</a></th><td>What if it were my dream?</td><td>You have people you trust</td><td>Advice. It isn’t allowed</td></tr>
</tbody></table></div>`],
      ['The old schools: what is the world telling you?', `<p>The oldest dream book we can still read is Egyptian, from the 13th century BC. Each line is a dream, a verdict and a meaning. Looking out of a window is good. Your bed on fire is bad. The word “bad” is in red.</p><p>The Greeks were subtler. Artemidorus wanted to know your job, your health and your habits before he said anything. The Islamic tradition starts with sorting: good news, a scare, or yesterday’s thoughts. In China the best-known dream book carries the name of the Duke of Zhou, because Confucius once complained that he no longer dreamt of him.</p>`],
      ['The couch: what are you telling yourself?', `<p>Freud took the dream apart and asked what each piece reminded you of, looking for a wish. Jung kept the picture whole and asked what it adds to a life that leans too far one way. Fritz Perls, who started Gestalt therapy, let you be the lamp, the dog and the staircase in turn, and talk.</p><p>He wasn’t the first to think a dream speaks for the dreamer. In the 1640s a French missionary wrote down what the Huron-Wendat people in North America believed: that the soul has wishes we don’t know about, that dreams are its language, and that it’s unwise to ignore them. That was about 250 years before Freud.</p>`],
      ['The lab: what is it made of?', `<p>Calvin Hall counted. When he died he had over 50,000 dreams on file, and what he found in them was mostly ordinary life. The sleep lab looks at the brain that makes the dream. In 1977 two psychiatrists in Boston suggested that signals from the brainstem come first and the story is built around them.</p><p>These two won’t tell you what your dream wants. They’re very good at stopping you from believing nonsense about it.</p>`],
      ['Which one is right?', `<p>Nobody has shown that one school reads dreams better than the others. Followers of Freud and Jung still don’t agree on what the symbols mean, after more than a hundred years. What has some support is the work itself: in a review of eight studies with 514 people, talking through a dream with a therapist in a set way made sessions go deeper.</p><p>So use them like glasses. Try a pair on, see what gets sharp, take it off again. The course of your life shouldn’t hang on any of them.</p>`],
      ['Try three on one dream', `<p>Take last night’s. Ask what the oddest thing in it reminds you of. That’s Freud. Ask what it has that your days don’t. That’s Jung. Then be that thing for a minute and let it finish the sentence “I am here because”. That’s Gestalt. If two of them bring you to the same place, stay there a bit.</p>`],
    ],
    faq: [
      ['What are the main schools of dream interpretation?', 'Ancient Greek, Islamic, Freudian, Jungian, Gestalt, content counting, sleep science and the dream group. There are more, among them Chinese, Tibetan and Native American traditions.'],
      ['What is the difference between Freud and Jung on dreams?', 'Freud looked behind the dream for a hidden wish and used free association to find it. Jung stayed with the picture and asked what it adds to a one-sided waking life.'],
      ['Which school should I start with?', 'With only a scrap, start with Freud’s question. With a dream that keeps returning, count. With one odd object, try Gestalt.'],
    ],
    more: [
      TALMUD, ['The Dream Book, British Museum on Google Arts and Culture', 'https://artsandculture.google.com/asset/the-dream-book/MwFiHsBS2T_Qug'], ['Oneirocritica, Wikipedia', 'https://en.wikipedia.org/wiki/Oneirocritica'], ['Duke of Zhou, Wikipedia', 'https://en.wikipedia.org/wiki/Duke_of_Zhou'],
      ['On dreams among the Huron-Wendat and the Haudenosaunee, Anthropologica', 'https://cas-sca.journals.uvic.ca/index.php/anthropologica/article/download/1615/1390/2605'], ['Calvin S. Hall, Wikipedia', 'https://en.wikipedia.org/wiki/Calvin_S._Hall'],
      ['Hobson and McCarley, The brain as a dream state generator, 1977', 'https://pubmed.ncbi.nlm.nih.gov/21570/'], SYMBOLS, ['Spangler and Sim, a review of working with dreams in therapy, 2023', 'https://pubmed.ncbi.nlm.nih.gov/37104805/'],
    ],
    read: ['psychoanalysis-and-dreams', 'how-to-analyze-dreams', 'dream-dictionaries'],
    words: 'schools theories freud jung gestalt artemidorus islam ibn sirin method types different szkoły interpretacji snów',
    end: ['Which three would you pick?', 'Say one dream out loud, choose your three schools and hear what each one asks. It’s free.'],
  },
  {
    slug: 'psychoanalysis-and-dreams', school: 'freud',
    title: 'Psychoanalysis and dreams: what happens on the couch',
    seo: 'Psychoanalysis and dreams: how analysts work with them',
    desc: 'What Freud did with a dream, what Jung changed, what analysts do today, and whether any of it holds up. Plus how to try the first step at home.',
    line: 'Freud’s dream book took eight years to sell 600 copies.',
    at: '46%', alt: 'An old analyst’s couch with a rug and a dented pillow, an empty chair behind it',
    answer: 'In psychoanalysis you tell a dream and then say whatever comes to mind about each piece of it. The analyst listens for what repeats and what you skip. Freud was looking for a hidden wish. Most analysts today care more about what the dream says about you, now, in this room.',
    body: [
      ['It started with a patient called Irma', `<p>One night in July 1895 Sigmund Freud dreamt about a patient. In the dream she was still ill, and one after another it turned out that everybody except Freud was to blame. He wrote it down and took it to pieces, and decided that the dream had given him exactly what he wanted: it wasn’t his fault.</p><p>His own doctor later pointed at something Freud hadn’t said. Another patient of his had nearly died earlier that year, after an operation he had arranged. Even the man who invented the method skipped a bit.</p><p>The book came out in November 1899. The first printing was 600 copies, and it took eight years to sell them.</p>`],
      ['What Freud actually did', `<p>He didn’t look symbols up. He cut the dream into pieces, a staircase, a hat, a word, and asked what came to mind about each. The story you remember was only the front, he thought. Behind it were thoughts you would rather not have, dressed up so that you could stay asleep.</p><p>You can still use the first half of that without believing the second. It’s the best way we know to get from a hat to your uncle.</p>`],
      ['And then they all disagreed', `<p><a href="/academy/jung">Jung</a> thought the dream wasn’t hiding anything. It showed what was missing from a one-sided life. Alfred Adler thought dreams look ahead and help you get ready. In France, Jacques Lacan listened to the exact words, because a pun in a dream might be the whole point. And Wilfred Bion, in England, turned it round: the hard part isn’t reading dreams, it’s being able to dream your day at all.</p><p>If you want them side by side, there’s <a href="/blog/schools-of-dream-interpretation">a comparison of eight schools</a>.</p>`],
      ['What a session with a dream is like', `<p>There’s no official script. Typically it goes something like this.</p><ol><li>You tell the dream the way you remember it, holes and all.</li><li>You say what each part brings to mind, and how it felt.</li><li>The two of you look for links: this week, long ago, and the person sitting behind you.</li><li>The analyst offers an idea. You’re allowed to say no. A quick, angry no is also interesting.</li></ol><p>In a survey of 79 therapists in Germany, analysts worked with a dream in 44 of 100 sessions, and other therapists in 15. Nobody is made to bring one.</p>`],
      ['Does it hold up?', `<p>The idea that every dream is a disguised wish has not done well. The dream researcher William Domhoff points out that small children, who should have the plainest wishes of all, tell short, quiet dreams with no wish in them, and that most adult dreams are easy enough to understand without a code.</p><p>There’s one twist. The brain scientist Mark Solms asked 361 patients about their dreams and found that you can lose dreaming and still have REM sleep. What seems to matter is a part of the brain that has to do with wanting things. He thinks that gives Freud a point. Domhoff doesn’t.</p><p>The therapy is a different question from the theory. A large review in 2023 found that this kind of therapy helps with depression and several other problems, about as much as other good treatments do. That’s about the whole therapy, dreams or no dreams.</p>`],
      ['Try the first step tonight', `<p>Choose one piece of a dream. Not the most important, the oddest. Say it out loud, then say the first thing it reminds you of, then what that reminds you of. Keep going for a minute without tidying up. Notice where you laugh, and notice what you almost didn’t say. That’s usually the piece worth having.</p><p>If you end up somewhere that hurts, that’s a good reason to do the rest with a person who’s trained for it.</p>`],
    ],
    faq: [
      ['What did Freud say about dreams?', 'That behind the dream you remember there is a hidden wish, and that you can find it by saying whatever comes to mind about each piece. Research has not supported the idea that every dream is a wish.'],
      ['Do psychoanalysts still use dreams?', 'Yes. In one German survey, analysts worked with dreams in 44 of 100 sessions. Many now treat a dream as a way of thinking, not only as a disguise.'],
      ['Can I psychoanalyse my own dream?', 'You can do the first step: say what each piece reminds you of, without tidying. What you can’t do alone is notice what you’re skipping.'],
    ],
    more: [
      ['Irma’s injection, Wikipedia', 'https://en.wikipedia.org/wiki/Irma%27s_injection'], ['The Interpretation of Dreams, Wikipedia', 'https://en.wikipedia.org/wiki/The_Interpretation_of_Dreams'], ['Freud, The Interpretation of Dreams, chapter 2, York University', 'https://psychclassics.yorku.ca/Freud/Dreams/dreams2.htm'],
      ['Jacques Lacan, Wikipedia', 'https://en.wikipedia.org/wiki/Jacques_Lacan'], ['Wilfred Bion, Wikipedia', 'https://en.wikipedia.org/wiki/Wilfred_Bion'], ['Schredl et al., the use of dreams in psychotherapy, 2000', 'https://accurateclinic.com/wp-content/uploads/2025/03/The-use-of-dreams-in-psychotherapy-a-survey-of-psychotherapists-in-private-practice-2000.pdf'],
      ['Domhoff, on Freud and the brain, 2004', 'https://dreams.ucsc.edu/Library/domhoff_2004c.html'], ['Domhoff, a review of Solms’s patients, 2001', 'https://dreams.ucsc.edu/Library/domhoff_2001a.html'], ['Solms, Dreaming and REM sleep are controlled by different brain mechanisms, 2000', 'https://pubmed.ncbi.nlm.nih.gov/11515144/'],
      ['Leichsenring et al., a review of psychodynamic therapy, World Psychiatry, 2023', 'https://pubmed.ncbi.nlm.nih.gov/37159376/'], ['Caviglia, Working on dreams, from neuroscience to psychotherapy, 2021', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8451212/'],
    ],
    read: ['schools-of-dream-interpretation', 'dream-analyst-or-app', 'best-books-about-dreams'],
    words: 'psychoanalysis psychoanalyst freud jung lacan adler unconscious therapy couch free association psychoanaliza',
    end: ['Lie down first.', 'Say one dream out loud. Freud asks what it reminds you of, and two more schools ask something else. It’s free.'],
  },
  {
    slug: 'dream-dictionaries', school: 'artemidorus',
    title: 'Do dream dictionaries work? Ask the snake.',
    seo: 'Do dream dictionaries work? The truth about symbols',
    desc: 'A snake means a king, a daughter, a treasure or a sin, depending on which book you open. Where dream dictionaries come from and how to use one well.',
    line: 'The same snake means a king, a daughter and a sin.',
    at: '50%', alt: 'An old open book with blank pages and a small green snake lying in the fold',
    answer: 'As a list of fixed meanings, no. Nobody has found evidence that a symbol means the same thing for everybody, and the books contradict each other. As a way to get started, yes: look the thing up, notice what you disagree with, and you’re already reading your own dream.',
    body: [
      ['Look up “snake”', `<p>In the old Chinese Book of Poetry, dreaming of a snake announces a daughter. In the Greek book of Artemidorus it can be a king, or time, or money, or an illness, depending on what the snake does. An early Muslim writer from Persia says a small snake is treasure and a big one is war. In one Mexican town it meant you were in a state of sin. For the Paviotso in Nevada, a rattlesnake could teach a healer her songs.</p><p>So what does it mean? It means you should ask what a snake is to you. If you keep one called Kevin, that changes things.</p>`],
      ['Seven women, one dream', `<p>The best argument against dream dictionaries is in the most famous one. Artemidorus, in the second century, writes about seven pregnant women who all dreamt of giving birth to a snake. Their sons grew up to be, among other things, a speaker, a prophet, a thief and a slave. Same dream, seven lives.</p><p>That’s why his first question was always who’s dreaming. You can see <a href="/academy/artemidorus">how he worked</a> in the Academy. Most of the books that came after him kept the snakes and dropped the question.</p>`],
      ['The oldest one has the bad dreams in red', `<p>There really was an Egyptian dream book. The papyrus is in the British Museum, it’s from the 13th century BC, and it works like the books in the shop: a dream, good or bad, what it means. If you look out of a window, good. If your bed is on fire, bad. Bad is written in red.</p><p>In Poland many homes have a “sennik egipski”, an Egyptian dream book. We found nothing that connects the modern ones to the papyrus except the name.</p>`],
      ['Your dream as a lottery ticket', `<p>For a long time, a lot of people didn’t want to know what a dream meant. They wanted to know what to play. In Naples there’s a list called the smorfia that turns dreams into numbers from 1 to 90. A dead man is 47. A dead man who talks is 48. Fear is 90.</p><p>American dream books did the same for an illegal lottery in the 19th century. One of them, sold in Baltimore in 1887, left out the meanings completely and printed only lucky numbers. They were different depending on which city you lived in. You have to respect the honesty.</p>`],
      ['Is there any truth in it?', `<p>We looked for a study showing that dream symbols have fixed meanings and didn’t find one. Domhoff, who has spent his life with dream research, writes that the followers of Freud and Jung still can’t agree on what the symbols stand for. The therapist and researcher Clara Hill says it more simply: dreams are too personal for a dictionary.</p><p>What people do share is situations. Being chased, falling, being late. Those come up everywhere, and it’s useful to know <a href="/learn/common-dreams">how common yours is</a>. That’s a different thing from a code.</p>`],
      ['How to use a dream dictionary well', `<ol><li>First say what the thing is to you. One sentence, before you open the book.</li><li>Then look it up. In two books, if you can. They’ll disagree, and that’s the useful part.</li><li>Watch your own face. If you think “no, not at all”, ask what it is then. If something stings, stay there.</li><li>Throw out anything that frightens you with the future. A book can’t know that.</li></ol>`],
    ],
    faq: [
      ['Do dream symbols have universal meanings?', 'There is no evidence for it. The same snake stands for a king, a daughter, treasure or sin in different traditions. What people share is situations, such as being chased or falling.'],
      ['What is the oldest dream book?', 'One of the oldest we can read is an Egyptian papyrus from the 13th century BC, now in the British Museum. It lists dreams as good or bad, with a meaning for each.'],
      ['What is a sennik?', 'It’s the Polish word for a dream dictionary: a list of things people dream about and what they are supposed to mean.'],
    ],
    more: [
      ['Bulkeley, Spiritual Dreaming, chapter 2, on snakes', 'https://www.bulkeley.org/wp-content/uploads/2009/11/chapter2_snakes.pdf'], ['The Chinese Classics, translated by James Legge, Project Gutenberg', 'https://gutenberg.org/cache/epub/9394/pg9394.txt'], AWL,
      ['The Dream Book, British Museum on Google Arts and Culture', 'https://artsandculture.google.com/asset/the-dream-book/MwFiHsBS2T_Qug'], ['Smorfia, Wikipedia', 'https://en.wikipedia.org/wiki/Smorfia'], ['On lottery dream books, Cabinet Magazine', 'https://cabinetmagazine.org/issues/67/vandegrift.php'],
      SYMBOLS, ['Clara Hill on dream work, Society for the Advancement of Psychotherapy, 2022', 'https://www.societyforpsychotherapy.org/2022-presidents-column-571/'],
      ['Kevin is made up.'],
    ],
    read: ['how-to-analyze-dreams', 'schools-of-dream-interpretation', 'dreams-as-an-oracle'],
    words: 'dictionary symbols symbol meaning snake sennik egipski znaczenie snów wąż book lookup universal',
    end: ['Now ask your own snake.', 'Say the dream out loud. You won’t get a definition. You’ll get three good questions. It’s free.'],
  },
]
