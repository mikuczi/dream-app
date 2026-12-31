// The app's Polish, spoken to a woman. The dictionaries hold the masculine form ("opowiedziałeś"); this turns one of
// their lines into the feminine one ("opowiedziałaś"). Verbs follow rules, so a new line works by itself.
// Adjectives don't: a new "jesteś gotowy" has to be added to WORDS, and tests/polishForm.test.ts looks for forgotten ones.

const VERBS: [RegExp, string][] = [
  [/([Ww])szedłeś(?!\p{L})/gu, '$1eszłaś'],                  // wszedłeś → weszłaś
  [/szedłeś(?!\p{L})/gu, 'szłaś'],                           // poszedłeś → poszłaś
  [/ą(ł)(eś|byś)(?!\p{L})/gu, 'ę$1$2'],                      // przełknąłeś → przełknęłeś, the next rules finish it
  [/ó([a-zż]{1,2}łbyś)(?!\p{L})/gu, 'o$1'],                  // wyniósłbyś → wyniosłbyś
  [/łeś(?!\p{L})/gu, 'łaś'],
  [/łbyś(?!\p{L})/gu, 'łabyś'],
]

// Longer first: a line is searched from the top
const WORDS: [string, string][] = [
  ['Gdybyś się zatrzymał i odwrócił', 'Gdybyś się zatrzymała i odwróciła'],
  ['Jesteś najstarszy, środkowy, najmłodszy czy jedynak?', 'Jesteś najstarsza, środkowa, najmłodsza czy jedynaczka?'],
  ['najstarszy: odpowiedzialny, dowodzący, ten, który musiał', 'najstarsza: odpowiedzialna, dowodząca, ta, która musiała'],
  ['najmłodszy: czaruś, wolny', 'najmłodsza: czarująca, wolna'],
  ['cię samego: zgubionego, zostawionego, szukającego', 'cię samą: zgubioną, zostawioną, szukającą'],
  ['jedynak: swobodny wśród dorosłych, przywykły', 'jedynaczka: swobodna wśród dorosłych, przywykła'],
  ['rozjemca, łatwy do przeoczenia', 'rozjemczyni, łatwa do przeoczenia'],
  ['bywasz pomijany', 'bywasz pomijana'],
  ['Czytaj ich jako tego, kim byłaś', 'Czytaj ich jako tę, którą byłaś'],
  ['czy sam wybrałaś', 'czy sama wybrałaś'],
  ['jesteś spóźniony', 'jesteś spóźniona'], ['jesteś gotowy', 'jesteś gotowa'],
  ['byłaś mały', 'byłaś mała'], ['stajesz się mały', 'stajesz się mała'],
  ['Jesteś jedynakiem', 'Jesteś jedynaczką'], ['Jesteś najstarszy', 'Jesteś najstarsza'], ['Jesteś najmłodszy', 'Jesteś najmłodsza'],
  ['najstarszy z rodzeństwa', 'najstarsza z rodzeństwa'],
  ['być widziany', 'być widziana'], ['sam(a)', 'sama'],
  ['drugiego ciebie', 'drugą ciebie'],
  ['Świadomy śniący', 'Świadoma śniąca'], ['Typ śniącego', 'Typ śniącej'], ['typ śniącego', 'typ śniącej'], ['Przegląd śniącego', 'Przegląd śniącej'],
  // The signs
  ['pierwszy do boju, niecierpliwy, odważny', 'pierwsza do boju, niecierpliwa, odważna'],
  ['stały, uparty, wierny temu', 'stała, uparta, wierna temu'],
  ['dwie dusze, bystry', 'dwie dusze, bystra'],
  ['miękki w twardej skorupie', 'miękka w twardej skorupie'],
  ['ciepły, dumny, chcesz', 'ciepła, dumna, chcesz'],
  ['staranny, naprawiasz wszystko, surowy', 'staranna, naprawiasz wszystko, surowa'],
  ['sprawiedliwy, rozdarty', 'sprawiedliwa, rozdarta'],
  ['głęboki, skryty', 'głęboka, skryta'],
  ['niespokojny, szczery', 'niespokojna, szczera'],
  ['poważny, wspinasz się', 'poważna, wspinasz się'],
  ['inny, chłodny z zewnątrz', 'inna, chłodna z zewnątrz'],
  ['marzycielski, otwarty', 'marzycielska, otwarta'],
]
// Only at the start of a line, where they are about the person
const FIRST: [RegExp, string][] = [
  [/^Urodzony(?!\p{L})/u, 'Urodzona'], [/^urodzony(?!\p{L})/u, 'urodzona'],
  [/^Jedynak(?!\p{L})/u, 'Jedynaczka'], [/^jedynak(?!\p{L})/u, 'jedynaczka'],
  [/^Najstarszy(?!\p{L})/u, 'Najstarsza'], [/^Najmłodszy(?!\p{L})/u, 'Najmłodsza'], [/^najmłodszy(?!\p{L})/u, 'najmłodsza'],
]

const known = new Map<string, string>()

/** One line of the dictionary, said to a woman. Before names and other words are filled in, so those stay as they are. */
export function feminine(line: string): string {
  const have = known.get(line)
  if (have !== undefined) return have
  let said = line
  for (const [a, b] of VERBS) said = said.replace(a, b)
  for (const [a, b] of WORDS) said = said.split(a).join(b)
  for (const [a, b] of FIRST) said = said.replace(a, b)
  known.set(line, said)
  return said
}
