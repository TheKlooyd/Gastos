import { expect, it } from 'vitest'
import {
  derive,
  totals,
  summary,
  today,
  cents,
  decimal,
  check,
  validateMovement,
} from '../../src/lib/finance'
import type { Account, Ledger, Movement } from '../../src/types'
function account(
  id: string,
  owner_id: string | null,
  kind: Account['kind'] = 'bank',
): Account {
  return {
    id,
    name: id,
    owner_id,
    opening_balance: 50000n,
    kind,
    active: true,
    created_by: 'a',
    created_at: '',
  }
}
const data: Ledger = {
  accounts: [
    account('A', 'a'),
    account('B', 'b'),
    account('C', null),
    account('S', null, 'savings'),
  ],
  profiles: ['a', 'b'].map((id) => ({
    display_name: id,
    id,
    created_at: '',
    avatar: {},
  })),
  movements: [],
  categories: [
    { id: 'food', name: 'Mercado', kind: 'expense', icon: '' },
    { id: 'work', name: 'Trabajo', kind: 'income', icon: '' },
  ],
}
const transfer: Movement = {
  id: '1',
  amount: 10000n,
  description: 'Traslado',
  kind: 'transfer',
  source_account_id: 'A',
  destination_account_id: 'B',
  paid_by: null,
  expense_scope: null,
  category_id: null,
  created_by: 'a',
  created_at: '',
  occurred_on: '2026-12-01',
}
const expense: Movement = {
  ...transfer,
  id: '2',
  kind: 'expense',
  destination_account_id: null,
  category_id: 'food',
  expense_scope: 'shared',
  paid_by: 'a',
}
const income: Movement = {
  ...transfer,
  id: '3',
  kind: 'income',
  source_account_id: null,
  category_id: 'work',
  amount: 15000n,
}
const result = (...movements: Movement[]) =>
  totals(derive({ ...data, movements }))
it('suma una vez el fondo común y separa ahorros', () => {
  expect(result()).toEqual({
    owners: { a: 50000n, b: 50000n, common: 50000n },
    savings: 50000n,
    available: 150000n,
    wealth: 200000n,
  })
})
it('la transferencia solo mueve el dinero', () => {
  expect(result(transfer).owners).toEqual({
    a: 40000n,
    b: 60000n,
    common: 50000n,
  })
  expect(result(transfer).wealth).toBe(result().wealth)
  expect(summary([transfer], '2026-12')).toMatchObject({
    income: 0n,
    expense: 0n,
  })
})
it('ahorrar y retirar conservan el patrimonio', () => {
  const save = { ...transfer, destination_account_id: 'S' }
  expect(result(save)).toMatchObject({
    available: 140000n,
    wealth: 200000n,
    savings: 60000n,
  })
  expect(
    result(save, {
      ...transfer,
      source_account_id: 'S',
      destination_account_id: 'A',
    }),
  ).toEqual(result())
})
it('gasto compartido solo descuenta al pagador y los meses son independientes', () => {
  expect(result(expense).owners).toEqual({
    a: 40000n,
    b: 50000n,
    common: 50000n,
  })
  expect(
    summary(
      [expense, income, transfer, { ...expense, occurred_on: '2026-11-30' }],
      '2026-12',
    ),
  ).toEqual({
    income: 15000n,
    expense: 10000n,
    net: 5000n,
    scope: { shared: 10000n },
    people: { a: 10000n },
    categories: { food: 10000n },
  })
})
it('editar, permitir saldos negativos y eliminar recalcula desde el saldo inicial', () => {
  const ledger = { ...data, movements: [{ ...expense }] }
  expect(derive(ledger).balances.A).toBe(40000n)
  ledger.movements[0].amount = 90000n
  expect(derive(ledger).balances.A).toBe(-40000n)
  ledger.movements.pop()
  expect(derive(ledger).balances.A).toBe(50000n)
})
it('valida importe, categoría, fecha, cuentas, ámbito y pagador', () => {
  for (const invalid of [
    { amount: 0n },
    { amount: 100000000000000n },
    { category_id: 'work' },
    { occurred_on: '2026-02-30' },
    { source_account_id: null },
    { expense_scope: null },
    { paid_by: 'b' },
  ]) {
    expect(() => validateMovement({ ...expense, ...invalid }, data)).toThrow()
  }
  expect(() =>
    validateMovement(
      { ...expense, source_account_id: 'C', paid_by: 'b' },
      data,
    ),
  ).not.toThrow()
  expect(() =>
    check('b', { op: 'delete', id: '2' }, { ...data, movements: [expense] }),
  ).toThrow()
  const archived = {
    ...data,
    accounts: [{ ...data.accounts[0], active: false }],
  }
  expect(() => validateMovement(expense, archived)).toThrow()
  expect(() => validateMovement(expense, archived, expense)).not.toThrow()
  expect(result(income).owners.b).toBe(65000n)
})
it('conserva centavos incluso más allá de Number.MAX_SAFE_INTEGER', () => {
  expect(decimal(cents('1234567890123456789,09'))).toBe(
    '1234567890123456789.09',
  )
  expect(cents('-0,01')).toBe(-1n)
  expect(() => cents('1.111')).toThrow()
  expect(today(new Date('2026-01-01T04:59:00Z'))).toBe('2025-12-31')
})
