import { useState } from 'react'
import type { Connection } from '../lib/remote'
import { Logo } from '../components/ui'
export function Login({
  auth,
  expired,
}: {
  auth: Connection['auth']
  expired: boolean
}) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(
    expired ? 'Tu sesión caducó. Vuelve a ingresar.' : '',
  )
  async function submit(verify: boolean) {
    if (busy) return
    setBusy(true)
    setNotice('')
    try {
      const { error } = verify
        ? await auth.verifyOtp({
            email: email.trim(),
            token: code.trim(),
            type: 'email',
          })
        : await auth.signInWithOtp({
            email: email.trim(),
            options: { shouldCreateUser: false },
          })
      if (error)
        setNotice(
          error.status === 429
            ? 'Espera un momento antes de pedir otro código.'
            : verify
              ? 'Código incorrecto o vencido. Pide uno nuevo.'
              : 'No se pudo enviar. Revisa el correo y la conexión.',
        )
      else if (!verify) {
        setSent(true)
        setCode('')
        setNotice('Código enviado. Revisa tu bandeja de entrada.')
      }
    } catch {
      setNotice('No hay conexión. Vuelve a intentarlo.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="center">
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault()
          void submit(sent)
        }}
      >
        <Logo />
        <h1>{sent ? 'Verifica tu correo' : 'Iniciar sesión'}</h1>
        <p>
          {sent
            ? 'Escribe el código enviado a ' + email
            : 'Acceso privado para miembros autorizados.'}
        </p>
        {sent ? (
          <label>
            Código de acceso
            <input
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6,10}"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
        ) : (
          <label>
            Correo electrónico
            <input
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
        )}
        {notice && <p role="status">{notice}</p>}
        <button className="primary" disabled={busy}>
          {busy ? 'Procesando…' : sent ? 'Verificar código' : 'Enviar código'}
        </button>
        {sent && (
          <div className="row">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setSent(false)
                setNotice('')
              }}
            >
              Cambiar correo
            </button>
            <button type="button" disabled={busy} onClick={() => submit(false)}>
              Reenviar código
            </button>
          </div>
        )}
      </form>
    </div>
  )
}
