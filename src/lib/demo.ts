import type { Account, Ledger, Movement, Repository } from '../types'
import { check, derive, today } from './finance'

const storage = 'gastos-demo-v1'
const users = ['demo-a', 'demo-b']
const [a, b] = users
function seed(): Ledger {
  const date = today()
  const created_at = date + 'T00:00:00Z'
  const profiles = ['Kenneth', 'Karoll'].map((display_name, i) => ({
    id: users[i],
    display_name,
    avatar: {},
    created_at,
  }))
  const categories = [
    ['Salario', 'briefcase'],
    ['Ingresos extra', 'wallet'],
    ['Otros ingresos', 'plus'],
    ['Alimentación', 'utensils'],
    ['Transporte', 'car'],
    ['Hogar', 'house'],
    ['Servicios', 'zap'],
    ['Salud', 'heart-pulse'],
    ['Ocio', 'gamepad-2'],
    ['Mascotas', 'paw-print'],
    ['Compras', 'shopping-bag'],
    ['Otros gastos', 'circle'],
  ].map(([name, icon], i) => ({
    id: icon,
    name,
    icon,
    kind: i < 3 ? ('income' as const) : ('expense' as const),
  }))
  function account(
    id: string,
    name: string,
    owner_id: string | null,
    opening_balance: bigint,
    kind: Account['kind'] = 'bank',
  ): Account {
    return {
      id,
      name,
      owner_id,
      opening_balance: opening_balance * 100n,
      kind,
      active: true,
      created_by: owner_id ?? a,
      created_at,
    }
  }
  const accounts = [
    account('uno', 'Bancolombia', a, 385000n),
    account('dos', 'Nequi', b, 395000n),
    account('caja', 'Caja común', null, 950000n, 'cash'),
    account('futuro', 'Reserva', null, 1050000n, 'savings'),
  ]
  const movements: Movement[] = []
  function add(
    description: string,
    pesos: bigint,
    from: string | null,
    to: string | null,
    category_id: string | null,
    user: string,
    day: number,
    shared = false,
  ) {
    const expense = from && !to
    movements.push({
      id: 'demo-' + movements.length,
      kind: expense ? 'expense' : from ? 'transfer' : 'income',
      description,
      amount: pesos * 100n,
      occurred_on:
        date.slice(0, 8) +
        String(Math.max(1, Number(date.slice(-2)) - day)).padStart(2, '0'),
      source_account_id: from,
      destination_account_id: to,
      category_id,
      paid_by: expense ? user : null,
      expense_scope: expense ? (shared ? 'shared' : 'personal') : null,
      created_by: user,
      created_at:
        date + 'T' + String(20 - movements.length).padStart(2, '0') + ':00:00Z',
    })
  }
  add('Mercado semanal', 185000n, 'uno', null, 'utensils', a, 0, true)
  add('Pago de nómina', 2400000n, null, 'dos', 'briefcase', b, 1)
  add('Ahorro del mes', 200000n, 'uno', 'futuro', null, a, 1)
  add('Gasolina', 120000n, 'dos', null, 'car', b, 2)
  add('Cena en pareja', 95000n, 'caja', null, 'utensils', a, 2, true)
  add('Cine', 85000n, 'dos', null, 'gamepad-2', b, 3, true)
  add('Muebles', 435000n, 'caja', null, 'house', a, 4, true)
  add('Transporte al trabajo', 125000n, 'uno', null, 'car', a, 5)
  add('Compra del mes', 285000n, 'dos', null, 'utensils', b, 6, true)
  add('Concierto', 120000n, 'uno', null, 'gamepad-2', a, 7)
  add('Salario', 2600000n, null, 'uno', 'briefcase', a, 8)
  return { profiles, categories, accounts, movements }
}
function write(data: Ledger) {
  localStorage.setItem(
    storage,
    JSON.stringify(data, (_, v) => (typeof v === 'bigint' ? String(v) : v)),
  )
}
function read(): Ledger {
  const raw = localStorage.getItem(storage)
  if (raw)
    return JSON.parse(raw, (k, v) =>
      k === 'amount' || k === 'opening_balance' ? BigInt(v) : v,
    )
  const data = seed()
  write(data)
  return data
}
export const demo: Repository = {
  async read() {
    return derive(read())
  },
  async save(user, c) {
    const data = read()
    check(user, c, data)
    const audit = {
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      created_by: user,
    }
    switch (c.op) {
      case 'profile':
        data.profiles.find((p) => p.id === user)!.display_name = c.value
        break
      case 'account':
        data.accounts.push({ ...c.value, ...audit, active: true })
        break
      case 'update':
        Object.assign(
          data.accounts.find((a) => a.id === c.id)!,
          c.value,
        )
        break
      case 'delete':
        data.movements = data.movements.filter((m) => m.id !== c.id)
        break
      case 'movement':
        if (c.id)
          Object.assign(
            data.movements.find((m) => m.id === c.id)!,
            c.value,
          )
        else data.movements.unshift({ ...c.value, ...audit })
        break
    }
    write(data)
  },
}
