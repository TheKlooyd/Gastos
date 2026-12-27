import { createServer } from 'vite'
// Dos compilaciones aisladas. Nunca leer configuración real al ejecutar las pruebas.
export default async function setup() {
  const servers: Awaited<ReturnType<typeof createServer>>[] = []
  for (const port of [4175, 4176]) {
    const remote = port === 4176
    const server = await createServer({
      envDir: false,
      cacheDir: 'node_modules/.vite-' + port,
      server: { host: '127.0.0.1', port, strictPort: true },
      define: {
        'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(
          remote ? 'https://mock.invalid' : '',
        ),
        'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(
          remote ? 'sb_publishable_' + crypto.randomUUID() : '',
        ),
      },
    })
    await server.listen()
    servers.push(server)
  }
  return async () => {
    await Promise.all(servers.map((s) => s.close()))
  }
}
