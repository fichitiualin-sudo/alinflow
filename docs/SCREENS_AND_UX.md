# Képernyők és UX-szabályok

## Általános vizuális elvek

- sötét AlinFlow arculat;
- kevés, jól elkülönülő kártya;
- ne legyen felesleges nagy fejléc/modal az egyes panelek tetején;
- azonos funkció csak egyszer jelenjen meg;
- fő műveletek színei különüljenek el;
- gombok ne érjenek össze;
- hosszú magyarázó szövegek helyett rövid címke és egyértelmű művelet.

A műveleti értesítések mindkét témában világos hátteret, sötét szöveget és állapot szerinti keretet kapnak. A hibaüzenetek kézi bezárásig vagy a következő üzenetig maradnak láthatók. A többi értesítés öt másodperc után eltűnik, és kézzel is bezárható. Korábbi időzítő nem tüntethet el újabb üzenetet.

A kitölthető szöveges, számos, dátum- és választómezők finom keretet és enyhén eltérő hátteret kapnak mindkét témában. Az addig átlátszó ügyféladat- és jegyzetmezők belső térköze is jelzi a beviteli területet. Fókuszban türkiz keret és halvány külső gyűrű látszik; a letiltott mezők visszafogottak. A jelölés csak képernyőn jelenik meg, a nyomtatott dokumentumokat nem változtatja meg.

## Dashboard – mobil sorrend

Az új Munkanap nézet mellett a Klasszikus nézet is választható. A megjelenítési beállítást a böngésző jegyzi meg. A napi kereső az adott napon név és helyszín szerint szűr. A teljes ügyfélkereső külön elérhető. A heti és havi naptár, a térkép, a dokumentumok, az ajánlatok, a teendők, a raktár, az importok és a lezárt ügyfelek mindkét elrendezésből elérhetők. A lezáratlan régi karbantartások külön ellenőrzőlistára kerülnek, automatikus státuszmódosítás nélkül.

1. AlinFlow fejléc és `+ ügyfél` műveletek
2. Mai munkák és fő gyorsgombok
3. Naptár
4. Ügyfélkereső
5. Új érdeklődők
6. Raktár gyorsnézet
7. Facebook-érdeklődők
8. Meta/CSV import

## Dashboard – asztali elrendezés

A Raktár gyorsnézet a jobb oldali oszlop tetejére igazodjon. Ne csússzon az Új érdeklődők aljához. A fő tartalom használja ki a széles képernyőt, de ne nyúljon olvashatatlanul szélesre.

Az ügyfélkereső találati kártyáin a név, az elérhetőség és a klíma adatai a teljes szélességet használják. A státusz és a hozzá tartozó időpont külön, tördelhető sorban jelenik meg, alatta visszafogott érdeklődési dátummal. Ez az elrendezés a keskeny asztali oldalsávban is megmarad; a hosszú név vagy email nem lóghat ki a kártyából.

## Facebook-érdeklődők

A Facebook-panel a Dashboard fő blokkjai után jelenik meg, asztalon a CSV-import mellett, mobilon előtte. A kapcsolat hiányát vagy a beolvasás elérhetőségét jelzi. A „Beolvasás elérhető” csak a szerverbeállítás meglétét jelenti, nem igazolt automatikus Meta-kézbesítést.

Alapértelmezett szűrő „Feldolgozandó”, mellette „Összes”; 10 sor/oldal, legutóbbi beérkezés elöl. Soronként látható a név, település, klíma, elérhetőség, eredeti jelentkezési idő és az „Új érdeklődés”, „Ismételt érdeklődés” vagy „Ellenőrizendő” címke. Hiányzó adatoknál „Település nincs megadva”, illetve „Klíma nincs azonosítva” jelenik meg. Az ellenőrizendő sor rövid okot is mutat.

Az „Ügyfél megnyitása” csak kapcsolt ügyfélnél látható. A „Feldolgozva” gomb a naplósort jelöli meg, ügyfélstátuszt nem módosít. „Frissítés” gomb, látható lapon percenkénti frissítés és visszatéréskori ellenőrzés szolgálja az új beérkezések megjelenését. A „Korábbi jelentkezések beolvasása” megállítható, majd a megnyitott panelben folytatható; az összesítő külön mutatja az új ügyfeleket, ismételt érdeklődéseket, ellenőrizendő és már beolvasott tételeket.

Az új ügyfelek listájában és az ügyfél adatlapján az `Érdeklődés` rész mutatja a mentett igényt/klímát. Ez nem ajánlati tétel és nem készletfoglalás. Ismételt érdeklődés új klímája a külön Facebook-naplósorban látszik, a korábbi ügyfél-igényt nem írja át.

## Visszahívandók térképe

