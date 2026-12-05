import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../../api'
import { usePermissions } from '../../hooks/usePermissions'
import styles from './Vloge.module.css'

const permissionOptions = [
  ['PROJEKTI_VSI', 'Vidi vse projekte'],
  ['PROJEKTI_DODELJENI', 'Vidi dodeljene projekte'],
  ['PROJEKTI_UREJANJE', 'Ureja vidne projekte'],
  ['PROJEKTI_UPRAVLJANJE', 'Ustvarja, briše in dodeljuje projekte'],
  ['AVTORJI_UPRAVLJANJE', 'Upravlja avtorje'],
  ['UPORABNIKI_UPRAVLJANJE', 'Upravlja uporabnike'],
] as const
type Permission = (typeof permissionOptions)[number][0]
type Role = {
  id: number; naziv: string; opis: string | null; prednost: number
  pravice: Permission[]; prepovedi: Permission[]; _count?: { uporabniki: number }
}
const emptyRole: Role = { id: 0, naziv: '', opis: '', prednost: 100, pravice: [], prepovedi: [] }

async function responseError(response: Response) {
  const body = await response.json().catch(() => null) as { error?: string } | null
  return body?.error ?? 'Vloge ni bilo mogoče shraniti.'
}

function Vloge() {
  const { canManage, loading: permissionsLoading } = usePermissions()
  const [roles, setRoles] = useState<Role[]>([])
  const [draft, setDraft] = useState<Role | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<number | null>(null)

  const loadRoles = useCallback(async () => {
    if (!canManage) return
    setLoading(true)
    try {
      const response = await apiFetch('/api/vloge', { credentials: 'include' })
      if (!response.ok) throw new Error(await responseError(response))
      setRoles(await response.json() as Role[])
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Vlog ni bilo mogoče naložiti.') }
    finally { setLoading(false) }
  }, [canManage])

  useEffect(() => { void loadRoles() }, [loadRoles])

  function updateRole(id: number, patch: Partial<Role>) {
    if (id === 0) setDraft((current) => current ? { ...current, ...patch } : current)
    else setRoles((current) => current.map((role) => role.id === id ? { ...role, ...patch } : role))
  }

  function setPermission(role: Role, permission: Permission, mode: string) {
    updateRole(role.id, {
      pravice: mode === 'allow' ? [...role.pravice.filter((item) => item !== permission), permission] : role.pravice.filter((item) => item !== permission),
      prepovedi: mode === 'deny' ? [...role.prepovedi.filter((item) => item !== permission), permission] : role.prepovedi.filter((item) => item !== permission),
    })
  }

  async function saveRole(role: Role) {
    setSavingId(role.id)
    setError('')
    setNotice('')
    try {
      const response = await apiFetch(role.id === 0 ? '/api/vloge' : `/api/vloge/${role.id}`, {
        method: role.id === 0 ? 'POST' : 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ naziv: role.naziv, opis: role.opis, prednost: Number(role.prednost), pravice: role.pravice, prepovedi: role.prepovedi }),
      })
      if (!response.ok) throw new Error(await responseError(response))
      setDraft(null)
      setNotice(role.id === 0 ? 'Nova vloga je ustvarjena. Dodeliš jo lahko na strani Uporabniki.' : 'Vloga je shranjena.')
      await loadRoles()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Vloge ni bilo mogoče shraniti.') }
    finally { setSavingId(null) }
  }

  async function removeRole(role: Role) {
    if (!window.confirm(`Izbrišem vlogo »${role.naziv}«? Uporabnikom bo samodejno odstranjena.`)) return
    setSavingId(role.id)
    try {
      const response = await apiFetch(`/api/vloge/${role.id}`, { method: 'DELETE', credentials: 'include' })
      if (!response.ok) throw new Error(await responseError(response))
      setNotice('Vloga je izbrisana.')
      await loadRoles()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Vloge ni bilo mogoče izbrisati.') }
    finally { setSavingId(null) }
  }

  if (permissionsLoading) return <p className={styles.message}>Preverjanje pravic …</p>
  if (!canManage) return <p className={styles.message}>Za upravljanje vlog nimaš ustreznih pravic.</p>
  const displayedRoles = draft ? [draft, ...roles] : roles

  return <section className={styles.page}>
    <div className={styles.heading}><div><p className={styles.eyebrow}>Dostop</p><h2>Prilagojene vloge</h2><p>Vloga združi dovoljenja in prepovedi. Višja prednost prepiše odločitev nižje vloge.</p></div><button className={styles.primaryButton} disabled={draft !== null} onClick={() => setDraft({ ...emptyRole })} type="button">Nova vloga</button></div>
    <aside className={styles.explanation}><strong>Kako deluje prednost?</strong> Vloge se uporabijo od najnižje do najvišje številke. Če vloga s prednostjo 200 nekaj prepove, prepiše dovoljenje vloge s prednostjo 100.</aside>
    {error && <p className={styles.error} role="alert">{error}</p>}
    {notice && <p className={styles.notice} role="status">{notice}</p>}
    {loading && <p className={styles.message}>Nalaganje vlog …</p>}
    {!loading && displayedRoles.length === 0 && <p className={styles.empty}>Prilagojenih vlog še ni. Ustvari prvo vlogo za svoj delovni tok.</p>}
    <div className={styles.roleList}>{displayedRoles.map((role) => <article className={styles.card} key={role.id || 'new'}>
      <div className={styles.cardHeading}><div><span className={styles.roleKind}>{role.id ? `${role._count?.uporabniki ?? 0} uporabnikov` : 'Nova vloga'}</span><input aria-label="Naziv vloge" maxLength={50} placeholder="Npr. Zunanji lektor" required value={role.naziv} onChange={(event) => updateRole(role.id, { naziv: event.target.value })} /></div><label>Prednost <input aria-label="Prednost" max={1000} min={0} type="number" value={role.prednost} onChange={(event) => updateRole(role.id, { prednost: Number(event.target.value) })} /></label></div>
      <label className={styles.description}>Opis <textarea placeholder="Kdaj se vloga uporablja?" rows={2} value={role.opis ?? ''} onChange={(event) => updateRole(role.id, { opis: event.target.value })} /></label>
      <div className={styles.permissionGrid}>{permissionOptions.map(([permission, label]) => {
        const mode = role.pravice.includes(permission) ? 'allow' : role.prepovedi.includes(permission) ? 'deny' : 'none'
        return <label key={permission}><span>{label}</span><select aria-label={`${label} za ${role.naziv || 'novo vlogo'}`} value={mode} onChange={(event) => setPermission(role, permission, event.target.value)}><option value="none">Brez vpliva</option><option value="allow">Dovoli</option><option value="deny">Prepovej</option></select></label>
      })}</div>
      <div className={styles.actions}><button disabled={savingId === role.id || role.naziv.trim().length < 2} onClick={() => void saveRole(role)} type="button">{role.id ? 'Shrani spremembe' : 'Ustvari vlogo'}</button>{role.id ? <button className={styles.dangerButton} disabled={savingId === role.id} onClick={() => void removeRole(role)} type="button">Izbriši</button> : <button className={styles.secondaryButton} onClick={() => setDraft(null)} type="button">Prekliči</button>}</div>
    </article>)}</div>
  </section>
}

export default Vloge
