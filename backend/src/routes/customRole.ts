import { Router } from 'express'
import { Prisma } from '../generated/prisma/client'
import { requireAuth } from '../middleware/requireAuth'
import { requireRoles } from '../middleware/requireRoles'
import { permissions } from '../services/permissionService'
import { createCustomRole, deleteCustomRole, getCustomRoles, updateCustomRole, type CustomRoleData } from '../services/customRoleService'

const customRoleRouter = Router()

function parseId(value: string | string[] | undefined) {
  const id = typeof value === 'string' ? Number(value) : Number.NaN
  return Number.isInteger(id) && id > 0 ? id : null
}

function parseRole(body: unknown): CustomRoleData | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null
  const value = body as Record<string, unknown>
  if (typeof value.naziv !== 'string' || value.naziv.trim().length < 2 || value.naziv.trim().length > 50) return null
  if (value.opis !== undefined && value.opis !== null && typeof value.opis !== 'string') return null
  if (!Number.isInteger(value.prednost) || (value.prednost as number) < 0 || (value.prednost as number) > 1000) return null
  if (!Array.isArray(value.pravice) || !Array.isArray(value.prepovedi)) return null
  const rolePermissions = value.pravice as unknown[]
  const roleDenials = value.prepovedi as unknown[]
  const allowed = new Set<string>(permissions)
  if ([...rolePermissions, ...roleDenials].some((item) => typeof item !== 'string' || !allowed.has(item))) return null
  if (rolePermissions.some((item) => roleDenials.includes(item))) return null
  return {
    naziv: value.naziv.trim(),
    opis: typeof value.opis === 'string' ? value.opis.trim() || null : null,
    prednost: value.prednost as number,
    pravice: [...new Set(rolePermissions as string[])],
    prepovedi: [...new Set(roleDenials as string[])],
  }
}

function reportError(error: unknown, res: Parameters<Parameters<typeof customRoleRouter.get>[1]>[1]) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2025') { res.status(404).json({ error: 'Vloga ni bila najdena.' }); return }
    if (error.code === 'P2002') { res.status(409).json({ error: 'Vloga s tem nazivom že obstaja.' }); return }
  }
  console.error('Napaka pri upravljanju vlog:', error)
  res.status(500).json({ error: 'Vloge ni bilo mogoče shraniti.' })
}

customRoleRouter.use(requireAuth, requireRoles('GLAVNI_UREDNIK', 'ADMIN'))
customRoleRouter.get('/', async (_req, res) => {
  try { res.json(await getCustomRoles()) } catch (error) { reportError(error, res) }
})
customRoleRouter.post('/', async (req, res) => {
  const data = parseRole(req.body)
  if (!data) { res.status(400).json({ error: 'Podatki vloge niso veljavni.' }); return }
  try { res.status(201).json(await createCustomRole(data)) } catch (error) { reportError(error, res) }
})
customRoleRouter.patch('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  const data = parseRole(req.body)
  if (!id || !data) { res.status(400).json({ error: 'Podatki vloge niso veljavni.' }); return }
  try { res.json(await updateCustomRole(id, data)) } catch (error) { reportError(error, res) }
})
customRoleRouter.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) { res.status(400).json({ error: 'ID mora biti pozitivno celo število.' }); return }
  try { await deleteCustomRole(id); res.status(204).send() } catch (error) { reportError(error, res) }
})

export default customRoleRouter
