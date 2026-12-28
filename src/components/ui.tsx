import {
  createContext,
  useContext,
  useRef,
  useEffect,
  type ReactNode,
} from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  UsersRound,
  X,
  Wallet,
  BriefcaseBusiness,
  Utensils,
  CarFront,
  House,
  Zap,
  HeartPulse,
  Gamepad2,
  PawPrint,
  ShoppingBag,
  Circle,
  Plus,
  type LucideIcon,
} from 'lucide-react'
import { dateText, money, monthShift } from '../lib/finance'
import type { Account, Movement, Profile, Snapshot, Change } from '../types'
export type Editor =
  | { type: 'account'; item?: Account; savings?: boolean }
  | { type: 'movement'; item?: Movement }
  | { type: 'profile' }
export type View = {
  data: Snapshot
  me: Profile
  month: string
  hidden: boolean
  open: (editor: Editor) => void
  save: (c: Change) => Promise<void>
}
export const Context = createContext<View | null>(null)
export function useView() {
  const state = useContext(Context)
  if (!state) throw Error('Faltan datos')
  return state
}
export function Logo() {
  return (
    <div className="brand">
      <svg width="39" height="39" viewBox="0 0 40 40" aria-hidden="true">
        <rect
          x="4"
          y="6"
          width="30"
          height="24"
          rx="7"
          transform="rotate(-14 19 18)"
          fill="#88c88b"
        />
        <rect x="3" y="11" width="34" height="25" rx="7" fill="#11634f" />
        <path d="M37 20H27a4 4 0 000 8h10" fill="#c9ef9e" />
        <circle cx="28" cy="24" r="1.7" fill="#11634f" />
      </svg>
      Gastos
    </div>
  )
}
export function Amount({
  value,
  sign = false,
}: {
  value: bigint
  sign?: boolean
}) {
  const { hidden } = useView()
  const text = money(value)
  return (
    <span className={'money' + (text.length > 14 ? ' long' : '')}>
      {hidden ? '••••••' : (sign && value > 0n ? '+' : '') + text}
    </span>
  )
}
export function Avatar({ profile }: { profile?: Profile }) {
  const { data } = useView()
  return (
    <span
      className={
        'avatar ' +
        (!profile
          ? 'common'
          : profile.id === data.profiles[1]?.id
            ? 'lilac'
            : 'mint')
      }
    >
      {profile ? (
        profile.display_name[0].toUpperCase()
      ) : (
        <UsersRound size={20} />
      )}
    </span>
  )
}
export function Month({
  month,
  set,
}: {
  month: string
  set: (s: string) => void
}) {
  return (
    <div className="month">
      <button
        aria-label="Mes anterior"
        onClick={() => set(monthShift(month, -1))}
        disabled={month === '0001-01'}
      >
        <ChevronLeft />
      </button>
      <label>
        <CalendarDays size={17} />
        {dateText(month)}
        <input
          type="month"
          min="0001-01"
          max="9999-12"
          aria-label="Mes"
          value={month}
          onChange={(e) => {
            if (e.target.value && e.target.validity.valid) set(e.target.value)
          }}
          onClick={(e) => e.currentTarget.showPicker?.()}
        />
      </label>
      <button
        aria-label="Mes siguiente"
        onClick={() => set(monthShift(month, 1))}
        disabled={month === '9999-12'}
      >
        <ChevronRight />
      </button>
    </div>
  )
}
const icons: Record<string, LucideIcon> = {
  wallet: Wallet,
  briefcase: BriefcaseBusiness,
  plus: Plus,
  utensils: Utensils,
  car: CarFront,
  house: House,
  zap: Zap,
  'heart-pulse': HeartPulse,
  'gamepad-2': Gamepad2,
  'paw-print': PawPrint,
  'shopping-bag': ShoppingBag,
  circle: Circle,
}
export function SymbolIcon({ type }: { type: string }) {
  const Icon =
    icons[type] ??
    ({ income: ArrowDownLeft, expense: ArrowUpRight, transfer: ArrowLeftRight }[
      type
    ] ||
      Circle)
  return (
    <span className={'symbol ' + type}>
      <Icon size={20} />
    </span>
  )
}
export function Modal({
  title,
  close,
  busy,
  children,
}: {
  title: string
  close: () => void
  busy: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
      onClick={(e) => {
        if (!busy && e.target === ref.current) close()
      }}
    >
      <div className="sheet">
        <div className="row">
          <h2 id="modal-title">{title}</h2>
          <button
            className="icon"
            disabled={busy}
            aria-label="Cerrar"
            onClick={close}
          >
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
