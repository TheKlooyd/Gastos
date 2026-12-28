// Solo variables publicables: todo lo que Vite incrusta es visible en web y APK.
const url = process.env.VITE_SUPABASE_URL?.trim() ?? ''
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? ''
if (
  !/^https:\/\/[a-zA-Z0-9.-]+(?::\d+)?\/?$/.test(url) ||
  !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)
) {
  console.error(
    'Configura VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY en las variables de Actions. Solo se permite una clave publicable.',
  )
  process.exit(1)
}
