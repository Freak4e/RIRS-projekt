import { describe, expect, it, vi } from 'vitest'
import { BackendApiError, BackendClient } from '../src/backendClient.js'
import { loadConfig } from '../src/config.js'

const config = { apiBaseUrl: 'http://localhost:3000', email: 'agent@example.com', password: 'test-password' }

function jsonResponse(data: unknown, status = 200, headers?: HeadersInit) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...headers } })
}

describe('backend client', () => {
  it('logs in once and reuses only the cookie value', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ id: 1 }, 200, { 'set-cookie': 'auth_token=abc; HttpOnly; SameSite=Lax' }))
      .mockResolvedValueOnce(jsonResponse([{ id: 4, naslov: 'Knjiga' }]))
      .mockResolvedValueOnce(jsonResponse({ id: 4, naslov: 'Knjiga' }))
    const client = new BackendClient(config, fetchMock)

    await client.request('/api/projekti')
    await client.request('/api/projekti/4')

    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ headers: { cookie: 'auth_token=abc' } })
    expect(fetchMock.mock.calls[2]?.[1]).toMatchObject({ headers: { cookie: 'auth_token=abc' } })
  })

  it('reauthenticates at most once after an expired session', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({}, 200, { 'set-cookie': 'auth_token=old; HttpOnly' }))
      .mockResolvedValueOnce(jsonResponse({ error: 'Prijava ni veljavna.' }, 401))
      .mockResolvedValueOnce(jsonResponse({}, 200, { 'set-cookie': 'auth_token=new; HttpOnly' }))
      .mockResolvedValueOnce(jsonResponse([{ id: 1 }]))
    const client = new BackendClient(config, fetchMock)

    await expect(client.request('/api/projekti')).resolves.toEqual([{ id: 1 }])
    expect(fetchMock).toHaveBeenCalledTimes(4)
    expect(fetchMock.mock.calls[3]?.[1]).toMatchObject({ headers: { cookie: 'auth_token=new' } })
  })

  it('returns a safe Slovenian backend error', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({}, 200, { 'set-cookie': 'auth_token=abc; HttpOnly' }))
      .mockResolvedValueOnce(jsonResponse({ error: 'Projekt ni bil najden.' }, 404))
    const client = new BackendClient(config, fetchMock)

    await expect(client.request('/api/projekti/99')).rejects.toEqual(new BackendApiError(404, 'Projekt ni bil najden.'))
  })
})

describe('configuration', () => {
  it('normalizes a valid environment configuration', () => {
    expect(loadConfig({ MOHORJEVA_API_URL: 'https://portal.example/api/', MCP_AGENT_EMAIL: ' Agent@Example.com ', MCP_AGENT_PASSWORD: ' secret ' })).toEqual({
      apiBaseUrl: 'https://portal.example/api', email: 'agent@example.com', password: 'secret',
    })
  })

  it('rejects missing credentials and credentials embedded in a URL', () => {
    expect(() => loadConfig({ MOHORJEVA_API_URL: 'http://localhost:3000' })).toThrow('MCP_AGENT_EMAIL')
    expect(() => loadConfig({ MOHORJEVA_API_URL: 'https://user:pass@example.com', MCP_AGENT_EMAIL: 'a@b.si', MCP_AGENT_PASSWORD: 'secret' })).toThrow('brez poverilnic')
  })
})
