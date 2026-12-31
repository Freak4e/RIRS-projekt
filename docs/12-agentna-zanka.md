# Od issueja do pull requesta

## Začetni primeri

Repozitorij je imel funkcijo Issues izključeno in ob vklopu ni imel prejetih
prijav. Za preizkus so pripravljeni trije ločeni primeri.

| Issue | Vgrajeni tip | Oznaka | Potrditev |
| --- | --- | --- | --- |
| [#7 Iskanje in razvrščanje imenika avtorjev](https://github.com/Freak4e/RIRS-projekt/issues/7) | Feature | `size:large` | Človek |
| [#8 Dostopna napaka razpona let](https://github.com/Freak4e/RIRS-projekt/issues/8) | Bug | `size:small` | Ločen pregled |
| [#9 Dostopna imena povezav v imenikih](https://github.com/Freak4e/RIRS-projekt/issues/9) | Task | `size:small` | Ločen pregled |

Lastnik ali sodelavec z dostopom za pisanje v issue napiše
`@pullfrog implementiraj ta issue po AGENTS.md in odpri PR v main`. Pullfrog
prebere polje **Issue Type** in oznako, nato uporabi ustrezen potek iz
`AGENTS.md`. PR poveže z natanko eno vrstico `Closes #<številka>`.

## Aktivacija Pullfroga

1. V [Pullfrog konzoli](https://pullfrog.com/console) namesti GitHub App samo
   za ta repozitorij. Poveži ponudnika, na primer svojo naročnino Codex, ter
   v konzoli preveri ročno namestitev workflowa `pullfrog.yml` na `main`.
2. Dovoli omembe sodelavcev. V konzoli izključi samodejni pregled, obdelavo
   pregledov, popravke CI in konflikte. Za te dogodke je odgovoren projektni
   workflow z omejenim številom popravkov. V GitHub Actions nastavi
   repozitorijsko spremenljivko `PULLFROG_ENABLED` na `true`.
3. Na navadnem testnem issueju preizkusi omembo. V Actions preveri ločena
   zagona za implementacijo in pregled, na PR pa pregled in status.

## Pregled in varovala

Workflow `Agent PR review` ob novem Pullfrog PR-ju in novem commitu zažene
ločen pregled z izklopljenim pisanjem kode. Pregledovalec pregleda trenutni
commit, kriterije issueja in ustrezno dokumentacijo ter vrne strukturiran
izid. GitHub zapiše ločen komentar in status `agent-independent-review` za
pregledani commit. Pozitiven je le izid brez ugotovitev.

Ista zanka ob potrebnem popravku rezervira največ dve oznaki
`agent-fix-1` in `agent-fix-2`. Nova revizija gre v nov pregled. Po neuspelem
drugem poskusu ali ko popravilo ne ustvari novega commita, uporabi oznako
`needs-human`. V Actions se ne zaganja kode iz veje kandidata z žetonom za
pisanje. Skript za odločitve je naložen iz `main`.

Status `agent-merge-policy` zahteva človeško odobritev zadnjega commita
pri velikih issues, tipu Feature, zaščitenih poteh in oznaki `needs-human`.
Po oddaji človeškega pregleda lahko skrbnik za takojšnjo osvežitev statusa
ročno zažene `Agent merge policy`. Periodični zagon status sicer osveži
samodejno.

## GitHub Merge Queue

GitHub ponuja Merge Queue za javne repozitorije v lasti organizacije.
Trenutni `Freak4e/RIRS-projekt` je v lasti osebnega računa. Ko je repozitorij
v upravičeni organizaciji, za `main` omogoči Merge Queue in obvezne statuse
`lint`, `build`, `test` in `agent-merge-policy`. Status za politiko dodaj po
tem, ko je workflow na `main` in se je status prvič objavil.

Spremenljivko `AGENT_QUEUE_ENABLED` nastavi na `true` šele po omogočitvi
vrste. Takrat lahko avtomatizacija v vrsto doda PR za majhen Bug ali Task
z zelenim CI in uspešnim ločenim pregledom. Druge PR-je po odobritvi zadnje
revizije v vrsto doda človek. CI ob dogodku `merge_group` ponovno preveri
združeni kandidat, vključno z E2E testi in analizo kode.

Lokalno preverjanje odločitev omogoča ukaz
`node --test scripts/agent-pr-policy.test.mjs`.
