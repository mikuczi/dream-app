// Writes the Learn hub, the lessons, the Academy, the free reading and the course page into dist/ as plain HTML.
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { LESSONS, ACADEMY, COURSE, SAMPLE } from './content.mjs'
import { PRIVACY, TERMS, SUPPORT, UPDATED } from './legal.mjs'

const HOME = 'https://speakwithdreams.vercel.app', DAY = '2026-12-23', OUT = 'dist'
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
const pic = f => `/site/media/learn/${f}`

/* The schools are shared with the app: one file, bundled for the browser and read here */
const bundle = (await build({ entryPoints: ['src/data/schools.ts'], bundle: true, format: 'esm', target: 'es2019', minify: true, write: false })).outputFiles[0].text
writeFileSync(`${OUT}/site/schools.js`, bundle)
const { SCHOOLS, PICTURES } = await import('data:text/javascript;base64,' + Buffer.from(bundle).toString('base64'))

/* The landing page keeps its own copy of the menu markup, between these two marks, so there is one source */
const mark = /<!--menu-->[\s\S]*?<!--\/menu-->/
const MENU = `<!--menu--><details class="learn"><summary>Learn</summary><nav aria-label="Learn">
    <div>${LESSONS.map(l => `<a href="/learn/${l.slug}">${l.nav}</a>`).join('')}</div>
    <div><a href="/academy">The Academy <small>Eight schools of dream reading</small></a><a href="/reading">Free reading <small>One dream, read for you</small></a><a href="/course">The course <small>Not open yet</small></a><a href="/learn">All lessons</a></div>
  </nav></details><!--/menu-->`
const FOOT = `<footer class="site-foot"><a href="/">Speak with Dreams</a><nav aria-label="Pages"><a href="/learn">Learn</a><a href="/academy">Academy</a><a href="/reading">Free reading</a><a href="/course">Course</a><a href="/app">Open the app</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/support">Help</a></nav></footer>`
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
<script src="/site/learn.js" defer></script>${scripts}
</body>
</html>
`
  mkdirSync(OUT + path, { recursive: true })
  writeFileSync(`${OUT}${path}/index.html`, html)
  pages.push(path)
}

const crumbs = (...steps) => ({ '@type': 'BreadcrumbList', itemListElement: steps.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: HOME + path })) })
const article = (title, desc, path, image) => ({ '@type': 'Article', headline: title, description: desc, image: HOME + image, datePublished: DAY, dateModified: DAY, mainEntityOfPage: HOME + path, author: { '@type': 'Organization', name: 'Speak with Dreams', url: HOME }, publisher: { '@type': 'Organization', name: 'Speak with Dreams', url: HOME } })
const part = (h, html, id) => `<section class="part"${id ? ` id="${id}"` : ''}><h2>${h}</h2><div>${html}</div></section>`
const more = list => part('Where this comes from', `<ul class="from">${list.map(([t, u]) => `<li>${u ? `<a href="${esc(u)}" rel="noopener">${t}</a>` : t}</li>`).join('')}</ul>`)
const door = (f, at, alt) => `<div class="door"><img src="${pic(f)}" alt="${esc(alt)}" style="object-position:${at} 50%" fetchpriority="high"></div>`
const last = (h, p, go = '/reading', label = 'Read my dream') => `<section class="end"><h2>${h}</h2><p>${p}</p><a class="get" href="${go}">${label}</a></section>`
const beside = (a, b) => `<nav class="beside" aria-label="More">${[a, b].map((x, i) => `<a href="${x[1]}"><span>${i ? 'Next' : 'Before'}</span>${x[0]}</a>`).join('')}</nav>`

/* ── Lessons ── */
LESSONS.forEach((l, i) => {
  const path = `/learn/${l.slug}`, prev = LESSONS[(i + LESSONS.length - 1) % LESSONS.length], next = LESSONS[(i + 1) % LESSONS.length]
  page({
    path, title: l.seo, desc: l.desc, image: pic(l.pic), type: 'article',
    data: [article(l.title, l.desc, path, pic(l.pic)), crumbs(['Learn', '/learn'], [l.nav, path]),
      ...(l.faq ? [{ '@type': 'FAQPage', mainEntity: l.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] : [])],
    body: `<article>
<header class="hero"><div><p class="back"><a href="/learn">Learn</a></p><h1>${l.title}</h1><p class="answer">${l.answer}</p></div>${door(l.pic, l.at, l.alt)}</header>
${l.body.map(([h, html, id]) => part(h, html, id)).join('\n')}
${l.faq ? part('Short answers', `<dl>${l.faq.map(([q, a]) => `<div><dt>${q}</dt><dd>${a}</dd></div>`).join('')}</dl>`) : ''}
${more(l.more)}
</article>
${beside([prev.title, `/learn/${prev.slug}`], [next.title, `/learn/${next.slug}`])}`,
    end: last('Try it on last night.', 'Say one dream out loud and get three readings straight away. It’s free.'),
  })
})

/* ── Learn hub ── */
page({
  path: '/learn', title: 'Learn to read your dreams | Speak with Dreams', image: pic('garden-lamp.jpg'),
  desc: 'Short lessons on why we dream, how to remember your dreams, common dreams, nightmares and lucid dreams, and eight schools of dream reading.',
  data: [crumbs(['Learn', '/learn']), { '@type': 'ItemList', itemListElement: LESSONS.map((l, i) => ({ '@type': 'ListItem', position: i + 1, name: l.title, url: `${HOME}/learn/${l.slug}` })) }],
  body: `<header class="open-hub"><h1>Learn to read your dreams.</h1><p>Five short lessons, eight ways to read a dream, and a free reading to try them on.</p></header>
