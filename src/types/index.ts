export type Profile = {
  id: string
  display_name: string
  avatar: Record<string, unknown>
  created_at: string
}
export type Category = {
  id: string
  name: string
  kind: 'income' | 'expense'
  icon: string
}
type Audit = { id: string; created_by: string; created_at: string }
export type NewAccount = {
  name: string
  owner_id: string | null
  kind: 'bank' | 'cash' | 'savings'
  opening_balance: bigint
}
export type Account = Audit & NewAccount & { active: boolean }
export type Entry = {
  kind: 'income' | 'expense' | 'transfer'
  amount: bigint
  occurred_on: string
  description: string
  source_account_id: string | null
  destination_account_id: string | null
  category_id: string | null
  paid_by: string | null
  expense_scope: 'personal' | 'shared' | null
}
export type Movement = Entry & Audit
export type Ledger = {
  profiles: Profile[]
  categories: Category[]
  accounts: Account[]
  movements: Movement[]
}
export type Snapshot = Ledger & { balances: Record<string, bigint> }
export type Change =
  | { op: 'account'; value: NewAccount }
  | { op: 'update'; id: string; value: Pick<Account, 'name' | 'active'> }
  | { op: 'movement'; id?: string; value: Entry }
  | { op: 'delete'; id: string }
  | { op: 'profile'; value: string }
export interface Repository {
  read(user: string): Promise<Snapshot>
  save(user: string, change: Change, previous: Snapshot): Promise<void>
}
