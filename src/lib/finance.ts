import type {
  Account,
  Change,
  Entry,
  Ledger,
  Movement,
  Snapshot,
} from '../types'

export const types = {
  expense: 'Gasto',
  income: 'Ingreso',
  transfer: 'Transferencia',
}
export const kinds = { bank: 'Banco', cash: 'Efectivo', savings: 'Ahorros' }
export const scopes = { personal: 'Personal', shared: 'Compartido' }
export function cents(value: string) {
  const match = /^(-?)(\d+)(?:[.,](\d{1,2}))?$/.exec(value.trim())
  if (!match)
    throw Error(
      'Escribe el importe sin separadores de miles y con hasta dos decimales.',
    )
  return (
    (match[1] ? -1n : 1n) *
    (BigInt(match[2]) * 100n + BigInt((match[3] || '').padEnd(2, '0')))
  )
}
export function decimal(amount: bigint) {
  const abs = amount < 0n ? -amount : amount
  return (
    (amount < 0n ? '-' : '') +
    String(abs / 100n) +
    '.' +
    String(abs % 100n).padStart(2, '0')
  )
}
const format = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 })
export function money(amount: bigint) {
  const abs = amount < 0n ? -amount : amount
  return (
    (amount < 0n ? '−' : '') +
    '$' +
    format.format(abs / 100n) +
    (abs % 100n ? ',' + decimal(abs).slice(-2) : '')
  )
}
export function today(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}
export function monthShift(month: string, n: number) {
  const [year, m] = month.split('-').map(Number)
  const d = new Date(year, m - 1 + n, 1)
  return (
    String(d.getFullYear()).padStart(4, '0') +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0')
  )
}
export function dateText(date: string) {
  const d = new Date((date.length === 7 ? date + '-01' : date) + 'T12:00:00')
  const text =
    date.length === 7
      ? d
          .toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })
          .replace(' de ', ' ')
      : d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })
  return text[0].toUpperCase() + text.slice(1)
}
export function derive(data: Ledger): Snapshot {
  const balances: Record<string, bigint> = Object.fromEntries(
    data.accounts.map((a) => [a.id, a.opening_balance]),
  )
  for (const m of data.movements) {
    if (m.source_account_id) balances[m.source_account_id] -= m.amount
    if (m.destination_account_id) balances[m.destination_account_id] += m.amount
  }
  return { ...data, balances }
}
export function totals({ accounts, balances }: Snapshot) {
  const owners: Record<string, bigint> = {}
  let available = 0n,
    savings = 0n
  for (const a of accounts) {
    const amount = balances[a.id]
    if (a.kind === 'savings') savings += amount
    else {
      available += amount
      const key = a.owner_id ?? 'common'
      owners[key] = (owners[key] ?? 0n) + amount
    }
  }
  return { owners, available, savings, wealth: available + savings }
}
export function summary(rows: Movement[], month: string) {
  let income = 0n,
    expense = 0n
  const categories: Record<string, bigint> = {},
    people: Record<string, bigint> = {},
    scope: Record<string, bigint> = {}
  for (const m of rows) {
    if (m.occurred_on.slice(0, 7) !== month) continue
    if (m.kind === 'income') income += m.amount
    if (m.kind === 'expense') {
      expense += m.amount
      for (const [group, key] of [
        [categories, m.category_id],
        [people, m.paid_by],
        [scope, m.expense_scope],
      ] as const) {
        if (key) group[key] = (group[key] ?? 0n) + m.amount
      }
    }
  }
  return { income, expense, net: income - expense, categories, people, scope }
}
export function validateMovement(m: Entry, data: Ledger, old?: Movement) {
  if (!types[m.kind] || m.amount <= 0n || m.amount > 99999999999999n)
    throw Error('El importe debe ser positivo y de hasta 12 cifras enteras.')
  if (!m.description.trim() || m.description.trim().length > 200)
    throw Error('Escribe una descripción de hasta 200 caracteres.')
  const date = new Date(m.occurred_on + 'T12:00:00')
  if (
    !/^\d{4}-\d\d-\d\d$/.test(m.occurred_on) ||
    date.getFullYear() < 1 ||
    date.getDate() !== Number(m.occurred_on.slice(-2))
  )
    throw Error('Revisa la fecha.')
  function account(
    id: string | null,
    required: boolean,
    previous?: string | null,
  ): Account | undefined {
    if (!required && id === null) return
    const a = data.accounts.find((a) => a.id === id)
    if (!required || !a || (!a.active && previous !== a.id))
      throw Error('Selecciona una cuenta disponible.')
    return a
  }
  const src = account(
    m.source_account_id,
    m.kind !== 'income',
    old?.source_account_id,
  )
  account(
    m.destination_account_id,
    m.kind !== 'expense',
    old?.destination_account_id,
  )
  if (m.source_account_id === m.destination_account_id)
    throw Error('Selecciona dos cuentas distintas.')
  if (
    m.kind === 'transfer'
      ? m.category_id !== null
      : !data.categories.some(
          (c) => c.id === m.category_id && c.kind === m.kind,
        )
  )
    throw Error('Selecciona una categoría válida.')
  if (m.kind === 'expense') {
    if (
      !data.profiles.some((p) => p.id === m.paid_by) ||
      (src?.owner_id && src.owner_id !== m.paid_by)
    )
      throw Error('Revisa quién pagó.')
    if (m.expense_scope !== 'personal' && m.expense_scope !== 'shared')
      throw Error('Elige el ámbito del gasto.')
  } else if (m.paid_by !== null || m.expense_scope !== null)
    throw Error('Solo los gastos llevan pagador y ámbito.')
}
export const denied =
  'No tienes permiso para esta operación. Revisa el perfil y los permisos de acceso (RLS).'
export function check(user: string, c: Change, d: Ledger) {
  if (!d.profiles.some((p) => p.id === user)) throw Error(denied)
  if (c.op === 'profile') {
    if (!c.value.trim() || c.value.length > 60)
      throw Error('Revisa el nombre del perfil.')
  } else if (c.op === 'account' || c.op === 'update') {
    const a = c.value
    if (!a.name.trim() || a.name.length > 80)
      throw Error('Revisa el nombre de la cuenta.')
    if (
      c.op === 'update' &&
      d.accounts.find((a) => a.id === c.id)?.created_by !== user
    )
      throw Error(denied)
    if (c.op === 'account') {
      const { owner_id, kind, opening_balance } = c.value
      if (
        !kinds[kind] ||
        (owner_id !== null && !d.profiles.some((p) => p.id === owner_id))
      )
        throw Error('Revisa los datos de la cuenta.')
      if (
        opening_balance > 99999999999999n ||
        opening_balance < -99999999999999n
      )
        throw Error('El saldo admite hasta 12 cifras enteras.')
    }
  } else {
    const old = d.movements.find((m) => m.id === c.id)
    if ((c.id || c.op === 'delete') && old?.created_by !== user)
      throw Error(denied)
    if (c.op === 'movement') validateMovement(c.value, d, old)
  }
}
