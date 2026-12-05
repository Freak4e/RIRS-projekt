import { Router } from 'express'
import { Prisma } from '../generated/prisma/client'
import { requireRoles } from '../middleware/requireRoles'
import { requirePermission } from '../middleware/requirePermission'
import { registerUser } from '../controllers/authController'
import { deleteUser, getUserById, getUsers, updateUser } from '../services/userService'
import type { UserData } from '../types/user'
import { areCustomRoleIdsValid } from '../services/customRoleService'

const userRouter = Router()
const roles = ['UPORABNIK', 'GLAVNI_UREDNIK', 'UREDNIK', 'TEHNIK', 'ADMIN'] as const
type Role = (typeof roles)[number]

function parseId(value: string | string[] | undefined): number | null {
  if (typeof value !== 'string') return null
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseUserData(body: unknown): UserData | null {
  if (!isRecord(body)) return null
  const data: UserData = {}
  if (body.email !== undefined) {
    if (typeof body.email !== 'string' || !body.email.trim() || !body.email.includes('@')) return null
    data.email = body.email.trim().toLowerCase()
  }
  for (const key of ['ime', 'priimek'] as const) {
    if (body[key] === undefined) continue
    if (body[key] !== null && typeof body[key] !== 'string') return null
    data[key] = typeof body[key] === 'string' ? body[key].trim() || null : null
  }
  if (body.vloge !== undefined) {
    if (!Array.isArray(body.vloge) || body.vloge.length === 0) return null
    if (body.vloge.some((role) => typeof role !== 'string' || !roles.includes(role as Role))) return null
    data.vloge = [...new Set(body.vloge as Role[])]
  }
  if (body.vlogePoMeri !== undefined) {
    if (!Array.isArray(body.vlogePoMeri) || body.vlogePoMeri.some((id) => typeof id !== 'number' || !Number.isInteger(id) || id <= 0)) return null
    data.vlogePoMeri = [...new Set(body.vlogePoMeri as number[])]
  }
  return Object.keys(data).length > 0 ? data : null
}

function reportError(error: unknown, res: Parameters<Parameters<typeof userRouter.get>[1]>[1], action: string) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2025') {
      res.status(404).json({ error: 'Uporabnik ni bil najden.' })
      return
    }
    if (error.code === 'P2002') {
      res.status(409).json({ error: 'Uporabnik s tem e-poštnim naslovom že obstaja.' })
      return
    }
    if (error.code === 'P2003') {
      res.status(409).json({ error: 'Uporabnik je povezan s projektom in ga ni mogoče izbrisati.' })
      return
    }
  }
  console.error(`Napaka pri ${action} uporabnika:`, error)
  res.status(500).json({ error: `Napaka pri ${action} uporabnika.` })
}

userRouter.get('/', requirePermission('UPORABNIKI_UPRAVLJANJE'), async (_req, res) => {
  try { res.json(await getUsers()) }
  catch (error) { reportError(error, res, 'pridobivanju') }
})

userRouter.get('/:id', requirePermission('UPORABNIKI_UPRAVLJANJE'), async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(400).json({ error: 'ID mora biti pozitivno celo število.' })
    return
  }
  try {
    const user = await getUserById(id)
    if (!user) {
      res.status(404).json({ error: 'Uporabnik ni bil najden.' })
      return
    }
    res.json(user)
  } catch (error) { reportError(error, res, 'pridobivanju') }
})

userRouter.post('/', requireRoles('ADMIN'), registerUser)

userRouter.patch('/:id', requirePermission('UPORABNIKI_UPRAVLJANJE'), async (req, res) => {
  const id = parseId(req.params.id)
  const data = parseUserData(req.body)
  if (id === null || !data) {
    res.status(400).json({ error: 'Podatki uporabnika niso veljavni.' })
    return
  }

  try {
    if (data.vlogePoMeri && !(await areCustomRoleIdsValid(data.vlogePoMeri))) {
      res.status(400).json({ error: 'Izbor vsebuje neobstoječo prilagojeno vlogo.' })
      return
    }
    const [actor, target] = await Promise.all([getUserById(req.authUserId!), getUserById(id)])
    if (!actor) {
      res.status(401).json({ error: 'Prijava ni več veljavna.' })
      return
    }
    if (!target) {
      res.status(404).json({ error: 'Uporabnik ni bil najden.' })
      return
    }
    const actorIsAdmin = actor.vloge.includes('ADMIN')
    const targetIsPrivileged = target.vloge.some((role) => role === 'ADMIN' || role === 'GLAVNI_UREDNIK')
    const assignsPrivilegedRole = data.vloge?.some((role) => role === 'ADMIN' || role === 'GLAVNI_UREDNIK') ?? false
    if (!actorIsAdmin && (targetIsPrivileged || assignsPrivilegedRole)) {
      res.status(403).json({ error: 'Samo administrator lahko ureja vodstvene vloge in njihove račune.' })
      return
    }
    if (id === req.authUserId && actorIsAdmin && data.vloge && !data.vloge.includes('ADMIN')) {
      res.status(400).json({ error: 'Svojega administratorskega dostopa ne moreš odstraniti.' })
      return
    }
    res.json(await updateUser(id, data))
  } catch (error) { reportError(error, res, 'posodabljanju') }
})

userRouter.delete('/:id', requireRoles('ADMIN'), async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(400).json({ error: 'ID mora biti pozitivno celo število.' })
    return
  }
  if (id === req.authUserId) {
    res.status(400).json({ error: 'Trenutno prijavljenega računa ne moreš izbrisati.' })
    return
  }
  try {
    await deleteUser(id)
    res.status(204).send()
  } catch (error) { reportError(error, res, 'brisanju') }
})

export default userRouter
