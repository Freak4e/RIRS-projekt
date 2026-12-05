import { prisma } from '../prisma'

export const permissions = [
  'PROJEKTI_VSI',
  'PROJEKTI_DODELJENI',
  'PROJEKTI_UREJANJE',
  'PROJEKTI_UPRAVLJANJE',
  'AVTORJI_UPRAVLJANJE',
  'UPORABNIKI_UPRAVLJANJE',
] as const
export type Permission = (typeof permissions)[number]

type AuthorizationUser = {
  vloge: string[]
  vloge_po_meri?: { prednost: number; pravice: string[]; prepovedi: string[] }[]
}

const allPermissions = new Set<Permission>(permissions)

export function effectivePermissions(user: AuthorizationUser): Permission[] {
  const result = new Set<Permission>()
  if (user.vloge.includes('ADMIN') || user.vloge.includes('GLAVNI_UREDNIK')) {
    for (const permission of permissions) result.add(permission)
  }
  if (user.vloge.includes('UREDNIK') || user.vloge.includes('TEHNIK')) {
    result.add('PROJEKTI_DODELJENI')
    result.add('PROJEKTI_UREJANJE')
  }
  if (user.vloge.includes('UREDNIK')) result.add('AVTORJI_UPRAVLJANJE')

  const customRoles = [...(user.vloge_po_meri ?? [])].sort((a, b) => a.prednost - b.prednost)
  for (const role of customRoles) {
    for (const permission of role.pravice) {
      if (allPermissions.has(permission as Permission)) result.add(permission as Permission)
    }
    for (const permission of role.prepovedi) {
      if (allPermissions.has(permission as Permission)) result.delete(permission as Permission)
    }
  }
  return [...result]
}

export async function getAuthorization(userId: number) {
  const user = await prisma.uporabnik.findUnique({
    where: { id: userId },
    select: {
      vloge: true,
      vloge_po_meri: { select: { prednost: true, pravice: true, prepovedi: true } },
    },
  })
  return user ? { user, permissions: effectivePermissions(user) } : null
}

export async function hasPermission(userId: number, permission: Permission) {
  return (await getAuthorization(userId))?.permissions.includes(permission) ?? false
}
