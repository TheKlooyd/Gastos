import { useSearchParams } from 'react-router-dom'
import { Pencil, Landmark, Wallet, PiggyBank } from 'lucide-react'
import { Amount, Avatar, useView } from '../components/ui'
import { kinds, totals } from '../lib/finance'
export function Accounts() {
  const { data, me, open } = useView()
  const [params, set] = useSearchParams()
  const filter = params.get('grupo')
  const { wealth, available, savings } = totals(data)
  return (
    <div className="stack">
      <div className="panel balances">
        {[
          ['Disponible', available],
          ['Ahorros', savings],
          ['Patrimonio total', wealth],
        ].map(([title, v]) => (
          <div key={title}>
            <small>{title}</small>
            <b>
              <Amount value={v as bigint} />
            </b>
          </div>
        ))}
      </div>
      {filter && (
        <button className="link" onClick={() => set({})}>
          Ver todas las cuentas
        </button>
      )}
      {[...data.profiles, undefined]
        .filter((p) => !filter || (p?.id ?? 'common') === filter)
        .map((p) => {
          const accounts = data.accounts
            .filter((a) => a.owner_id === (p?.id ?? null))
            .sort(
              (a, b) =>
                Number(b.active) - Number(a.active) ||
                Number(a.kind === 'savings') - Number(b.kind === 'savings'),
            )
          return (
            <section className="panel" key={p?.id ?? 'common'}>
              <h2 className="inline">
                <Avatar profile={p} />
                {p?.display_name ?? 'Fondo común'}
              </h2>
              {!accounts.length && (
                <p className="empty">Sin cuentas todavía.</p>
              )}
              <ul>
                {accounts.map((a) => {
                  const Icon = {
                    cash: Wallet,
                    bank: Landmark,
                    savings: PiggyBank,
                  }[a.kind]
                  return (
                    <li key={a.id} className="activity">
                      <span className={'symbol ' + a.kind}>
                        <Icon size={20} />
                      </span>
                      <div>
                        <strong>{a.name}</strong>
                        <small>
                          {kinds[a.kind]}
                          {!a.active && ' · Archivada'}
                        </small>
                      </div>
                      <b className="value">
                        <Amount value={data.balances[a.id]} />
                      </b>
                      {a.created_by === me.id && (
                        <button
                          className="icon"
                          aria-label={'Editar ' + a.name}
                          onClick={() => open({ type: 'account', item: a })}
                        >
                          <Pencil size={17} />
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
    </div>
  )
}
