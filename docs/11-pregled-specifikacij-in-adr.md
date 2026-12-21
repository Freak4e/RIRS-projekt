# Preizkus skilla za pregled specifikacij in ADR-jev

Skill `.agents/skills/review-spec-adr/SKILL.md` je bil uporabljen na
[PR #4 – statistika projektov](https://github.com/Freak4e/RIRS-projekt/pull/4).
Pregledana sta bila osnovni commit `8fde022` in zadnji commit PR-ja `20daad2`.
Pregled je uporabil specifikacijo in načrt US-11 ter ADR-je za React, Express,
Prismo, PostgreSQL, JWT in prednost dovoljenj.

## Odstopanje

- [Testi statistike, vrstica 151](https://github.com/Freak4e/RIRS-projekt/blob/20daad2f5bb451b72045b092ba358a1ff05d1aea/frontend/tests/ui.test.tsx#L151)
  pokrijejo uspešen prikaz, zavrnitev in obrnjen razpon. Načrt US-11 v 5. točki
  zahteva test nalaganja. Stran stanje nalaganja že prikazuje, vendar ga ti
  testi ne preverijo. Predlagani popravek je test z odloženim odgovorom API-ja,
  ki pred odgovorom preveri besedilo »Preračunavam statistiko …«, po odgovoru pa
  njegovo izginotje in prikaz rezultatov.

## Skladno po pregledu kode in testov

- Zahtevi za avtorizacijo in validacijo sta uresničeni z `requireAuth`,
  sistemskima vlogama `GLAVNI_UREDNIK` in `ADMIN` ter preverjanjem meja in
  vrstnega reda filtrov. Nadaljnja uporaba obstoječe prijave je skladna z
  ADR 0006. API testi zajemajo anonimni dostop, neupravičeno vlogo,
  uspeh in obrnjen razpon.
  [Pot statistike](https://github.com/Freak4e/RIRS-projekt/blob/20daad2f5bb451b72045b092ba358a1ff05d1aea/backend/src/routes/project.ts#L126)
- Storitev uporabi vključni meji in obstoječi izračun izpolnjenosti. Odziv
  vsebuje izračun po stanju in letu, ločeno skupino za projekte brez leta ter
  finančni povzetek. PR ohrani Express, React in obstoječi Prisma model.
  [Izračun statistike](https://github.com/Freak4e/RIRS-projekt/blob/20daad2f5bb451b72045b092ba358a1ff05d1aea/backend/src/services/projectService.ts#L109)

## Ni mogoče presoditi

- US-11 v 1. zahtevi izrecno določa vodstveni sistemski vlogi. ADR 0008
  določa prednost prilagojenih vlog pri posameznem dovoljenju, dokumentacija
  pa ne določi posebnega dovoljenja za statistiko. Če statistika potrebuje
  takšno dovoljenje, naj specifikacija opredeli njegov odnos do sistemskih
  vlog in naj ga nato uveljavita API ter navigacija.
  [ADR 0008](https://github.com/Freak4e/RIRS-projekt/blob/20daad2f5bb451b72045b092ba358a1ff05d1aea/docs/adr/0008-custom-roles-and-permission-precedence.md)

Pregled je statičen in primerja izvorno kodo ter teste iz PR-ja. Uporabnost pri
širini 320 px na pregledanem commitu pri tem preizkusu skilla ni bila izmerjena.
