import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcrypt'

vi.mock('../src/prisma', () => ({ prisma: {
  uporabnik: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  avtor: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  knjiga: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), delete: vi.fn() },
  vlogaPoMeri: { findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  $queryRaw: vi.fn(),
} }))

import { app } from '../src/app'
import { prisma } from '../src/prisma'
import { createAuthToken } from '../src/auth/jwt'
import { calculateProjectCompletion, getProjectStatistics, getProjects, getProjectById } from '../src/services/projectService'
import { effectivePermissions } from '../src/services/permissionService'

const cookie = (id = 1) => `auth_token=${createAuthToken(id)}`
const user = { id: 1, email: 'admin@example.com', ime: null, priimek: null, vloge: ['ADMIN'], gesloHash: null }

beforeEach(() => {
  vi.resetAllMocks()
  process.env.JWT_SECRET = 'only-for-tests-a-long-fixed-secret'
  vi.mocked(prisma.uporabnik.findUnique).mockResolvedValue(user as never)
})

describe('MCP prek HTTP', () => {
  const rpc = (method: string, params = {}) => ({ jsonrpc: '2.0', id: 1, method, params })
  const send = (method: string, params = {}, authorization?: string) => {
    const call = request(app).post('/mcp')
      .set('Accept', 'application/json, text/event-stream')
      .send(rpc(method, params))
    return authorization ? call.set('Authorization', authorization) : call
  }
  const basic = 'Basic ' + Buffer.from('agent@example.invalid:test-password').toString('base64')

  it('rejects anonymous calls before accessing the database', async () => {
    expect((await send('tools/list')).status).toBe(401)
    expect(prisma.uporabnik.findUnique).not.toHaveBeenCalled()
  })

  it('rejects browser origins even if credentials are provided', async () => {
    expect((await send('tools/list', {}, basic).set('Origin', 'https://other.example')).status).toBe(403)
    expect(prisma.uporabnik.findUnique).not.toHaveBeenCalled()
  })

  it('lists tools for a valid agent and preserves project write permissions', async () => {
    const passwordHash = await bcrypt.hash('test-password', 4)
    vi.mocked(prisma.uporabnik.findUnique).mockResolvedValue({
      ...user, email: 'agent@example.invalid', vloge: ['UREDNIK'], gesloHash: passwordHash,
    } as never)
    const listing = await send('tools/list', {}, basic)
    expect(listing.status).toBe(200)
    expect(listing.text).toContain('projekti_seznam')
    expect(listing.text).toContain('projekt_podrobnosti')
    expect(listing.text).toContain('projekt_ustvari')
    const resources = await send('resources/list', {}, basic)
    expect(resources.status).toBe(200)
    expect(resources.text).toContain('mohorjeva://podatkovni-model')
    const denied = await send('tools/call', { name: 'projekt_ustvari', arguments: { naslov: 'Test' } }, basic)
    expect(denied.status).toBe(200)
    expect(denied.text).toContain('"isError":true')
    expect(denied.text).toContain('403')
    expect(prisma.knjiga.create).not.toHaveBeenCalled()
  })

  it('rejects invalid credentials', async () => {
    expect((await send('tools/list', {}, basic)).status).toBe(401)
  })
})

