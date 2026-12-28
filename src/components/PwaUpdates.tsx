import { useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'

export function PwaUpdates() {
  const [waiting, setWaiting] = useState<ServiceWorker>()
  const [updating, setUpdating] = useState(false)
  const reloadRequested = useRef(false)

  useEffect(() => {
    if (
      !import.meta.env.PROD ||
      import.meta.env.MODE === 'android' ||
      Capacitor.isNativePlatform() ||
      !('serviceWorker' in navigator)
    )
      return

    let disposed = false
    let registration: ServiceWorkerRegistration | undefined
    let installing: ServiceWorker | null = null
    let reloading = false
    let controlled = !!navigator.serviceWorker.controller
    const showUpdate = () => {
      if (
        !disposed &&
        navigator.serviceWorker.controller &&
        registration?.waiting
      )
        setWaiting(registration.waiting)
    }
    const stateChanged = () => {
      if (installing?.state === 'installed') showUpdate()
    }
    const updateFound = () => {
      installing?.removeEventListener('statechange', stateChanged)
      installing = registration?.installing ?? null
      installing?.addEventListener('statechange', stateChanged)
    }
    const controllerChanged = () => {
      if (reloading) return
      if (!controlled && !reloadRequested.current) {
        controlled = true
        return
      }
      reloading = true
      window.location.reload()
    }
    const check = () => {
      if (navigator.onLine && document.visibilityState === 'visible')
        void registration?.update().catch(() => {
          // Una caída de red no invalida la versión instalada.
        })
    }

    navigator.serviceWorker.addEventListener(
      'controllerchange',
      controllerChanged,
    )
    void navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, {
        scope: import.meta.env.BASE_URL,
        updateViaCache: 'none',
      })
      .then((value) => {
        if (disposed) return
        registration = value
        registration.addEventListener('updatefound', updateFound)
        updateFound()
        showUpdate()
        check()
      })
      .catch(() => {
        // La aplicación conectada sigue funcionando si el navegador impide SW.
      })

    const interval = window.setInterval(check, 60_000)
    window.addEventListener('online', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      disposed = true
      window.clearInterval(interval)
      window.removeEventListener('online', check)
      document.removeEventListener('visibilitychange', check)
      navigator.serviceWorker.removeEventListener(
        'controllerchange',
        controllerChanged,
      )
      registration?.removeEventListener('updatefound', updateFound)
      installing?.removeEventListener('statechange', stateChanged)
    }
  }, [])

  if (!waiting) return null
  return (
    <section
      className="pwa-update"
      role="status"
      aria-label="Actualización de Gastos"
    >
      <p>
        Hay una nueva versión de Gastos. Guarda tus cambios antes de actualizar.
      </p>
      <button
        className="primary"
        disabled={updating}
        onClick={() => {
          reloadRequested.current = true
          setUpdating(true)
          waiting.postMessage({ type: 'SKIP_WAITING' })
        }}
      >
        {updating ? 'Actualizando…' : 'Actualizar ahora'}
      </button>
    </section>
  )
}
