import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { apiFetch } from '../../api'
import { usePermissions } from '../../hooks/usePermissions'
import styles from './Uporabniki.module.css'

const roleOptions = [
  ['UPORABNIK', 'Uporabnik'],
  ['UREDNIK', 'Urednik'],
  ['TEHNIK', 'Tehnik'],
  ['GLAVNI_UREDNIK', 'Glavni urednik'],
  ['ADMIN', 'Administrator'],
] as const
type Role = (typeof roleOptions)[number][0]
type CustomRole = { id: number; naziv: string; prednost: number }
type User = { id: number; email: string; ime: string | null; priimek: string | null; vloge: Role[]; vloge_po_meri?: CustomRole[] }

async function responseError(response: Response) {
  const body = await response.json().catch(() => null) as { error?: string } | null
  return body?.error ?? 'Prišlo je do napake. Poskusi znova.'
}

function Uporabniki() {
  const { canManageUsers, isAdmin, loading: permissionsLoading, user: currentUser } = usePermissions()
  const [users, setUsers] = useState<User[]>([])
  const [customRoles, setCustomRoles] = useState<CustomRole[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [savingId, setSavingId] = useState<number | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [newUser, setNewUser] = useState({ ime: '', priimek: '', email: '', geslo: '' })

  const loadUsers = useCallback(async () => {
    if (!canManageUsers) return
    setLoading(true)
    setError('')
    try {
      const response = await apiFetch('/api/users', { credentials: 'include' })
      if (!response.ok) throw new Error(await responseError(response))
      setUsers(await response.json() as User[])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Uporabnikov ni bilo mogoče naložiti.')
    } finally { setLoading(false) }
  }, [canManageUsers])

  useEffect(() => { void loadUsers() }, [loadUsers])
  useEffect(() => {
    if (!canManageUsers) return
    apiFetch('/api/vloge', { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) throw new Error(await responseError(response))
        return response.json() as Promise<CustomRole[]>
      })
      .then(setCustomRoles)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Prilagojenih vlog ni bilo mogoče naložiti.'))
  }, [canManageUsers])

  function toggleRole(userId: number, role: Role) {
    setUsers((current) => current.map((user) => {
      if (user.id !== userId) return user
      const selected = user.vloge.includes(role)
      const next = selected ? user.vloge.filter((value) => value !== role) : [...user.vloge, role]
      return { ...user, vloge: next.length ? next : ['UPORABNIK'] }
    }))
  }

  function toggleCustomRole(userId: number, role: CustomRole) {
    setUsers((current) => current.map((user) => {
      if (user.id !== userId) return user
      const selected = user.vloge_po_meri ?? []
      return { ...user, vloge_po_meri: selected.some((item) => item.id === role.id) ? selected.filter((item) => item.id !== role.id) : [...selected, role] }
    }))
  }

  async function saveRoles(user: User) {
    setSavingId(user.id)
    setError('')
    setNotice('')
    try {
      const response = await apiFetch(`/api/users/${user.id}`, {
        method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vloge: user.vloge, vlogePoMeri: (user.vloge_po_meri ?? []).map((role) => role.id) }),
      })
      if (!response.ok) throw new Error(await responseError(response))
      setNotice(`Vloge za ${user.email} so shranjene.`)
      await loadUsers()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Vlog ni bilo mogoče shraniti.') }
    finally { setSavingId(null) }
  }

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      const response = await apiFetch('/api/users', {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newUser),
      })
      if (!response.ok) throw new Error(await responseError(response))
      setNewUser({ ime: '', priimek: '', email: '', geslo: '' })
      setShowCreate(false)
      setNotice('Uporabniški račun je ustvarjen. Zdaj mu lahko dodeliš vloge.')
      await loadUsers()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Računa ni bilo mogoče ustvariti.') }
  }

  async function deleteAccount(user: User) {
    if (!window.confirm(`Izbrišem račun ${user.email}? Tega dejanja ni mogoče razveljaviti.`)) return
    setSavingId(user.id)
    setError('')
    try {
      const response = await apiFetch(`/api/users/${user.id}`, { method: 'DELETE', credentials: 'include' })
      if (!response.ok) throw new Error(await responseError(response))
      setNotice('Uporabniški račun je izbrisan.')
      await loadUsers()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Računa ni bilo mogoče izbrisati.') }
    finally { setSavingId(null) }
  }

  if (permissionsLoading) return <p className={styles.message}>Preverjanje pravic …</p>
  if (!canManageUsers) return <p className={styles.message}>Za upravljanje uporabnikov nimaš ustreznih pravic.</p>

  return <section className={styles.page}>
    <div className={styles.heading}>
      <div><p className={styles.eyebrow}>Administracija</p><h2>Uporabniki in vloge</h2><p>Vloge določajo, katere projekte in dejanja uporabnik vidi.</p></div>
      {isAdmin && <button className={styles.primaryButton} onClick={() => setShowCreate((value) => !value)} type="button">{showCreate ? 'Zapri obrazec' : 'Nov uporabnik'}</button>}
    </div>

    {showCreate && <form className={styles.createForm} onSubmit={createUser}>
      <h3>Nov uporabniški račun</h3>
      <p>Po ustvarjanju bo imel osnovno vlogo. Dodatne vloge izberi v spodnji tabeli.</p>
      <div className={styles.formGrid}>
        <label><span>Ime</span><input autoComplete="given-name" value={newUser.ime} onChange={(event) => setNewUser({ ...newUser, ime: event.target.value })} /></label>
        <label><span>Priimek</span><input autoComplete="family-name" value={newUser.priimek} onChange={(event) => setNewUser({ ...newUser, priimek: event.target.value })} /></label>
        <label><span>E-poštni naslov</span><input autoComplete="email" required type="email" placeholder="ime.priimek@mohorjeva.si" value={newUser.email} onChange={(event) => setNewUser({ ...newUser, email: event.target.value })} /></label>
        <label><span>Začetno geslo</span><input autoComplete="new-password" minLength={8} required type="password" value={newUser.geslo} onChange={(event) => setNewUser({ ...newUser, geslo: event.target.value })} /><small>Najmanj 8 znakov; uporabniku ga posreduj po varni poti.</small></label>
      </div>
      <button className={styles.primaryButton} type="submit">Ustvari račun</button>
    </form>}

    {error && <p className={styles.error} role="alert">{error}</p>}
    {notice && <p className={styles.notice} role="status">{notice}</p>}
    {loading && <p className={styles.message}>Nalaganje uporabnikov …</p>}
    {!loading && <div className={styles.tableWrap}><table>
      <caption className={styles.srOnly}>Seznam uporabnikov in dodeljenih vlog</caption>
      <thead><tr><th>Uporabnik</th><th>Vloge</th><th><span className={styles.srOnly}>Dejanja</span></th></tr></thead>
      <tbody>{users.map((user) => {
        const privilegedTarget = user.vloge.some((role) => role === 'ADMIN' || role === 'GLAVNI_UREDNIK')
        const canEdit = isAdmin || !privilegedTarget
        return <tr key={user.id}>
          <td data-label="Uporabnik"><strong>{[user.ime, user.priimek].filter(Boolean).join(' ') || 'Brez imena'}</strong><span>{user.email}</span></td>
          <td data-label="Vloge"><div className={styles.roleGroup}><span className={styles.roleLabel}>Sistemske</span><div className={styles.roles}>{roleOptions.map(([value, label]) => {
            const leadershipRole = value === 'ADMIN' || value === 'GLAVNI_UREDNIK'
            return <label key={value} title={!isAdmin && leadershipRole ? 'Vodstvene vloge lahko spreminja le administrator.' : undefined}>
              <input checked={user.vloge.includes(value)} disabled={!canEdit || (!isAdmin && leadershipRole)} onChange={() => toggleRole(user.id, value)} type="checkbox" />{label}
            </label>
          })}</div>{customRoles.length > 0 && <><span className={styles.roleLabel}>Prilagojene</span><div className={styles.roles}>{customRoles.map((role) => <label key={role.id} title={`Prednost ${role.prednost}`}><input checked={(user.vloge_po_meri ?? []).some((item) => item.id === role.id)} disabled={!canEdit} onChange={() => toggleCustomRole(user.id, role)} type="checkbox" />{role.naziv}</label>)}</div></>}</div></td>
          <td data-label="Dejanja"><div className={styles.actions}>
            {canEdit && <button disabled={savingId === user.id} onClick={() => void saveRoles(user)} type="button">Shrani vloge</button>}
            {isAdmin && currentUser?.id !== user.id && <button className={styles.dangerButton} disabled={savingId === user.id} onClick={() => void deleteAccount(user)} type="button">Izbriši</button>}
          </div></td>
        </tr>
      })}</tbody>
    </table></div>}
  </section>
}

export default Uporabniki
