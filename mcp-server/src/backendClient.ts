import type { McpConfig } from './config.js'

export type BackendRequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
}

export interface BackendApi {
  request<T>(path: string, options?: BackendRequestOptions): Promise<T>
}

export class BackendApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
    this.name = 'BackendApiError'
  }
}

type FetchImplementation = (input: string | URL | Request, init?: RequestInit) => Promise<Response>

export class BackendClient implements BackendApi {
  private cookie: string | null = null

  constructor(
    private readonly config: McpConfig,
    private readonly fetchImplementation: FetchImplementation = globalThis.fetch,
  ) {}

  async request<T>(path: string, options: BackendRequestOptions = {}): Promise<T> {
    if (!path.startsWith('/api/')) throw new Error('Backend pot se mora začeti z /api/.')
    if (!this.cookie) await this.authenticate()
    let response = await this.performRequest(path, options)
    if (response.status === 401) {
      this.cookie = null
      await this.authenticate()
      response = await this.performRequest(path, options)
    }
    return this.parseResponse<T>(response)
  }

  async authenticate() {
    const response = await this.fetchImplementation(`${this.config.apiBaseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: this.config.email, geslo: this.config.password }),
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) throw await this.toBackendError(response, 'Prijava namenskega agentnega računa ni uspela.')
    const cookieHeaders = response.headers as Headers & { getSetCookie?: () => string[] }
    const setCookie = cookieHeaders.getSetCookie?.()[0] ?? response.headers.get('set-cookie')
    const cookie = setCookie?.split(';', 1)[0]
    if (!cookie) throw new BackendApiError(502, 'Backend po prijavi ni vrnil prijavnega piškotka.')
    this.cookie = cookie
  }

  private performRequest(path: string, options: BackendRequestOptions) {
    const headers: Record<string, string> = { cookie: this.cookie! }
    if (options.body !== undefined) headers['content-type'] = 'application/json'
    return this.fetchImplementation(`${this.config.apiBaseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    })
  }

  private async parseResponse<T>(response: Response): Promise<T> {
    if (!response.ok) throw await this.toBackendError(response, 'Backend zahteve ni mogel izvesti.')
    if (response.status === 204) return undefined as T
    try {
      return await response.json() as T
    } catch {
      throw new BackendApiError(502, 'Backend je vrnil neveljaven JSON odgovor.')
    }
  }

  private async toBackendError(response: Response, fallback: string) {
    let message = fallback
    try {
      const body = await response.json() as { error?: unknown }
      if (typeof body.error === 'string' && body.error.trim()) message = body.error
    } catch {
      // The status and safe fallback are enough when the backend did not return JSON.
    }
    return new BackendApiError(response.status, message)
  }
}
