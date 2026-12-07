export type McpConfig = {
  apiBaseUrl: string
  email: string
  password: string
}

function requiredEnvironmentValue(environment: NodeJS.ProcessEnv, name: string) {
  const value = environment[name]?.trim()
  if (!value) throw new Error(`Manjka obvezna okoljska spremenljivka ${name}.`)
  return value
}

export function loadConfig(environment: NodeJS.ProcessEnv = process.env): McpConfig {
  const rawUrl = requiredEnvironmentValue(environment, 'MOHORJEVA_API_URL')
  const email = requiredEnvironmentValue(environment, 'MCP_AGENT_EMAIL').toLowerCase()
  const password = requiredEnvironmentValue(environment, 'MCP_AGENT_PASSWORD')
  const url = new URL(rawUrl)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('MOHORJEVA_API_URL mora biti varen HTTP(S) URL brez poverilnic, poizvedbe ali fragmenta.')
  }
  return {
    apiBaseUrl: url.href.replace(/\/$/, ''),
    email,
    password,
  }
}
