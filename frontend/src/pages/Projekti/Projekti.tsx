import { apiFetch } from '../../api'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ProjectCompletion from '../../components/ProjectCompletion/ProjectCompletion'
import { usePermissions } from '../../hooks/usePermissions'
import styles from './Projekti.module.css'

type Project = { id: number; naslov: string | null; leto_izdaje: number | null; izpolnjenost: number }
type SortBy = 'naslov' | 'leto_izdaje' | 'izpolnjenost'

function Projekti() {
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sortBy, setSortBy] = useState<SortBy>('naslov')
  const [ascending, setAscending] = useState(true)
  const [query, setQuery] = useState('')
  const { canManageProjects } = usePermissions()

  const sortedProjects = projects.filter((project) => (project.naslov ?? '').toLocaleLowerCase('sl').includes(query.trim().toLocaleLowerCase('sl'))).sort((first, second) => {
    if (sortBy === 'naslov') {
      const comparison = (first.naslov ?? '').localeCompare(second.naslov ?? '', 'sl', { sensitivity: 'base' })
      return ascending ? comparison : -comparison
    }
    const firstValue = first[sortBy]
    const secondValue = second[sortBy]
    if (firstValue === null || secondValue === null) {
      if (firstValue === null && secondValue === null) return 0
      return firstValue === null ? 1 : -1
    }
    const comparison = firstValue - secondValue
    return ascending ? comparison : -comparison
  })

  useEffect(() => {
    let active = true
    apiFetch('/api/projekti', { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Seznama projektov ni bilo mogoče naložiti.')
        return response.json() as Promise<Project[]>
      })
      .then((data) => { if (active) setProjects(data) })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Prišlo je do napake.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  return (
    <section className={styles.page}>
      <div className={styles.heading}>
        <div><p className={styles.eyebrow}>Knjižni program</p><h2>Projekti</h2><p>{canManageProjects ? 'Pregled vseh knjižnih projektov.' : 'Prikazani so projekti, ki so ti dodeljeni.'}</p></div>
        {canManageProjects && <Link className={styles.addButton} to="/projekti/nov">Dodaj projekt</Link>}
      </div>
      <div className={styles.sortControls}>
        <label className={styles.searchLabel} htmlFor="project-search">Išči <input id="project-search" placeholder="Naslov projekta" type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <label htmlFor="project-sort">Razvrsti po</label>
        <select id="project-sort" value={sortBy} onChange={(event) => setSortBy(event.target.value as SortBy)}>
          <option value="naslov">Naslovu</option>
          <option value="leto_izdaje">Letu izdaje</option>
          <option value="izpolnjenost">Izpolnjenosti</option>
        </select>
        <button className={styles.sortDirection} type="button" onClick={() => setAscending((current) => !current)}>
          {ascending ? 'Naraščajoče ↑' : 'Padajoče ↓'}
        </button>
      </div>
      {loading && <p className={styles.message}>Nalaganje projektov …</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {!loading && !error && projects.length === 0 && <p className={styles.message}>Seznam projektov je prazen.</p>}
      {!loading && !error && projects.length > 0 && sortedProjects.length === 0 && <p className={styles.message}>Noben projekt ne ustreza iskanju.</p>}
      {!loading && !error && sortedProjects.length > 0 && (
        <div className={styles.tableWrap}><table>
          <caption className={styles.srOnly}>Knjižni projekti</caption>
          <thead><tr><th>Naslov</th><th>Leto izdaje</th><th>Stanje</th><th>Izpolnjenost</th><th><span className={styles.srOnly}>Odpri</span></th></tr></thead>
          <tbody>
          {sortedProjects.map((project) => (
            <tr key={project.id}>
              <td data-label="Naslov"><Link className={styles.projectLink} to={`/projekti/${project.id}`}>{project.naslov || 'Brez naslova'}</Link></td>
              <td data-label="Leto">{project.leto_izdaje ?? '—'}</td>
              <td data-label="Stanje"><span className={styles.status}>{project.izpolnjenost === 0 ? 'Prazen' : project.izpolnjenost === 100 ? 'Izpolnjen' : 'V delu'}</span></td>
              <td data-label="Izpolnjenost"><ProjectCompletion value={project.izpolnjenost} position="table" /></td>
              <td className={styles.openCell}><Link aria-label={`Odpri projekt ${project.naslov || 'Brez naslova'}`} className={styles.openLink} to={`/projekti/${project.id}`}>Odpri →</Link></td>
            </tr>
          ))}
          </tbody>
        </table></div>
      )}
    </section>
  )
}

export default Projekti