<ul class="lessons">${LESSONS.map(l => `<li><a href="/learn/${l.slug}"><span class="door"><img src="${pic(l.pic)}" alt="" style="object-position:${l.at} 50%"></span><h2>${l.nav}</h2><p>${l.line}</p></a></li>`).join('')}</ul>
<section class="to-academy"><h2>The Academy</h2><p>The Greeks asked who was dreaming. Freud asked what it reminds you of. Jung asked what your day leaves out. Eight schools, one page each, and how to use them yourself.</p><a class="get" href="/academy">Open the Academy</a>
<a class="eight still" href="/academy" aria-hidden="true" tabindex="-1"><img src="${pic('dream-wide.jpg')}" alt="" loading="lazy">${SCHOOLS.map(() => '<i></i>').join('')}</a></section>
<section class="to-course"><h2>The course</h2><div><p>Eight parts, from catching a dream to changing one, with your own nights as the material. It isn’t open yet.</p><a class="under" href="/course">See what’s in it</a></div></section>`,
  end: last('Or start with yours.', 'Say one dream out loud and get three readings straight away. It’s free.'),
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
    end: last('Try it on yours.', 'Say one dream out loud. Jung, Freud and the sleep lab read it here, and all eight schools read it in your journal.'),
  })
})

/* ── The free reading ── */
const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>'
const FREE = ['jung', 'freud', 'sleep-lab']
page({
  path: '/reading', title: 'Free dream reading: one dream, eight ways', image: pic('dream-wide.jpg'),
  desc: 'Say one dream out loud, or tap what was in it. Jung, Freud and the sleep lab read it straight away. Free, and private to you.',
  data: [crumbs(['Free reading', '/reading'])],
  body: `<section class="ask-me" id="ask"><h1>Tell me one dream.</h1><p>Say it any way it comes. You’ll get it back read by Jung, Freud and the sleep lab.</p>
<div class="mic"><i></i><i></i><button id="talk" aria-describedby="say">${MIC}<svg class="end-it" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2"/></svg><span class="sr">Start talking</span></button></div>
<p id="say" role="status">Tap and talk. Tap again when you’re done.</p>
<p class="done" aria-hidden="true">Tap when you’re done</p>
<label class="speak">I’ll speak <select id="lang"><option value="en-US">English</option><option value="de-DE">German</option><option value="pl-PL">Polish</option></select></label>
<div class="was-in"><p id="was-in">Or tap what was in it</p><div class="picks" role="group" aria-labelledby="was-in">${PICTURES.map(p => `<button data-id="${p.id}" aria-pressed="false">${p.label}</button>`).join('')}</div></div>
<button class="get" id="open" hidden>Open the doors</button></section>
<section class="read-back" id="back" hidden tabindex="-1"><h1>Three ways to read it.</h1><blockquote id="said"></blockquote>
<div class="picks noticed" role="group" aria-label="What was in it"></div>
<div class="readings">${FREE.map(id => { const s = SCHOOLS.find(x => x.id === id), a = ACADEMY[id]; return `<section data-school="${id}"><div class="door"><img src="${pic(a.pic)}" alt="" style="object-position:${a.at} 50%"></div><div><p class="when">${s.name}</p><h2>${s.question}</h2><p class="text"></p><a class="under" href="/academy/${id}">How this school reads dreams</a></div></section>` }).join('')}</div>
<div class="rest"><div class="slats" aria-hidden="true">${'<i></i>'.repeat(5)}</div><h2>Five more doors.</h2><p>${SCHOOLS.filter(s => !FREE.includes(s.id)).map((s, i) => i ? s.name.replace(/^The /, 'the ') : s.name).join(', ').replace(/, ([^,]*)$/, ' and $1')}. Sign up with Google and all eight readings are waiting in your journal, next to the dream. It’s free, and only you can see it.</p><div class="go"><a class="get" id="keep" href="/app">Keep it and open the other five</a><button class="under" id="again">Tell another dream</button></div></div></section>`,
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
${part('While you wait', `<dl><div><dt><a href="/learn">The lessons</a></dt><dd>Five of them, free to read.</dd></div><div><dt><a href="/academy">The Academy</a></dt><dd>Eight schools, one page each.</dd></div><div><dt><a href="/app">Your journal</a></dt><dd>Start now and you’ll have dreams to work with on the first day. It’s free, with as many dreams as you like.</dd></div></dl>`)}`,
  end: `<section class="end"><h2>Be there on the first day.</h2><p>One email when it opens. You can switch it off in Settings.</p><a class="get" href="/app" data-course>Tell me when it opens</a></section>`,
})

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
console.log(`Learn: ${pages.length} pages`)
