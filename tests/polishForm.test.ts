import test from 'node:test'
import assert from 'node:assert/strict'
import { formIn, countForms } from '../src/lib/polishForm.ts'
import { feminine } from '../src/i18n/pl/feminine.ts'
import { PL, PL_PLURALS } from '../src/i18n/pl/index.ts'
import { t, setPolishForm } from '../src/lib/i18n.ts'

test('the form comes from how somebody speaks about themselves', () => {
  assert.equal(formIn(['Śniło mi się, że byłam na dworcu i nie mogłam znaleźć pociągu.']), 'f')
  assert.equal(formIn(['Poszedłem do szkoły, a tam czekał mój brat.']), 'm')
  assert.equal(formIn(['Jestem najstarsza z rodzeństwa', undefined]), 'f')
  assert.equal(formIn(['Jestem zmęczony po pracy.']), 'm')
  assert.equal(formIn(['Chciałabym latać.']), 'f')
  assert.equal(formIn(['Chciałbym latać.']), 'm')
})

test('nothing is guessed: no names, no jobs, no nouns, and unclear stays unclear', () => {
  for (const s of ['Siedzę na sali i nie ma długopisu.', 'Śniło mi się morze.', 'Jestem Anna i mieszkam w Gdyni.', 'Jestem Kuba.', 'Jestem inżynierem, lekarzem i grafikiem.',
    'Stoję tyłem do drzwi, za stołem, pod kościołem, z całym zespołem.', 'Wołam ją, działam szybko.', 'I was at the station.', '']) assert.equal(formIn([s]), null, s)
  assert.equal(formIn(['Byłam na dworcu.', 'Byłem na dworcu.']), null)
  // One quoted line of somebody else doesn't turn it round
  assert.equal(formIn(['Poszedłem tam, widziałem ją i zapytałem, a ona: „byłam tu wczoraj”.']), 'm')
  assert.deepEqual(countForms('Byłam, poszłam, wołam'), { f: 2, m: 0 })
})

test('verbs become feminine by rule', () => {
  for (const [m, f] of [['Sen, który mi opowiedziałeś', 'Sen, który mi opowiedziałaś'], ['Po co tam poszedłeś?', 'Po co tam poszłaś?'], ['Do którego pokoju nie wszedłeś?', 'Do którego pokoju nie weszłaś?'],
    ['Poślizgnąłeś się czy puściłeś?', 'Poślizgnęłaś się czy puściłaś?'], ['Co wyniósłbyś pierwsze?', 'Co wyniosłabyś pierwsze?'], ['Co powiedziałbyś?', 'Co powiedziałabyś?'],
    ['Znowu byłeś mały.', 'Znowu byłaś mała.'], ['wyboru, którego nie podjąłeś', 'wyboru, którego nie podjęłaś'], ['Urodzony w nocy', 'Urodzona w nocy']]) assert.equal(feminine(m), f)
  assert.equal(feminine('Twój sen jest gotowy'), 'Twój sen jest gotowy')
  assert.equal(feminine('Polubił to ktoś jeszcze'), 'Polubił to ktoś jeszcze')
})

test('no line of the app speaks to a woman as to a man', () => {
  const left = /ł(eś|byś)(?!\p{L})|(?<!\p{L})(jesteś|byłaś|stajesz się|bywasz|być) (?!to |tam |tu |już |też )\p{L}+(ny|wy|ły|ty|szy|ry|ki)(?!\p{L})|(?<!\p{L})(czy|cię) sam(ego)?(?!\p{L})|\(a\) udostępnisz|jedynak(?!\p{L})|^(Urodzony|Najstarszy|Najmłodszy)/iu
  for (const line of [...Object.values(PL), ...Object.values(PL_PLURALS)]) assert.doesNotMatch(feminine(line), left)
})

test('names that are filled in are never changed', () => {
  const key = Object.keys(PL).find(k => k.includes('{name}'))!
  setPolishForm('f')
  assert.ok(!t(key, { name: 'Zrobiłeś' }).includes('Zrobiłaś'))
  setPolishForm(null)
})
