# A szerelő munkanapja

## Cél
Az új nézetben egy pillantással látszódjon a napi beosztás, a soron következő helyszín, a munka és a berendezés. A telefonhíváshoz, útvonalhoz és a munka megnyitásához egy érintés elég legyen.

## Jelenlegi működés
A Munkanap a teljes naptár időpontjaiból olvas. A kijelölt munkára vonatkozó cím és műveletek eddig csak széles képernyőn jelentek meg. A telefonos munkasor egyből a munkaoldalra visz.

## Megváltoztathatatlan szabályok
A klasszikus kezdőlap, a nézetváltó, a meglévő menüpontok, a teljes naptár, a lapozás és a munkaoldal elérése megmarad. Egy ügyfél több munkája külön kezelendő. Alternatívákat nem adunk össze. A felület nem zár le, nem ütemez és nem küld automatikusan semmit.

## Adatmodell
Csak megjelenítés. Nincs új adatbázismező, lekérdezés, jogosultság, migráció vagy környezeti változó.

## Implementációs lépések
1. A napi lista, a munkatípus és a következő időpont összekapcsolása.
2. Klímás ábra, ikonok és helyszíni gyorsműveletek mindkét témában. A csökkentett mozgás beállításának tiszteletben tartása.
3. Ellenőrzés hosszú mezőkkel, üres és szűrt listával, klasszikus visszaváltással.

## Ellenőrzés
Célzott tesztek, teljes helyi tesztfutás, TypeScript és build, valamint telefonos és asztali böngészőpróba kizárólag mintaadatokkal.

## Visszaállítás
A felületi változtatás visszavonható az előző, aa4a862 verzióra. Az ügyfelek, a dokumentumok, az időpontok és a készletek ettől nem változnak.

## Eredmény
A munkakártya a kiválasztott időpont címét, státuszát és készülékeit használja. Az ügyféljegyzet a helyszínek között közös. A szerelési anyagok a mentett tételekből jelennek meg. A mérőóra a listában látható szűréshez tartozó összes munka készültségét mutatja. Üres napon a következő nyitott munkanap választható.

## Helyi ellenőrzés
- A TypeScript-ellenőrzés és a Next.js kiadási build sikerült helyi tesztbeállításokkal.
- A teljes tesztfutásban 1792 teszt sikerült. A két, külön PostgreSQL-másolatot igénylő teszt kimaradt. A célzott kilenc teszt a végleges felirattal is sikerült.
- A tényleges komponensek próbája 320–1520 képpontos szélességeken, két színtémában, kizárólag mintákkal futott. A keresés, a napi és heti váltás, az anyaglista, a lapozás, a nézetváltás és a csökkentett mozgás beállítása működött.
- Az offline előnézetben a hívás és az útvonal csak bemutatóként működik. Az éles ügyféladatokat a próba nem olvasta és nem módosította.
