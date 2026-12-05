import { apiFetch } from '../../api'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePermissions } from '../../hooks/usePermissions'
import styles from './Uredniki.module.css'

type Editor = { id: number; ime: string | null; priimek: string | null; email: string }

function Uredniki() {
  const [editors, setEditors] = useState<Editor[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { canManage } = usePermissions()

  useEffect(() => {
    let active = true
    apiFetch('/api/uredniki', { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Seznama urednikov ni bilo mogoče naložiti.')
        return response.json() as Promise<Editor[]>
      })
      .then((data) => { if (active) setEditors(data) })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Prišlo je do napake.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  return (
    <section className={styles.page}>
      <div className={styles.heading}>
        <div><p className={styles.eyebrow}>Ekipa</p><h2>Uredniki</h2><p>Imenik urednikov, ki jih lahko dodeliš knjižnim projektom.</p></div>
        {canManage && <Link className={styles.addButton} to="/uredniki/nov">Dodaj urednika</Link>}
      </div>
      {loading && <p className={styles.message}>Nalaganje urednikov …</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {!loading && !error && editors.length === 0 && <p className={styles.message}>Seznam urednikov je prazen.</p>}
      {!loading && !error && editors.length > 0 && (
        <div className={styles.tableWrap}><table>
          <thead><tr><th>Priimek</th><th>Ime</th><th>E-pošta</th><th><span className={styles.srOnly}>Odpri</span></th></tr></thead><tbody>
          {editors.map((editor) => (
            <tr key={editor.id}><td data-label="Priimek">{editor.priimek || '—'}</td><td data-label="Ime">{editor.ime || '—'}</td><td data-label="E-pošta">{editor.email}</td><td><Link className={styles.openLink} to={`/uredniki/${editor.id}`}>Odpri →</Link></td></tr>
          ))}
          </tbody></table></div>
      )}
    </section>
  )
}

export default Uredniki
