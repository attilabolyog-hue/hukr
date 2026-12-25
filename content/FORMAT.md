# Course content format (for authors)

Ukrainian course for ONE adult Hungarian man starting from zero. Goal: everyday conversation with his partner's family in Transcarpathia, plus shops, streets, transport, hospital. All explanations are in natural, informal (tegező) Hungarian. Ukrainian is modern standard Ukrainian, as people really speak it, not textbook-stiff.

One plain-text file per unit: `content/units/uNN.txt`, UTF-8, LF. Columns are separated by ` | `. A translation is separated by ` = `. Never use `|` or `=` inside a text. Lines starting with `//` are comments. Do not leave out a column: write an empty one instead (`| |`).

## Hard rules

1. **Stress**: every Ukrainian word with two or more vowels carries exactly one combining acute accent (U+0301) right after the stressed vowel: `ма́ма`, `Добри́день`. Words with one vowel carry none (`хліб`, `я`, `день`). This applies everywhere Ukrainian appears, also in forms, notes and options.
2. **Only Cyrillic letters inside Ukrainian words** (no Latin i, e, o, a, p, c, x, y). Apostrophe is `’` (U+2019): `п’ять`. No ы, э, ё, ъ.
3. **The learner is a man.** Everything he says is masculine: `я прийшо́в`, `я ра́дий`, `я був`. Other speakers use their own gender.
4. **Translations are what a Hungarian would really say**, not word by word. If the literal meaning helps, put it in the note.
5. **Known words**: an example, pattern, dialogue or story in unit N uses words from units 1..N (see `content/lexicon.txt`), plus names, internationalisms and at most 1 new word per 20.
6. **True and useful**: no absurd sentences. Each sentence is one he could say or hear this month. Vary the people: Оле́на, Іва́н, Марі́я, Богда́н, Яри́на, Миха́йло, Ната́лка, Васи́ль, ба́ба Га́нна, дід Степа́н. Never use the real names of the learner's family.
7. Polite form with strangers and older relatives is `ви` with lower-case inside a sentence.
8. Avoid Russianisms (`так` not `да`, `будь ла́ска`, `ді́йсно`, `напри́клад`, `насту́пний` for "next", `прийма́ти душ` is a calque: say `ми́тися в ду́ші`, etc.).

## Sections of a unit file

```
# u07 | Kérek egy kávét | A1 | 4
goal: Rendelsz egy kávézóban, és kéred a számlát.

## grammar
title: A tárgyeset nőnemben
rule: (at most 60 Hungarian words, one pattern, true as stated)
table: alapalak | tárgyeset
row: ка́ва | ка́ву
row: ча́шка | ча́шку
ex: Я п’ю ка́ву. = Kávét iszom.
trap: (one sentence: the mistake a Hungarian makes, and the right form)

## items
ка́ва | kávé | n.f | мн. ка́ви | Ця ка́ва ду́же смачна́. | Ez a kávé nagyon finom. | ☕ | 
пи́ти | inni | v | я п’ю, ти п’єш, вони́ п’ють; док. ви́пити | Я п’ю чай без цу́кру. | Cukor nélkül iszom a teát. | 🥤 | 
Мо́жна раху́нок? | Kérhetem a számlát? | phr | | Ви́бачте, мо́жна раху́нок? | Elnézést, kérhetem a számlát? | 🧾 | szó szerint: „lehet számla?”

## patterns
Мені́, будь ла́ска, {ка́ву}. = Nekem {egy kávét} kérek. | чай = egy teát ; во́ду = egy vizet ; борщ = egy borscsot ; моро́зиво = egy fagylaltot

## drills
Я ба́чу {Оле́ну}. = Látom Olenát. | Оле́на ; Оле́ні | tárgyeset: -а helyett -у

## dialog | A kávézóban | Bementél egy kávézóba Ungváron. | Rendelj egy italt, és fizess. | f
P: До́брий день! Що бу́дете? = Jó napot! Mit parancsol?
M: Kérj egy kávét! => До́брий день! Мені́, будь ла́ска, ка́ву. = Jó napot! Nekem egy kávét kérek. | ка́ву
P: З молоко́м чи без? = Tejjel vagy anélkül?
M: Tejjel kéred. => З молоко́м, будь ла́ска. = Tejjel kérem. | молоко́м >> Га́рний ви́бір! = Jó választás!
O: Tej nélkül kéred. => Без молока́, дя́кую. = Tej nélkül, köszönöm. | без >> До́бре, чо́рна ка́ва. = Rendben, fekete kávé.

## story | Egy reggel a kávézóban | f
Сього́дні неді́ля. = Ma vasárnap van.
q: Milyen nap van? | vasárnap | szombat | hétfő
```

### Header
`# id | Hungarian title | level (A0, A1, A2, B1) | week`

### items (36 to 42 lines)
Columns: `uk | hu | pos | forms | example uk | example hu | emoji | note`
- `pos`: `n.m n.f n.n n.pl v adj adv pron num prep conj part intj phr`. At least half of the items are `phr` (chunks of 2 to 6 words that can be used at once).
- `hu`: main meaning first, further accepted meanings after ` ; `.
- `forms`: nouns: `мн. ...` and, if irregular, the genitive (`род. ...`). Verbs: `я ..., ти ..., вони́ ...; док. ...` (perfective partner) or `недок. ...`. Adjectives: feminine, neuter, plural. Empty for phrases.
- `example`: a short natural sentence that contains the item (or for a phrase: the phrase in a mini-context). At most 7 words in A1, 10 in A2, 13 in B1. The example must differ from the item itself.
- `emoji`: exactly one, only if it really shows the meaning; else empty.
- `note`: at most 12 Hungarian words, only if useful: literal meaning, a similar Hungarian word, politeness, what he will hear in reply, a memory hook. Not for repeating the translation.

### patterns (5 to 6 lines)
A sentence with one `{slot}` on both sides, then 4 to 5 swaps `uk = hu` separated by ` ; `. Each swap must be grammatically right in the slot, in both languages, and the whole sentence must stay natural. This is the main speaking drill of the unit and must practise the grammar point.

### drills (8 lines)
`sentence with {right form} = hu | wrong ; wrong | reason in max 8 Hungarian words`. The wrong options are real forms of the same word that a Hungarian would pick. Exactly one option is right.

### dialog (one per unit; family units may have two)
Header: `## dialog | title | scene | task | partner voice (f or m)`. 8 to 12 turns, starting with `P:`.
- `P: uk = hu` partner line.
- `M: Hungarian cue => model answer uk = hu | keyword ; keyword >> optional reaction uk = hu` what the learner says. Keywords are the 1 to 3 word forms (as they occur in the model) that prove he was understood.
- `O:` right after an `M:` line is a second possible answer to the same turn (same syntax). Use one or two `O:` lines per dialogue at natural forks; the next `P:` line must fit every branch.
- Include one place where the partner says something a bit too hard and the learner's cue is to ask back or ask for a repeat, in about every second dialogue.

### story (one per unit)
Header: `## story | title | voice (f or m)`. 8 to 12 short sentences, `uk = hu`, one coherent mini-story from everyday life with recurring people. Then three questions `q: question | right answer | wrong | wrong` in Hungarian.
