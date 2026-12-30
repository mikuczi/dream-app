// Writes the Learn hub, the lessons, the blog, the Academy, the free reading and the course page into dist/ as plain HTML.
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { LESSONS, ACADEMY, COURSE, SAMPLE } from './content.mjs'
import { ARTICLES, TOPICS } from './articles/index.mjs'
import { SYMBOLS, STEPS } from './symbols.mjs'
import { PRIVACY, TERMS, SUPPORT, UPDATED } from './legal.mjs'

const HOME = 'https://speakwithdreams.com', DAY = '2026-12-23', OUT = 'dist'
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
const pic = f => `/site/media/learn/${f}`
const shot = (slug, small) => `/site/media/blog/${slug}${small ? '-s' : ''}.jpg`
const plainText = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
const inWords = n => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] ?? String(n)

/* The schools are shared with the app: one file, bundled for the browser and read here */
const bundle = (await build({ entryPoints: ['src/data/schools.ts'], bundle: true, format: 'esm', target: 'es2019', minify: true, write: false })).outputFiles[0].text
writeFileSync(`${OUT}/site/schools.js`, bundle)
const { SCHOOLS, PICTURES } = await import('data:text/javascript;base64,' + Buffer.from(bundle).toString('base64'))

/* The landing page keeps its own copy of the menu markup, between these two marks, so there is one source */
const mark = /<!--menu-->[\s\S]*?<!--\/menu-->/
const MENU = `<!--menu--><details class="learn"><summary>Learn</summary><nav aria-label="Learn">
    <div>${LESSONS.map(l => `<a href="/learn/${l.slug}">${l.nav}</a>`).join('')}</div>
    <div><a href="/dreams">Dream symbols <small>What 20 common dreams mean</small></a><a href="/academy">The Academy <small>Eight schools of dream reading</small></a><a href="/reading">Free reading <small>Three schools read one dream</small></a><a href="/blog">The blog <small>${ARTICLES.length} questions about dreams</small></a><a href="/course">The course <small>Not open yet</small></a><a href="/learn">Search everything</a></div>
  </nav></details><!--/menu-->`
const FOOT = `<footer class="site-foot"><a href="/">Speak with Dreams</a><nav aria-label="Pages"><a href="/learn">Learn</a><a href="/dreams">Dream symbols</a><a href="/blog">Blog</a><a href="/academy">Academy</a><a href="/reading">Free reading</a><a href="/course">Course</a><a href="/app">Open the app</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/support">Help</a></nav></footer>`
const LOGO = `<a class="logo" href="/" aria-label="Speak with Dreams, home"><svg viewBox="0 0 20 40" fill="currentColor" aria-hidden="true"><path d="M5 0h10v25H5z"/><path d="M5 27h10v2H5zM6 31h8v1.6H6zM7.2 34.6h5.6v1.2H7.2zM8.4 38h3.2v1H8.4z" opacity=".7"/></svg><span>Speak with Dreams</span></a>`

