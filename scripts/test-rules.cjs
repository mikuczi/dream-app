// Runs follow-graph cases against firestore.rules on Google's rules engine (no emulator needed).
// Run: FIREBASE_TOOLS=<path to firebase-tools package> node scripts/test-rules.cjs firestore.rules (needs firebase login)
const P = process.env.FIREBASE_TOOLS;
const { requireAuth } = require(P + '/lib/requireAuth');
const { Client } = require(P + '/lib/apiv2');
const acc = require(P + '/lib/auth').getGlobalDefaultAccount();
const src = require('fs').readFileSync(process.argv[2], 'utf8');
const D = '/databases/(default)/documents';
const who = (uid, provider = 'google.com') => ({ uid, token: { firebase: { sign_in_provider: provider } } });
const C = (name, expectation, auth, method, path, data, existing) => ({ name, tc: { expectation, request: { auth, method, path: D + path, ...(data ? { resource: { data } } : {}), time: new Date().toISOString() }, ...(existing ? { resource: { data: existing } } : {}) } });
const cases = [
  C('a follows b: a’s entry in b’s followers', 'ALLOW', who('a'), 'create', '/users/b/followers/a', { followerUid: 'a', followerName: 'A' }),
  C('a cannot add c to b’s followers', 'DENY', who('a'), 'create', '/users/b/followers/c', { followerUid: 'c', followerName: 'C' }),
  C('a cannot follow herself through the followers rule', 'DENY', who('a'), 'create', '/users/a/followers/a', { followerUid: 'a', followerName: 'A' }),
  C('anonymous phone account cannot follow', 'DENY', who('x', 'anonymous'), 'create', '/users/b/followers/x', { followerUid: 'x', followerName: 'X' }),
  C('b reads her own followers', 'ALLOW', who('b'), 'get', '/users/b/followers/z'),
  C('a member reads b’s followers (count on profile)', 'ALLOW', who('a'), 'get', '/users/b/followers/z'),
  C('a member reads b’s following (count on profile)', 'ALLOW', who('a'), 'get', '/users/b/following/z'),
  C('anonymous cannot read b’s followers', 'DENY', who('x', 'anonymous'), 'get', '/users/b/followers/z'),
  C('a member cannot write b’s following', 'DENY', who('a'), 'create', '/users/b/following/a', { targetUid: 'a' }),
  C('a member still cannot read b’s dreams', 'DENY', who('a'), 'get', '/users/b/dreams/z'),
  C('a can send b a follow notification', 'ALLOW', who('a'), 'create', '/users/b/notifications/follow_from_a', { id: 'follow_from_a', type: 'follow', fromUserId: 'a', fromUserName: 'A', read: false, createdAt: 'x' }),
  C('a cannot put herself in her own following', 'DENY', who('a'), 'create', '/users/a/following/a', { targetUid: 'a' }),
  C('a follows b: her own following entry', 'ALLOW', who('a'), 'create', '/users/a/following/b', { targetUid: 'b' }),
  C('an old self-follow can still be deleted', 'ALLOW', who('a'), 'delete', '/users/a/following/a'),
  C('b removes a follower', 'ALLOW', who('b'), 'delete', '/users/b/followers/a'),
  C('a still writes her own dreams', 'ALLOW', who('a'), 'create', '/users/a/dreams/d1', { title: 'x' }),
  C('a unfollows: removes her own entry', 'ALLOW', who('a'), 'delete', '/users/b/followers/a'),
  // Dream matches (28 Dec 2026): may I see whether b blocked me, and nothing more
  C('a checks whether b blocked her', 'ALLOW', who('a'), 'get', '/users/b/blocked/a'),
  C('a cannot check whom else b blocked', 'DENY', who('a'), 'get', '/users/b/blocked/c'),
  C('a cannot list b’s blocks', 'DENY', who('a'), 'list', '/users/b/blocked/any'),
  C('a cannot write into b’s blocks', 'DENY', who('a'), 'create', '/users/b/blocked/a', { createdAt: 'x' }),
  C('anonymous cannot check blocks', 'DENY', who('a', 'anonymous'), 'get', '/users/b/blocked/a'),
  C('b still reads and writes her own blocks', 'ALLOW', who('b'), 'create', '/users/b/blocked/c', { createdAt: 'x' }),
  C('author marks her public post as not matchable', 'ALLOW', who('a'), 'update', '/feed/p1', { authorId: 'a', visibility: 'public', noMatch: true }, { authorId: 'a', visibility: 'public' }),
  C('someone else cannot mark a post not matchable', 'DENY', who('c'), 'update', '/feed/p1', { authorId: 'a', visibility: 'public', noMatch: true }, { authorId: 'a', visibility: 'public' }),
  C('a member reads the public wall (where matches come from)', 'ALLOW', who('c'), 'list', '/feed/any'),
  // People search: public cards
  C('a saves her own search card', 'ALLOW', who('a'), 'create', '/profiles/a', { name: 'Ada', username: 'ada', photoURL: null, findable: ['a', 'ad', 'ada'], dreams: 2, themes: ['water'], updatedAt: 1 }),
  C('a cannot write b’s card', 'DENY', who('a'), 'create', '/profiles/b', { name: 'Ada', username: 'ada', photoURL: null, findable: ['a', 'ad', 'ada'], dreams: 2, themes: ['water'], updatedAt: 1 }),
  C('no email on a card', 'DENY', who('a'), 'create', '/profiles/a', { ...{ name: 'Ada', username: 'ada', photoURL: null, findable: ['a', 'ad', 'ada'], dreams: 2, themes: ['water'], updatedAt: 1 }, email: 'a@x.com' }),
  C('no birthday on a card', 'DENY', who('a'), 'create', '/profiles/a', { ...{ name: 'Ada', username: 'ada', photoURL: null, findable: ['a', 'ad', 'ada'], dreams: 2, themes: ['water'], updatedAt: 1 }, dob: '1990-01-01' }),
  C('no dream text on a card', 'DENY', who('a'), 'create', '/profiles/a', { ...{ name: 'Ada', username: 'ada', photoURL: null, findable: ['a', 'ad', 'ada'], dreams: 2, themes: ['water'], updatedAt: 1 }, transcript: 'x' }),
  C('no in-app photo on a card', 'DENY', who('a'), 'create', '/profiles/a', { ...{ name: 'Ada', username: 'ada', photoURL: null, findable: ['a', 'ad', 'ada'], dreams: 2, themes: ['water'], updatedAt: 1 }, photoURL: 'data:image/png;base64,x' }),
  C('a member reads b’s card', 'ALLOW', who('a'), 'get', '/profiles/b'),
  C('anonymous phone account cannot search people', 'DENY', who('x', 'anonymous'), 'get', '/profiles/b'),
  C('a removes her card (not findable)', 'ALLOW', who('a'), 'delete', '/profiles/a'),
  C('a cannot remove b’s card', 'DENY', who('a'), 'delete', '/profiles/b'),
];
(async () => {
  await requireAuth({ user: acc.user, tokens: acc.tokens });
  const c = new Client({ urlPrefix: 'https://firebaserules.googleapis.com', apiVersion: 'v1', auth: true });
  const r = await c.post('/projects/dream-app-42fba:test', { source: { files: [{ name: 'firestore.rules', content: src }] }, testSuite: { testCases: cases.map(x => x.tc) } });
  let fail = 0;
  (r.body.testResults || []).forEach((t, i) => { const ok = t.state === 'SUCCESS'; if (!ok) fail++; console.log(ok ? 'ok  ' : 'FAIL', cases[i].name, ok ? '' : JSON.stringify(t.debugMessages || t.errorPosition || t)) });
  if (r.body.issues) console.log(JSON.stringify(r.body.issues));
  console.log(fail ? `${fail} failed` : `all ${cases.length} passed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERR', e.message, JSON.stringify(e.context?.body || '')); process.exit(1) });
