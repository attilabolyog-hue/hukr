# Hukr

Ukrán nyelvtanuló webapp magyaroknak. Ingyenes, nincs benne reklám, előfizetés vagy bejelentkezés.

**Megnyitás:** https://attilabolyog-hue.github.io/hukr/

## Telepítés iPhone-ra

1. Nyisd meg a linket Safariban.
2. Megosztás gomb, majd „Főképernyőhöz adás”.
3. Indítsd el az új ikonról. Emlékeztetőt csak így tud küldeni.

A leckék hangja az első megnyitáskor töltődik le, egységenként kb. 2,5 MB. Utána internet nélkül is megy minden, a beszédfelismerést kivéve. A Beállításokban egyszerre is letölthető az összes hang.

## Mi van benne

- 52 egység a betűktől a hétköznapi beszélgetésig: köszönés, család, bolt, utca, busz, vonat, orvos, kórház, gyógyszertár, ünnepek, munka, tervek
- több mint 2100 tanult szó és mondat, mindegyik példamondattal, plusz kb. 8500 szavas szótár hangsúllyal és ragozott alakokkal
- 40 nyelvtani oldal: nemek, esetek, igeidők, igeszemlélet, számok, udvarias megszólítás
- 52 elágazó párbeszéd, amelyben hangosan kell válaszolni, és 52 rövid történet
- 24 helyzet kifejezéstára (bolt, busz, orvos, vészhelyzet és mások), külön „ezt mondod” és „ezt hallod” listával
- kárpátaljai szavak és köszönések, hogy a helyi beszédet is értsd
- betűtanítás, hasonló hangok megkülönböztetése, hangsúlygyakorlás
- játékok: hallásbingó, keresztrejtvény, szókereső, időre menő kör
- női és férfi hang, lassított lejátszás

## Hogyan tanít

- **Ismétlés a felejtés előtt.** Az FSRS ütemező kártyánként számolja, mikor kell visszahozni egy szót.
- **Először felismered, aztán te mondod ki.** Két sikeres nap után a kártya átvált magyarról ukránra.
- **Beszéd minden leckében.** A telefon beszédfelismerője ellenőrzi, amit mondasz. Ha nem elérhető, felveszed magad, és összehasonlítod a mintával.
- **Kész mondatok és cserélhető minták**, nem magányos szavak.
- **Nyelvtan példából**, rövid szabállyal, aztán azonnal használva.
- **Szintek.** Könnyű, rendes és nehéz mód. Ha sokáig jól vagy rosszul megy, az app javasolja a váltást.

## Adatvédelem

A haladás a telefonon marad. Naponta egyszer készül róla biztonsági mentés egy véletlen azonosítóhoz kötve, név és e-mail nélkül. A beszédfelismerést a böngésző végzi, a hangodat az app nem tárolja a szerveren.

## Fejlesztés

```bash
cd app
npm install
npm run dev        # fejlesztői szerver
npm test           # tesztek
npm run build      # kész app a dist mappába
```

- `content/`: a teljes tananyag szövegfájlokban. Egy egység egy fájl, a formátumot a `content/FORMAT.md` írja le.
- `tools/`: ellenőrzők (hangsúly, szóalakok, nyelvtani egyezés), hanggyártás, adatépítés, gépi tanuló a teszteléshez.
- `app/`: Preact és TypeScript, Vite-tal építve.
- `supabase/`: az emlékeztetők és a mentés szerveroldala.

A tananyagot gép írta és szótárakkal ellenőrizte. Anyanyelvi lektor még nem látta végig. Ha hibát találsz, nyiss egy issue-t.

## Köszönet

- Hangok: [HolosTTS](https://huggingface.co/patriotyk/HolosTTS) (MIT), az [OpenTTS](https://huggingface.co/Yehor) Lada és Mykyta hangjával (Apache 2.0)
- Szótár: a címszavak és az alakok a [VESUM](https://github.com/brown-uk/dict_uk) (CC BY-NC-SA 4.0) és a [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (CC BY-SA 4.0) alapján készültek, a magyar jelentések saját munka. A `content/dict.txt` emiatt CC BY-NC-SA 4.0 alatt használható.
- Betűtípus: a [Fixel](https://github.com/MacPaw/Fixel) (OFL 1.1) módosított változata, ukrán hangsúlyjellel
- Ismétlésütemező: [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) (MIT)
