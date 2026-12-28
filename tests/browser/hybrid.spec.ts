import { test, expect, chromium, type Page } from '@playwright/test'
import { buildHybrid } from '../hybrid-build'

const pwa = 'http://127.0.0.1:4177/Gastos/'
const android = 'http://127.0.0.1:4178/'

async function mockAuth(page: Page) {
  const requests: { path: string; body: Record<string, unknown> }[] = []
  const state = { expired: true, limited: false, refreshes: 0 }
  const user = {
    id: crypto.randomUUID(),
    aud: 'authenticated',
    role: 'authenticated',
  }
  const session = () => ({
    user,
    access_token: crypto.randomUUID(),
    refresh_token: crypto.randomUUID(),
    expires_in: 3600,
    token_type: 'bearer',
  })
  await page.context().route('https://mock.invalid/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (request.method() === 'POST')
      requests.push({ path, body: request.postDataJSON() ?? {} })
    if (path === '/auth/v1/otp')
      return route.fulfill(
        state.limited
          ? { status: 429, json: { msg: 'Too many requests' } }
          : { json: {} },
      )
    if (path === '/auth/v1/verify')
      return route.fulfill(
        state.expired
          ? { status: 403, json: { error_code: 'otp_expired', msg: 'expired' } }
          : { json: session() },
      )
    if (path === '/auth/v1/token') {
      state.refreshes++
      return route.fulfill({ json: session() })
    }
    if (path === '/auth/v1/user') return route.fulfill({ json: user })
    if (path === '/auth/v1/logout') return route.fulfill({ status: 204 })
    if (path === '/rest/v1/profiles') {
      const offset = Number(
        new URL(request.url()).searchParams.get('offset') || 0,
      )
      return route.fulfill({
        json: offset
          ? []
          : [{ id: user.id, display_name: 'Miembro', avatar: {} }],
      })
    }
    if (path.startsWith('/rest/v1/'))
      return route.fulfill({ json: [], headers: { 'content-range': '*/0' } })
    throw Error('Petición inesperada: ' + path)
  })
  return { state, requests }
}

async function cachedUrls(page: Page) {
  return page.evaluate(async () => {
    const names = await caches.keys()
    return (
      await Promise.all(
        names
          .filter((name) => name.startsWith('gastos-'))
          .map(async (name) => {
            const cache = await caches.open(name)
            return (await cache.keys()).map((request) => request.url)
          }),
      )
    ).flat()
  })
}

for (const [name, url] of [
  ['PWA en Pages', pwa],
  ['paquete de Android', android],
]) {
  test(`${name}: OTP, reenvío, caducidad, restauración, renovación y cierre`, async ({
    page,
  }) => {
    const { state, requests } = await mockAuth(page)
    await page.goto(url + '#/perfil')
    await page.getByLabel('Correo electrónico').fill('miembro@example.invalid')
    await page.getByRole('button', { name: 'Enviar código' }).click()
    await page.getByLabel('Código de acceso').fill('123456')
    await page.getByRole('button', { name: 'Verificar código' }).click()
    await expect(page.locator('form').getByRole('status')).toContainText(
      'incorrecto o vencido',
    )
    state.limited = true
    await page.getByRole('button', { name: 'Reenviar código' }).click()
    await expect(page.locator('form').getByRole('status')).toContainText(
      'Espera un momento',
    )
    state.limited = false
    await page.getByRole('button', { name: 'Reenviar código' }).click()
    await expect(page.locator('form').getByRole('status')).toContainText(
      'Código enviado',
    )
    state.expired = false
    await page.getByLabel('Código de acceso').fill('654321')
    await page.getByRole('button', { name: 'Verificar código' }).click()
    await expect(
      page.getByRole('button', { name: 'Cerrar sesión' }),
    ).toBeVisible()
    await page.reload()
    await expect(
      page.getByRole('button', { name: 'Cerrar sesión' }),
    ).toBeVisible()
    await expect(page.getByText('Modo demo')).toHaveCount(0)
    expect(requests.filter((r) => r.path.endsWith('/otp'))).toHaveLength(3)
    for (const request of requests.filter((r) => r.path.endsWith('/otp')))
      expect(request.body).toMatchObject({
        email: 'miembro@example.invalid',
        create_user: false,
      })
    expect(
      requests.find((r) => r.path.endsWith('/verify'))?.body,
    ).toMatchObject({
      email: 'miembro@example.invalid',
      token: '123456',
      type: 'email',
    })

    await page.evaluate(() => {
      const key = Object.keys(localStorage).find((key) =>
        /^sb-.*-auth-token$/.test(key),
      )!
      const session = JSON.parse(localStorage.getItem(key)!)
      session.expires_at = Math.floor(Date.now() / 1000) - 60
      localStorage.setItem(key, JSON.stringify(session))
    })
    await page.reload()
    await expect(
      page.getByRole('button', { name: 'Cerrar sesión' }),
    ).toBeVisible()
    expect(state.refreshes).toBeGreaterThan(0)
    if (url === pwa) {
      await page.evaluate(() => navigator.serviceWorker.ready)
      expect((await cachedUrls(page)).length).toBeGreaterThan(0)
      expect(
        (await cachedUrls(page)).every((entry) => entry.startsWith(pwa)),
      ).toBe(true)
    } else {
      expect(
        await page.evaluate(() =>
          navigator.serviceWorker.getRegistrations().then((r) => r.length),
        ),
      ).toBe(0)
      await expect(page.locator('link[rel="manifest"]')).toHaveCount(0)
    }
    await page.getByRole('button', { name: 'Cerrar sesión' }).click()
    await expect(page.getByLabel('Correo electrónico')).toBeVisible()
    await page.reload()
    await expect(page.getByLabel('Correo electrónico')).toBeVisible()
  })
}

