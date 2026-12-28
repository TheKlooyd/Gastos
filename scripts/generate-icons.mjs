import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

// Rasteriza el logotipo existente; no requiere servicios externos.
const svg = await readFile(
  new URL('../public/gastos.svg', import.meta.url),
  'utf8',
)
const output = new URL('../public/icons/', import.meta.url)
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  channel: process.env.PW_CHANNEL || 'chrome',
})
try {
  const page = await browser.newPage()
  for (const [name, size, scale] of [
    ['icon-192.png', 192, 0.82],
    ['icon-512.png', 512, 0.82],
    ['maskable-512.png', 512, 0.6],
    ['apple-touch-icon.png', 180, 0.82],
  ]) {
    const png = await page.evaluate(
      async ({ svg, size, scale }) => {
        const icon = new Image()
        icon.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
        await icon.decode()
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = size
        const context = canvas.getContext('2d')
        context.fillStyle = '#f5f8f5'
        context.fillRect(0, 0, size, size)
        const inset = (size - size * scale) / 2
        context.drawImage(icon, inset, inset, size * scale, size * scale)
        return canvas.toDataURL('image/png').split(',')[1]
      },
      { svg, size, scale },
    )
    await writeFile(new URL(name, output), Buffer.from(png, 'base64'))
  }
} finally {
  await browser.close()
}
