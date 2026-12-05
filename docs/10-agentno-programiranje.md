# Agentno programiranje in opis pull requesta

## Orodje

- Orodje: Codex CLI
- Model: GPT-5
- Razvojna veja: `feat/agent-ready-mvp`
- Specifikacijski tok: `docs/specs/001-dokoncan-mvp/`

## Kaj je izvedeno

- dokončan MVP: prijava/avtorizacija, CRUD, pregled in dodeljevanje projektov,
  administracija uporabnikov ter trajne prilagojene vloge;
- prilagojene vloge imajo dovoljenja, prepovedi in prednost, ki dejansko vpliva
  na dostop do projektov;
- odzivne tabele, jasnejša navigacija, razdeljen projektni obrazec, primeri vnosa
  in dostopni info-gumbi;
- `AGENTS.md`, dva projektna skilla, Codex hooki, varnostna pravila in Playwright MCP;
- nova migracija, API/UI testi in dokumentacija odločitve ADR 0008.

## Uporaba skilla

Agent je pri razširitvi `/api/users`, novem `/api/vloge` in dovoljenjih sledil
skillu `add-api-endpoint`: validiral je vsak vhod, ločil route/service, preveril
avtorizacijo v backendu, preprečil vračanje `gesloHash` ter dodal teste uspeha in
zavrnitve. Pri straneh Uporabniki, Vloge in projektnem obrazcu je uporabil skill
`add-react-form-page`: dodal je stanja nalaganja/napake, slovenska navodila,
dostopne oznake, odzivne CSS Modules in Testing Library teste.

## Popravki in ročni posegi

- Popravki ali ročni posegi uporabnika med implementacijo: **0**.
- Agent je na podlagi povratnih informacij lint/test/MCP naredil tri iteracije:
  odstranil odvečen import, vključil prilagojene vloge po ponovnem preverjanju
  oznake MVP ter po MCP zaznavi dodal favicon in preveril mobilni preliv.
- PR mora uporabnik pred združitvijo še ročno pregledati, kot zahteva naloga.

Zaradi teh ugotovitev so v `AGENTS.md` posebej zapisani obvezni lint/test/build,
backend avtorizacija in zaščita migracij/CI; skilla pa izrecno zahtevata teste
zavrnitve, varno izbiro podatkov in dostopno pomoč pri nejasnih poljih.

## MCP in preverjanje

`codex mcp list` je prikazal omogočen Playwright MCP. Prek MCP je agent odprl
lokalno aplikacijo, se prijavil v testno bazo ter preveril strani Projekti,
Uporabniki, Vloge in Nov projekt. Rezultat: vsi štirje pregledi uspešni,
info-gumb viden, pri 320 px ni vodoravnega preliva, konzola brez napak.

- Backend: 38 API/enotskih + 7 PostgreSQL integracijskih testov.
- Frontend: 17 testov.
- Skupaj: **62 uspešnih testov**, oba linta in oba builda uspešna.

## Ročni pregled pred združitvijo

- [ ] Preglej diff in posebej migracijo ter pravila prednosti vlog.
- [ ] V lokalnem vmesniku ustvari in dodeli testno prilagojeno vlogo.
- [ ] Preveri zahtevana GitHub preverjanja `lint`, `build`, `test`.
- [ ] Potrdi, da v PR ali zgodovini ni poverilnic.
- [ ] Združi PR v `main` šele, ko je cevovod zelen.
