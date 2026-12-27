import { test, expect } from '@playwright/test'
for (const width of [360, 390, 768, 1024, 1440]) {
  test('Resumen y navegación a ' + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: width < 500 ? 800 : 960 })
    await page.goto('/')
    await expect(page.getByText('Disponible actual')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({
      path: info.outputPath('resumen.png'),
      fullPage: true,
    })
    for (const title of [
      'Resumen',
      'Movimientos',
      'Cuentas',
      'Estadísticas',
      'Perfil',
    ]) {
      await page.getByRole('link', { name: title, exact: true }).click()
      await expect(
        page.getByRole('heading', { name: title, exact: true }),
      ).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width)
    }
  })
}
test('Alta, transferencia, edición, borrado y archivo en móvil', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/')
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true })
  const go = (name: string) =>
    page.getByRole('link', { name, exact: true }).click()
  const field = (name: string) => page.locator('[name="' + name + '"]')
  await button('Mes siguiente').click()
  await expect(
    page.getByText('No hay movimientos para este período.'),
  ).toBeVisible()
  await button('Mes anterior').click()
  await go('Cuentas')
  await button('Nueva cuenta').click()
  await field('name').fill('Pruebas')
  await field('kind').selectOption('savings')
  await field('balance').fill('0')
  await button('Guardar').click()
  await go('Movimientos')
  await button('Nuevo movimiento').click()
  await button('Transferencia').click()
  await field('description').fill('Traslado')
  await field('amount').fill('100000,20')
  await field('source').selectOption('uno')
  await field('destination').selectOption('uno')
  await button('Guardar').click()
  await expect(page.getByRole('alert')).toContainText('distintas')
  await field('destination').selectOption({ label: 'Pruebas · Kenneth' })
  await button('Guardar').click()
  await expect(page.getByText('Traslado', { exact: true })).toBeVisible()
  await page.reload()
  await button('Editar Traslado').click()
  await field('amount').fill('90')
  await button('Guardar').click()
  await go('Cuentas')
  await expect(page.locator('li').filter({ hasText: 'Pruebas' })).toContainText(
    '$90',
  )
  await button('Editar Pruebas').click()
  await field('state').selectOption('archive')
  await button('Guardar').click()
  await go('Movimientos')
  await button('Nuevo movimiento').click()
  await expect(field('source')).not.toContainText('Pruebas')
  await button('Cerrar').click()
  await button('Editar Traslado').click()
  await button('Eliminar movimiento').click()
  await button('Confirmar eliminación').click()
  await expect(page.getByText('Traslado', { exact: true })).toHaveCount(0)
  await go('Cuentas')
  await expect(page.locator('li').filter({ hasText: 'Pruebas' })).toContainText(
    '$0',
  )
})
test('Gasto común, ingreso, filtros y permisos de ambos perfiles', async ({
  page,
}) => {
  await page.goto('/#/movimientos')
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const field = (name: string) => page.locator('[name="' + name + '"]')
  await btn('Nuevo movimiento').click()
  await field('source').selectOption('dos')
  await expect(field('payer')).toBeDisabled()
  await expect(field('payer')).toHaveValue('demo-b')
  await field('source').selectOption('caja')
  await field('payer').selectOption('demo-b')
  await field('scope').selectOption('shared')
  await field('category').selectOption('car')
  await field('amount').fill('200')
  await field('description').fill('Pasaje')
  await btn('Guardar').click()
  await expect(page.locator('li').filter({ hasText: 'Pasaje' })).toContainText(
    'Karoll · Compartido',
  )
  await btn('Nuevo movimiento').click()
  await btn('Ingreso').click()
  await field('destination').selectOption('uno')
  await field('category').selectOption('wallet')
  await field('amount').fill('999999999999,99')
  await field('description').fill('Abono')
  await btn('Guardar').click()
  await page.getByLabel('Filtrar por tipo').selectOption('income')
  await expect(page.getByText('Pasaje')).toHaveCount(0)
  await expect(page.getByText('+$999.999.999.999,99')).toBeVisible()
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/#/')
  await expect(page.locator('.hero')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  )
  await page.goto('/#/perfil')
  await page.getByLabel('Ver demo como').selectOption('demo-b')
  await page.goto('/#/movimientos')
  await expect(page.getByText('Pasaje')).toBeVisible()
  await expect(btn('Editar Pasaje')).toHaveCount(0)
  await expect(btn('Editar Gasolina')).toBeVisible()
})
