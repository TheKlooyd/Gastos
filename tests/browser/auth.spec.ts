import { test, expect } from '@playwright/test'
test('OTP, perfil aprobado, sesión persistente y respuesta de alta perdida con API simulada', async ({
  page,
}) => {
  let approved = false,
    posts = 0,
    expired = true
  const user = {
    id: crypto.randomUUID(),
    aud: 'authenticated',
    role: 'authenticated',
  }
  const account = {
    id: 'cuenta',
    kind: 'bank',
    name: 'Cuenta propia',
    active: true,
    opening_balance: '100.00',
    owner_id: user.id,
    created_by: user.id,
    created_at: '2026-01-01',
  }
  const rows: Record<string, unknown>[] = []
  const requests: Record<string, unknown>[] = []
  await page.route('https://mock.invalid/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === '/auth/v1/otp') {
      requests.push(request.postDataJSON())
      return route.fulfill({ json: {} })
    }
    if (path === '/auth/v1/verify') {
      requests.push(request.postDataJSON())
      if (expired)
        return route.fulfill({
          status: 403,
          json: { error_code: 'otp_expired', msg: 'expired' },
        })
      return route.fulfill({
        json: {
          user,
          access_token: crypto.randomUUID(),
          refresh_token: crypto.randomUUID(),
          expires_in: 3600,
          token_type: 'bearer',
        },
      })
    }
    if (path === '/auth/v1/logout') return route.fulfill({ status: 204 })
    if (path === '/auth/v1/user') return route.fulfill({ json: user })
    const table = path.split('/').pop()!
    if (table === 'movements' && request.method() === 'POST') {
      posts++
      rows.push({
        ...request.postDataJSON(),
        id: 'mov',
        created_by: user.id,
        created_at: '2026-12-01',
      })
      return route.abort('failed')
    }
    const data: Record<string, unknown[]> = {
      profiles: approved
        ? [
            {
              id: user.id,
              display_name: 'Miembro',
              created_at: '2026-01-01',
              avatar: {},
            },
          ]
        : [],
      accounts: [account],
      categories: [
        { id: 'category', kind: 'income', name: 'Salario', icon: 'briefcase' },
      ],
      movements: rows,
      account_balances: [
        { id: 'cuenta', balance: posts ? '110.01' : '100.00' },
      ],
    }
    const start = Number(new URL(request.url()).searchParams.get('offset') || 0)
    return route.fulfill({ json: (data[table] ?? []).slice(start) })
  })
  await page.goto('http://127.0.0.1:4176/#/cuentas')
  await page.getByLabel('Correo electrónico').fill('miembro@example.invalid')
  await page.getByText('Enviar código').click()
  await page.getByLabel('Código de acceso').fill('123456')
  await page.getByText('Verificar código').click()
  await expect(page.getByText(/incorrecto o vencido/)).toBeVisible()
  expect(requests[0]).toMatchObject({ create_user: false })
  expect(requests[1]).toMatchObject({ type: 'email' })
  expired = false
  await page.getByText('Verificar código').click()
  await expect(page.getByText(/perfil autorizado/)).toBeVisible()
  await expect(page.getByText('Modo demo')).toHaveCount(0)
  approved = true
  await page.getByText('Reintentar').click()
  await expect(page.getByText('Cuenta propia')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Cuenta propia')).toBeVisible()
  await page.goto('http://127.0.0.1:4176/#/movimientos')
  await page.getByText('Nuevo movimiento').click()
  await page.getByRole('button', { name: 'Ingreso', exact: true }).click()
  await page.getByLabel('Importe (COP)').fill('10,01')
  await page.getByLabel('Descripción').fill('Registro')
  await page.getByLabel('Cuenta destino').selectOption('cuenta')
  await page.getByLabel('Categoría').selectOption('category')
  await page.getByText('Guardar').click()
  await expect(page.getByText('Registro')).toBeVisible()
  expect(posts).toBe(1)
  expect(rows[0].amount).toBe('10.01')
  await page.getByRole('link', { name: 'Resumen' }).click()
  await expect(page.locator('.hero')).toContainText('$110,01')
  await page.getByRole('link', { name: 'Perfil', exact: true }).click()
  await page.getByText('Cerrar sesión').click()
  await expect(page.getByLabel('Correo electrónico')).toBeVisible()
})
