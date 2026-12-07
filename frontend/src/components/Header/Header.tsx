import { apiFetch } from '../../api'
import styles from './Header.module.css'
import { NavLink, useNavigate } from 'react-router-dom'
import { usePermissions } from '../../hooks/usePermissions'

const sections = [
  { label: 'Projekti', to: '/projekti' },
  { label: 'Uredniki', to: '/uredniki' },
  { label: 'Avtorji', to: '/avtorji' },
]

function Header() {
  const navigate = useNavigate()
  const { canManage, canManageUsers, user } = usePermissions()

  async function handleLogout() {
    try {
      await apiFetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      })
    } catch {
      // Continue to the login page even if the API is temporarily unavailable.
    }
    navigate('/prijava', { replace: true })
  }

  return (
    <header className={styles.header}>
      <nav className={styles.navigation}>
        {[...sections, ...(canManage ? [{ label: 'Statistika', to: '/statistika' }] : []), ...(canManageUsers ? [{ label: 'Uporabniki', to: '/uporabniki' }] : []), ...(canManage ? [{ label: 'Vloge', to: '/vloge' }] : [])].map(({ label, to }) => (
          <NavLink
            className={({ isActive }) =>
              `${styles.navButton}${isActive ? ` ${styles.active}` : ''}`
            }
            key={to}
            to={to}
          >
            {label}
          </NavLink>
        ))}
      </nav>

      <div className={styles.brand}>
        <span className={styles.mark} aria-hidden="true">M</span>
        <span><strong>MohorjevaManager</strong><small>Uredniški portal</small></span>
      </div>

      <div className={styles.account}>
        {user && <span className={styles.userName}>{[user.ime, user.priimek].filter(Boolean).join(' ') || user.email}</span>}
        <button className={styles.userButton!} onClick={handleLogout} type="button">Odjava</button>
      </div>
    </header>
  )
}

export default Header
