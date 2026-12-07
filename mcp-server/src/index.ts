import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { BackendClient } from './backendClient.js'
import { loadConfig } from './config.js'
import { createMohorjevaServer } from './server.js'

const config = loadConfig()

void serveStdio(
  () => createMohorjevaServer(new BackendClient(config)),
  { onerror: (error) => { console.error('Napaka MCP transporta:', error.message) } },
)
console.error('MohorjevaManager MCP strežnik posluša prek stdio.')
