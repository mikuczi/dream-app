// Tries to break firestore.rules: node scripts/test-rules.mjs
// A small stand-in for Firebase's rules engine (scripts/test-stories.mjs asks the real one, which needs Java). It reads the actual rules
// file and runs its conditions, so it catches wrong logic. Firebase itself checks the syntax on deploy.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const src = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8').replace(/\/\/ .*$|\/\/$/gm, '')

// ── Values with the methods the rules use ──
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
class RSet { constructor(v) { this.v = [...new Set(v)] }
  has(x) { return this.v.includes(x) } hasOnly(l) { return this.v.every(x => vals(l).includes(x)) } hasAny(l) { return vals(l).some(x => this.has(x)) }
  hasAll(l) { return vals(l).every(x => this.has(x)) } difference(o) { return new RSet(this.v.filter(x => !o.has(x))) } size() { return this.v.length } }
const vals = l => (l instanceof RSet ? l.v : l)
const M = {
  keys: o => new RSet(Object.keys(o)), size: x => (x instanceof RSet ? x.size() : typeof x === 'string' || Array.isArray(x) ? x.length : Object.keys(x).length),
  hasOnly: (x, l) => new RSet(vals(x)).hasOnly(l), hasAny: (x, l) => new RSet(vals(x)).hasAny(l), hasAll: (x, l) => new RSet(vals(x)).hasAll(l),
  toSet: l => new RSet(l), difference: (a, b) => a.difference(b), lower: s => s.toLowerCase(), matches: (s, r) => new RegExp(`^(?:${r})$`).test(s),
  get: (o, k, d) => (k in o ? o[k] : d), affectedKeys: d => d,
  value: (_, n) => n * 3600e3, // only hours are used
  year: t => new Date(t).getUTCFullYear(), month: t => new Date(t).getUTCMonth() + 1, day: t => new Date(t).getUTCDate(), hours: t => new Date(t).getUTCHours(), minutes: t => new Date(t).getUTCMinutes(),
  diff: (a, b) => new RSet([...Object.keys(a), ...Object.keys(b)].filter(k => !same(a[k], b[k]))),
}
class Fail extends Error {}

// ── Parser: words, then match blocks, functions and conditions ──
const TOK = /\s*(?:('(?:[^'\\]|\\.)*')|(\d+)|([A-Za-z_]\w*)|(\|\||&&|[=!<>]=|[-+*!<>?:.,;(){}\[\]$/=]))/y
const toks = []
for (TOK.lastIndex = 0; TOK.lastIndex < src.trimEnd().length;) { const at = TOK.lastIndex, m = TOK.exec(src); if (!m) throw new Error('cannot read: ' + src.slice(at, at + 40)); toks.push(m[1] ? { s: m[1].slice(1, -1) } : m[2] ? { n: +m[2] } : m[3] ? { w: m[3] } : { p: m[4] }) }
let i = 0
const peek = v => toks[i] && (toks[i].w === v || toks[i].p === v)
const eat = v => (peek(v) ? (i++, true) : false)
const need = v => { if (!eat(v)) throw new Error(`expected ${v} near ${JSON.stringify(toks.slice(i - 3, i + 4))}`) }
const word = () => { if (!toks[i].w) throw new Error('expected a name, got ' + JSON.stringify(toks[i])); return toks[i++].w }
function path() { const parts = []; while (eat('/')) { if (eat('$')) { need('('); parts.push(expr()); need(')') } else if (eat('(')) { parts.push({ k: 'lit', v: word() }); need(')') } else parts.push({ k: 'lit', v: word() }) } return { k: 'path', parts } }
function expr() { const c = bin(0); if (!eat('?')) return c; const a = expr(); need(':'); return { k: 'if', c, a, b: expr() } }
const LEVEL = [['||'], ['&&'], ['==', '!=', '<=', '>=', '<', '>', 'in', 'is'], ['+', '-']]
function bin(l) { if (l === LEVEL.length) return unary(); let a = bin(l + 1); for (let op; (op = LEVEL[l].find(peek));) { i++; a = { k: 'bin', op, a, b: op === 'is' ? { k: 'lit', v: word() } : bin(l + 1) } } return a }
function unary() { if (eat('!')) return { k: 'not', a: unary() }
  let a
  if (eat('(')) { a = expr(); need(')') } else if (peek('/')) a = path()
  else if (eat('[')) { a = { k: 'list', v: [] }; while (!eat(']')) { a.v.push(expr()); eat(',') } }
  else { const t = toks[i++]; a = 's' in t ? { k: 'lit', v: t.s } : 'n' in t ? { k: 'lit', v: t.n } : ['true', 'false', 'null'].includes(t.w) ? { k: 'lit', v: JSON.parse(t.w) } : { k: 'var', v: t.w } }
  for (;;) { if (eat('.')) a = { k: 'dot', a, v: word() }
    else if (eat('(')) { const args = []; while (!eat(')')) { args.push(expr()); eat(',') } a = { k: 'call', a, args } } else return a } }
