import { createClient, type PostgrestError } from '@supabase/supabase-js'
import type {
  Account,
  Category,
  Change,
  Movement,
  Profile,
  Repository,
  Snapshot,
} from '../types'
import { cents, check, decimal, denied } from './finance'

function explain(error: PostgrestError) {
  if (['42501', 'PGRST116'].includes(error.code)) return denied
  if (['PGRST301', 'PGRST303'].includes(error.code))
    return 'Tu sesión caducó. Vuelve a ingresar.'
  if (error.code === 'P0001') return error.message
  if (error.code.startsWith('23'))
    return 'El servidor rechazó los datos. Revisa las cuentas y la categoría.'
  return 'No se pudo completar la solicitud. Comprueba la conexión y la configuración de Supabase.'
}

export function connect(url: string, key: string) {
  const client = createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  })
  // Orden estable y paginación, incluso cuando el límite de la API es menor a 1000.
  async function rows<T>(table: string, columns = '*'): Promise<T[]> {
    const output: T[] = []
    while (true) {
      const { data, error, count } = await client
        .from(table)
        .select(columns, { count: 'exact' })
        .order('id')
        .range(output.length, output.length + 499)
      if (error) throw Error(explain(error))
      if (!data.length) return output
      output.push(...(data as unknown as T[]))
      if (count !== null && output.length >= count) return output
    }
  }
  async function read(user: string): Promise<Snapshot> {
    const profiles = await rows<Profile>('profiles')
    if (!profiles.some((p) => p.id === user))
      throw Error('Tu sesión no tiene un perfil autorizado para Gastos.')
    const [accounts, movements, categories, balances] = await Promise.all([
      rows<Omit<Account, 'opening_balance'> & { opening_balance: string }>(
        'accounts',
        'id,name,kind,owner_id,opening_balance::text,active,created_by,created_at',
      ),
      rows<Omit<Movement, 'amount'> & { amount: string }>(
        'movements',
        'id,kind,description,amount::text,occurred_on,source_account_id,destination_account_id,category_id,paid_by,expense_scope,created_by,created_at',
      ),
      rows<Category>('categories'),
      rows<{ id: string; balance: string }>(
        'account_balances',
        'id,balance::text',
      ),
    ])
    const byId = Object.fromEntries(
      balances.map((r) => [r.id, cents(r.balance)]),
    )
    if (accounts.some((a) => byId[a.id] === undefined))
      throw Error('Los saldos cambiaron. Vuelve a cargar las cuentas.')
    return {
      profiles,
      categories,
      balances: byId,
      accounts: accounts.map((a) => ({
        ...a,
        opening_balance: cents(a.opening_balance),
      })),
      movements: movements.map((m) => ({ ...m, amount: cents(m.amount) })),
    }
  }
  function mutation(user: string, c: Change) {
    if (c.op === 'profile')
      return client
        .from('profiles')
        .update({ display_name: c.value })
        .eq('id', user)
    if (c.op === 'account')
      return client
        .from('accounts')
        .insert({
          ...c.value,
          opening_balance: decimal(c.value.opening_balance),
        })
    if (c.op === 'update')
      return client.from('accounts').update(c.value).eq('id', c.id)
    if (c.op === 'delete')
      return client.from('movements').delete().eq('id', c.id)
    const payload = { ...c.value, amount: decimal(c.value.amount) }
    return c.id
      ? client.from('movements').update(payload).eq('id', c.id)
      : client.from('movements').insert(payload)
  }
  // El contrato no permite asignar el UUID del cliente. Al perder la respuesta,
  // cotejar los registros del creador con los IDs previos antes de otro INSERT.
  let pending: { user: string; change: Change; previous: Snapshot } | undefined
  async function reconcile(user: string) {
    if (!pending || user !== pending.user) return false
    const { change: c, previous } = pending
    const fresh = await read(user)
    const matches = (row: Account | Movement, fields: object) =>
      row.created_by === user &&
      Object.entries(fields).every(([k, v]) => row[k as keyof typeof row] === v)
    let saved = false
    switch (c.op) {
      case 'movement':
        saved = fresh.movements.some(
          (m) =>
            (c.id
              ? c.id === m.id
              : !previous.movements.some((p) => p.id === m.id)) &&
            matches(m, c.value),
        )
        break
      case 'account':
        saved = fresh.accounts.some(
          (a) =>
            !previous.accounts.some((p) => p.id === a.id) &&
            matches(a, c.value),
        )
        break
      case 'update':
        saved = fresh.accounts.some((a) => a.id === c.id && matches(a, c.value))
        break
      case 'delete':
        saved = !fresh.movements.some((m) => m.id === c.id)
        break
      case 'profile':
        saved = fresh.profiles.some(
          (p) => p.id === user && p.display_name === c.value,
        )
    }
    pending = undefined
    return saved
  }
  const repository: Repository = {
    read,
    async save(user, change, previous) {
      check(user, change, previous)
      if (pending?.user === user && (await reconcile(user)))
        throw Error(
          'El cambio anterior ya se guardó. Cierra y actualiza antes de continuar.',
        )
      const { error, status } = await mutation(user, change)
        .select('id')
        .single()
      if (!error) return
      if (status && status < 500) throw Error(explain(error))
      pending = { user, change, previous }
      try {
        if (await reconcile(user)) return
      } catch {
        throw Error(
          'Respuesta pendiente. Al reintentar verificaremos si se guardó antes de enviar.',
        )
      }
      throw Error(
        'No se encontró el cambio al actualizar. Revisa la conexión y vuelve a intentarlo.',
      )
    },
  }
  return { auth: client.auth, repository }
}
export type Connection = ReturnType<typeof connect>
