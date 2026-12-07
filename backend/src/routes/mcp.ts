import { toNodeHandler } from '@modelcontextprotocol/node'
import { createMcpHandler } from '@modelcontextprotocol/server'
import type { Request, Response } from 'express'
import { BackendApiError, BackendClient } from '../../../mcp-server/src/backendClient'
import { createMohorjevaServer } from '../../../mcp-server/src/server'

function agentCredentials(authorization: string | undefined) {
  const encoded = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(authorization ?? '')?.[1]
  if (!encoded || encoded.length > 1024) return null
  const value = Buffer.from(encoded, 'base64').toString('utf8')
  const separator = value.indexOf(':')
  if (separator <= 0 || separator === value.length - 1) return null
  return { email: value.slice(0, separator), password: value.slice(separator + 1) }
}

function unauthorized(res: Response) {
  res.setHeader('WWW-Authenticate', 'Basic realm="MohorjevaManager MCP", charset="UTF-8"')
  res.status(401).json({ error: 'Za MCP uporabi namenski račun.' })
}

export async function handleMcp(req: Request, res: Response) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.get('Origin')) {
    res.status(403).json({ error: 'MCP je namenjen neposrednim klicem odjemalca.' })
    return
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    res.status(405).end()
    return
  }
  const credentials = agentCredentials(req.get('Authorization'))
  if (!credentials) {
    unauthorized(res)
    return
  }

  const backend = new BackendClient({
    apiBaseUrl: `http://127.0.0.1:${req.socket.localPort}`,
    ...credentials,
  })
  try {
    await backend.authenticate()
  } catch (error) {
    if (error instanceof BackendApiError && (error.status === 400 || error.status === 401)) {
      unauthorized(res)
      return
    }
    res.status(502).json({ error: 'Prijava v aplikacijo trenutno ni mogoča.' })
    return
  }

  const handler = createMcpHandler(() => createMohorjevaServer(backend))
  try {
    await toNodeHandler(handler)(req, res, req.body)
  } finally {
    await handler.close()
  }
}
