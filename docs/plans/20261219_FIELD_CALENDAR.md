# Heti és havi szerelői naptár

## Cél
A Munkanap nézet naptára alapból hetet mutat. A kiválasztott dátumot a havi rács és a napi program is követi. Telefonon a hét napjai és a teljes hónap vízszintes görgetés nélkül olvashatók.

## Jelenlegi működés
A kezdőlap és az időpontfoglalás közös naptárt használ. Az eredeti naptár telefonon hosszú egyoszlopos listává válik. A hónapváltás átugorhat egy rövidebb hónapot.

## Megváltoztathatatlan szabályok
Marad a klasszikus kezdőlap, a foglalási dátumválasztó, a több helyszín, a gyorsfoglalás, a kézi és automatikus Google Naptár, a jogosult SMS-műveletek és a szinkronállapot. Böngészés nem indít küldést, mentést vagy időpontváltozást.

## Adatmodell
Az új nézet a meglévő szűrt időpontokat használja. Nincs adatbázis- vagy jogosultságváltozás.

## Implementációs lépések
1. Teljes hetek megjelenítése helyi időben. Hónapváltáskor a nap igazítása a célhónap hosszához.
2. Közös dátum a Munkanappal, heti és havi áttekintés, naphoz tartozó időrendi lista. Külön gomb az új időponthoz.
3. Azonos küldési és naptári műveletek a két kezdőlaphoz. Az időpontválasztó elkülönítése a böngészéstől.

## Ellenőrzés
Két helyi PostgreSQL-próba, teljes tesztcsomag, típusellenőrzés és build. Mobil és asztali böngészőpróba mintaadatokkal, majd a jóváhagyott kiadás ellenőrzése.

## Visszaállítás
Az előző kiadás visszaállítása kizárólag alkalmazáskódot érint. Nincs adatbázis-migráció vagy új beállítás.

## Eredmény
Heti nézetben az időpontra kattintva rögtön megnyílik az adott munka. A dátumra kattintva a kiválasztott nap részletei jelennek meg. A havi rácsban a darabszám mellett színjelölés mutatja a munka típusát. A napi lista tízesével bővíthető.

Mindkét korábban kimaradt próba lefutott a visszaállított helyi másolaton. Az altesztekkel együtt 15 ellenőrzés sikerült. A normál alkalmazástesztekből 1798 sikerült. A két külön futtatott teszt a normál futásban ki van hagyva. A 22 célzott próba, a TypeScript és a kiadási build a végleges változaton is sikerült. A böngészőpróba 15 képernyőszélességen, két színtémában, heti és havi nézetben futott mintaadatokkal, küldés nélkül. A Google Naptár és az SMS éles küldését a felületi teszt nem hívta meg.

## Módosított fájlok
- `docs/plans/20261219_FIELD_CALENDAR.md`
- `src/app/layout.tsx`
- `src/app/field-calendar.css`
- `src/app/page.tsx`
- `src/components/alinflow/CalendarPanel.tsx`
- `src/components/alinflow/FieldCalendar.tsx`
- `src/components/alinflow/WorkdayPanel.tsx`
- `src/lib/alinflow/calendar.ts`
- `tests/field-calendar.test.cjs`