describe('API authentication and validation', () => {
  it.each(['/api/projekti', '/api/projekti/statistika', '/api/avtorji', '/api/users', '/api/uredniki', '/api/vloge', '/api/auth/me'])(
    'rejects anonymous reads of %s', async (path) => {
      expect((await request(app).get(path)).status).toBe(401)
      expect(prisma.uporabnik.findUnique).not.toHaveBeenCalled()
    },
  )
  it('rejects anonymous registration', async () => {
    expect((await request(app).post('/api/auth/register').send({ email: 'a@b.si', geslo: 'password1' })).status).toBe(401)
    expect(prisma.uporabnik.create).not.toHaveBeenCalled()
  })
  it('rejects a forged cookie', async () => {
    expect((await request(app).get('/api/auth/me').set('Cookie', 'auth_token=invalid')).status).toBe(401)
  })
  it('rejects an expired JWT', async () => {
    const token = jwt.sign({}, process.env.JWT_SECRET!, { issuer: 'uredniski-portal', subject: '1', expiresIn: -1 })
    expect((await request(app).get('/api/auth/me').set('Cookie', `auth_token=${token}`)).status).toBe(401)
  })
  it('rejects a JWT from a different issuer', async () => {
    const token = jwt.sign({}, process.env.JWT_SECRET!, { issuer: 'other', subject: '1' })
    expect((await request(app).get('/api/auth/me').set('Cookie', `auth_token=${token}`)).status).toBe(401)
  })
  it('rejects a nonnumeric JWT subject', async () => {
    const token = jwt.sign({}, process.env.JWT_SECRET!, { issuer: 'uredniski-portal', subject: 'abc' })
    expect((await request(app).get('/api/auth/me').set('Cookie', `auth_token=${token}`)).status).toBe(401)
  })
  it('rejects missing login data without reading the database', async () => {
    expect((await request(app).post('/api/auth/login').send({})).status).toBe(400)
    expect(prisma.uporabnik.findUnique).not.toHaveBeenCalled()
  })
  it('rejects an unknown login', async () => {
    vi.mocked(prisma.uporabnik.findUnique).mockResolvedValue(null)
    expect((await request(app).post('/api/auth/login').send({ email: 'none@example.com', geslo: 'password1' })).status).toBe(401)
  })
  it('rejects short passwords for administrator-created accounts', async () => {
    expect((await request(app).post('/api/auth/register').set('Cookie', cookie()).send({ email: 'a@b.si', geslo: 'short' })).status).toBe(400)
    expect(prisma.uporabnik.create).not.toHaveBeenCalled()
  })
  it('blocks editors from registering accounts', async () => {
    vi.mocked(prisma.uporabnik.findUnique).mockResolvedValue({ ...user, vloge: ['UREDNIK'] } as never)
    expect((await request(app).post('/api/auth/register').set('Cookie', cookie()).send({ email: 'a@b.si', geslo: 'password1' })).status).toBe(403)
  })
  it('does not replace the administrator session when creating an account', async () => {
    vi.mocked(prisma.uporabnik.create).mockResolvedValue({ ...user, id: 2 } as never)
    const result = await request(app).post('/api/auth/register').set('Cookie', cookie()).send({ email: 'new@example.com', geslo: 'password1' })
    expect(result.status).toBe(201)
    expect(result.headers['set-cookie']).toBeUndefined()
  })
  it('blocks editors from creating projects', async () => {
    vi.mocked(prisma.uporabnik.findUnique).mockResolvedValue({ ...user, vloge: ['UREDNIK'] } as never)
    expect((await request(app).post('/api/projekti').set('Cookie', cookie()).send({ naslov: 'Knjiga' })).status).toBe(403)
    expect(prisma.knjiga.create).not.toHaveBeenCalled()
  })
  it('blocks editors from deleting assigned projects', async () => {
    vi.mocked(prisma.uporabnik.findUnique).mockResolvedValue({ ...user, vloge: ['UREDNIK'] } as never)
    expect((await request(app).delete('/api/projekti/1').set('Cookie', cookie())).status).toBe(403)
    expect(prisma.knjiga.delete).not.toHaveBeenCalled()
  })
  it('blocks editors from reading project statistics', async () => {
    vi.mocked(prisma.uporabnik.findUnique).mockResolvedValue({ ...user, vloge: ['UREDNIK'] } as never)
    expect((await request(app).get('/api/projekti/statistika').set('Cookie', cookie())).status).toBe(403)
    expect(prisma.knjiga.findMany).not.toHaveBeenCalled()
  })
  it('returns project statistics to a main editor', async () => {
    vi.mocked(prisma.uporabnik.findUnique).mockResolvedValue({ ...user, vloge: ['GLAVNI_UREDNIK'] } as never)
    vi.mocked(prisma.knjiga.findMany).mockResolvedValue([])
    const result = await request(app).get('/api/projekti/statistika?letoOd=2024&letoDo=2026').set('Cookie', cookie())
    expect(result.status).toBe(200)
    expect(result.body).toMatchObject({
      filtri: { letoOd: 2024, letoDo: 2026 },
      povzetek: { steviloProjektov: 0, povprecnaIzpolnjenost: 0 },
    })
    expect(prisma.knjiga.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { leto_izdaje: { gte: 2024, lte: 2026 } },
    }))
  })
  it('rejects an invalid statistics year range', async () => {
    expect((await request(app).get('/api/projekti/statistika?letoOd=2026&letoDo=2024').set('Cookie', cookie())).status).toBe(400)
    expect(prisma.knjiga.findMany).not.toHaveBeenCalled()
  })
  it('lets the main editor list users', async () => {
    vi.mocked(prisma.uporabnik.findUnique).mockResolvedValue({ ...user, vloge: ['GLAVNI_UREDNIK'] } as never)
    vi.mocked(prisma.uporabnik.findMany).mockResolvedValue([])
    expect((await request(app).get('/api/users').set('Cookie', cookie())).status).toBe(200)
  })
  it('prevents the main editor from assigning an administrator role', async () => {
    const mainEditor = { ...user, vloge: ['GLAVNI_UREDNIK'] }
    const editor = { ...user, id: 2, email: 'editor@example.com', vloge: ['UREDNIK'] }
    vi.mocked(prisma.uporabnik.findUnique)
      .mockResolvedValueOnce(mainEditor as never)
      .mockResolvedValueOnce(mainEditor as never)
      .mockResolvedValueOnce(editor as never)
    const result = await request(app).patch('/api/users/2').set('Cookie', cookie()).send({ vloge: ['ADMIN'] })
    expect(result.status).toBe(403)
    expect(prisma.uporabnik.update).not.toHaveBeenCalled()
  })
  it('lets an administrator assign multiple roles', async () => {
    const target = { ...user, id: 2, email: 'user@example.com', vloge: ['UPORABNIK'] }
    vi.mocked(prisma.uporabnik.findUnique)
      .mockResolvedValueOnce(user as never)
      .mockResolvedValueOnce(user as never)
      .mockResolvedValueOnce(target as never)
    vi.mocked(prisma.uporabnik.update).mockResolvedValue({ ...target, vloge: ['UREDNIK', 'TEHNIK'] } as never)
    const result = await request(app).patch('/api/users/2').set('Cookie', cookie()).send({ vloge: ['UREDNIK', 'TEHNIK'] })
    expect(result.status).toBe(200)
    expect(prisma.uporabnik.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 2 }, data: { vloge: ['UREDNIK', 'TEHNIK'] },
    }))
  })
  it('prevents an administrator from deleting their current account', async () => {
    expect((await request(app).delete('/api/users/1').set('Cookie', cookie())).status).toBe(400)
    expect(prisma.uporabnik.delete).not.toHaveBeenCalled()
  })
  it('creates a validated custom role', async () => {
    const role = { id: 1, naziv: 'Lektor', opis: null, prednost: 100, pravice: ['PROJEKTI_DODELJENI'], prepovedi: [], _count: { uporabniki: 0 } }
    vi.mocked(prisma.vlogaPoMeri.create).mockResolvedValue(role as never)
    const result = await request(app).post('/api/vloge').set('Cookie', cookie()).send({
      naziv: 'Lektor', opis: null, prednost: 100, pravice: ['PROJEKTI_DODELJENI'], prepovedi: [],
    })
    expect(result.status).toBe(201)
    expect(result.body.naziv).toBe('Lektor')
  })
  it('rejects a custom role that both allows and denies the same permission', async () => {
    const result = await request(app).post('/api/vloge').set('Cookie', cookie()).send({
      naziv: 'Napačna', opis: null, prednost: 100, pravice: ['PROJEKTI_VSI'], prepovedi: ['PROJEKTI_VSI'],
    })
    expect(result.status).toBe(400)
    expect(prisma.vlogaPoMeri.create).not.toHaveBeenCalled()
  })
  it('validates project numeric fields', async () => {
    expect((await request(app).post('/api/projekti').set('Cookie', cookie()).send({ leto_izdaje: 'wrong' })).status).toBe(400)
  })
  it('validates author enum values', async () => {
    expect((await request(app).patch('/api/avtorji/1').set('Cookie', cookie()).send({ spol: 'wrong' })).status).toBe(400)
    expect(prisma.avtor.update).not.toHaveBeenCalled()
  })
  it('rejects invalid project IDs', async () => {
    expect((await request(app).get('/api/projekti/-1').set('Cookie', cookie())).status).toBe(400)
  })
  it('clears the session on logout', async () => {
    const result = await request(app).post('/api/auth/logout')
    expect(result.status).toBe(204)
    expect(result.headers['set-cookie']?.[0]).toContain('auth_token=;')
  })
  it('reports database availability', async () => {
    vi.mocked(prisma.$queryRaw).mockResolvedValue([{ value: 1 }])
    expect((await request(app).get('/api/health')).body).toEqual({ status: 'ok' })
  })
  it('fails readiness when the database fails', async () => {
    vi.mocked(prisma.$queryRaw).mockRejectedValue(new Error('offline'))
    expect((await request(app).get('/api/health')).status).toBe(503)
  })
})

