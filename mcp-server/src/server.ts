import { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import { BackendApiError, type BackendApi } from './backendClient.js'

const emptyInput = z.object({}).strict()
const projectIdInput = z.object({
  id: z.number().int().positive().describe('Pozitivni ID projekta iz orodja projekti_seznam.'),
}).strict()
const createProjectInput = z.object({
  naslov: z.string().trim().min(1).max(200).describe('Naslov novega knjižnega projekta.'),
  letoIzdaje: z.number().int().min(1000).max(9999).optional().describe('Načrtovano leto izdaje.'),
  sifra: z.number().int().positive().optional().describe('Enolična pozitivna interna šifra.'),
  cenaMpc: z.number().nonnegative().max(1_000_000).optional().describe('Maloprodajna cena v EUR.'),
}).strict()

function textResult(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] }
}

function errorResult(error: unknown) {
  const text = error instanceof BackendApiError
    ? `Backend je vrnil napako ${error.status}: ${error.message}`
    : 'Povezava z aplikacijo MohorjevaManager ni uspela.'
  return { isError: true, content: [{ type: 'text' as const, text }] }
}

const modelContext = `# Podatkovni model MohorjevaManager

- **Knjiga (projekt)** je osrednji zapis. Vsebuje ID, naslov, leto izdaje, interno šifro, uredniške in tehnične podatke, ceno, subvencijo ter povezave z avtorji in dodeljenimi uredniki.
- **Avtor** se lahko na knjigo navezuje v več vlogah: avtor, prevajalec, lektor, urednik, korektor, oblikovalec ali ilustrator.
- **Uporabnik** ima eno ali več sistemskih vlog. Administrator in glavni urednik upravljata vse projekte; urednik vidi le dodeljene projekte.
- Izpolnjenost je izračunan odstotek iz vnesenih projektnih polj in povezav, ne ločen zapis v bazi.

## Priporočen tok

Najprej pokliči \`projekti_seznam\`, nato za izbrani ID \`projekt_podrobnosti\`. \`projekt_ustvari\` uporabi samo ob izrecni zahtevi uporabnika in pojasni, katere podatke boš zapisal. Dostop vedno omejujejo pravice namenskega agentnega računa na backendu.`

export function createMohorjevaServer(backend: BackendApi) {
  const server = new McpServer(
    { name: 'mohorjeva-manager', version: '1.0.0' },
    {
      instructions: 'Najprej uporabi projekti_seznam, nato projekt_podrobnosti za izbrani ID. projekt_ustvari je pisalno orodje: pokliči ga samo ob izrecni uporabnikovi zahtevi in prej jasno navedi podatke, ki jih boš zapisal. Backend vedno ponovno preveri pravice namenskega agentnega računa.',
    },
  )

  server.registerTool(
    'projekti_seznam',
    {
      title: 'Seznam knjižnih projektov',
      description: 'Vrne projekte, ki jih namenski agentni račun lahko vidi, z ID-jem, naslovom, letom in izpolnjenostjo. Uporabi pred izbiro posameznega projekta.',
      inputSchema: emptyInput,
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    },
    async () => {
      try { return textResult(await backend.request('/api/projekti')) }
      catch (error) { return errorResult(error) }
    },
  )

  server.registerTool(
    'projekt_podrobnosti',
    {
      title: 'Podrobnosti knjižnega projekta',
      description: 'Prebere vse dostopne podatke enega knjižnega projekta po pozitivnem ID-ju. ID najprej pridobi z orodjem projekti_seznam.',
      inputSchema: projectIdInput,
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    },
    async ({ id }) => {
      try { return textResult(await backend.request(`/api/projekti/${id}`)) }
      catch (error) { return errorResult(error) }
    },
  )

  server.registerTool(
    'projekt_ustvari',
    {
      title: 'Ustvari knjižni projekt',
      description: 'Ustvari nov knjižni projekt z naslovom in neobveznimi osnovnimi podatki. Zahteva namenski račun s pravico upravljanja projektov.',
      inputSchema: createProjectInput,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    },
    async ({ naslov, letoIzdaje, sifra, cenaMpc }) => {
      const body = {
        naslov,
        ...(letoIzdaje === undefined ? {} : { leto_izdaje: letoIzdaje }),
        ...(sifra === undefined ? {} : { sifra }),
        ...(cenaMpc === undefined ? {} : { cena_mpc: String(cenaMpc) }),
      }
      try { return textResult(await backend.request('/api/projekti', { method: 'POST', body })) }
      catch (error) { return errorResult(error) }
    },
  )

  server.registerResource(
    'podatkovni-model',
    'mohorjeva://podatkovni-model',
    {
      title: 'Podatkovni model MohorjevaManager',
      description: 'Kratek opis glavnih entitet, dovoljenj in priporočenega zaporedja MCP orodij.',
      mimeType: 'text/markdown',
    },
    async (uri) => ({ contents: [{ uri: uri.href, mimeType: 'text/markdown', text: modelContext }] }),
  )

  return server
}