test('PWA: manifest, iconos, instalación y arranque sin conexión', async () => {
  // Un perfil normal permite comprobar instalación; el contexto habitual es incógnito.
  const context = await test.step('Abrir un perfil instalable', () =>
    chromium.launchPersistentContext('', {
      channel: process.env.PW_CHANNEL || 'chrome',
    }))
  try {
    const page = context.pages()[0]
    await test.step('Abrir la PWA', () => page.goto(pwa))
    await test.step('Activar el service worker', () =>
      page.evaluate(() => navigator.serviceWorker.ready))
    await expect
      .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
      .toBe(true)
    await expect(
      page.getByRole('button', { name: 'Actualizar ahora' }),
    ).toHaveCount(0)
    const manifestUrl = await page
      .locator('link[rel="manifest"]')
      .getAttribute('href')
    const response = await page.request.get(new URL(manifestUrl!, pwa).href)
    const manifest = await response.json()
    expect(manifest.display).toBe('standalone')
    for (const field of ['id', 'scope', 'start_url'])
      expect(new URL(manifest[field], new URL(manifestUrl!, pwa)).href).toBe(
        pwa,
      )
    for (const icon of manifest.icons) {
      const image = await page.request.get(
        new URL(icon.src, new URL(manifestUrl!, pwa)).href,
      )
      const bytes = await image.body()
      const size = Number(icon.sizes.split('x')[0])
      expect(image.ok()).toBe(true)
      expect(bytes.readUInt32BE(16)).toBe(size)
      expect(bytes.readUInt32BE(20)).toBe(size)
    }
    const cdp = await context.newCDPSession(page)
    const { installabilityErrors } =
      await test.step('Validar instalación', () =>
        cdp.send('Page.getInstallabilityErrors'))
    expect(installabilityErrors).toEqual([])
    const sw = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      return {
        scope: registration.scope,
        updateViaCache: registration.updateViaCache,
      }
    })
    expect(sw).toEqual({ scope: pwa, updateViaCache: 'none' })
    await context.setOffline(true)
    await page.reload()
    await expect(page.getByLabel('Correo electrónico')).toBeVisible()
    await context.setOffline(false)
  } finally {
    await test.step('Cerrar perfil de prueba', () => context.close())
  }
})

test('PWA: una actualización reemplaza HTML y recursos antiguos sin borrar la sesión', async ({
  page,
  context,
}) => {
  test.setTimeout(120_000)
  const { state } = await mockAuth(page)
  state.expired = false
  await page.goto(pwa + '#/perfil')
  await page.getByLabel('Correo electrónico').fill('miembro@example.invalid')
  await page.getByRole('button', { name: 'Enviar código' }).click()
  await page.getByLabel('Código de acceso').fill('123456')
  await page.getByRole('button', { name: 'Verificar código' }).click()
  await expect(
    page.getByRole('button', { name: 'Cerrar sesión' }),
  ).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true)
  const oldUrls = await cachedUrls(page)
  const oldScript = oldUrls.find((url) => /\/assets\/index-.*\.js$/.test(url))!
  expect(oldScript).toBeTruthy()
  const secondTab = await context.newPage()
  await secondTab.goto(pwa + '#/perfil')
  await expect(
    secondTab.getByRole('button', { name: 'Cerrar sesión' }),
  ).toBeVisible()
  await page.evaluate(async () => {
    const unrelated = await caches.open('otra-aplicacion')
    await unrelated.put('/otra-app', new Response('conservar'))
  })
  await buildHybrid('production', 'v2')
  await page.evaluate(async () =>
    (await navigator.serviceWorker.ready).update(),
  )
  await expect(
    page.getByRole('button', { name: 'Actualizar ahora' }),
  ).toBeVisible()
  expect(await page.locator('html').getAttribute('data-test-version')).toBe(
    'v1',
  )
  await secondTab.getByRole('button', { name: 'Actualizar ahora' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-test-version', 'v2')
  await expect(secondTab.locator('html')).toHaveAttribute(
    'data-test-version',
    'v2',
  )
  await expect(
    page.getByRole('button', { name: 'Cerrar sesión' }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Actualizar ahora' }),
  ).toHaveCount(0)
  expect(await cachedUrls(page)).not.toContain(oldScript)
  expect(await page.evaluate(() => caches.has('otra-aplicacion'))).toBe(true)
  expect(page.url()).toBe(pwa + '#/perfil')
})
