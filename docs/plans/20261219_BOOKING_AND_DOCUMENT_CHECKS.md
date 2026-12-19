# Időpont- és dokumentumvédelem

Helyi fejlesztés, éles futtatás nélkül. A jelenlegi mentőfüggvények és a munkaterületek jogosultságai megmaradnak. Az itt tárgyalt három szkriptet kizárólag helyi, mesterséges adatokon próbáltuk ki. A külön aláírt munkalap-előzményt és a kiadás teljes sorrendjét a [Munkanap terv](20261219_SAFE_WORKDAY.md) ismerteti.

## Egy későbbi kiadás előfeltételei

1. Ellenőrzött mentés és helyi visszaállítás után a visszaállított sémán próbáld ki az alábbi sorrendet. Ellenőrizd az aktív tagságot, az RLS-t és az eredeti mentőfüggvények elérhetőségét. A normál üzemi elkülönítési szint a PostgreSQL READ COMMITTED. Egy munkaterület egy naptárat jelent. Azonos telepítés külön többszörözött rekordjait ne vond össze automatikusan.
2. [Időpontvédelem és együttes mentés](../sql/20261219_APPOINTMENT_INTERVAL_GUARD.sql) szükséges a normál és a gyors időpontmentéshez. A meglévő save_quote_with_items és save_appointment_with_resources függvényeknek működniük kell. A save_scheduled_work egy tranzakcióban kezeli a forrásajánlat szükséges új változatát, az elfogadott ajánlatot, az időpontot és a naptári tükörrekordot. Ha az új függvény hiányzik, az űrlap megmarad, és az alkalmazás nem indít külön ajánlatcserét.
3. [Aláírt dokumentumok ellenőrzése](../sql/20261219_SIGNED_INSTALLATION_CLOSURE.sql) szükséges a szerveroldali lezárásvédelemhez. A korábbi lezárások változatlanul megmaradnak. Új teljes lezárásnál a munkaterület, az ügyfél, az időpont, a munkalap, az aláírás képe és ideje egyezzen a mentett nyilatkozattal. A régi, nem egyértelműen kapcsolt dokumentumokat külön ellenőrizd. Korábbi aláírást ne másolj új tartalomra.
4. A [korábbi átadások tulajdonosi listája](../sql/20261219_OWN_HANDOFF_REVIEW.sql) választható. Az alinflow_handoff_review adatbázisséma maradjon a Data API-n kívül. A publikus olvasófüggvény a bejelentkezett tulajdonosnak kizárólag a saját telepítései azonosítóit adja vissza. A lista a ténylegesen átadott és azóta megszűnt hozzáférésű telepítéseket mutatja. Sem a partner ügyféladataihoz, sem a partner időpontjaihoz nem ad hozzáférést. Az átadás nem igazolja, hogy egy munka elmaradt.

## Adatmegőrzés és hibakezelés

- A foglalási szkript az időpontok meglévő maintenance_origin, legacy_source_key és stock_deducted_at mezőit is használja. A lezárt történeti telepítések és a karbantartásra átvett külső klímák azonos vagy hiányzó kezdési idővel is rögzíthetők, és nem foglalnak helyet a saját naptárban. A valóban megtartott saját munka továbbra is foglalja az idősávját.
- Az ügyfélprofil szerkesztése külön folyamat. Időpontfoglaláskor a meglévő ügyfél elérhetőségeit és megjegyzéseit nem írja felül az időpont űrlapja. Az új ügyfelet először külön, visszahívandó érdeklődőként rögzíti. Ütközéskor megmarad a rögzített érdeklődő. Azonos gyorsrögzítési űrlapon, változatlan elérhetőségekkel az újrapróbálás ezt az ügyfelet használja. Kapcsolatszakadáskor, ha nincs mentési visszaigazolás, újrapróbálás előtt ellenőrizd a naptárt és az ügyféllistát.
- A karbantartási készülékkapcsolatok, a naptárnapló és a küldések továbbra is az időpontmentés után, külön lépésekben készülnek. A hibaüzenet külön jelzi, ha az időpontot már elmentette a rendszer.
- Az eredeti többváltozatos ajánlat megmarad. Egy másik ablakból mentett régi változat nem kötheti vissza az eredeti ajánlatot. A folyamat lezárása után ellenőrizd az eredeti tételeket és az új, kiválasztott ajánlatot.
- Ha a munkalap már megvan, de a nyilatkozat nincs visszaigazolva, a megnyitott szerkesztő a nyilatkozatot próbálja újra, a mentett munkalap aláírásának ismételt ellenőrzése után. A próbaállapot csak memóriában él. Újbóli megnyitásnál egyező nyilatkozat hiányában az eladót és a tartalmat ismét ellenőrizni kell és új aláírás kell. A régi nyilatkozatok külön előzményként maradnak meg.
- Visszaállításkor az előző alkalmazáskód továbbra is eléri a régi függvényeket. Ha új adatbázis-védelmet kell visszavonni, előbb ellenőrizd az érintett függőségeket a visszaállított másolaton. Korábbi mentéssel ne írd felül az azóta érkezett üzleti adatokat.

## Helyi próbák

A PGLITE_MODULE_PATH beállításával futtasd a tests/appointment-interval-guard.test.cjs, tests/installation-declaration-safety.test.cjs és tests/own-handoff-review.test.cjs próbákat. Mindegyik kétszer telepíti a saját szkriptjét. A foglalási próbában az ajánlati árak és darabszámok egész típusúak. A helyi PGlite egy kapcsolaton próbálja a konfliktusokat. Egy későbbi kiadás előtt külön, többkapcsolatos PostgreSQL-próbán is ellenőrizd a párhuzamos mentéseket és a tényleges adatbázis-jogosultságokat.
