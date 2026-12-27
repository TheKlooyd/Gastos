import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Pencil } from 'lucide-react'
import { Amount, SymbolIcon, useView } from '../components/ui'
import { dateText, scopes, types } from '../lib/finance'
import type { Movement } from '../types'

function Row({ m, compact }: { m: Movement; compact: boolean }) {
  const { data, me, open } = useView()
  const account = (id: string | null) =>
    data.accounts.find((a) => a.id === id)?.name
  const category = data.categories.find((c) => c.id === m.category_id)
  const payer = data.profiles.find((p) => p.id === m.paid_by)
  const editable = m.created_by === me.id && !compact
  const detail = [
    category?.name ?? 'Transferencia',
    [account(m.source_account_id), account(m.destination_account_id)]
      .filter(Boolean)
      .join(' → '),
    payer?.display_name,
    m.expense_scope && scopes[m.expense_scope],
  ]
  return (
    <li className="activity">
      <SymbolIcon type={category?.icon ?? 'transfer'} />
      <div>
        <strong>{m.description}</strong>
        <small>
          {compact
            ? (category?.name ?? 'Transferencia')
            : detail.filter(Boolean).join(' · ')}
        </small>
      </div>
      <div className={'value ' + m.kind}>
        <Amount
          value={m.kind === 'expense' ? -m.amount : m.amount}
          sign={m.kind === 'income'}
        />
        <small>{dateText(m.occurred_on)}</small>
      </div>
      {editable && (
        <button
          className="icon"
          aria-label={'Editar ' + m.description}
          onClick={() => open({ type: 'movement', item: m })}
        >
          <Pencil size={17} />
        </button>
      )}
    </li>
  )
}
export function Activity({ compact = false }: { compact?: boolean }) {
  const { data, month } = useView()
  const [kind, set] = useState('')
  const rows = data.movements.filter(
    (m) => m.occurred_on.startsWith(month) && (!kind || m.kind === kind),
  )
  return (
    <section className="panel activity-panel">
      <div className="row">
        <h2>{compact ? 'Últimos movimientos' : 'Historial'}</h2>
        {compact ? (
          <Link className="link" to="/movimientos">
            Ver todos <ArrowRight size={16} />
          </Link>
        ) : (
          <select
            className="filter"
            aria-label="Filtrar por tipo"
            value={kind}
            onChange={(e) => set(e.target.value)}
          >
            <option value="">Todos</option>
            {Object.entries(types).map(([k, t]) => (
              <option key={k} value={k}>
                {t}
              </option>
            ))}
          </select>
        )}
      </div>
      {rows.length ? (
        <ul>
          {(compact ? rows.slice(0, 5) : rows).map((m) => (
            <Row key={m.id} m={m} compact={compact} />
          ))}
        </ul>
      ) : (
        <p className="empty">No hay movimientos para este período.</p>
      )}
    </section>
  )
}
