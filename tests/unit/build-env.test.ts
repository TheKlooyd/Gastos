import { spawnSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'

function validate(url = '', key = '') {
  return spawnSync(process.execPath, ['scripts/validate-public-env.mjs'], {
    encoding: 'utf8',
    env: {
      ...process.env,
      VITE_SUPABASE_URL: url,
      VITE_SUPABASE_PUBLISHABLE_KEY: key,
    },
  })
}

describe('configuración pública de los paquetes distribuidos', () => {
  it('permite únicamente la URL HTTPS y una clave publicable', () => {
    expect(
      validate('https://example.supabase.co', 'sb_publishable_test_only')
        .status,
    ).toBe(0)
  })
  it.each([
    ['', ''],
    ['https://example.supabase.co', ''],
    ['https://example.supabase.co', 'sb_secret_test_only'],
    ['https://example.supabase.co', 'legacy_service_role_placeholder'],
    ['http://example.supabase.co', 'sb_publishable_test_only'],
    ['https://user:password@example.supabase.co', 'sb_publishable_test_only'],
  ])(
    'rechaza una configuración incompleta o no publicable (%#)',
    (url, key) => {
      const result = validate(url, key)
      expect(result.status).toBe(1)
      expect(result.stdout).toBe('')
      if (key) expect(result.stderr).not.toContain(key)
      if (url) expect(result.stderr).not.toContain(url)
    },
  )
})
