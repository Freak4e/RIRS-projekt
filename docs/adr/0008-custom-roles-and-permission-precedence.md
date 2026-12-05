# ADR 0008: Prilagojene vloge in prednost dovoljenj

- Status: Sprejeto
- Datum: 5. 12. 2026

## Kontekst

MVP zahteva ustvarjanje vlog, več vlog na uporabnika, dovoljenja, omejitve in
upoštevanje njihovega vrstnega reda. Obstoječi enum `Vloga` je potreben za
sistemske vloge, vendar ne omogoča ustvarjanja novih vlog brez migracije.

## Odločitev

Sistemski enum ohranimo in dodamo model `VlogaPoMeri`, povezan z uporabniki v
razmerju več-proti-več. Vloga hrani seznam dovoljenj, seznam prepovedi in
prednost od 0 do 1000. Sistemske vloge najprej določijo osnovna dovoljenja,
prilagojene vloge pa se uporabijo po naraščajoči prednosti. Pri isti pravici zato
odločitev vloge z višjo številčno prednostjo prepiše nižjo.

Dovoljenja imajo zaprt, v kodi validiran seznam. API na neznano dovoljenje ali
istočasno dovoljenje in prepoved iste pravice odgovori z `400`.

## Posledice

- nove vloge ne zahtevajo novih migracij;
- odločanje je deterministično in testirano na enotski ter PostgreSQL ravni;
- sistemske vloge ostanejo združljive z obstoječimi uporabniki;
- dodajanje nove vrste dovoljenja zahteva spremembo validiranega seznama v kodi;
- dovoljenja po posameznih poljih ostajajo ločena, prihodnja nadgradnja.
