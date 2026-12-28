import { build } from 'vite'

export async function buildHybrid(
  mode: 'production' | 'android',
  version = 'v1',
) {
  const base = mode === 'android' ? '/' : '/Gastos/'
  const outDir = `.local/test-${mode}`
  const previousNodeEnv = process.env.NODE_ENV
  process.env.NODE_ENV = 'production'
  try {
    await build({
      mode,
      base,
      envDir: false,
      logLevel: 'warn',
      build: { outDir, emptyOutDir: true },
      define: {
        'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(
          'https://mock.invalid',
        ),
        'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(
          'sb_publishable_test_only',
        ),
      },
      plugins: [
        {
          name: 'test-build-version',
          transform(code, id) {
            if (id.replaceAll('\\', '/').endsWith('/src/main.tsx'))
              return (
                code +
                `\ndocument.documentElement.dataset.testVersion = ${JSON.stringify(version)};`
              )
          },
        },
      ],
    })
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = previousNodeEnv
  }
  return { base, outDir }
}
