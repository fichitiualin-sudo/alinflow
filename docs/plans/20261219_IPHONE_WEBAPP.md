# AlinFlow az iPhone Főképernyőjén

## Cél
Saját ikonnal, önálló ablakban induljon a meglévő AlinFlow. A telepítés lépései az iPhone böngészőjében bejelentkezés előtt és a Beállításokban legyenek elérhetők.

## Jelenlegi működés
A Next.js alkalmazás egyetlen kezdőlapról indul. A belépés és a munkaterület betöltése külön állapot. A felület saját Vissza gombokat és alsó navigációt használ.

## Megváltoztathatatlan szabályok
Az indítás címe mindig a gyökérútvonal. Ügyfélazonosító, munkaterület, munkamenet vagy visszatérési kód nem kerülhet a telepítési adatokba. A jogosultságok, a meglévő nézetek, az időpontok és a dokumentumok változatlanok. Nem tárolunk offline ügyféladatokat és nem küldünk újra műveleteket.

## Adatmodell
Nincs migráció, új környezeti változó vagy módosított adatkapcsolat.

## Implementációs lépések
1. Alkalmazásleírás és iPhone-metaadatok a meglévő Next.js szerkezetben. Önálló, átlátszóság nélküli ikonok.
2. Arculatos nyitókép a jelenlegi betöltési állapotok idejére. Összecsukható telepítési útmutató az iPhone böngészőjében.
3. Ellenőrzés kizárólag helyi tesztbeállításokkal és bejelentkezés nélküli nyilvános ellenőrzéssel.

## Ellenőrzés
Tesztcsomag, TypeScript, kiadási build, képernyőméretek és témák, ikonformátumok, indítási cím és címkék ellenőrzése.

## Visszaállítás
Az előző verzió visszatelepíthető adatbázismódosítás nélkül. Az iPhone-on hozzáadott ikon a készüléken távolítható el.

## Eredmény

Az ikonon két sorban jelenik meg az AlinFlow név. Induláskor és a belépési képernyőn egy sorban látható. A telepítési útmutató az iPhone böngészőjében nyitható le. Önálló ablakban rejtve marad. A használathoz internetkapcsolat kell.

## Ellenőrzések eredménye

- A TypeScript-ellenőrzés és a kiadási build helyi tesztbeállításokkal sikerült.
- 1801 teszt sikerült. A két külön adatbázisteszt a helyi másolaton is lefutott, mind a 15 ellenőrzés sikerült. A vizsgált táblák rekordszáma és az ideiglenes adatbázisok száma változatlan maradt.
- WebKitben és Chrome-ban ellenőriztem a belépési képernyőt, a világos és sötét megjelenést, a telefonos és asztali elrendezést, az útmutatót és a szimulált önálló módot. Fizikai iPhone-on a telepítést még ellenőrizni kell.

## Módosított fájlok
- `docs/plans/20261219_IPHONE_WEBAPP.md`
- `public/apple-touch-icon.png`
- `public/icons/alinflow-192.png`
- `public/icons/alinflow-512.png`
- `public/icons/alinflow.svg`
- `src/app/globals.css`
- `src/app/layout.tsx`
- `src/app/manifest.ts`
- `src/app/page.tsx`
- `src/components/alinflow/HomeScreenApp.tsx`
- `src/components/alinflow/LoginScreen.tsx`
- `src/components/alinflow/SettingsPanel.tsx`
- `tests/iphone-home-screen.test.cjs`
