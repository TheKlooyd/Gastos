import { useState, useCallback, useRef, useEffect } from 'react'
import type { Change, Repository, Snapshot } from '../types'
export function useLedger(repo: Repository, user: string) {
  const [data, setData] = useState<Snapshot>()
  const [error, setError] = useState('')
  const serial = useRef(0)
  const refresh = useCallback(async () => {
    const ticket = ++serial.current
    try {
      const result = await repo.read(user)
      if (ticket !== serial.current) return
      result.movements.sort(
        (a, b) =>
          b.occurred_on.localeCompare(a.occurred_on) ||
          b.created_at.localeCompare(a.created_at),
      )
      // Orden visual únicamente. Los permisos siempre dependen del UUID.
      const order = (name: string) =>
        name.toLowerCase() === 'kenneth'
          ? 0
          : name.toLowerCase() === 'karoll'
            ? 2
            : 1
      result.profiles.sort(
        (a, b) =>
          order(a.display_name) - order(b.display_name) ||
          a.created_at.localeCompare(b.created_at) ||
          a.id.localeCompare(b.id),
      )
      setData(result)
      setError('')
    } catch (e) {
      if (ticket === serial.current) {
        setData(undefined)
        setError(
          e instanceof Error ? e.message : 'No se pudieron leer los datos.',
        )
      }
    }
  }, [repo, user])
  useEffect(() => {
    void refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    const show = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', show)
    return () => {
      serial.current++
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', show)
    }
  }, [refresh])
  async function save(c: Change) {
    if (!data) throw Error('Faltan datos. Vuelve a cargar.')
    await repo.save(user, c, data)
    await refresh()
  }
  return { data, error, refresh, save }
}