const pages = []
function page({ path, title, desc, image = '/site/media/share.jpg', type = 'website', data = [], body, end, scripts = '' }) {
  const url = HOME + path
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="Speak with Dreams">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${HOME}${image}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#07090c">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect width='40' height='40' rx='9' fill='%2307090c'/%3E%3Cpath d='M16 7h8v19h-8zM16 28h8v1.5h-8zM17 31.5h6v1.2h-6z' fill='%23f1e3cc'/%3E%3C/svg%3E">
<link rel="preload" href="/site/media/albert-sans-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site/site.css">
<link rel="stylesheet" href="/site/learn.css">
${data.map(d => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...d }).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body class="solid read">
<header class="top">
  ${LOGO}
  ${MENU}
  <a class="get" href="/app">Open the app</a>
</header>
<main>
${body}
</main>
<div class="day close">
${end}
${FOOT}
</div>
<div class="grain" aria-hidden="true"></div>
<script src="/site/learn.js" defer></script><script src="/site/track.js" defer></script>${scripts}
</body>
</html>
`
  mkdirSync(OUT + path, { recursive: true })
  writeFileSync(`${OUT}${path}/index.html`, html)
  pages.push(path)
}

const crumbs = (...steps) => ({ '@type': 'BreadcrumbList', itemListElement: steps.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: HOME + path })) })
const article = (title, desc, path, image, type = 'Article') => ({ '@type': type, headline: title, description: desc, image: HOME + image, datePublished: DAY, dateModified: DAY, mainEntityOfPage: HOME + path, author: { '@type': 'Organization', name: 'Speak with Dreams', url: HOME }, publisher: { '@type': 'Organization', name: 'Speak with Dreams', url: HOME } })
const part = (h, html, id) => `<section class="part"${id ? ` id="${id}"` : ''}><h2>${h}</h2><div>${html}</div></section>`
const more = list => part('Where this comes from', `<ul class="from">${list.map(([t, u]) => `<li>${u ? `<a href="${esc(u)}" rel="noopener">${t}</a>` : t}</li>`).join('')}</ul>`)
const door = (f, at, alt) => `<div class="door"><img src="${pic(f)}" alt="${esc(alt)}" style="object-position:${at} 50%" fetchpriority="high"></div>`
const last = (h, p, go = '/reading', label = 'Read my dream') => `<section class="end"><h2>${h}</h2><p>${p}</p><a class="get" href="${go}">${label}</a></section>`
const beside = (a, b) => `<nav class="beside" aria-label="More">${[a, b].map((x, i) => `<a href="${x[1]}"><span>${i ? 'Next' : 'Before'}</span>${x[0]}</a>`).join('')}</nav>`

const answers = faq => faq ? [{ '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] : []
const short = faq => faq ? part('Short answers', `<dl>${faq.map(([q, a]) => `<div><dt>${q}</dt><dd>${a}</dd></div>`).join('')}</dl>`) : ''

/* One box for searching and for telling a dream (site/search.js) */
const finder = hints => `<form class="finder" role="search" action="/learn"><label for="q">Search, or type a whole dream</label><input id="q" name="q" type="search" maxlength="600" autocomplete="off" enterkeyhint="search" placeholder="Falling, wine, Freud"><p class="hints">People ask about ${hints.map(h => `<button type="button">${h}</button>`).join(' ')}</p></form>
<section class="found" aria-label="What we found" hidden></section>`
const SEARCH = '\n<script src="/site/search.js" type="module"></script>', SEND = '\n<script src="/site/send.js" defer></script>'

/* A small note to us (site/send.js) */
const note = ({ kind, h, p, label, hint, button, thanks, share }) => `<section class="part send-in"${kind === 'topic' ? ' id="ask-for"' : ''}><h2>${h}</h2><div><p>${p}</p>
<form data-note="${kind}" data-thanks="${esc(thanks)}"><label for="note">${label}</label><textarea id="note" name="text" rows="3" maxlength="800" placeholder="${esc(hint)}" required></textarea>
<input class="sr" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">${share ? `<label class="tick"><input type="checkbox" name="share"> <span>${share}</span></label>` : ''}
<button class="get" type="submit">${button}</button><p role="status">Leave names out. We don’t ask who you are, so we can’t write back.</p></form>
${kind === 'weirder' ? '<div class="sent-in" hidden><h3>Sent in by other people</h3><ul></ul></div>' : ''}</div></section>`
const ASK_FOR = note({ kind: 'topic', h: 'Ask for a topic', p: 'Something you dream about and can’t find here? Tell us and it goes on the list of what to write next.', label: 'What should we write about?', hint: 'Why do I always miss the train?', button: 'Send request', thanks: 'It’s on the list. If we write it, you’ll find it on the blog.' })

/* ── Lessons ── */
LESSONS.forEach((l, i) => {
  const path = `/learn/${l.slug}`, prev = LESSONS[(i + LESSONS.length - 1) % LESSONS.length], next = LESSONS[(i + 1) % LESSONS.length]
  page({
    path, title: l.seo, desc: l.desc, image: pic(l.pic), type: 'article',
    data: [article(l.title, l.desc, path, pic(l.pic)), crumbs(['Learn', '/learn'], [l.nav, path]),
      ...answers(l.faq)],
    body: `<article>
<header class="hero"><div><p class="back"><a href="/learn">Learn</a></p><h1>${l.title}</h1><p class="answer">${l.answer}</p></div>${door(l.pic, l.at, l.alt)}</header>
${l.body.map(([h, html, id]) => part(h, html, id)).join('\n')}
${short(l.faq)}
${more(l.more)}
</article>
${beside([prev.title, `/learn/${prev.slug}`], [next.title, `/learn/${next.slug}`])}`,
    end: last('Try it on last night.', 'Say one dream out loud and get three readings straight away. It’s free.'),
  })
})

/* ── The blog ── */
const card = (a, big) => `<li${big ? ' class="big"' : ''}><a href="/blog/${a.slug}"><span class="door"><img src="${shot(a.slug, !big)}" alt="" width="${big ? 1280 : 720}" height="${big ? 720 : 405}" style="object-position:${a.at ?? '50%'} 50%"${big ? ' fetchpriority="high"' : ' loading="lazy"'}></span><h3>${a.title}</h3><p>${a.line}</p></a></li>`
const bySlug = slug => { const a = ARTICLES.find(x => x.slug === slug); if (!a) throw new Error(`No article called ${slug}`); return a }
/* Links to articles not written yet are skipped; the gap is filled from the same topic so there are always three */
const written = slug => ARTICLES.some(x => x.slug === slug)
const readNext = a => { const r = a.read.filter(written).map(bySlug); for (const x of ARTICLES) { if (r.length >= 3) break; if (x !== a && !r.includes(x) && x.topic === a.topic) r.push(x) } for (const x of ARTICLES) { if (r.length >= 3) break; if (x !== a && !r.includes(x)) r.push(x) } return r }
const spoken = a => a.body.map(([h, html]) => `${h} ${plainText(html)}`).join(' ')
const minutes = a => Math.max(2, Math.round(`${a.answer} ${spoken(a)}`.split(/\s+/).length / 220))

ARTICLES.forEach(a => {
  const path = `/blog/${a.slug}`, topic = TOPICS.find(t => t.id === a.topic), read = readNext(a)
  page({
    path, title: a.seo, desc: a.desc, image: shot(a.slug), type: 'article',
    data: [article(a.title, a.desc, path, shot(a.slug), 'BlogPosting'), crumbs(['Blog', '/blog'], [a.title, path]), ...answers(a.faq),
      ...(a.list ? [{ '@type': 'ItemList', name: a.title, itemListElement: a.list.map((name, i) => ({ '@type': 'ListItem', position: i + 1, name })) }] : [])],
    body: `<article class="post">
<header class="post-top"><p class="back"><a href="/blog#${topic.id}">${topic.name}</a></p><h1>${a.title}</h1><p class="answer">${a.answer}</p><p class="when">${minutes(a)} minute read. Checked 23 December 2026.</p></header>
<figure><div class="door"><img src="${shot(a.slug)}" alt="${esc(a.alt)}" width="1280" height="720" fetchpriority="high"></div><figcaption>Picture made with AI.</figcaption></figure>
${a.body.map(([h, html, id]) => part(h, html, id)).join('\n')}
${short(a.faq)}
${a.talk ? note({ kind: 'weirder', label: 'Your dream', hint: 'I was late for work and the bus was a horse.', button: 'Send my dream', thanks: 'Got it. If we show it, it will be right here, without a name.', share: 'You may show it on this page, without a name.', ...a.talk }) : ''}
${more(a.more)}
</article>
<section class="next-up"><h2>Read next</h2><ul class="cards">${read.map(x => card(x)).join('')}</ul></section>`,
    end: last(a.end?.[0] ?? 'Now yours.', a.end?.[1] ?? 'Say one dream out loud and three schools read it straight away. It’s free.', a.go ?? `/reading?school=${a.school}`, a.button ?? 'Read my dream'),
    scripts: a.talk ? SEND : '',
  })
})

const LEAD = bySlug('top-5-weirdest-dreams')
page({
  path: '/blog', title: `Dream blog: ${ARTICLES.length} questions about dreams | Speak with Dreams`, image: shot(LEAD.slug),
  desc: 'What dreams mean, why they make no sense, what wine does to them, the best books and apps, and the weirdest dreams people have told. Every fact has a source.',
  data: [crumbs(['Blog', '/blog']), { '@type': 'Blog', name: 'Speak with Dreams blog', url: `${HOME}/blog` }, { '@type': 'ItemList', itemListElement: ARTICLES.map((a, i) => ({ '@type': 'ListItem', position: i + 1, name: a.title, url: `${HOME}/blog/${a.slug}` })) }],
  body: `<header class="open-hub"><h1>Ask it before breakfast.</h1><p>${ARTICLES.length} questions people have about dreams, answered in the first few lines. The facts have their sources at the bottom.</p></header>
${finder(['recurring dreams', 'alcohol', 'my ex', 'prophetic dreams', 'cheese'])}
<nav class="topics" aria-label="Topics">${TOPICS.map(t => `<a href="#${t.id}">${t.name}</a>`).join('')}</nav>
<ul class="cards lead">${card(LEAD, true)}</ul>
${TOPICS.map(t => `<section class="topic" id="${t.id}"><h2>${t.name}</h2><p>${t.line}</p><ul class="cards">${ARTICLES.filter(a => a.topic === t.id && a !== LEAD).map(a => card(a)).join('')}</ul></section>`).join('\n')}
${ASK_FOR}`,
  end: last('Or start with yours.', 'Say one dream out loud, pick who reads it, and get three readings straight away. It’s free.'),
  scripts: SEARCH + SEND,
})

/* ── Learn hub ── */
page({
  path: '/learn', title: 'Learn to read your dreams | Speak with Dreams', image: pic('garden-lamp.jpg'),
  desc: 'Search everything about dreams in one place: why we dream, common dreams, nightmares, eight schools of dream reading, or type a dream and have it read.',
  data: [crumbs(['Learn', '/learn']), { '@type': 'ItemList', itemListElement: LESSONS.map((l, i) => ({ '@type': 'ListItem', position: i + 1, name: l.title, url: `${HOME}/learn/${l.slug}` })) }],
  body: `<header class="open-hub"><h1>Learn to read your dreams.</h1><p>Look something up, or tell us last night’s dream and pick who reads it.</p></header>
${finder(['teeth falling out', 'being chased', 'nightmares', 'alcohol', 'do animals dream'])}
<section class="start"><h2>Start with these five</h2></section>
<ul class="lessons">${LESSONS.map(l => `<li><a href="/learn/${l.slug}"><span class="door"><img src="${pic(l.pic)}" alt="" style="object-position:${l.at} 50%"></span><h2>${l.nav}</h2><p>${l.line}</p></a></li>`).join('')}</ul>
<section class="next-up"><h2>From the blog</h2><ul class="cards">${['top-5-weirdest-dreams', 'recurring-dreams', 'alcohol-and-dreams', 'dreams-as-an-oracle', 'partner-cheated-in-my-dream', 'dream-analyst-or-app'].filter(written).map(s => card(bySlug(s))).join('')}</ul><a class="under" href="/blog">All ${ARTICLES.length} articles</a></section>
<section class="to-course"><h2>Dream symbols</h2><div><p>Falling, teeth, water, snakes, an ex. The 20 things people dream about most, each with the question to ask it.</p><a class="under" href="/dreams">All 20 symbols</a></div></section>
<section class="to-academy"><h2>The Academy</h2><p>The Greeks asked who was dreaming. Freud asked what it reminds you of. Jung asked what your day leaves out. Eight schools, one page each, and how to use them yourself.</p><a class="get" href="/academy">Open the Academy</a>
<a class="eight still" href="/academy" aria-hidden="true" tabindex="-1"><img src="${pic('dream-wide.jpg')}" alt="" loading="lazy">${SCHOOLS.map(() => '<i></i>').join('')}</a></section>
<section class="to-course"><h2>The course</h2><div><p>Eight parts, from catching a dream to changing one, with your own nights as the material. It isn’t open yet.</p><a class="under" href="/course">See what’s in it</a></div></section>
${ASK_FOR}`,
  end: last('Or start with yours.', 'Say one dream out loud, pick who reads it, and get three readings straight away. It’s free.'),
  scripts: SEARCH + SEND,
})

/* ── Academy ── */
page({
  path: '/academy', title: 'Dream Academy: eight schools of dream reading', image: pic('dream-wide.jpg'),
  desc: 'One dream read eight ways: ancient Greek, Islamic, Freud, Jung, Gestalt, sleep science and more. Learn the question each school asks.',
  data: [crumbs(['Learn', '/learn'], ['Academy', '/academy']), { '@type': 'ItemList', itemListElement: SCHOOLS.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: ACADEMY[s.id].title, url: `${HOME}/academy/${s.id}` })) }],
  body: `<header class="open-hub"><p class="back"><a href="/learn">Learn</a></p><h1>One dream, eight doors.</h1><p>People have read dreams for thousands of years and never agreed how. Here is one dream, read by eight schools. None of them has the last word.</p></header>
<section class="schools"><blockquote>${SAMPLE}</blockquote>
<div class="eight" role="tablist" aria-label="Eight schools"><img src="${pic('dream-wide.jpg')}" alt="">${SCHOOLS.map((s, i) => `<button role="tab" id="d-${s.id}" aria-controls="s-${s.id}" aria-selected="${!i}" tabindex="${i ? -1 : 0}"><span>${s.short}</span></button>`).join('')}</div>
<div class="panels">${SCHOOLS.map(s => `<section class="school" role="tabpanel" id="s-${s.id}" aria-labelledby="d-${s.id}"><div><p class="when">${s.name}, ${s.when}</p><h2>${s.question}</h2></div><div><p>${ACADEMY[s.id].sample}</p><a class="under" href="/academy/${s.id}">${ACADEMY[s.id].title}</a></div></section>`).join('')}</div></section>
${part('Which door first?', `<dl>
<div><dt>You only remember a scrap</dt><dd><a href="/academy/freud">Freud</a>. One small piece is enough to start from.</dd></div>
<div><dt>It keeps coming back</dt><dd><a href="/academy/counting">The counters</a>. Look at a month of nights instead of one.</dd></div>
<div><dt>There was something odd in it</dt><dd><a href="/academy/gestalt">Gestalt</a>. Be the odd thing and let it talk.</dd></div>
<div><dt>You want to tell somebody</dt><dd><a href="/academy/dream-group">The dream group</a>. It keeps them from explaining you to yourself.</dd></div>
<div><dt>It scared you</dt><dd>None of these first. Start with <a href="/learn/nightmares">what helps with nightmares</a>.</dd></div>
</dl>`)}
<section class="to-course"><h2>All eight, with your own dreams</h2><div><p>We’re building a course that takes you through every door with the dreams in your journal. It isn’t open yet.</p><a class="under" href="/course">See what’s in it</a></div></section>`,
  end: last('Now yours.', 'Say one dream out loud and three of these schools read it straight away. It’s free.'),
})

SCHOOLS.forEach((s, i) => {
  const a = ACADEMY[s.id], path = `/academy/${s.id}`, prev = SCHOOLS[(i + 7) % 8], next = SCHOOLS[(i + 1) % 8]
  page({
    path, title: `${a.title} | Dream Academy`, desc: a.desc, image: pic(a.pic), type: 'article',
    data: [article(a.title, a.desc, path, pic(a.pic)), crumbs(['Learn', '/learn'], ['Academy', '/academy'], [s.name, path])],
    body: `<article>
<header class="hero"><div><p class="back"><a href="/academy">Academy</a></p><h1>${a.title}</h1><p class="answer">The question it asks: ${s.question[0].toLowerCase() + s.question.slice(1)}</p></div>${door(a.pic, a.at, a.alt)}</header>
${part('The idea', a.idea)}
${part('How to read a dream this way', `<ol>${a.steps.map(x => `<li>${x}</li>`).join('')}</ol>${a.app ? `<p>${a.app}</p>` : ''}`)}
${part('The same dream, read this way', `<blockquote>${SAMPLE}</blockquote><p class="ask">${a.sample}</p>`)}
${part('Be careful with', `<p>${a.care}</p>`)}
${more(a.more)}
</article>
${beside([prev.name, `/academy/${prev.id}`], [next.name, `/academy/${next.id}`])}`,
    end: last('Try it on yours.', 'Say one dream out loud. This school reads it here with two more, and all eight read it in your journal.', `/reading?school=${s.id}`),
  })
})

/* ── The free reading ── */
const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>'
page({
  path: '/reading', title: 'Free dream reading: one dream, eight ways', image: pic('dream-wide.jpg'),
  desc: 'Say one dream out loud, type it, or tap what was in it. Pick three of eight schools and they read it straight away. Free, and private to you.',
  data: [crumbs(['Free reading', '/reading'])],
  body: `<section class="ask-me" id="ask"><h1>Tell me one dream.</h1><p>Say it any way it comes. Three schools read it back, and you pick which.</p>
<div class="mic"><i></i><i></i><button id="talk" aria-describedby="say">${MIC}<svg class="end-it" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2"/></svg><span class="sr">Start talking</span></button></div>
<p id="say" role="status">Tap and talk. Tap again when you’re done.</p>
<p class="done" aria-hidden="true">Tap when you’re done</p>
<label class="speak">I’ll speak <select id="lang"><option value="en-US">English</option><option value="de-DE">German</option><option value="pl-PL">Polish</option></select></label>
<div class="was-in"><p id="was-in">Or tap what was in it</p><div class="picks" role="group" aria-labelledby="was-in">${PICTURES.map(p => `<button data-id="${p.id}" aria-pressed="false">${p.label}</button>`).join('')}</div></div>
<details class="type"><summary>Or type it</summary><textarea id="typed" rows="4" maxlength="4000" aria-label="Your dream" placeholder="I was in my old school, but it was under water."></textarea></details>
<div class="who"><p id="who">Who should read it? Pick three.</p><div class="picks" role="group" aria-labelledby="who">${SCHOOLS.map(s => `<button data-school="${s.id}" aria-pressed="false">${s.name}</button>`).join('')}</div></div>
<button class="get" id="open" hidden>Open the doors</button></section>
<section class="read-back" id="back" hidden tabindex="-1"><h1 id="ways">Three ways to read it.</h1><blockquote id="said"></blockquote>
<div class="picks noticed" role="group" aria-label="What was in it"></div>
<div class="readings">${SCHOOLS.map(s => { const id = s.id, a = ACADEMY[id]; return `<section data-school="${id}" hidden><div class="door"><img src="${pic(a.pic)}" alt="" style="object-position:${a.at} 50%"></div><div><p class="when">${s.name}</p><h2>${s.question}</h2><p class="text"></p><a class="under" href="/academy/${id}">How this school reads dreams</a></div></section>` }).join('')}</div>
<div class="rest"><div class="slats" aria-hidden="true">${'<i></i>'.repeat(5)}</div><h2 id="left">Five more doors.</h2><p><span id="names"></span>. Sign up with Google and all eight readings are waiting in your journal, next to the dream. It’s free, and only you can see it.</p><div class="go"><a class="get" id="keep" href="/app">Keep it and open the rest</a><button class="under" id="again">Tell another dream</button></div></div></section>`,
  end: `<section class="part"><h2>Before you tell it</h2><div><dl>
<div><dt>Who reads my dream?</dt><dd>No person does. The questions come from eight schools of dream reading and are matched to what was in your dream, here in your browser.</dd></div>
<div><dt>Where does it go?</dt><dd>Your browser’s speech service turns your voice into words. The words stay on this page until you choose to keep them in your journal.</dd></div>
<div><dt>Will it tell me what my dream means?</dt><dd>It gives you good questions. The meaning is yours to find. If a dream troubles you a lot, talk to somebody you trust or a doctor.</dd></div>
</dl></div></section>`,
  scripts: '\n<script src="/site/reading.js" type="module"></script>',
})

/* ── The course ── */
page({
  path: '/course', title: 'A course in reading your own dreams', image: pic('horses.jpg'),
  desc: 'Eight parts, from catching a dream to changing one, with your own nights as the material. Not open yet: get one email when it is.',
  data: [crumbs(['Learn', '/learn'], ['Course', '/course'])],
  body: `<header class="hero"><div><h1>Learn to read your own dreams.</h1><p class="answer">A course in eight parts. You bring the nights. It isn’t open yet. We’ll send you one email when it is.</p><div class="go"><a class="get" href="/app" data-course>Tell me when it opens</a><span>You’ll sign up with Google, so we know where to write.</span></div></div>${door('horses.jpg', '56%', 'Three horses running through long grass')}</header>
<section class="parts"><h2>What you’ll do</h2><ol>${COURSE.map(([t, p]) => `<li><h3>${t}</h3><p>${p}</p></li>`).join('')}</ol></section>
${part('While you wait', `<dl><div><dt><a href="/learn">The lessons</a></dt><dd>Five of them, free to read.</dd></div><div><dt><a href="/blog">The blog</a></dt><dd>${ARTICLES.length} questions people have about dreams.</dd></div><div><dt><a href="/academy">The Academy</a></dt><dd>Eight schools, one page each.</dd></div><div><dt><a href="/app">Your journal</a></dt><dd>Start now and you’ll have dreams to work with on the first day. It’s free, with as many dreams as you like.</dd></div></dl>`)}`,
  end: `<section class="end"><h2>Be there on the first day.</h2><p>One email when it opens. You can switch it off in Settings.</p><a class="get" href="/app" data-course>Tell me when it opens</a></section>`,
})

/* ── Dream symbols: /dreams and one page per symbol ── */
const sym = id => { const x = SYMBOLS.find(s => s.id === id); if (!x) throw new Error(`No symbol called ${id}`); return x }
const lower = t => t[0].toLowerCase() + t.slice(1)
const TRY = `<section class="end"><h2>Tell it your own.</h2><p>Speak with Dreams is a dream journal you keep by talking. Say the dream like a voice note when you wake up. It gets written down, kept, and turned into a picture. Free in your browser.</p><a class="get" href="/app">Try the app free</a><a class="under" href="/reading">Or get a free reading first</a></section>`
SYMBOLS.forEach((s, i) => {
  const path = `/dreams/${s.slug}`, prev = SYMBOLS[(i + SYMBOLS.length - 1) % SYMBOLS.length], next = SYMBOLS[(i + 1) % SYMBOLS.length]
  const title = `Dream about ${s.q}: meaning and questions to ask`
  const seo = title.length <= 60 ? title : `Dream about ${s.q}: what it means`
  const desc = `What a dream about ${s.q} can mean: ${lower(s.reading).replace(/\.$/, '')}. Common versions of the dream and the questions to ask yourself.`
  const faq = [
    [`What does it mean to dream about ${s.q}?`, `A common reading: ${lower(s.reading)} Use it as a starting question, not an answer. How the dream made you feel, and what happened the day before, tell you more.`],
    [`What should I ask myself after a dream about ${s.q}?`, `${s.ask} Then name the feeling in one word and look for where you felt the same thing while awake, lately.`],
    ...(s.faq ? [s.faq] : []),
  ]
  page({
    path, title: seo, desc: desc.length <= 160 ? desc : `What a dream about ${s.q} can mean, common versions of it, and the questions to ask yourself.`, image: pic(s.pic), type: 'article',
    data: [article(title, desc, path, pic(s.pic)), crumbs(['Learn', '/learn'], ['Dream symbols', '/dreams'], [s.name, path]), ...answers(faq)],
    body: `<article>
<header class="hero"><div><p class="back"><a href="/dreams">Dream symbols</a></p><h1>Dream about ${s.q}: what it means</h1><p class="answer">${s.reading} That’s the common reading. Use it as a starting question, not an answer: the best key is how the dream made you feel.</p><p class="ask">${s.ask}</p></div>${door(s.pic, s.at, s.alt)}</header>
${s.fact ? part('How common it is', `<p>${s.fact}</p>${s.lesson ? `<p class="ask">${s.lesson}</p>` : ''}`) : ''}
${part('Common versions', `<dl>${s.ways.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl>`)}
${part('Questions to ask yourself', `<ol><li>${s.ask}</li><li>What was the feeling, in one word?</li><li>Where did I feel the same thing while awake, lately?</li><li>What does it mean to me, personally? What word would I use for it?</li></ol>`)}
${short(faq)}
${part('Related symbols', `<dl>${s.related.map(sym).map(r => `<div><dt><a href="/dreams/${r.slug}">${r.name}</a></dt><dd>${r.reading}</dd></div>`).join('')}</dl>${s.read ? `<p>Read more: ${s.read.map(([t, u]) => `<a href="${u}">${t.replace(/[.?]$/, '')}</a>`).join(', ')}.</p>` : ''}`)}
${more(s.sources)}
</article>
${beside([prev.name, `/dreams/${prev.slug}`], [next.name, `/dreams/${next.slug}`])}`,
    end: TRY,
  })
})

page({
  path: '/dreams', title: 'Dream meanings: the 20 most common dream symbols', image: pic('fly.jpg'),
  desc: 'What it means to dream about falling, teeth falling out, water, snakes, an ex or being chased. The 20 most common dream symbols, each with the question to ask it.',
  data: [crumbs(['Learn', '/learn'], ['Dream symbols', '/dreams']), { '@type': 'ItemList', name: 'The 20 most common dream symbols', itemListElement: SYMBOLS.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.name, url: `${HOME}/dreams/${s.slug}` })) }],
  body: `<header class="open-hub"><p class="back"><a href="/learn">Learn</a></p><h1>What did it mean?</h1><p>The 20 things people dream about most, with the common reading and the one question to ask. No dictionary knows your dreams better than you do, so treat each one as a start.</p></header>
<ul class="symbols">${SYMBOLS.map(s => `<li><a href="/dreams/${s.slug}"><h2>${s.name}</h2><p>${s.reading}</p></a></li>`).join('')}</ul>
${part('How to read any dream in 4 steps', `<ol>${STEPS.map(([t, d]) => `<li><span><strong>${t}.</strong> ${d}</span></li>`).join('')}</ol>`)}
${part('Recurring dreams and nightmares', `<p>A dream that keeps coming back usually points at something not yet solved. Note each time it returns and what changed in it.</p><p>Nightmares are the mind working through stress, not a sign that something bad is coming. If they are frequent or very distressing, talk to a doctor or therapist. More in <a href="/learn/nightmares">Nightmares, and what helps</a>.</p>`)}`,
  end: TRY,
})

/* ── What the search box looks through ── */
/* m: the words picked by hand for this page. They count as much as the title */
const thing = (t, u, d, k, p, at, w, m = '') => ({ t, u, d, k, p, at, m, w: [...new Set(plainText(w).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(x => x.length > 2))].join(' ') })
writeFileSync(`${OUT}/site/search.json`, JSON.stringify([
  ...LESSONS.map(l => thing(l.title, `/learn/${l.slug}`, l.line, 'Lesson', pic(l.pic), l.at, `${l.nav} ${l.desc} ${l.body.map(b => b[0]).join(' ')}`)),
  ...LESSONS.find(l => l.slug === 'common-dreams').body.filter(b => b[2]).map(([h, html, id]) => thing(h, `/learn/common-dreams#${id}`, plainText(html).split(/(?<=[.?]) /)[0], 'Common dream', pic({ falling: 'city.jpg', chased: 'tall-grass.jpg', flying: 'above-clouds.jpg', water: 'lamp-room.jpg', house: 'lamp-room.jpg', animal: 'horses.jpg' }[id] ?? 'mist.jpg'), '50%', `${id} ${plainText(html)}`)),
  ...ARTICLES.map(a => thing(a.title, `/blog/${a.slug}`, a.line, 'Blog', shot(a.slug, true), a.at, `${a.desc} ${spoken(a)}`, a.words)),
  ...SYMBOLS.map(s => thing(`Dream about ${s.q}`, `/dreams/${s.slug}`, s.reading, 'Dream symbol', pic(s.pic), s.at, `${s.name} ${s.q} ${s.reading} ${s.ask} ${s.ways.map(w => w.join(' ')).join(' ')}`)),
  ...SCHOOLS.map(s => thing(ACADEMY[s.id].title, `/academy/${s.id}`, s.question, 'Academy', pic(ACADEMY[s.id].pic), ACADEMY[s.id].at, `${s.name} ${ACADEMY[s.id].desc} ${ACADEMY[s.id].idea}`)),
]))