A Visszahívandó listában a „Térképen” gomb, illetve a főoldal Térkép nézetének „Visszahívandók” füle nyitja meg. Az időpont nélküli, Visszahívandó státuszú ügyfeleket mutatja; a jelölő településszintű, nem pontos lakcím. Az azonos településhez tartozó érdeklődők közös, darabszámos jelölőt kapnak. Név, település és érdeklődési klíma alapján kereshető; a kapcsolódó ügyféllista tízesével lapozható, az ügyfél közvetlenül megnyitható. A hiányzó vagy nem azonosítható településű ügyfelek külön is listázhatók.

Mindkét térképfül közös Google Maps megjelenítőt használ, azonos nagyító- és teljes képernyő gombokkal, térképmérettel és térkép/lista elrendezéssel. Mobilon a lista a térkép alatt, széles asztali nézetben mellette jelenik meg. Térképhibánál újrapróbálás érhető el, az ügyféllista továbbra is működik.

A gombostű felugró ablakában ügyfelenként közvetlen `Hívás`, `Útvonal` és `Ügyfél megnyitása` művelet érhető el mindkét térképen. Hiányzó telefonszámnál nincs üres híváslink. Visszahívandóknál az útvonal a megadott munkacímre/címre vezet, ennek hiányában a településre; nem a közelítő gombostű-koordinátára. Telepítéseknél a mentett helyszín-koordinátát használja, a felugró lista tízesével lapozható.

A visszahívandók felugró ablaka kompakt: a település neve egyszer, alatta egy ügyfél neve és érdeklődési klímája jelenik meg, ismételt darabszám-/állapotsor és „Csak a település ismert” mondat nélkül. Négy gomb két sorban: `Hívás`, `Útvonal`, `Ügyfél`, `Törlés`. Több ügyfél között egyesével lehet lapozni, látható sorszámmal, így a műveletek eléréséhez nem kell a kis ablakban görgetni. Ez a felugró ablak kivétel a tízes listaméret alól; a térkép melletti lista változatlan. A törlés az ügyfél adatlapjának megerősítést kérő, fotóvédelmet megőrző műveletét használja, védett az ismételt kattintás ellen, siker után a térkép nyitva marad; elutasítás vagy hiba nem távolítja el az ügyfelet.

A visszahívandó neve alatt az érdeklődés dátuma is látszik a felugró ablakban és a listában (`createdAt`, ennek hiányában `timeline.inquiredAt`, budapesti időzóna). Hiányzó vagy hibás dátumnál a sor kimarad. A bezárógomb a település sorába kerül, külön üres Google-fejléc nélkül. A térkép alatti hosszú gombostű-magyarázat nem jelenik meg; a GeoNames forrásmegjelölés megmarad.

A gombostűk a térképek egységesítése előtti eredeti alakot használják (`6a1ae37`, `MaintenanceMapPanel.tsx`): nyújtott csepp, sötét kontúr és nagy fehér közép, külső fehér szegély nélkül. A jelenlegi megjelenítési méret mindkét irányban a visszaállított alapméret 75%-a: asztalon 25,5×30 px, legfeljebb 640 px széles mobilnézetben 13,5×16,5 px, több bejegyzésnél mobilon 18×21 px. A korábbi alapméretek rendre 34×40, 18×22 és 24×28 px voltak. A kijelölt helyszín kontúrja befelé vastagodik, mérete változatlan. A mobilméretre váltás csak az ikonokat cseréli, a térképkivágást és a jelölőpéldányokat megtartja.

Minden külön helyszínt kicsi gombostű jelöl, közeli pontok összevonása nélkül, minden nagyításnál. Egy telepítés/ügyfél esetén színes fej és fehér pont látszik; egy helyhez tartozó több tételnél pontos darabszám jelenik meg. A gombostű színes feje az összes ottani karbantartási állapotot megtartja; a nagyon kis arányú állapot is látható szeletet kap. Koppintásra megjelenik minden állapot pontos darabszáma és a helyszín részletei. Visszahívandóknál településenként külön türkiz gombostű és több ügyfélnél darabszám jelenik meg. Sűrű területen a nagyítás segít a helyszínek elkülönítésében; a rendszer nem rejti el vagy vonja össze a szomszédos pontokat.

A „Telepített klímák” fül a mentett szerelési koordinátákat és karbantartási állapotokat mutatja. Az azonos koordinátájú telepítések közös jelölője is megőrzi az összes állapot színét és darabszámát. A helyszín kiválasztása szűri a tízesével lapozható listát; az egyes időpontok a felugró ablakból is külön megnyithatók. Az „Összes helyszín” gomb megszünteti a helyszín szerinti szűrést. Az állapotszűrők egyben színmagyarázatot adnak; a cím/név/klíma keresés, hiányzó koordináták keresése és az időpontonkénti „Nem kéri a karbantartást” beállítás megmarad.

