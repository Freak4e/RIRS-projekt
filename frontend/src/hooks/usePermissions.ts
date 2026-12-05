import { apiFetch } from '../api'
import { useEffect, useState } from 'react'

type CurrentUser = { id: number; email: string; ime: string | null; priimek: string | null; vloge: string[]; dovoljenja?: string[] }

export function usePermissions() {
  const [roles, setRoles] = useState<string[]>([])
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    apiFetch('/api/auth/me', { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Uporabniških pravic ni bilo mogoče prebrati.')
        return response.json() as Promise<CurrentUser>
      })
      .then((currentUser) => {
        if (!active) return
        setUser(currentUser)
        setRoles(currentUser.vloge ?? [])
      })
      .catch(() => {
        if (!active) return
        setUser(null)
        setRoles([])
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  return {
    loading,
    user,
    roles,
    canManage: roles.includes('GLAVNI_UREDNIK') || roles.includes('ADMIN'),
    canManageProjects: user?.dovoljenja?.includes('PROJEKTI_UPRAVLJANJE') ?? (roles.includes('GLAVNI_UREDNIK') || roles.includes('ADMIN')),
    canManageUsers: user?.dovoljenja?.includes('UPORABNIKI_UPRAVLJANJE') ?? (roles.includes('GLAVNI_UREDNIK') || roles.includes('ADMIN')),
    canManageAuthors: user?.dovoljenja?.includes('AVTORJI_UPRAVLJANJE') ?? (roles.includes('UREDNIK') || roles.includes('GLAVNI_UREDNIK') || roles.includes('ADMIN')),
    isAdmin: roles.includes('ADMIN'),
  }
}
