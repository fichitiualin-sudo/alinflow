# Biztonságos munkanap és követhető ügyféltörténet

## Cél
A december 19-i áttekintés 14 pontjának megvalósítása külön helyi ágon. A napi lista, az ajánlatok és a készlet ugyanazt a munkát kövessék.

## Jelenlegi működés
A page.tsx koordinálja az időpontokat, ajánlatokat, készletet, dokumentumokat és a beállításokat. Több művelet a böngésző korábban betöltött adataira vagy az ügyfél fő munkájára támaszkodik.

## Az előkészítés szabályai
A helyi kipróbálás során nincs éles írás, automatikus lezárás, adatjavítás, küldés, telepítés vagy feltöltés. A korábbi munkákat, aláírásokat, ajánlatokat, nyugtákat, kézi árakat és időpontokat meg kell őrizni. Az adatok munkaterületenként maradnak elkülönítve. Elavult vagy hiányzó adatot nem tekintünk nullának.

## Adatmodell
A változások visszafelé olvashatóak. A szükséges szerveroldali védelem külön, ismételhető helyi SQL-ben készül. A régi rekordokat nem töltjük vissza találgatással. Semmilyen éles sémamódosítás nem fut.

## Implementációs lépések
1. Az időpontütközés és dokumentumlezárás védelme.
2. Elfogadott alternatíva, rögzített ár, készlethiba és ismételt betöltés.
3. Ajánlati előzmények, piszkozat, kézbesítési állapot és csoportos dokumentumolvasás.
4. Mobilos munkanap, teendők, lejárt időpontok és SMS.
5. Kapcsolatok, beállítások, értesítések, export és jogosultsági határok.

## Ellenőrzés
Célzott adatépségi próbák kitalált adatokkal, majd npx tsc --noEmit, npm test és npm run build. A mobilos és asztali megjelenés külön ellenőrzendő. Éles adatkapcsolat és éles küldés nélkül dolgozunk.

## Visszaállítás
A kiinduló verzió a 47f6528 commit. A külön ág elhagyása nem érinti az eredeti munkapéldányt. Az esetleges későbbi kiadás előtt adatbázismentés és visszaállítási próba kell. Visszaállításkor az újonnan mentett tartalmakat is meg kell őrizni.

## Mit lehet kipróbálni?

| Terület | Ellenőrzési helyzet és elvárt eredmény |
|---|---|
| 1. Naptár | Két ablakból ugyanarra az időre mentve az ütköző mentés leáll. A közvetlenül utána kezdődő időpont menthető. A szerver munkaterületenként egy naptárral számol. |
| 2. Aláírt munkalap | Hiányzó mentett nyilatkozatnál nem zárható le az érintett telepítés. A munkalap külön megnyitható. Az aláírt változat korábbi tartalmát újraszerkesztéskor külön előzmény őrzi. |
| 3. Ajánlatválasztás | Több alternatíva esetén az időpontnál külön ki kell választani az elfogadott gépet. A forrásajánlat megmarad, az elfogadott példány külön rögzül. A normál többgépes ajánlat összeadása változatlan. |
| 4. Készlethiba | Az utolsó közös, sikeres betöltéshez tartozó állapot látszik, amíg az anyagok és a készülékek ismét együtt frissülnek. Hiányos adatokból nem lehet készletet felülírni. |
| 5. Ajánlati előzmények | A Dokumentumokban egy ügyfél több küldése visszakereshető. A teendők között az utánkövetés külön marad. A nyugta nem pótolja a régi ajánlat tartalmát. |
| 6. Piszkozat és kézbesítés | További ajánlat ugyanabban a böngészőlapban, cégben és fiókban az ügyfélnél folytatható. A kézbesítést kézzel lehet lekérdezni a naplózott küldésnél. Resend olvasási jogosultság és a meglévő szerveroldali kulcsok szükségesek hozzá. |
| 7. Munkanap | Külön időpont külön sor. A napi lista, a mai és a holnapi teendők és a teljes naptár közös munkalistát használnak. A klasszikus nézet és a világos/sötét téma kapcsolható. |
| 8. Karbantartás | A következő egyeztetést nem takarja el a régi időpont. Külön lista jelzi a saját nyitott ügyeket. A korábbi átadások nézete csak a jogosult tulajdonos saját telepítéseit azonosítja. Átadásból nem következik teljesítés. |
| 9. SMS | Három klímából egy kijelölése egyes számú üzenetet eredményez. Új kijelölésnél az előző visszajelzést nem visszük át. Hibás kijelöléskor a többi ügyfél emlékeztetője elérhető marad. |
| 10. Raktári ár | A biztos és a becsült bruttó, szereléssel együtt számolt eladási ár elkülönül. A nulla forint érvényes ár marad. |
| 11. Kapcsolatok | A Google-kapcsolatok utolsó igazolt szinkronja megjelenhet. A Meta űrlap-ellenőrzése külön indítható. Az űrlap összesített jelentkezéseiből nem állapítható meg a tényleges kimaradások száma. Új űrlap ettől nem kap engedélyt. |
| 12. Beállítások | Két ablak külön mezőit össze lehet fésülni. Ugyanazon mező mentése megerősítést, a nyilatkozat egyidejű módosítása friss ellenőrzést igényel. A hibajelzés kézzel zárható be. |
| 13. Dokumentumtár | Az aktuális ügyféloldal ajánlatai közös lekérésekkel érkeznek. Nagy adatmennyiségnél további lapok töltődhetnek be. |
| 14. Excel | A tíz régi munkalap változatlanul választható. Külön kérhetők a naplózott ajánlatküldések és saját ügyfelenként legfeljebb 100 hívási esemény. A védett számlaküldési napló és az aláírt fájlok az exporton kívül maradnak. |

