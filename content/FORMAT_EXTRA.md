# Formats of the extra packs

The "Hard rules" of `FORMAT.md` apply everywhere (stress marks U+0301 on every word with 2+ vowels, Cyrillic only, apostrophe ’, the learner is a man, natural tegező Hungarian). Columns are separated by ` | `, translations by ` = `. `//` starts a comment. Files are UTF-8 with LF.

## content/alphabet.txt
Six groups in teaching order; every reading word uses only letters met so far.
```
# 1 | Amit már ismersz | Ugyanúgy néz ki, és majdnem ugyanúgy szól, mint nálunk.
letter: А а | á, mint az „apa” hosszú párja, de rövid | rövid tipp a kiejtéshez, max 25 szó | ма́ма = anya | так = igen | а́втор = szerző
read: ма́ма = anya
```
12 `read:` lines per group, real and useful words, internationalisms welcome.

## content/sounds.txt
```
# pair | и | і | Tipp magyarul, hogyan képezd a két hangot, max 45 szó.
бик = bika | бік = oldal
# stresspair | Ugyanaz a szó, más hangsúly, más jelentés.
за́мок = vár | замо́к = zár
# stresswords | Koppints a hosszú szótagra.
вода́ = víz
```
`pair` blocks: real minimal or near-minimal pairs (say so with a trailing ` | near` when they differ in more than the sound), 10 per contrast. Contrasts: и/і, г/х, г/ґ, т/ть, н/нь, л/ль, с/ш, ш/щ, з/с (voicing at the word end), ж/дж or з/дз, у/і only if useful. `stresspair`: 15 to 20 pairs. `stresswords`: 80 frequent words whose stress is NOT on the first syllable (60) or is (20).

## content/grammar.txt
Reference pages, one per topic, in Hungarian, short and exact.
```
# g03 | A főnevek neme | A0 | u03
text: Legfeljebb 90 szó, tegező, lényegre törő.
table: vége | nem | példa
row: mássalhangzó | hímnem | брат, дім
ex: Це моя́ ма́ма. = Ez az anyukám.
tip: Egy mondat, ami a leggyakoribb magyar hibát előzi meg.
```
A page may have several `table:` blocks (each starts a new table) and 3 to 6 `ex:` lines.

## content/phrasebook.txt
Real-life phrasebook by situation, for quick use on the spot.
```
# p01 | Vészhelyzet | 🆘
say: Допоможі́ть, будь ла́ска! = Segítsenek kérem! | mikor, hogyan (max 10 szó, lehet üres)
hear: Що ста́лося? = Mi történt? |
```
`say:` what he says, `hear:` what he is likely to hear. 28 to 40 lines per situation, most useful first.

## content/zakarpattia.txt
```
# words | Tájszavak az asztalnál és a faluban
крумплі́ | карто́пля | krumpli | magyar eredetű, sokan mondják
# greetings | Köszönések
uk = hu | mikor
# culture | Szokások
tip: Egy vagy két mondat magyarul.
```
`words` columns: dialect word | standard Ukrainian | Hungarian | note. These are "understand only".

## content/mystory.txt
Eight topics for rehearsed personal monologues; each has 7 to 9 sentences with slots he can swap for his own facts.
```
# s01 | Ki vagyok? | u05
Мене́ зва́ти {Марк}. = {Márknak} hívnak. |
Мені́ {три́дцять два ро́ки}. = {Harminckét} éves vagyok. | два́дцять ві́сім ро́ків = Huszonnyolc ; со́рок оди́н рік = Negyvenegy
```
