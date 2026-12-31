# Navodila za agente

## Namen in sklad

MohorjevaManager je uredniški portal za knjižne projekte. Frontend je React +
TypeScript + Vite, API je Express + TypeScript, podatki pa so v PostgreSQL prek
Prisma ORM. Uporabniški vmesnik in sporočila so v slovenščini.

## Namestitev in zagon

Iz korena repozitorija (PowerShell; na Linux/macOS uporabi `npm`):

```powershell
docker compose up -d --wait
Copy-Item backend/.env.example backend/.env   # samo če .env še ne obstaja
Copy-Item frontend/.env.example frontend/.env # samo če .env še ne obstaja
npm.cmd ci --prefix backend
npm.cmd ci --prefix frontend
npm.cmd run generate --prefix backend
npm.cmd run db:migrate --prefix backend
npm.cmd run db:seed --prefix backend
npm.cmd run dev --prefix backend
npm.cmd run dev --prefix frontend
```

Backend je na `http://localhost:3000`, frontend na `http://localhost:5173`.

## Preverjanje

```powershell
npm.cmd run lint --prefix frontend
npm.cmd run lint --prefix backend
npm.cmd run test:coverage --prefix frontend
npm.cmd run test:coverage --prefix backend
npm.cmd run build --prefix frontend
npm.cmd run build --prefix backend
```

Pred oddajo spremembe obvezno poženi oba linta, oba nabora testov in oba builda.
Integracijski testi baze zahtevajo `TEST_DATABASE_URL`; glej `docs/08-ci-cd-in-namestitev.md`.

## Struktura

- `frontend/src/`: strani, komponente, slogi in API odjemalec.
- `frontend/tests/`: Vitest + Testing Library testi vmesnika.
- `backend/src/routes/`: validacija HTTP vhodov in avtorizacija.
- `backend/src/services/`: poslovna logika in Prisma poizvedbe.
- `backend/tests/`: API/enotski in PostgreSQL integracijski testi.
- `backend/prisma/`: podatkovna shema, migracije in začetni administrator.
- `docs/specs/`: specifikacija, načrt in naloge posamezne funkcionalnosti.
- `.agents/skills/`: ponovljivi projektni postopki za Codex.

Pred spremembo obsega preberi `docs/02-funkcionalnosti-in-obseg.md` in
`docs/05-uporabniske-zgodbe.md`. Pred arhitekturno odločitvijo preberi ustrezni
ADR v `docs/adr/`; za zagon in CI preberi `docs/08-ci-cd-in-namestitev.md`.

## Konvencije

- TypeScript naj ostane strict; ne uporabljaj `any`, če je mogoče tip opisati.
- React komponente in tipi: `PascalCase`; funkcije/spremenljivke: `camelCase`.
- API poti in sporočila uporabniku so slovenska; imena obstoječega domenskega modela ostanejo slovenska.
- Route validira ne-zaupan vhod in določi status HTTP; service vsebuje Prisma poizvedbe. Nikoli ne vračaj `gesloHash`.
- Uporabi CSS Modules ter dostopne oznake (`label`, ARIA, vidno fokusno stanje). Vsaka nova pot potrebuje test uspeha in zavrnitve.
- Ohrani HttpOnly prijavni piškotek in preverjanje dovoljenj na backendu.

## Varnost in zaščitene datoteke

- Ne beri, izpisuj ali spreminjaj `.env`, ključev, certifikatov ali drugih skrivnosti. Uporabi samo `.env.example` brez pravih poverilnic.
- Brez izrecne potrditve uporabnika ne spreminjaj `backend/prisma/migrations/`, `.github/workflows/`, produkcijskih nastavitev, zaščite vej ali deploy skript.
- Ne izvajaj destruktivnih ukazov (`rm -rf`, `Remove-Item -Recurse -Force`, `git reset --hard`) in nikoli `git push --force`.
- `.codex/hooks.json` po urejanju izvorne kode zažene lint. Hook mora uporabnik ob prvem zagonu zaupati z ukazom `/hooks`.
- `.codex/rules/default.rules` dodatno blokira pogoste nevarne ukaze. Projektna konfiguracija se naloži samo v zaupanja vrednem repozitoriju.

## MCP

Playwright MCP je nastavljen v `.codex/config.toml` brez žetonov. Uporabi ga za pregled ključnih tokov v lokalnem vmesniku; pred pregledom zaženi aplikacijo.

## Delo iz GitHub issues

- Pred delom preberi vgrajeni **Issue Type** in oznaki `size:small` oziroma
  `size:large`. Zahtevaj natanko eno oznako velikosti. Ob manjkajočih ali
  nasprotujočih si podatkih prosi za razjasnitev v issueju.
- Za majhen **Bug** ali **Task** omeji spremembo na opisani problem in preveri
  normalni uporabniški tok ter primer, ki je povzročil težavo.
- Za velik issue pred urejanjem zapiši v issue načrt, posledice in preverjanja.
  Za **Feature** pripravi `spec.md`, `plan.md` in `tasks.md` v `docs/specs/`.
  Obseg dokumentov prilagodi velikosti. Specifikacija vsebuje sprejemne kriterije.
- Za vsak issue odpri svoj PR v `main` in v opis napiši `Closes #<številka>`,
  kaj si preveril in kakšen je bil rezultat. Agent za implementacijo samo
  posodablja svojo vejo. Odobritev in združitev opravi ločen proces.
- Popravke na podlagi pregleda ali CI sproža workflow **Agent PR review**.
  Oznaki `agent-fix-1` in `agent-fix-2` sta zapis rezerviranih poskusov.
  Po drugem neuspešnem popravku se ustavi z oznako `needs-human`.
- Pregledovalec je ločena vloga in poroča o napakah na trenutnem commitu.
  Občutljive datoteke ali oznaka `needs-human` zahtevajo človeško potrditev.
  Za `size:large` in za **Feature** je potrebna človeška potrditev zadnjega commita.
