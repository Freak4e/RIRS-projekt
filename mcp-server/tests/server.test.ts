import { Client } from '@modelcontextprotocol/client'
import { InMemoryTransport } from '@modelcontextprotocol/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BackendApi } from '../src/backendClient.js'
import { BackendApiError } from '../src/backendClient.js'
import { createMohorjevaServer } from '../src/server.js'

const connections: Array<{ client: Client; server: ReturnType<typeof createMohorjevaServer> }> = []

async function connectedClient(backend: BackendApi) {
  const server = createMohorjevaServer(backend)
  const client = new Client({ name: 'mcp-test', version: '1.0.0' })
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  await server.connect(serverTransport)
  await client.connect(clientTransport)
  connections.push({ client, server })
  return client
}

afterEach(async () => {
  await Promise.all(connections.splice(0).map(async ({ client, server }) => {
    await client.close()
    await server.close()
  }))
})

describe('MohorjevaManager MCP server', () => {
  it('discovers three validated tools and the data model resource', async () => {
    const backend: BackendApi = { request: vi.fn() }
    const client = await connectedClient(backend)

    const { tools } = await client.listTools()
    const { resources } = await client.listResources()
    const resource = await client.readResource({ uri: 'mohorjeva://podatkovni-model' })

    expect(tools.map((tool) => tool.name)).toEqual(['projekti_seznam', 'projekt_podrobnosti', 'projekt_ustvari'])
    expect(tools.find((tool) => tool.name === 'projekt_podrobnosti')?.inputSchema).toMatchObject({
      type: 'object', additionalProperties: false, properties: { id: { type: 'integer', exclusiveMinimum: 0 } }, required: ['id'],
    })
    expect(resources).toEqual([expect.objectContaining({ uri: 'mohorjeva://podatkovni-model', mimeType: 'text/markdown' })])
    expect(resource.contents[0]).toMatchObject({ uri: 'mohorjeva://podatkovni-model', mimeType: 'text/markdown' })
  })

  it('uses two read calls and maps a validated write call to the existing API', async () => {
    const request = vi.fn(async (path: string) => path === '/api/projekti'
      ? [{ id: 7, naslov: 'Testna knjiga' }]
      : { id: 7, naslov: 'Testna knjiga' })
    const client = await connectedClient({ request })

    await client.callTool({ name: 'projekti_seznam', arguments: {} })
    await client.callTool({ name: 'projekt_podrobnosti', arguments: { id: 7 } })
    await client.callTool({ name: 'projekt_ustvari', arguments: { naslov: 'Nova knjiga', letoIzdaje: 2027, cenaMpc: 29.9 } })

    expect(request).toHaveBeenNthCalledWith(1, '/api/projekti')
    expect(request).toHaveBeenNthCalledWith(2, '/api/projekti/7')
    expect(request).toHaveBeenNthCalledWith(3, '/api/projekti', {
      method: 'POST', body: { naslov: 'Nova knjiga', leto_izdaje: 2027, cena_mpc: '29.9' },
    })
  })

  it('marks backend failures as tool errors without returning headers or credentials', async () => {
    const client = await connectedClient({ request: vi.fn().mockRejectedValue(new BackendApiError(403, 'Ni ustreznih pravic.')) })
    const result = await client.callTool({ name: 'projekti_seznam', arguments: {} })
    expect(result.isError).toBe(true)
    expect(result.content).toEqual([{ type: 'text', text: 'Backend je vrnil napako 403: Ni ustreznih pravic.' }])
  })
})
