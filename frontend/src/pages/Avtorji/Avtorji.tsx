import { apiFetch } from '../../api'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePermissions } from '../../hooks/usePermissions'
import styles from './Avtorji.module.css'

type Author = { id: number; ime: string | null; priimek: string | null }

function Avtorji() {
  const [authors, setAuthors] = useState<Author[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { canManageAuthors } = usePermissions()

  useEffect(() => {
    let active = true
    apiFetch('/api/avtorji', { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Seznama avtorjev ni bilo mogoče naložiti.')
        return response.json() as Promise<Author[]>
      })
      .then((data) => { if (active) setAuthors(data) })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Prišlo je do napake.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  return (
    <section className={styles.page}>
      <div className={styles.heading}>
        <div><p className={styles.eyebrow}>Sodelavci</p><h2>Avtorji</h2><p>Imenik avtorjev, prevajalcev, lektorjev in drugih sodelavcev.</p></div>
        {canManageAuthors && <Link className={styles.addButton} to="/avtorji/nov">Dodaj avtorja</Link>}
      </div>

      {loading && <p className={styles.message}>Nalaganje avtorjev …</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {!loading && !error && authors.length === 0 && <p className={styles.message}>Seznam avtorjev je prazen.</p>}

      {!loading && !error && authors.length > 0 && (
        <div className={styles.tableWrap}><table>
          <thead><tr><th>Priimek</th><th>Ime</th><th><span className={styles.srOnly}>Odpri</span></th></tr></thead><tbody>
          {authors.map((author) => (
            <tr key={author.id}><td data-label="Priimek">{author.priimek || '—'}</td><td data-label="Ime">{author.ime || '—'}</td><td><Link className={styles.openLink} to={`/avtorji/${author.id}`}>Odpri →</Link></td></tr>
          ))}
          </tbody></table></div>
      )}
    </section>
  )
}

export default Avtorji
