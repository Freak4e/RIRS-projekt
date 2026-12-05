# Specifikacija: dokončan MVP in razumljivejši vmesnik

## Cilj

Dokončati vse funkcionalnosti, ki so v `docs/02-funkcionalnosti-in-obseg.md`
označene z MVP, ter odpraviti nejasen vnos podatkov. Prednastavljene vloge
ostanejo na voljo, dodane pa so tudi podatkovno vodene prilagojene vloge.

## Zahteve

1. Vsi podatki in dejanja portala so dostopni le prijavljenim uporabnikom.
2. Administrator upravlja uporabniške račune in njihove prednastavljene vloge.
   Glavni urednik lahko dodeljuje operativni vlogi UREDNIK in TEHNIK, ne more pa
   podeliti ali odvzeti administratorske vloge.
3. Vodstvena uporabnika ustvarjata prilagojene vloge, izbereta dovoljenja in
   prepovedi ter prednost. Višja prednost prepiše odločitev nižje vloge.
4. Administrator in glavni urednik vidita vse projekte; urednik vidi in ureja le
   dodeljene projekte. Le vodstveni vlogi ustvarjata/brišeta projekte in urejata
   dodelitve urednikov.
5. Pregledi projektov, avtorjev in uporabnikov so jasne, odzivne tabele. Projekti
   se razvrščajo po času in izpolnjenosti ter jasno kažejo stanje napredka.
6. Obrazec projekta smiselno loči osnovne, uredniške in tehnične podatke. Manj
   znana polja imajo dostopno razlago, primer vnosa ali oba.
7. Uporabnik ob prepovedanem dejanju dobi razumljivo sporočilo, API pa vrne
   ustrezen status HTTP.
8. Nova in spremenjena funkcionalnost ima avtomatske teste.

## Sprejemni kriteriji

- Anonimni klic vseh poslovnih API-poti vrne `401`.
- Urednik ne more prebrati nedodeljenega projekta, spremeniti dodelitev ali izbrisati projekta.
- Administrator lahko ustvari uporabnika, mu nastavi več vlog, jih spremeni in račun izbriše; lastnega administratorskega računa ne more izbrisati.
- Glavni urednik lahko uporabniku nastavi UREDNIK/TEHNIK, ne pa ADMIN.
- Prilagojena vloga se ustvari, uredi, dodeli in izbriše; njena prepoved z višjo
  prednostjo dejansko prepreči sicer dovoljeno urejanje projekta.
- Tabela projektov omogoča razvrstitev po letu in izpolnjenosti ter pokaže, ali je projekt prazen, v delu ali izpolnjen.
- Projektni obrazec ima vidne razlage za šifro, COBISS ID, avtorske pole, nadizvod, subvencijo in ceno MPC; upravljalec lahko na istem zaslonu dodeli več urednikov.
- Na širini 320 px ni vodoravnega preliva ključne navigacije ali obrazcev.
- Frontend/backend lint, testi in build so uspešni.

## Izven obsega

- dovoljenja po posameznih stolpcih (US-08), interni seznami (US-09), zgodovina,
  statistika, ročno potrjevanje polj, izvozi ter dovoljenja po posameznih poljih;
- spreminjanje obstoječih migracij;
- sprememba CI/CD in produkcijskih skrivnosti.
