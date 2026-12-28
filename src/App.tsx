import { useEffect, useState } from 'react'
import {
  Routes,
  Route,
  NavLink,
  Navigate,
  useLocation,
  Link,
} from 'react-router-dom'
import {
  LayoutDashboard,
  ArrowLeftRight,
  Wallet,
  ChartPie,
  UserRound,
  Plus,
  LogOut,
  ChevronRight,
  FlaskConical,
  Pencil,
  Download,
} from 'lucide-react'
import { Avatar, Context, Logo, Month, type Editor } from './components/ui'
import { EditorForm } from './features/Editor'
import { Activity } from './features/Activity'
import { Statistics } from './features/Stats'
import { Overview } from './pages/Overview'
import { Accounts } from './pages/Accounts'
import { today } from './lib/finance'
import { useLedger } from './hooks/useLedger'
import { usePwaInstall } from './hooks/usePwaInstall'
import type { Repository } from './types'
const links = [
  { to: '/', label: 'Resumen', Icon: LayoutDashboard },
  { to: '/movimientos', label: 'Movimientos', Icon: ArrowLeftRight },
  { to: '/cuentas', label: 'Cuentas', Icon: Wallet },
  { to: '/estadisticas', label: 'Estadísticas', Icon: ChartPie },
  { to: '/perfil', label: 'Perfil', Icon: UserRound },
]
type Props = {
  repo: Repository
  user: string
  exit?: () => void
  switchUser?: (id: string) => void
}
export function App({ repo, user, exit, switchUser }: Props) {
  const { data, error, refresh, save } = useLedger(repo, user)
  const { canInstall, isInstalled, install } = usePwaInstall()
  const [month, setMonth] = useState(today().slice(0, 7))
  const [editor, open] = useState<Editor>()
  const [hidden, hide] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
    open(undefined)
  }, [pathname])
  const accounts = pathname === '/cuentas',
    profile = pathname === '/perfil'
  const me = data?.profiles.find((p) => p.id === user)
  if (!data || !me)
    return (
      <div className="center">
        <section className="panel stack">
          <Logo />
          {error ? (
            <>
              <p role="alert">{error}</p>
              <button className="primary" onClick={refresh}>
                Reintentar
              </button>
              {exit && <button onClick={exit}>Cerrar sesión</button>}
            </>
          ) : (
            <p>Cargando tus datos…</p>
          )}
        </section>
      </div>
    )
  const demo = switchUser && (
    <Link to="/perfil" className="badge">
      <FlaskConical size={15} />
      Modo demo
    </Link>
  )
  return (
    <Context.Provider
      value={{
        data,
        me,
        month,
        hidden,
        open,
        save: async (c) => {
          await save(c)
          if (c.op === 'movement') setMonth(c.value.occurred_on.slice(0, 7))
        },
      }}
    >
      <aside>
        <Logo />
        <nav aria-label="Principal">
          {links.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to}>
              <Icon size={21} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="side-end">
          {demo}
          <Link className="identity" to="/perfil">
            <Avatar profile={me} />
            <b>{me.display_name}</b>
            <ChevronRight size={16} />
          </Link>
        </div>
      </aside>
      <main>
        <div className="mobile">
          <Logo />
          {demo}
        </div>
        <header>
          <h1>{links.find((l) => l.to === pathname)?.label}</h1>
          {!accounts && !profile && <Month month={month} set={setMonth} />}
          {!profile && (
            <button
              className="primary new"
              onClick={() => open({ type: accounts ? 'account' : 'movement' })}
            >
              <Plus size={20} />
              {accounts ? 'Nueva cuenta' : 'Nuevo movimiento'}
            </button>
          )}
        </header>
        <Routes>
          <Route path="/" element={<Overview toggle={() => hide(!hidden)} />} />
          <Route path="/movimientos" element={<Activity />} />
          <Route path="/cuentas" element={<Accounts />} />
          <Route path="/estadisticas" element={<Statistics />} />
          <Route
            path="/perfil"
            element={
              <section className="panel stack profile">
                <h2 className="inline">
                  <Avatar profile={me} />
                  {me.display_name}
                </h2>
                <button
                  className="secondary"
                  onClick={() => open({ type: 'profile' })}
                >

                  <Pencil size={17} />
                  Editar nombre
                </button>

                {!isInstalled && (
                  <>
                    <button
                      className="secondary"
                      onClick={() => {
                        if (canInstall) {
                          void install()
                        } else {
                          alert(
                            'Abre el menú de tu navegador y selecciona Instalar aplicación o Añadir a pantalla de inicio.'
                          )
                        }
                      }}
                    >
                      <Download size={18} />
                      Instalar aplicación
                    </button>
                    <p>
                      Instala Gastos en tu teléfono para acceder
                      directamente desde la pantalla de inicio.
                    </p>
                  </>
                )}

                {switchUser ? (

                  <>
                    <p>
                      Modo demo · Datos ficticios guardados solo en este
                      navegador. No ingreses datos reales.
                    </p>
                    <label>
                      Ver demo como
                      <select
                        value={user}
                        onChange={(e) => switchUser(e.target.value)}
                      >
                        {data.profiles.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.display_name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                ) : (
                  <button className="primary" onClick={exit}>
                    <LogOut size={18} />
                    Cerrar sesión
                  </button>
                )}
              </section>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {editor && <EditorForm editor={editor} close={() => open(undefined)} />}
    </Context.Provider>
  )
}
