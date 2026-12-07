import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { apiFetch } from '../../api'
import styles from './Statistika.module.css'

type Statistics = {
  filtri: { letoOd: number | null; letoDo: number | null }
  povzetek: {
    steviloProjektov: number
    praznihProjektov: number
    projektovVTeku: number
    dokoncanihProjektov: number
    povprecnaIzpolnjenost: number
  }
  financniPodatki: {
    povprecnaCenaMpc: number | null
    skupniZnesekSubvencij: number
    steviloSubvencioniranihProjektov: number
  }
  poLetih: Array<{ leto: number | null; steviloProjektov: number; povprecnaIzpolnjenost: number }>
}

type AppliedFilters = { letoOd: string; letoDo: string }

const currencyFormatter = new Intl.NumberFormat('sl-SI', { style: 'currency', currency: 'EUR' })

function Statistika() {
  const [letoOd, setLetoOd] = useState('')
  const [letoDo, setLetoDo] = useState('')
  const [appliedFilters, setAppliedFilters] = useState<AppliedFilters>({ letoOd: '', letoDo: '' })
  const [statistics, setStatistics] = useState<Statistics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filterError, setFilterError] = useState('')

  useEffect(() => {
    let active = true
    const query = new URLSearchParams()
    if (appliedFilters.letoOd) query.set('letoOd', appliedFilters.letoOd)
    if (appliedFilters.letoDo) query.set('letoDo', appliedFilters.letoDo)
    const suffix = query.size > 0 ? `?${query.toString()}` : ''
    setLoading(true)
    setError('')
    apiFetch(`/api/projekti/statistika${suffix}`)
      .then(async (response) => {
        if (!response.ok) {
          const body = await response.json().catch(() => ({})) as { error?: string }
          throw new Error(body.error ?? 'Statistike ni bilo mogoče naložiti.')
        }
        return response.json() as Promise<Statistics>
      })
      .then((data) => { if (active) setStatistics(data) })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Prišlo je do napake.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [appliedFilters])

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (letoOd && letoDo && Number(letoOd) > Number(letoDo)) {
      setFilterError('Začetno leto ne sme biti večje od končnega.')
      return
    }
    setFilterError('')
    setAppliedFilters({ letoOd, letoDo })
  }

  return (
    <section className={styles.page}>
      <header className={styles.heading}>
        <p className={styles.eyebrow}>Knjižni program</p>
        <h2>Statistika projektov</h2>
        <p>Preglej stanje, izpolnjenost in osnovne finančne podatke projektov.</p>
      </header>

      <form className={styles.filters} onSubmit={applyFilters}>
        <label htmlFor="leto-od">Od leta
          <input id="leto-od" min="1000" max="9999" inputMode="numeric" type="number" value={letoOd} onChange={(event) => setLetoOd(event.target.value)} />
        </label>
        <label htmlFor="leto-do">Do leta
          <input id="leto-do" min="1000" max="9999" inputMode="numeric" type="number" value={letoDo} onChange={(event) => setLetoDo(event.target.value)} />
        </label>
        <button type="submit">Prikaži statistiko</button>
        {(letoOd || letoDo) && <button className={styles.secondaryButton} type="button" onClick={() => { setLetoOd(''); setLetoDo(''); setFilterError(''); setAppliedFilters({ letoOd: '', letoDo: '' }) }}>Počisti</button>}
      </form>
      {filterError && <p className={styles.error} role="alert">{filterError}</p>}

      {loading && <p className={styles.message} role="status">Preračunavam statistiko …</p>}
      {!loading && error && <p className={styles.error} role="alert">{error}</p>}
      {!loading && !error && statistics?.povzetek.steviloProjektov === 0 && <p className={styles.message}>V izbranem obdobju ni projektov.</p>}
      {!loading && !error && statistics && statistics.povzetek.steviloProjektov > 0 && (
        <>
          <dl className={styles.summary}>
            <div><dt>Vsi projekti</dt><dd>{statistics.povzetek.steviloProjektov}</dd></div>
            <div><dt>V teku</dt><dd>{statistics.povzetek.projektovVTeku}</dd></div>
            <div><dt>Izpolnjeni</dt><dd>{statistics.povzetek.dokoncanihProjektov}</dd></div>
            <div><dt>Prazni</dt><dd>{statistics.povzetek.praznihProjektov}</dd></div>
            <div className={styles.completionCard}>
              <dt>Povprečna izpolnjenost</dt>
              <dd>{statistics.povzetek.povprecnaIzpolnjenost} %</dd>
              <progress max="100" value={statistics.povzetek.povprecnaIzpolnjenost} aria-label={`Povprečna izpolnjenost ${statistics.povzetek.povprecnaIzpolnjenost} %`} />
            </div>
          </dl>

          <section className={styles.finances} aria-labelledby="finance-heading">
            <div><h3 id="finance-heading">Finančni podatki</h3><p>Analiza izpolnjenih številskih polj.</p></div>
            <dl>
              <div><dt>Povprečna cena MPC</dt><dd>{statistics.financniPodatki.povprecnaCenaMpc === null ? '—' : currencyFormatter.format(statistics.financniPodatki.povprecnaCenaMpc)}</dd></div>
              <div><dt>Skupaj subvencije</dt><dd>{currencyFormatter.format(statistics.financniPodatki.skupniZnesekSubvencij)}</dd></div>
              <div><dt>Subvencionirani projekti</dt><dd>{statistics.financniPodatki.steviloSubvencioniranihProjektov}</dd></div>
            </dl>
          </section>

          <div className={styles.tableWrap}>
            <table>
              <caption>Projekti po letu izdaje</caption>
              <thead><tr><th>Leto</th><th>Število projektov</th><th>Povprečna izpolnjenost</th></tr></thead>
              <tbody>{statistics.poLetih.map((row) => (
                <tr key={row.leto ?? 'brez-leta'}>
                  <td data-label="Leto">{row.leto ?? 'Brez leta'}</td>
                  <td data-label="Projekti">{row.steviloProjektov}</td>
                  <td data-label="Izpolnjenost">{row.povprecnaIzpolnjenost} %</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}

export default Statistika
