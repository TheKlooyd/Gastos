import { Link } from 'react-router-dom'
import { Eye, EyeOff, PiggyBank, ChevronRight, Plus } from 'lucide-react'
import { Amount, Avatar, useView } from '../components/ui'
import { Landscape } from '../components/Landscape'
import { totals } from '../lib/finance'
import { Activity } from '../features/Activity'
import { Categories, Monthly } from '../features/Stats'

export function Overview({ toggle }: { toggle: () => void }) {
  const { data, hidden, open } = useView()
  const { owners, available, savings } = totals(data)
  return (
    <div className="stack overview">
      <div className="split">
        <section className="hero">
          <Landscape />
          <div className="available">
            Disponible actual{' '}
            <button
              aria-label={hidden ? 'Mostrar importes' : 'Ocultar importes'}
              onClick={toggle}
            >
              {hidden ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
          <strong>
            <Amount value={available} />
          </strong>
          <div className="saved">
            <span>
              <PiggyBank size={20} />
              Ahorros
            </span>
            <b>
              <Amount value={savings} />
            </b>
          </div>
        </section>

        <Monthly />
      </div>

      <section className="panel stack">
        <h2 className="inline">
          <PiggyBank size={21} />
          Nuestros ahorros
        </h2>

        {data.accounts
          .filter((a) => a.kind === 'savings')
          .map((a) => (
            <div key={a.id} className="activity">
              <span className="symbol savings">
                <PiggyBank size={20} />
              </span>
              <div>
                <strong>{a.name}</strong>
                <small>
                  {a.active ? 'Ahorro acumulado' : 'Archivado'}
                </small>
              </div>
              <b className="value">
                <Amount value={data.balances[a.id]} />
              </b>
            </div>
          ))}


        <div className="savings-actions">
          <button
            className="primary"
            onClick={() => open({ type: 'account', savings: true })}
          >
            <Plus size={18} />
            Nuevo ahorro
          </button>

          <Link to="/cuentas" className="secondary">
            Administrar ahorros
            <ChevronRight size={18} />
          </Link>
        </div>

      </section>

      <div className="owners">

        {[...data.profiles, undefined].map((p) => (
          <Link
            to={'/cuentas?grupo=' + (p?.id ?? 'common')}
            className="panel owner"
            key={p?.id ?? 'common'}
          >
            <Avatar profile={p} />
            <div>
              <small>{p?.display_name ?? 'Fondo común'}</small>
              <b>
                <Amount value={owners[p?.id ?? 'common'] ?? 0n} />
              </b>
            </div>
            <ChevronRight size={18} />
          </Link>
        ))}
      </div>
      <div className="split">
        <Activity compact />
        <Categories compact />
      </div>
    </div>
  )
}
