# MohorjevaManager MCP strežnik

Lokalni MCP strežnik omogoči kodirnemu agentu uporabo MohorjevaManagerja prek
obstoječega Express API-ja. Zgrajen je z uradnim TypeScript paketom
[`@modelcontextprotocol/server`](https://github.com/modelcontextprotocol/typescript-sdk)
in uporablja `stdio`, zato ga Codex zažene kot podproces. Strežnik ne dostopa
neposredno do PostgreSQL ali Prisma modelov.

## Predpogoji in namenski račun

1. Zaženi PostgreSQL in backend po navodilih v korenskem `README.md`.
2. Kot administrator v portalu ustvari ločen račun za agenta. Za uporabo vseh
   treh orodij mu dodeli vlogo `GLAVNI_UREDNIK`; račun z manj pravicami lahko
   uporablja samo operacije, ki mu jih backend dovoli.
3. Uporabi drugo, močno geslo kot pri osebnem administratorskem računu.
   Poverilnic ne dodajaj v `.mcp.json`, `.codex/config.toml` ali Git.

Namestitev in gradnja iz korena repozitorija:

```powershell
npm.cmd ci --prefix mcp-server
npm.cmd run build --prefix mcp-server
```

Pred zagonom Codexa nastavi okolje v istem terminalu:

```powershell
$env:MOHORJEVA_API_URL = 'http://localhost:3000'
$env:MCP_AGENT_EMAIL = 'agent@example.com'
$env:MCP_AGENT_PASSWORD = '<geslo-namenskega-racuna>'
codex
```

Na Linuxu/macOS uporabi `export` in `npm`. `.env.example` dokumentira zahtevana
imena, strežnik pa namenoma bere procesne okoljske spremenljivke, da se skrivnosti
ne shranjujejo v repozitorij. Ob spremembi konfiguracije ponovno zaženi Codex ali
IDE razširitev ter stanje preveri z `/mcp` oziroma `codex mcp list`.

## Oddaljeni zagon na Renderju

Javni backend ponuja ista orodja prek [MCP Streamable HTTP](https://rirs-projekt-freak4e.onrender.com/mcp).
Codex pošlje prijavo namenskega računa v glavi HTTP Basic prek HTTPS. Zaledje
jo preveri prek obstoječe prijave in pokliče projektni API s prijavnim
piškotkom tega računa. Pri lokalnem zagonu ostane na voljo `stdio`.

V javnem portalu ustvari namenski račun in mu dodeli dovoljenja za prikaz.
Nato v PowerShellu v korenu repozitorija izvedi:

```powershell
$mcpLogin = Get-Credential -Message 'Vnesi podatke namenskega računa v javnem portalu'
$mcpPair = $mcpLogin.UserName + ':' + $mcpLogin.GetNetworkCredential().Password
$env:MOHORJEVA_MCP_AUTH = 'Basic ' + [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($mcpPair))
Remove-Variable mcpLogin, mcpPair
try {
  codex --no-daemon -c 'mcp_servers.mohorjeva-render.enabled=true' -c 'mcp_servers.mohorjeva-manager.enabled=false'
} finally {
  Remove-Item Env:MOHORJEVA_MCP_AUTH
}
```

V Codexu z `/mcp` poišči `mohorjeva-render`. Uporabi spodnji primer z
naslovom projekta, do katerega ima namenski račun dostop.

## Orodja

| Orodje | Vrsta | Namen in validacija |
| --- | --- | --- |
| `projekti_seznam` | branje | Vrne projekte, vidne agentnemu računu. Ne sprejme argumentov. |
| `projekt_podrobnosti` | branje | Vrne projekt po pozitivnem celoštevilskem `id`. |
| `projekt_ustvari` | pisanje | Ustvari projekt; zahteva naslov dolžine 1–200, neobvezno leto 1000–9999, pozitivno šifro in ceno 0–1.000.000 EUR. |

Vsako orodje ima strogo Zod shemo brez neznanih argumentov. Strežnik se pred
prvim klicem prijavi prek `/api/auth/login`, piškotek hrani samo v pomnilniku in
po odgovoru `401` poskusi ponovno prijavo največ enkrat. Poslovna avtorizacija
ostane na backendu.

## Vir

`mohorjeva://podatkovni-model` (`text/markdown`) opiše entitete Knjiga, Avtor in
Uporabnik, izračun izpolnjenosti, dovoljenja ter priporočen vrstni red orodij.
Vir je statičen in ne vsebuje poverilnic ali produkcijskih podatkov.

## Konfiguracija agenta

Repozitorij vsebuje obe običajni konfiguraciji:

- `.codex/config.toml` za projektno konfiguracijo Codexa; `env_vars` varno
  podeduje tri vrednosti iz procesa, pisalna orodja pa zahtevajo potrditev;
- `.mcp.json` za agente, ki uporabljajo ta format in prav tako podedujejo
  procesno okolje.

Obe konfiguraciji zaganjata zgrajeni `mcp-server/dist/index.js`, zato po spremembi
kode najprej ponovi `npm.cmd run build --prefix mcp-server`.

## Primer uporabe z agentom (vsaj dva klica)

Uporabnik:

> Poišči projekt Testna knjiga in mi povej njegovo leto izdaje ter izpolnjenost.

Pričakovani tok agenta:

1. pokliče `projekti_seznam` in v rezultatu poišče ID projekta;
2. pokliče `projekt_podrobnosti` z najdenim ID-jem;
3. uporabniku povzame leto in izpolnjenost brez ugibanja manjkajočih podatkov.

Avtomatski test `tests/server.test.ts` isti tok preveri prek pravega MCP
in-memory transporta in dodatno preveri preslikavo pisalnega klica
`projekt_ustvari` na obstoječi API.

### Izveden dokaz

7. decembra 2026 je bil z uradnim `StdioClientTransport` izveden tudi živ
lokalni pregled. Odjemalec je odkril vsa tri orodja in resource, nato pa izvedel:

1. `projekt_ustvari` z naslovom `MCP preverjanje 2026` in letom 2027;
2. `projekt_podrobnosti` z vrnjenim ID-jem ter prejel isti naslov in leto.

Začasna projekt in agentni račun sta bila po uspešnem preverjanju odstranjena.
Izpis ni vseboval gesla, prijavnega piškotka ali drugih skrivnosti.

## Preverjanje

```powershell
npm.cmd run lint --prefix mcp-server
npm.cmd run test:coverage --prefix mcp-server
npm.cmd run build --prefix mcp-server
```

Za ročni pregled lahko po nastavitvi treh okoljskih spremenljivk uporabiš tudi
uradni MCP Inspector:

```powershell
npx.cmd @modelcontextprotocol/inspector node mcp-server/dist/index.js
```

Pomembno: stdout je rezerviran za MCP JSON-RPC. Diagnostika se zato zapisuje
samo na stderr, vrednosti gesla in piškotka pa se nikoli ne izpisujejo.