A mentett, még el nem végzett karbantartási időpont lila „Egyeztetve” jelzést kap. Az egyeztetett dátum és idő a listában és a felugró ablakban is látszik. Több klímánál készülékenként külön jelenik meg az egyeztetés; ha másik készülék még esedékes, a helyszín ezt továbbra is jelzi. Az „Egyeztetve” szűrő és darabszáma ezeket a részlegesen egyeztetett telepítéseket is tartalmazza. Az azonos koordinátájú telepítések jelölőjén a lila szín a többi állapotszínnel együtt jelenik meg. Teljesítés után a meglévő zöld/esedékességi logika működik tovább; lemondás után az egyeztetett jelzés eltűnik.

A „Saját telepítés” és „Karbantartásra átvett” pipa közvetlenül az állapotszűrők folytatásában, azokkal azonos stílusban szerepel. Külön-külön szűrik ugyanazt a térképet és listát; mindkettő alapból be van kapcsolva. A böngésző felhasználónként és munkaterületenként megjegyzi a választást. Kikapcsoláskor adat és megbízás nem törlődik. A darabszámok a kiválasztott csoportokat és a keresést követik; a keresés az átadó nevére is működik. A „Besorolás” művelet az adott telepítés kártyáján nyit szerkesztőt, ahol az átvett kategóriához opcionális átadónév is menthető. Ez nem hoz létre munkaterületek közötti adatmegosztást.

A megjelenítő minden helyszín jelölőjét a Google optimalizált képrétegéhez kapcsolja, gyorsítótárazott PNG-ként. A mozgatást és a képernyőn kívüli képek kezelését maga a térkép végzi, alkalmazásoldali csoportosítás vagy képkockánkénti újraszámítás nélkül. A változatlan helyszínek jelölői megmaradnak; kijelölés vagy változatlan adatok visszaadása nem állítja vissza a nézetet. A térkép mellett/alatt levő ügyféllista billentyűzettel is használható.

## Ügyféladatok

Az adatkezelési tájékoztató beállításában a „Karbantartó partner” a partner teljes AlinFlow bejelentkezési email-címével kereshető. A találatból kiválasztott vállalkozás adatai automatikusan kitöltődnek, külön kézzel nem szerkeszthetők. Hiányos vállalkozási adatoknál a felület jelzi, mit kell a partnernek a saját beállításában pótolnia. A kiválasztást vagy eltávolítást a beállítások mentése véglegesíti, és csak a később aláírt tájékoztatókat érinti. Korábban kézzel megadott partner megmarad a cseréig vagy eltávolításig.

- a nagy felső ügyfél-fejléc/modal ne jelenjen meg;
- a telefonszám mellett legyen az egyetlen hívásgomb;
- az `Ajánlat / Időpont` legyen a fő továbbhaladási művelet;
- a státusz mellett vagy a kapcsolódó műveleteknél jelenjen meg a dátum;
- külön, állandó ügyfél-idővonal blokk nem szükséges.

## Irányítószám és település

- külön mezők;
- irányítószám beírásakor automatikusan töltse a települést;
- település beírásakor automatikusan töltse az irányítószámot, ha egyértelmű;
- ne jelenjen meg legördülő vagy sötét találati panel;
- a felhasználó felülírhatja a kitöltött értéket.

## Listák

- 10 tétel oldalanként;
- legfrissebb rekordok elöl, ahol időrendi lista indokolt;
- lapozáskor ne töltse újra az egész alkalmazást;
- dokumentumoknál csak az aktuális oldal részletes adatai töltődjenek.

### Raktár (2026-09-14)

A klíma- és anyagkészlet kivétel az általános lapozás alól: minden készlettétel egy folyamatos oldalon jelenik meg, közös név szerinti keresővel. Mindkét listán először a pozitív fizikai készletű tételek, majd a további tételek jelennek meg, csoportonként magyar betűrendben. A beszerzési egységár külön belső blokk, mindig bruttó összeggel; üresen „Nincs megadva”, a mentett nulla „0 Ft”. Nettó bevitel esetén a kijelzés 27% áfával számol, a mentett eredeti összeg és ártípus szerkesztéskor megmarad. Szerkesztése nem módosít készletet vagy eladási árat.

Felül a teljes klíma- és anyagkészlet bruttó beszerzési értéke, ebből a lefoglalt és a szabad rész látszik. A lefoglalt rész legfeljebb a tényleges fizikai készlet; a hiány figyelmeztetése továbbra is a tételnél jelenik meg. Hiányzó beszerzési ár esetén egyértelmű részösszeg-jelzés szükséges. A kereső nem módosítja az összesítőt. Az árak és az összesítő nyomtatáskor rejtettek. A korábbi „Raktár logika” és „Mit jelent?” kártyák nem szerepelnek a felületen.