function block(fns) { const node = { fns: { ...fns }, allows: [], kids: [] }; need('{')
  const own = []
  while (!eat('}')) {
    if (eat('match')) { const pat = []; while (eat('/')) { if (eat('{')) { pat.push({ name: word() }); need('}') } else pat.push({ lit: word() }) } own.push(pat); const at = i; skip(); node.kids.push({ pat, at }) }
    else if (eat('function')) { const name = word(), args = []; need('('); while (!eat(')')) { args.push(word()); eat(',') } need('{'); need('return'); const body = expr(); need(';'); need('}'); node.fns[name] = { args, body, home: node } }
    else { need('allow'); const ops = [word()]; while (eat(',')) ops.push(word()); need(':'); need('if'); node.allows.push({ ops, cond: expr() }); need(';') } }
  const end = i; node.kids = node.kids.map(k => { i = k.at; return { pat: k.pat, node: block(node.fns) } }); i = end; return node }
function skip() { let d = 0; do { if (peek('{')) d++; if (peek('}')) d--; i++ } while (d) }
need('rules_version'); need('='); i++; need(';'); need('service'); word(); need('.'); word()
const root = block({}).kids[0].node

// ── Running a condition the way Firebase does: an error is a no, unless the other side of || is a yes ──
function run(e, env) {
  const r = x => run(x, env)
  switch (e.k) {
    case 'lit': return e.v
    case 'list': return e.v.map(r)
    case 'path': return e.parts.map(r).slice(2).join('/').replace(/^documents\//, '')
    case 'var': if (e.v in env.vars) return env.vars[e.v]; throw new Fail('no ' + e.v)
    case 'if': return r(e.c) ? r(e.a) : r(e.b)
    case 'not': return !r(e.a)
    case 'dot': { const o = r(e.a); if (o == null || typeof o !== 'object' || !(e.v in o)) throw new Fail('no field ' + e.v); return o[e.v] }
    case 'bin': {
      if (e.op === '||' || e.op === '&&') { const stop = e.op === '||'; let a, bad; try { a = r(e.a) } catch (x) { if (!(x instanceof Fail)) throw x; bad = x } if (!bad && a === stop) return stop; const b = r(e.b); if (b === stop) return stop; if (bad) throw bad; return b }
      const a = r(e.a)
      if (e.op === 'is') return { string: typeof a === 'string', bool: typeof a === 'boolean', list: Array.isArray(a) }[e.b.v]
      const b = r(e.b)
      return { '==': () => same(a, b), '!=': () => !same(a, b), '<=': () => a <= b, '>=': () => a >= b, '<': () => a < b, '>': () => a > b, '+': () => a + b, '-': () => a - b,
        in: () => { if (b == null) throw new Fail('in nothing'); return Array.isArray(b) ? b.includes(a) : b instanceof RSet ? b.has(a) : a in b } }[e.op]()
    }
    case 'call': {
      const args = e.args.map(r)
      if (e.a.k === 'dot') { const o = r(e.a.a), f = M[e.a.v]; if (!f) throw new Error('unknown method ' + e.a.v); if (o == null) throw new Fail('nothing there'); return f(o, ...args) }
      const name = e.a.v
      if (name === 'exists') return args[0] in env.db
      if (name === 'string') return String(args[0])
      if (name === 'get') { if (!(args[0] in env.db)) throw new Fail('missing ' + args[0]); return { data: env.db[args[0]] } }
      const f = env.fns[name]; if (!f) throw new Error('unknown function ' + name)
      return run(f.body, { ...env, vars: { ...env.vars, ...Object.fromEntries(f.args.map((a, n) => [a, args[n]])) } })
    }
  }
}
const COVERS = { get: ['get', 'read'], list: ['list', 'read'], create: ['create', 'write'], update: ['update', 'write'], delete: ['delete', 'write'] }
function allowed(op, at, who, db, data) {
  const parts = at.split('/')
  const auth = who && { uid: who.uid, token: { email: who.email, email_verified: true, firebase: { sign_in_provider: who.phone ? 'anonymous' : 'google.com' } } }
  const old = db[at]
  const next = op === 'update' ? { ...old, ...data } : data
  const walk = (node, n, vars) => node.kids.some(({ pat, node: kid }) => {
    if (pat.length > parts.length - n || !pat.every((p, k) => p.name || p.lit === parts[n + k])) return false
    const v = { ...vars, ...Object.fromEntries(pat.map((p, k) => [p.name, parts[n + k]]).filter(([x]) => x)) }
    if (n + pat.length < parts.length) return walk(kid, n + pat.length, v)
    return kid.allows.some(a => a.ops.some(o => COVERS[op].includes(o)) && (() => {
      try { return run(a.cond, { db, fns: kid.fns, vars: { ...v, duration: {}, request: { auth, time: Date.now(), resource: { data: next } }, resource: old ? { data: old } : null } }) === true } catch (x) { if (x instanceof Fail) return false; throw x }
    })())
  })
  return walk(root, 0, { database: '(default)' })
}

// ── The cast: Ann's circle has Bo in it. Eve is a member with bad intentions. Ann blocked Rex. ──
const ann = { uid: 'ann', email: 'ann@x.com' }, bo = { uid: 'bo', email: 'bo@x.com' }, eve = { uid: 'eve', email: 'Eve@x.com' }, rex = { uid: 'rex', email: 'rex@x.com' }, phone = { uid: 'p1', phone: true }
const DB = {
  'users/ann': { name: 'Ann', tier: 'premium' }, 'users/bo': { name: 'Bo' }, 'users/eve': { name: 'Eve' }, 'users/p1': { name: 'x' },
  'users/ann/dreams/d1': { transcript: 'secret' }, 'users/ann/private/settings': { dob: '1990-01-01' }, 'users/ann/blocked/rex': {},
  'users/ann/circles/default': { name: 'Mine', memberIds: ['bo'] }, 'users/cy/invitations/inv_ann': { fromUid: 'ann', status: 'pending' },
  'users/p1/dreams/d1': { transcript: 'mine' }, 'emails/ann@x.com': { uid: 'ann' }, 'usernames/ann': { uid: 'ann' },
  'feed/pub': { authorId: 'ann', visibility: 'public', title: 'Hi', likeCount: 2 }, 'feed/circ': { authorId: 'ann', visibility: 'circle', audience: ['bo'], title: 'Us' },
  'feed/old': { authorId: 'ann', visibility: 'circle', title: 'Before' }, 'feed/hid': { authorId: 'eve', visibility: 'hidden', title: 'Bad' },
  'feed/circ/comments/c1': { userId: 'bo', text: 'x' }, 'feed/circ/likes/bo': {}, 'feed/pub/comments/c2': { userId: 'bo', text: 'x' },
  'config/whitelist': { emails: ['bo@x.com'] }, 'config/other': {}, 'reports/pub_bo': {}, 'apple_subscriptions/1': { uid: 'ann' }, 'invites/bo': { by: 'ann' }, 'reading_bonus/ann': { extra: 3 },
}
const cy = { uid: 'cy', email: 'cy@x.com' }
let n = 0, bad = 0
const check = (want, what, ...a) => { n++; const got = allowed(a[0], a[1], a[2], a[4] ?? DB, a[3]); if (got !== want) { bad++; console.log(`✗ ${want ? 'should work' : 'SHOULD BE REFUSED'}: ${what}`) } }
const yes = (...a) => check(true, ...a), no = (...a) => check(false, ...a)

// Journals
yes('Ann reads her dream', 'get', 'users/ann/dreams/d1', ann); yes('a phone account keeps its own journal', 'create', 'users/p1/dreams/d2', phone, { transcript: 'a' })
for (const who of [null, eve, bo, phone]) { no('reading somebody else’s dream', 'get', 'users/ann/dreams/d1', who); no('listing somebody else’s dreams', 'list', 'users/ann/dreams/d1', who); no('changing somebody else’s dream', 'update', 'users/ann/dreams/d1', who, { transcript: '' }); no('reading a birthday', 'get', 'users/ann/private/settings', who) }
// Profiles, plan, emails
yes('a member sees a profile', 'get', 'users/ann', eve); no('a stranger sees a profile', 'get', 'users/ann', null); no('a phone account sees a profile', 'get', 'users/ann', phone)
no('giving yourself Premium', 'update', 'users/eve', eve, { tier: 'premium' }); no('making yourself admin', 'update', 'users/eve', eve, { role: 'admin' }); yes('changing your name', 'update', 'users/eve', eve, { name: 'E' }); no('changing another name', 'update', 'users/ann', eve, { name: 'E' })
yes('finding a known address', 'get', 'emails/ann@x.com', bo); no('listing addresses', 'list', 'emails/ann@x.com', eve); no('claiming another address', 'update', 'emails/ann@x.com', eve, { uid: 'eve' }); yes('adding your own address', 'create', 'emails/eve@x.com', eve, { uid: 'eve' }); no('pointing your address at another person', 'create', 'emails/eve@x.com', eve, { uid: 'ann' })
// The wall
yes('a public dream', 'get', 'feed/pub', eve); yes('a public dream in a list', 'list', 'feed/pub', eve); no('public dream without signing in', 'get', 'feed/pub', null)
yes('Bo sees Ann’s circle dream', 'get', 'feed/circ', bo); yes('…in a list', 'list', 'feed/circ', bo); yes('Ann sees her own', 'list', 'feed/circ', ann)
no('Eve reads a circle dream', 'get', 'feed/circ', eve); no('Eve lists circle dreams', 'list', 'feed/circ', eve); no('Eve reads its comments', 'list', 'feed/circ/comments/c1', eve); no('Eve sees who liked it', 'list', 'feed/circ/likes/bo', eve); no('Eve comments on it', 'create', 'feed/circ/comments/c9', eve, { userId: 'eve' })
no('Eve adds herself to the audience', 'update', 'feed/circ', eve, { audience: ['bo', 'eve'] }); no('Bo passes it on', 'update', 'feed/circ', bo, { audience: ['bo', 'eve'] }); no('an older circle dream', 'get', 'feed/old', eve); yes('Ann opens an older one for her circle', 'update', 'feed/old', ann, { audience: ['bo'] })
no('a hidden dream', 'get', 'feed/hid', bo); no('un-hiding your own', 'update', 'feed/hid', eve, { visibility: 'public' }); no('posting as Ann', 'create', 'feed/n', eve, { authorId: 'ann', visibility: 'public' }); yes('posting', 'create', 'feed/n', eve, { authorId: 'eve', visibility: 'public' }); no('posting something hidden', 'create', 'feed/n', eve, { authorId: 'eve', visibility: 'hidden' }); no('posting to a circle of no one listed', 'create', 'feed/n', eve, { authorId: 'eve', visibility: 'circle' })
yes('Ann’s reading names her post', 'update', 'feed/pub', ann, { title: 'x' }); yes('…and one for her circle', 'update', 'feed/circ', ann, { title: 'x' });
yes('a like', 'update', 'feed/pub', bo, { likeCount: 3 }); no('a thousand likes', 'update', 'feed/pub', bo, { likeCount: 1000 }); no('changing the words', 'update', 'feed/pub', bo, { title: 'x' }); yes('deleting your own', 'delete', 'feed/pub', ann); no('deleting another’s', 'delete', 'feed/pub', eve); yes('own like', 'create', 'feed/pub/likes/eve', eve, {}); no('liking as Bo', 'create', 'feed/pub/likes/bo', eve, {})
yes('a comment', 'create', 'feed/pub/comments/c3', bo, { userId: 'bo' }); no('a comment as Ann', 'create', 'feed/pub/comments/c3', bo, { userId: 'ann' }); no('a comment from someone she blocked', 'create', 'feed/pub/comments/c3', rex, { userId: 'rex' }); yes('Ann removes a comment on her dream', 'delete', 'feed/pub/comments/c2', ann); no('Eve removes it', 'delete', 'feed/pub/comments/c2', eve)
// Circles and invitations
const inv = (from, over) => ({ id: `inv_${from}`, fromUid: from, fromName: 'N', circleId: `${from}_default`, circleName: 'C', status: 'pending', createdAt: 'now', ...over })
no('Eve walks into Ann’s circle', 'update', 'users/ann/circles/default', eve, { memberIds: ['bo', 'eve'] }); no('Eve throws Bo out', 'update', 'users/ann/circles/default', eve, { memberIds: [] }); yes('Cy, invited, joins', 'update', 'users/ann/circles/default', cy, { memberIds: ['bo', 'cy'] }); no('Cy brings Eve', 'update', 'users/ann/circles/default', cy, { memberIds: ['bo', 'cy', 'eve'] }); no('Cy swaps Bo for himself', 'update', 'users/ann/circles/default', cy, { memberIds: ['cy'] }); yes('Bo leaves', 'update', 'users/ann/circles/default', bo, { memberIds: [] }); no('Bo renames it', 'update', 'users/ann/circles/default', bo, { name: 'x' }); yes('Ann does what she likes', 'update', 'users/ann/circles/default', ann, { memberIds: [], name: 'y' })
yes('Ann invites Eve', 'create', 'users/eve/invitations/inv_ann', ann, inv('ann')); no('Eve writes herself an invitation from Ann', 'create', 'users/eve/invitations/inv_ann', eve, inv('ann')); no('Eve sends one as Ann', 'create', 'users/bo/invitations/inv_ann', eve, inv('ann')); no('Rex invites Ann, who blocked him', 'create', 'users/ann/invitations/inv_rex', rex, inv('rex')); yes('Cy accepts', 'update', 'users/cy/invitations/inv_ann', cy, { status: 'accepted' }); no('Cy changes who sent it', 'update', 'users/cy/invitations/inv_ann', cy, { fromUid: 'eve' })
// Following: members see who follows whom, nobody follows themselves or signs somebody else up
const fol = uid => ({ followerUid: uid })
yes('a member sees who follows Ann', 'list', 'users/ann/followers/bo', eve); yes('…and whom she follows', 'list', 'users/ann/following/bo', eve); no('a phone account sees it', 'list', 'users/ann/followers/bo', phone); no('a stranger sees it', 'list', 'users/ann/followers/bo', null)
yes('Eve follows Ann', 'create', 'users/ann/followers/eve', eve, fol('eve')); yes('…and keeps it on her side', 'create', 'users/eve/following/ann', eve, {}); no('Eve signs Bo up', 'create', 'users/ann/followers/bo', eve, fol('bo')); no('Eve follows herself', 'create', 'users/eve/followers/eve', eve, fol('eve')); no('…on the other side', 'create', 'users/eve/following/eve', eve, {}); no('Eve makes Ann follow her', 'create', 'users/ann/following/eve', eve, {})
yes('Eve stops', 'delete', 'users/ann/followers/eve', eve); yes('Ann removes a follower', 'delete', 'users/ann/followers/eve', ann); no('Eve removes Bo', 'delete', 'users/ann/followers/bo', eve)
// Stories: a circle story is also for Ann's followers, for its 24 hours. Eve follows Ann, Cy doesn't, Rex does but is blocked.
const inHours = h => new Date(Date.now() + h * 3600e3).toISOString()
const told = { authorId: 'ann', visibility: 'circle', audience: ['bo'], inStory: true, storyExpiresAt: inHours(20), title: 'Us' }
const ST = { ...DB, 'users/ann/followers/eve': {}, 'users/ann/followers/rex': {}, 'users/ann/followers/p1': {}, 'feed/live': told, 'feed/over': { ...told, storyExpiresAt: inHours(-3) }, 'feed/quiet': { ...told, inStory: false }, 'feed/gone': { ...told, visibility: 'hidden' },
  'feed/all': { ...told, visibility: 'public' }, 'feed/live/comments/c1': { userId: 'bo', text: 'x' }, 'feed/live/likes/bo': {} }
for (const op of ['get', 'list']) {
  yes(`a follower: a circle story (${op})`, op, 'feed/live', eve, undefined, ST); yes(`…a story for everyone (${op})`, op, 'feed/all', eve, undefined, ST); yes(`Bo from the circle (${op})`, op, 'feed/live', bo, undefined, ST); yes(`…also after a day (${op})`, op, 'feed/over', bo, undefined, ST); yes(`Ann, her own (${op})`, op, 'feed/over', ann, undefined, ST)
  no(`a follower, after the 24 hours (${op})`, op, 'feed/over', eve, undefined, ST); no(`a follower, a circle dream that is no story (${op})`, op, 'feed/quiet', eve, undefined, ST); no(`a follower, a story taken down (${op})`, op, 'feed/gone', eve, undefined, ST)
  for (const [name, who] of [['somebody who doesn’t follow', cy], ['a follower Ann blocked', rex], ['a phone account', phone], ['nobody', null]]) no(`${name}: a circle story (${op})`, op, 'feed/live', who, undefined, ST)
}
yes('a follower likes it', 'create', 'feed/live/likes/eve', eve, {}, ST); yes('…and it is counted', 'update', 'feed/live', eve, { likeCount: 1 }, ST); no('…not after the 24 hours', 'create', 'feed/over/likes/eve', eve, {}, ST); no('a stranger likes it', 'create', 'feed/live/likes/cy', cy, {}, ST)
yes('a follower replies', 'create', 'feed/live/comments/c5', eve, { userId: 'eve', text: 'x' }, ST); no('…reads what the circle wrote', 'list', 'feed/live/comments/c1', eve, undefined, ST); no('…sees who liked it', 'list', 'feed/live/likes/bo', eve, undefined, ST); no('the blocked follower replies', 'create', 'feed/live/comments/c6', rex, { userId: 'rex', text: 'x' }, ST)
no('a follower adds herself to the circle', 'update', 'feed/live', eve, { audience: ['bo', 'eve'] }, ST); no('…makes the story last longer', 'update', 'feed/live', eve, { storyExpiresAt: inHours(900) }, ST)
no('counting pictures yourself', 'update', 'image_usage/ann_1', ann, { count: 0 })
// Notifications
const note = over => ({ id: 'n', type: 'like', fromUserId: 'eve', fromUserName: 'Eve', read: false, createdAt: 'now', ...over })
yes('a like is told', 'create', 'users/ann/notifications/n', eve, note()); no('…in another’s name', 'create', 'users/ann/notifications/n', eve, note({ fromUserId: 'bo' })); no('…with a fake reward', 'create', 'users/ann/notifications/n', eve, note({ type: 'invite_done' })); no('…with extra fields', 'create', 'users/ann/notifications/n', eve, note({ link: 'http://bad' })); no('…from someone blocked', 'create', 'users/ann/notifications/n', rex, note({ fromUserId: 'rex' })); no('…from a phone account', 'create', 'users/ann/notifications/n', phone, note({ fromUserId: 'p1' })); no('reading another’s', 'list', 'users/ann/notifications/n', eve)
// Early access, and what only the server may touch
no('the early-access list', 'get', 'config/whitelist', bo); yes('Bo is on it', 'get', 'access/bo@x.com', bo); no('Eve is not', 'get', 'access/eve@x.com', eve); no('Eve asks as Bo', 'get', 'access/bo@x.com', eve)
yes('an open list lets Eve in', 'get', 'access/eve@x.com', eve, undefined, { ...DB, 'config/whitelist': { emails: [] } }); { const { 'config/whitelist': _, ...none } = DB; yes('no list lets Eve in', 'get', 'access/eve@x.com', eve, undefined, none) }
for (const at of ['reports/pub_bo', 'apple_subscriptions/1', 'invites/bo', 'reading_bonus/ann', 'whatsapp_links/1', 'admin_log/1', 'analysis_usage/1']) for (const op of ['get', 'list', 'create', 'update', 'delete']) no(`${op} ${at}`, op, at, ann, { uid: 'ann', extra: 999 })
yes('a report', 'create', 'reports/pub_bo2', { uid: 'bo2' }, { reporterId: 'bo2', authorId: 'ann', postId: 'pub', reason: 'spam', status: 'open', createdAt: 'now' }); no('a report as Ann', 'create', 'reports/pub_ann', eve, { reporterId: 'ann', authorId: 'ann', postId: 'pub', reason: 'spam', status: 'open', createdAt: 'now' })
no('taking Ann’s username', 'update', 'usernames/ann', eve, { uid: 'eve' }); no('deleting it', 'delete', 'usernames/ann', eve)
console.log(`${n - bad} of ${n} rules checks pass`)
assert.equal(bad, 0)