/* ── Privacy, terms, help ── */
const legal = (path, title, desc, h1, lede, parts, end = `<section class="end"><h2>Questions?</h2><p>Write to us. A person reads every message.</p><a class="get" href="/support">Help and contact</a></section>`) => page({
  path, title, desc, data: [crumbs([h1, path])],
  body: `<article class="legal">
<header class="open-hub"><h1>${h1}</h1><p>${lede}</p></header>
${parts.map(([h, html, id]) => part(h, html, id)).join('\n')}
</article>`,
  end,
})
legal('/privacy', 'Privacy policy | Speak with Dreams', 'What Speak with Dreams keeps, who handles it, and how to delete your account and dreams.',
  'Privacy policy', `Your dreams are yours. Here is what we keep, who helps us run the app, and how to take it all back. Updated ${UPDATED}.`, PRIVACY)
legal('/terms', 'Terms of use | Speak with Dreams', 'The terms for using Speak with Dreams: the paid plan, cancelling, refunds, AI readings and fair use.',
  'Terms of use', `The rules for using Speak with Dreams, in plain words. Updated ${UPDATED}.`, TERMS)
legal('/support', 'Help and contact | Speak with Dreams', 'Get help with Speak with Dreams: contact, deleting your account, cancelling, privacy.',
  'Help and contact', 'Stuck, or something not right? Here’s how to reach us.', SUPPORT,
  `<section class="end"><h2>Back to your dreams.</h2><p>Your journal is where you left it.</p><a class="get" href="/app">Open the app</a></section>`)

/* ── The landing page gets the same menu; search engines get a list ── */
const home = readFileSync(`${OUT}/index.html`, 'utf8')
if (!mark.test(home)) throw new Error('site/index.html has lost its <!--menu--> marks')
writeFileSync(`${OUT}/index.html`, home.replace(mark, () => MENU))
writeFileSync(`${OUT}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/', ...pages].map(p => `  <url><loc>${HOME}${p}</loc><lastmod>${DAY}</lastmod></url>`).join('\n')}\n</urlset>\n`)
writeFileSync(`${OUT}/robots.txt`, `User-agent: *\nAllow: /\n\nSitemap: ${HOME}/sitemap.xml\n`)
console.log(`Learn: ${pages.length} pages, ${ARTICLES.length} of them articles`)