## Naptár

A Beállítások Google Naptár blokkja mutatja a kapcsolt fiókot, a várakozó frissítések számát és az esetleges újraengedélyezési igényt. A tulajdonos/admin kapcsolhatja össze vagy szüneteltetheti a kapcsolatot. A fő naptár rövid állapotsort mutat; az automatikusan kezelt időpontoknál a kézi `+ Naptár` helyett szinkronjelzés látszik. A kapcsolás előtti időpontok kézi gombja megmarad. A háttérhibák nem írják felül az időpontmentés sikeréről szóló visszajelzést.

A heti és havi naptárban a felmérés rózsaszín, a karbantartás türkiz kártyát kap világos és sötét témában is. Ezeknél a lezárt vagy adminisztrációra váró állapotot kis szöveges jelvény jelöli, így a munka típusa lezárás után is felismerhető. A szerelési kártyák meglévő státuszszínei megmaradnak.

- az aznapi események kezdési idő szerint rendezve;
- az eseményen látszódjon a típus: Szerelés, Felmérés vagy Karbantartás;
- a rövid időpontok valós 1 órás tartományként jelenjenek meg;
- egyedi kezdési idő is megengedett;
- ütközést a mentés előtt jelezni kell.

## Munkafotók és sorozatszámok

A „Készülékadatok és adattábla-fotók” rész telepítésnél kizárólag a Munkafotók lenyíló részében jelenik meg, további belső lenyitás nélkül. Az időponthoz tartozó klímalistában nincs második belépési pont; a klímalista becsukásával a fotók és készülékadatok továbbra is elérhetők a Munkafotók alatt. Készülékenként közös Gyártó mező, külön Beltéri/Kültéri csoportban pontos típus, S/N és adattábla-fotók szerepelnek. A fotó „Adattábla beolvasása” gombja mindhárom adatot együtt javasolja: az egyedi találat csak az üres szerkesztett mezőt tölti ki, eltérő vagy több javaslat külön választható. Ellenőrzés után egyetlen mentés rögzíti a készülék adatait. A felismerés helyben történik, a nem olvasható adat kézzel pótolható. A karbantartási és felmérési munkák általános munkafotói változatlanul az adott időponthoz tartoznak.

## Dokumentumok és karbantartási napló

A munkaoldal lenyíló gombjai rövid, állandó címet és egységes vonalas SVG-piktogramot mutatnak, „megjelenítése” / „elrejtése” toldalék nélkül. Az ikonok nem emojik: egységes mérettel és vonalvastagsággal jelennek meg minden eszközön. A nyitott állapotot a plusz/mínusz jel és az akadálymentes állapotjelzés mutatja. A „Felmérési időpont”, a „Klímák karbantartási állapota”, a „Karbantartott klímák” és az „Időponthoz tartozó klímák” részletei csukva indulnak, másik munka megnyitásakor is. A szakaszok közötti térköz egységes, mobilon a Felhasznált anyagok és Dokumentumok között is.

A lezárási műveletek és a számlázási gombok ugyanezt az ikoncsaládot használják: aláírás, nyilvántartás, lezárás, időpontlemondás, számla és fizetési mód. Az ikonok mellett a művelet teljes felirata megmarad. Az NKVH külön kész/nincs kész jelzése és a teljesítés dátumai továbbra is láthatók.

A teljes lezárás köszönőemail-pipája a zöld gomb jobb oldalán, a nyíl helyén látszik, kis „Email” felirattal. A gomb mérete változatlan; a pipa önálló vezérlő, kapcsolása nem indítja a lezárást. A teljes magyarázat és az elérhetőség/letiltás oka a pipa akadálymentes nevében és súgójában olvasható.

A karbantartási napló legyen minimális:

- dátum;
- `Megtekintés` gomb;
- egyetlen `Új karbantartás` gomb a napló fejlécében.

A dokumentumok ne tűnjenek el attól, hogy más időponttípust választunk.

### Szabad időpont választása (2026-10-17)

A normál időpontoldal és a naptári gyorsrögzítés ugyanazt a választót használja: a munka óraszáma és a szabad ajánlott idősávok gombjai. A külön kezdésválasztó a felhasználó kérésére egyelőre rejtve marad; egy már mentett köztes kezdés továbbra is megjelenik és megőrizhető. A foglalt időbe nyúló kezdés nem szerepel a választékban. Dátum, típus vagy klímamennyiség változtatásakor a választék újraszámolódik. Ha a korábbi kiválasztás már nem fér el, új időpontot kell választani a mentéshez. A kijelzett idősáv, visszaigazoló email és Google Naptár közös időtartam-számítást használ.