describe('project business logic', () => {
  it('applies higher-priority custom role restrictions last', () => {
    const result = effectivePermissions({
      vloge: ['UREDNIK'],
      vloge_po_meri: [
        { prednost: 100, pravice: ['PROJEKTI_VSI'], prepovedi: [] },
        { prednost: 200, pravice: [], prepovedi: ['PROJEKTI_VSI', 'PROJEKTI_UREJANJE'] },
      ],
    })
    expect(result).toContain('PROJEKTI_DODELJENI')
    expect(result).not.toContain('PROJEKTI_VSI')
    expect(result).not.toContain('PROJEKTI_UREJANJE')
  })
  it('reports zero for an empty project', () => {
    expect(calculateProjectCompletion({})).toBe(0)
  })
  it('ignores blank text, null and empty relations', () => {
    expect(calculateProjectCompletion({ naslov: '  ', leto_izdaje: null, avtorji: [] })).toBe(0)
  })
  it('counts false and zero as completed answers', () => {
    expect(calculateProjectCompletion({ prva_izdaja: false, naklada: 0 })).toBe(5)
  })
  it('counts populated relations', () => {
    expect(calculateProjectCompletion({ avtorji: [{ id: 1 }] })).toBe(2)
  })
  it('filters editor project lists by assignment', async () => {
    vi.mocked(prisma.uporabnik.findUnique).mockResolvedValue({ ...user, vloge: ['UREDNIK'] } as never)
    vi.mocked(prisma.knjiga.findMany).mockResolvedValue([])
    await getProjects(7)
    expect(prisma.knjiga.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { uredniki_na_projektu: { some: { id: 7 } } } }))
  })
  it('allows administrators to list every project', async () => {
    vi.mocked(prisma.knjiga.findMany).mockResolvedValue([])
    await getProjects(1)
    expect(vi.mocked(prisma.knjiga.findMany).mock.calls[0]?.[0]).not.toHaveProperty('where')
  })
  it('filters direct project detail access by assignment', async () => {
    vi.mocked(prisma.uporabnik.findUnique).mockResolvedValue({ ...user, vloge: ['UREDNIK'] } as never)
    vi.mocked(prisma.knjiga.findFirst).mockResolvedValue(null)
    expect(await getProjectById(7, 99)).toBeNull()
    expect(prisma.knjiga.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 99, uredniki_na_projektu: { some: { id: 7 } } } }))
  })
  it('calculates status, financial and yearly project statistics', async () => {
    vi.mocked(prisma.knjiga.findMany).mockResolvedValue([
      { leto_izdaje: 2025, naslov: 'Delno izpolnjen', cena_mpc: 24.9, znesek_subvencije: 500 },
      { leto_izdaje: null, naslov: null, cena_mpc: null, znesek_subvencije: null },
    ] as never)
    const result = await getProjectStatistics()
    expect(result.povzetek).toMatchObject({
      steviloProjektov: 2,
      praznihProjektov: 1,
      projektovVTeku: 1,
      dokoncanihProjektov: 0,
    })
    expect(result.financniPodatki).toEqual({
      povprecnaCenaMpc: 24.9,
      skupniZnesekSubvencij: 500,
      steviloSubvencioniranihProjektov: 1,
    })
    expect(result.poLetih).toHaveLength(2)
    expect(result.poLetih.at(-1)?.leto).toBeNull()
  })
})