## Kiadás előtti adatvédelem

Új környezeti változó nem kell. Az új alkalmazáskód kiadása előtt a tesztelt adatbázis-módosításokat egy tranzakcióban kell telepíteni, majd ellenőrizni a jogosultságokat és az üzleti adatokat.

1. A célverzióhoz készíts ellenőrzött mentést. Az elkülönített visszaállításon ellenőrizd a jogosultságokat, az ajánlatok és tételek darabszámát, a dokumentumokat, a nyugtákat, a készleteket, az időpontokat és a két párhuzamos munkamenet viselkedését. A helyi mintaadatbázis ezt nem helyettesíti.
2. A `docs/sql/20261219_APPOINTMENT_INTERVAL_GUARD.sql` szükséges az új időpontmentéshez. A `save_scheduled_work` az ajánlatot és az időpontot egy tranzakcióban menti. Új ügyfél külön létrejöhet már a foglalás előtt. Ha az időpont ütközik, az ügyfél visszahívandó maradhat. Ne töröld, a javított időpontot a megmaradt ügyfélhez kell menteni.
3. A `docs/sql/20261219_SIGNED_WORK_REPORT_REVISIONS.sql` privát adatbázissémában őrzi a megváltozó aláírt munkalap korábbi sorát. Ez személyes adatot és aláírást tartalmazhat. A sémát nem szabad a Data API-nak kitenni. A mentés, a jogosult helyreállítás, az adatmegőrzési idő és az ügyféladatok kezelésének rendje az előzményekre is vonatkozzon. A korábban elveszett változatokat a védelem nem rekonstruálja.
4. A `docs/sql/20261219_SIGNED_INSTALLATION_CLOSURE.sql` a telepítés új lezárásakor ellenőrzi a mentett aláírt dokumentumpárt. A `docs/sql/20261219_OWN_HANDOFF_REVIEW.sql` a megszűnt átadások tulajdonosi listáját biztosítja. A listából nem lehet másik cég időpontját lezárni.
5. Mindegyik telepítő kétszeri futtatása után a meglévő üzleti soroknak változatlanul kell maradniuk. Hibánál a kiadás álljon meg. A visszaállításkor az előzmények és az új ügyféladatok megőrzése kötelező. Korábbi adatbázismentést nem szabad azóta keletkezett adatokra ellenőrizetlenül visszatölteni.

## Helyi ellenőrzés 2026. december 19-én

- A teljes alkalmazástesztben 1787 próba sikerült, 0 hibás, 2 kihagyva. A kihagyott két teszt visszaállított PostgreSQL-sémát és külön kapcsolatokkal végzett készletlezárási próbát igényel. A 20 külön SQL-tesztfájl mindegyike lefutott a helyi PGlite környezetben.
- A TypeScript-ellenőrzés és a helyi build sikerült. Mind a 33 statikus oldal elkészült helyettesítő nyilvános beállításokkal.
- A Munkanap komponenst mintaadatokkal, világos és sötét módban 320, 390, 768, 1024 és 1440 képpontos szélességen ellenőriztem. A név és cím szerinti keresés, a napi darabszám és a napváltás telefonos és asztali próbája sikeres. A többi nézet műveleteit forráskód-összehasonlítással és célzott tesztekkel vizsgáltam.
- A korábbi nyitott karbantartásokat senki nem zárta le ezzel a módosítással. Éles ügyféladatot, naptárat, számlát vagy készletet nem változtattam. Nem történt éles küldés, sémamódosítás vagy kiadás.
- Az élő szolgáltatások jogosultságait és az éles rendszeren egyszerre futó műveleteket a helyi ellenőrzés önmagában nem igazolja.

## Visszaállítási próba a kiadási engedély után

- A friss PostgreSQL-mentés tartalomjegyzéke és SHA-256 lenyomata ellenőrizve. A helyi, jelszóval védett visszaállításon a public és auth séma 72 táblájának soronként számolt tartalmi lenyomata egyezett az éles adatbáziséval. A külön fájltár fényképeiről csak a metaadatok részei a mentésnek.
- A két előzőleg kihagyott teszt az eredeti próbákkal 12 ellenőrzésen ment át. A négy SQL-módosítás kétszeri telepítése után a kibővített tesztek 15 ellenőrzése hibátlanul lefutott. A 72 tábla tartalma mindkét telepítés és a tesztek után is változatlan volt.
- Az egyidejű készletlezárások közül csak egy vonta le az utolsó készüléket. Külön kétkapcsolatos foglalási próbán az ütköző mentés visszagördült, a soron következő szabad időpont és az eredeti ajánlat két változata is megmaradt. Az elkülönített példányon nem futott időzített szinkronizálás.

## Módosított fájlok
A helyi változtatás pontos fájlneveit a verziókezelő rögzíti. A kiinduló verzióval a `git diff --name-status 47f6528 HEAD` paranccsal hasonlíthatók össze.
