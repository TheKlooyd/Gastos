import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import '@fontsource-variable/manrope'
import './style.css'
import { App } from './App'
import { Login } from './pages/Login'
import { PwaUpdates } from './components/PwaUpdates'
import type { Connection } from './lib/remote'
import type { Repository } from './types'
const root = createRoot(document.getElementById('root')!)
function Private({ connection }: { connection: Connection }) {
  const { auth, repository } = connection
  const [user, setUser] = useState<string | null>()
  const [expired, setExpired] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const { data } = auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') setExpired(true)
      if (session) setExpired(false)
      setUser(session?.user.id ?? null)
    })
    return () => data.subscription.unsubscribe()
  }, [auth])
  async function exit() {
    const { error } = await auth.signOut({ scope: 'local' })
    if (error) setError('No se pudo cerrar la sesión. Comprueba la conexión.')
    else {
      setExpired(false)
      setError('')
    }
  }
  if (user === undefined)
    return <div className="center">Recuperando sesión…</div>
  if (!user) return <Login auth={auth} expired={expired} />
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <App key={user} user={user} repo={repository} exit={exit} />
    </>
  )
}
function Demo({ repo }: { repo: Repository }) {
  const [user, setUser] = useState(
    sessionStorage.getItem('gastos-actor') || 'demo-a',
  )
  function switchUser(id: string) {
    sessionStorage.setItem('gastos-actor', id)
    setUser(id)
  }
  return <App key={user} user={user} repo={repo} switchUser={switchUser} />
}
async function start() {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!url && !key) {
    const { demo } = await import('./lib/demo')
    return <Demo repo={demo} />
  }
  if (
    !url ||
    !key?.startsWith('sb_publishable_') ||
    !/^https:\/\/[^/]+\/?$/.test(url)
  )
    throw Error()
  const { connect } = await import('./lib/remote')
  return <Private connection={connect(url, key)} />
}
start()
  .then((app) =>
    root.render(
      <HashRouter>
        {app}
        <PwaUpdates />
      </HashRouter>,
    ),
  )
  .catch(() =>
    root.render(
      <div className="center">
        No se pudo iniciar Gastos. Revisa la URL de Supabase y la clave
        publicable.
      </div>,
    ),
  )
