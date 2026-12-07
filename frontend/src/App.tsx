import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import Header from './components/Header/Header'
import RequireAuth from './components/RequireAuth'
import Avtorji from './pages/Avtorji/Avtorji'
import AvtorPodrobnosti from './pages/Avtorji/AvtorPodrobnosti'
import Prijava from './pages/Prijava/Prijava'
import Projekti from './pages/Projekti/Projekti'
import ProjektPodrobnosti from './pages/Projekti/ProjektPodrobnosti'
import Uredniki from './pages/Uredniki/Uredniki'
import UrednikPodrobnosti from './pages/Uredniki/UrednikPodrobnosti'
import Uporabniki from './pages/Uporabniki/Uporabniki'
import Vloge from './pages/Vloge/Vloge'
import Statistika from './pages/Statistika/Statistika'

function PortalLayout() {
  return (
    <>
      <Header />
      <main>
        <Outlet />
      </main>
    </>
  )
}

function App() {
  return (
    <Routes>
      <Route path="/prijava" element={<Prijava />} />
      <Route element={<RequireAuth />}>
        <Route element={<PortalLayout />}>
          <Route path="/" element={<Navigate to="/projekti" replace />} />
          <Route path="/projekti" element={<Projekti />} />
          <Route path="/projekti/nov" element={<ProjektPodrobnosti />} />
          <Route path="/projekti/:id" element={<ProjektPodrobnosti />} />
          <Route path="/statistika" element={<Statistika />} />
          <Route path="/uredniki" element={<Uredniki />} />
          <Route path="/uredniki/nov" element={<UrednikPodrobnosti />} />
          <Route path="/uredniki/:id" element={<UrednikPodrobnosti />} />
          <Route path="/uporabniki" element={<Uporabniki />} />
          <Route path="/vloge" element={<Vloge />} />
          <Route path="/avtorji" element={<Avtorji />} />
          <Route path="/avtorji/nov" element={<AvtorPodrobnosti />} />
          <Route path="/avtorji/:id" element={<AvtorPodrobnosti />} />
          <Route path="*" element={<Navigate to="/projekti" replace />} />
        </Route>
      </Route>
    </Routes>
  )
}

export default App
