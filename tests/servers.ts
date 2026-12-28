import { createServer, preview } from 'vite'
import { buildHybrid } from './hybrid-build'
// Servidores y compilaciones aislados. Nunca leer configuración real en pruebas.
export default async function setup() {
  process.env.NODE_ENV = 'development'
  const servers: Awaited<ReturnType<typeof createServer>>[] = []
  for (const port of [4175, 4176]) {
    const remote = port === 4176

    const server = await createServer({
      mode: 'development',
      envDir: false,
      cacheDir: 'node_modules/.vite-' + port,
      optimizeDeps: {
        force: true,
        esbuildOptions: {
          define: {
            'process.env.NODE_ENV': '"development"',
          },
        },
      },

      server: {
        host: '127.0.0.1',
        port,
        strictPort: true,
        watch: { ignored: ['**/.local/**'] },
      },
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
  const previews: Awaited<ReturnType<typeof preview>>[] = []
  for (const mode of ['production', 'android'] as const) {
    const { base, outDir } = await buildHybrid(mode)
    previews.push(
      await preview({
        mode,
        base,
        envDir: false,
        build: { outDir },
        preview: {
          host: '127.0.0.1',
          port: mode === 'android' ? 4178 : 4177,
          strictPort: true,
        },
      }),
    )
  }
  return async () => {
    await Promise.all(servers.map((s) => s.close()))
    await Promise.all(
      previews.map(
        (s) =>
          new Promise<void>((resolve, reject) => {
            s.httpServer.close((error) => (error ? reject(error) : resolve()))
            if ('closeAllConnections' in s.httpServer)
              s.httpServer.closeAllConnections()
          }),
      ),
    )
  }
}
