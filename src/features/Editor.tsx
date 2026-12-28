import { useRef, useState, type FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import { Modal, useView, type Editor as Edit } from '../components/ui'
import { cents, decimal, kinds, scopes, today, types } from '../lib/finance'
import type { Account, Change, Entry, Movement } from '../types'

const inputValue = (v?: bigint) =>
  v === undefined ? '' : decimal(v).replace(/\.00$/, '').replace('.', ',')
function MovementFields({ item }: { item?: Movement }) {
  const { data, me } = useView()
  const [kind, setKind] = useState(item?.kind ?? 'expense')
  const [source, setSource] = useState(item?.source_account_id ?? '')
  const [dest, setDest] = useState(item?.destination_account_id ?? '')
  const owner = data.accounts.find((a) => a.id === source)?.owner_id
  const options = (original?: string | null) =>
    data.accounts
      .filter((a) => a.active || a.id === original)
      .map((a) => (
        <option value={a.id} key={a.id}>
          {a.name} ·{' '}
          {data.profiles.find((p) => p.id === a.owner_id)?.display_name ??
            'Común'}
          {a.active ? '' : ' (archivada)'}
        </option>
      ))
  return (
    <>
      <div className="segments">
        {Object.entries(types).map(([k, label]) => (
          <button
            type="button"
            aria-pressed={kind === k}
            key={k}
            onClick={() => setKind(k as Entry['kind'])}
          >
            {label}
          </button>
        ))}
      </div>
      <input type="hidden" name="kind" value={kind} />
      <label>
        Importe (COP)
        <input
          inputMode="decimal"
          name="amount"
          required
          placeholder="0"
          maxLength={16}
          defaultValue={inputValue(item?.amount)}
        />
      </label>
      <label>
        Descripción
        <input
          required
          name="description"
          maxLength={200}
          defaultValue={item?.description}
        />
      </label>
      <div className="fields">
        {kind !== 'income' && (
          <label>
            Cuenta origen
            <select
              required
              name="source"
              value={source}
              onChange={(e) => setSource(e.target.value)}
            >
              <option value="">Selecciona</option>
              {options(item?.source_account_id)}
            </select>
          </label>
        )}
        {kind !== 'expense' && (
          <label>
            Cuenta destino
            <select
              required
              name="destination"
              value={dest}
              onChange={(e) => setDest(e.target.value)}
            >
              <option value="">Selecciona</option>
              {options(item?.destination_account_id)}
            </select>
          </label>
        )}
        {kind !== 'transfer' && (
          <label>
            Categoría
            <select
              required
              key={kind}
              name="category"
              defaultValue={item?.kind === kind ? (item.category_id ?? '') : ''}
            >
              <option value="">Selecciona</option>
              {data.categories
                .filter((c) => c.kind === kind)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
        )}
        {kind === 'expense' && (
          <>
            <label>
              Pagó
              <select
                key={source}
                name="payer"
                disabled={!!owner}
                defaultValue={owner ?? item?.paid_by ?? me.id}
              >
                {data.profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.display_name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Ámbito
              <select
                name="scope"
                defaultValue={item?.expense_scope ?? 'personal'}
              >
                {Object.entries(scopes).map(([v, n]) => (
                  <option value={v} key={v}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
      </div>
      <label>
        Fecha
        <input
          type="date"
          required
          name="date"
          defaultValue={item?.occurred_on ?? today()}
        />
      </label>
    </>
  )
}
function AccountFields({
  item,
  savings = false,
}: {
  item?: Account
  savings?: boolean
}) {
  const { data, me } = useView()
  return (
    <>
      <label>
        Nombre de la cuenta
        <input required name="name" maxLength={80} defaultValue={item?.name} />
      </label>
      {item ? (
        <label>
          Estado
          <select
            name="state"
            defaultValue={item.active ? 'active' : 'archive'}
          >
            <option value="active">Activa</option>
            <option value="archive">Archivada</option>
          </select>
          <small>Al archivar conservas el saldo y el historial.</small>
        </label>
      ) : (
        <>
          <label>
            Titular
            <select name="owner" defaultValue={savings ? '' : me.id}>
              {data.profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.display_name}
                </option>
              ))}
              <option value="">Fondo común</option>
            </select>
          </label>
          <label>
            Tipo de cuenta
            <select name="kind" defaultValue={savings ? 'savings' : 'bank'}>
              {Object.entries(kinds).map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label>
            Saldo inicial (COP)
            <input
              name="balance"
              required
              inputMode="text"
              maxLength={16}
              defaultValue="0"
            />
            <small>
              El saldo inicial y el titular no se pueden modificar después.
            </small>
          </label>
        </>
      )}
    </>
  )
}
export function EditorForm({
  editor,
  close,
}: {
  editor: Edit
  close: () => void
}) {
  const { data, me, save, open } = useView()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const lock = useRef(false)
  const type = editor.type
  const missing =
    type === 'movement' && !editor.item && !data.accounts.some((a) => a.active)
  const title = confirm
    ? 'Eliminar movimiento'
    : type === 'profile'
      ? 'Editar perfil'
      : type === 'account'
        ? editor.item
          ? 'Editar cuenta'
          : 'Nueva cuenta'
        : editor.item
          ? 'Editar movimiento'
          : 'Nuevo movimiento'
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (lock.current) return
    const form = new FormData(e.currentTarget)
    const get = (field: string) => String(form.get(field) ?? '').trim()
    lock.current = true
    setBusy(true)
    setError('')
    try {
      let change: Change
      if (editor.type === 'profile')
        change = { op: 'profile', value: get('name') }
      else if (editor.type === 'account') {
        const name = get('name')
        change = editor.item
          ? {
              op: 'update',
              id: editor.item.id,
              value: { name, active: get('state') === 'active' },
            }
          : {
              op: 'account',
              value: {
                name,
                kind: get('kind') as Account['kind'],
                owner_id: get('owner') || null,
                opening_balance: cents(get('balance')),
              },
            }
      } else if (confirm && editor.item)
        change = { op: 'delete', id: editor.item.id }
      else {
        const kind = get('kind') as Entry['kind']
        const source = get('source') || null
        change = {
          op: 'movement',
          id: editor.item?.id,
          value: {
            kind,
            description: get('description'),
            amount: cents(get('amount')),
            occurred_on: get('date'),
            category_id: get('category') || null,
            source_account_id: source,
            destination_account_id: get('destination') || null,
            paid_by:
              kind === 'expense'
                ? (data.accounts.find((a) => a.id === source)?.owner_id ??
                  get('payer'))
                : null,
            expense_scope: (get('scope') || null) as Entry['expense_scope'],
          },
        }
      }
      await save(change)
      close()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.')
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <Modal title={title} close={close} busy={busy}>
      {missing ? (
        <div className="stack">
          <p>Necesitas una cuenta activa para registrar movimientos.</p>
          <button className="primary" onClick={() => open({ type: 'account' })}>
            Nueva cuenta
          </button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <fieldset className="stack" disabled={busy}>
            {confirm && editor.type === 'movement' ? (
              <p>
                ¿Eliminar «{editor.item?.description}» y recalcular los saldos?
                Esta acción no se puede deshacer.
              </p>
            ) : editor.type === 'movement' ? (
              <MovementFields item={editor.item} />
            ) : editor.type === 'account' ? (
              <AccountFields item={editor.item} savings={editor.savings} />
            ) : (
              <label>
                Nombre
                <input
                  name="name"
                  required
                  maxLength={60}
                  defaultValue={me.display_name}
                />
              </label>
            )}
            {error && <p role="alert">{error}</p>}
            <button className={'primary' + (confirm ? ' danger' : '')}>
              {busy
                ? 'Guardando…'
                : confirm
                  ? 'Confirmar eliminación'
                  : 'Guardar'}
            </button>
            {editor.type === 'movement' && editor.item && (
              <button
                type="button"
                className="remove"
                onClick={() => {
                  setConfirm(!confirm)
                  setError('')
                }}
              >
                {confirm ? (
                  'Cancelar'
                ) : (
                  <>
                    <Trash2 size={17} />
                    Eliminar movimiento
                  </>
                )}
              </button>
            )}
          </fieldset>
        </form>
      )}
    </Modal>
  )
}
