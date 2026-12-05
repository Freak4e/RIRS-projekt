import { prisma } from '../prisma'

export type CustomRoleData = {
  naziv: string
  opis?: string | null
  prednost: number
  pravice: string[]
  prepovedi: string[]
}

const select = {
  id: true, naziv: true, opis: true, prednost: true, pravice: true, prepovedi: true,
  _count: { select: { uporabniki: true } },
} as const

export function getCustomRoles() {
  return prisma.vlogaPoMeri.findMany({ select, orderBy: [{ prednost: 'asc' }, { naziv: 'asc' }] })
}

export function createCustomRole(data: CustomRoleData) {
  return prisma.vlogaPoMeri.create({ data, select })
}

export function updateCustomRole(id: number, data: CustomRoleData) {
  return prisma.vlogaPoMeri.update({ where: { id }, data, select })
}

export function deleteCustomRole(id: number) {
  return prisma.vlogaPoMeri.delete({ where: { id } })
}

export async function areCustomRoleIdsValid(ids: number[]) {
  if (ids.length === 0) return true
  const roles = await prisma.vlogaPoMeri.findMany({ where: { id: { in: ids } }, select: { id: true } })
  return roles.length === new Set(ids).size
}
