import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { Amount, SymbolIcon, useView } from '../components/ui'
import { summary, scopes } from '../lib/finance'
const colors = [
  '#208568',
  '#b198e3',
  '#f5b768',
  '#7bb6da',
  '#ed8a83',
  '#b3cb62',
  '#7883bb',
  '#55c6b9',
  '#c787a7',
]
const percent = (v: bigint, total: bigint) =>
  total ? Number((v * 10000n) / total) / 100 : 0
function useStats() {
  const { data, month } = useView()
  return summary(data.movements, month)
}
export function Monthly() {
  const { income, expense, net } = useStats()
  return (
    <section className="panel monthly">
      <h2>Balance del mes</h2>
      <div className="row">
        <span>
          <SymbolIcon type="income" />
          Ingresos
        </span>
        <b className="green">
          <Amount value={income} sign />
        </b>
      </div>
      <div className="row">
        <span>
          <SymbolIcon type="expense" />
          Gastos
        </span>
        <b className="red">
          <Amount value={-expense} />
        </b>
      </div>
      <div className="row net">
        Resultado del mes
        <b>
          <Amount value={net} sign />
        </b>
      </div>
    </section>
  )
}
export function Categories({ compact = false }: { compact?: boolean }) {
  const { data } = useView()
  const { categories, expense } = useStats()
  const values = Object.entries(categories).sort((a, b) =>
    a[1] === b[1] ? 0 : a[1] > b[1] ? -1 : 1,
  )
  let sum = 0n
  const slices = values.map(([id, v], i) => {
    const start = percent(sum, expense)
    sum += v
    const end = percent(sum, expense)
    return {
      id,
      v,
      start,
      end,
      color: colors[i],
      category: data.categories.find((c) => c.id === id)?.name,
    }
  })
  return (
    <section className="panel categories">
      <div className="row">
        <h2>Gastos por categoría</h2>
        {compact && (
          <Link
            className="icon"
            aria-label="Ver estadísticas"
            to="/estadisticas"
          >
            <ArrowUpRight size={19} />
          </Link>
        )}
      </div>
      {!expense ? (
        <p className="empty">Aún no hay gastos en este mes.</p>
      ) : (
        <>
          <div className="donut">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              {slices.map(({ id, start, end, color }) => (
                <circle
                  key={id}
                  cx="60"
                  cy="60"
                  r="51"
                  fill="none"
                  stroke={color}
                  strokeWidth="14"
                  pathLength="100"
                  strokeDasharray={
                    Math.max(
                      (end - start) * 0.7,
                      end - start - (values.length === 1 ? 0 : 0.55),
                    ) + ' 100'
                  }
                  strokeDashoffset={-start}
                  transform="rotate(-90 60 60)"
                />
              ))}
            </svg>
            <div>
              <small>Total gastos</small>
              <b>
                <Amount value={expense} />
              </b>
            </div>
          </div>
          <ul>
            {slices.map(({ id, v, color, category }) => (
              <li className="row" key={id}>
                <span>
                  <i style={{ background: color }} />
                  {category}
                </span>
                <b>
                  {compact ? (
                    Math.round(percent(v, expense)) + '%'
                  ) : (
                    <>
                      <Amount value={v} /> · {Math.round(percent(v, expense))}%
                    </>
                  )}
                </b>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
function Breakdown({
  title,
  items,
}: {
  title: string
  items: [string, bigint][]
}) {
  const { expense } = useStats()
  return (
    <section className="panel stack">
      <h2>{title}</h2>
      {items.map(([name, v], i) => (
        <div key={i}>
          <div className="row">
            {name}
            <b>
              <Amount value={v} />
            </b>
          </div>
          <div className="track">
            <div
              style={{
                width: percent(v, expense) + '%',
                background: colors[i],
              }}
            />
          </div>
        </div>
      ))}
    </section>
  )
}
export function Statistics() {
  const { data } = useView()
  const { people, scope } = useStats()
  return (
    <div className="stats">
      <div className="stack">
        <Monthly />
        <Breakdown
          title="Gastos por pagador"
          items={data.profiles.map((p) => [p.display_name, people[p.id] ?? 0n])}
        />
        <Breakdown
          title="Gastos por ámbito"
          items={Object.entries(scopes).map(([k, v]) => [v, scope[k] ?? 0n])}
        />
      </div>
      <Categories />
    </div>
  )
}
