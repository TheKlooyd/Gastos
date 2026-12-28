# Gastos

Aplicación privada para llevar cuentas en pareja. React, TypeScript, Vite, React Router, Supabase JS y Capacitor comparten la misma interfaz web en escritorio, móvil y Android. El proyecto arranca en **modo demo** si ambas variables están vacías.

## Iniciar en local

Usa Node.js 24 y npm. En PowerShell, si las políticas de ejecución bloquean `npm.ps1`, utiliza `npm.cmd` en los comandos.

```sh
npm ci
npm run dev
```

Abre la dirección local que indica Vite. La demo utiliza datos ficticios en `localStorage` bajo `gastos-demo-v1`. En **Perfil → Ver demo como** puedes alternar entre Kenneth y Karoll y comprobar los permisos. Para reiniciar la demo elimina esa entrada de almacenamiento del sitio y recarga. Evita introducir datos personales en la demo.

- **Resumen** muestra el disponible actual, el ahorro y el resultado del mes seleccionado. El ojo oculta los importes. Selecciona una tarjeta de titular para ver sus cuentas.
- **Cuentas** permite crear cuentas, cambiarles el nombre y archivarlas o reactivarlas con el lápiz. Solo el creador tiene ese control. El titular, el tipo y el saldo inicial se eligen al crear la cuenta.
- **Movimientos** permite registrar ingresos, gastos y transferencias, filtrar por mes o tipo y editar y eliminar los propios. Para ahorrar o retirar selecciona Transferencia y una cuenta de ahorros como destino u origen.
- **Estadísticas** permite comparar los gastos por categoría, persona que pagó y ámbito.
- **Perfil** permite editar el nombre y cerrar la sesión conectada.

## Conectar el proyecto privado

La demo y Supabase usan repositorios separados. Ningún dato de demo se sube al conectar el cliente. Una configuración parcial o inválida bloquea el arranque. Un error de autenticación o consulta mantiene cerrado el acceso a los datos.

1. Confirmar el proyecto independiente **gastos** y revisar las tablas, permisos, políticas y la vista en relación con [el contrato original](docs/gastos_schema_mvp.sql). El SQL es una referencia versionada. La aplicación nunca lo ejecuta. La preparación remota queda a cargo del administrador. No reaplicar el archivo a un esquema existente ni reutilizar otra instancia.
2. Deshabilitar el registro público y el acceso anónimo en Auth. Mantener el proveedor de correo. Crear previamente las dos cuentas de Auth desde el panel y verificar que estén confirmadas. Crear administrativamente una fila de `public.profiles` por cada UUID de Auth con su `display_name`. Mantener solo estas dos filas. **La pertenencia depende de profiles y el contrato no limita por sí solo el número de miembros a dos.**
3. Configurar la plantilla Magic Link para que entregue el código, por ejemplo `<p>Tu código de acceso a Gastos es {{ .Token }}</p>`. Comprobar la entrega a ambas direcciones. Revisar [OTP por correo](https://supabase.com/docs/guides/auth/auth-email-passwordless) y la [disponibilidad de personalización de plantillas](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier). Si el proveedor integrado restringe la plantilla o los destinatarios, configurar SMTP propio en el panel. El cliente llama a `signInWithOtp` con `shouldCreateUser: false` y a `verifyOtp` con tipo `email`.
4. Confirmado el proyecto, consultar `supabase --help` y la ayuda de cada subcomando antes de usar la CLI. Revisar el historial remoto y sincronizar las migraciones desde el esquema existente. Regenerar los tipos de base de datos desde la instancia verificada. Los tipos de dominio actuales reproducen el contrato y usan centavos enteros.
5. Copiar `.env.example` a `.env.local` y completar únicamente `VITE_SUPABASE_URL` con la URL HTTPS y `VITE_SUPABASE_PUBLISHABLE_KEY` con la clave publicable de ese proyecto. Todo valor de Vite puede ser visible en el navegador. Nunca incluir claves privadas. Reiniciar Vite y recompilar antes de sincronizar Android. Verificar que aparece el formulario de correo y desaparece la etiqueta de demo.

La sesión se restaura con Supabase Auth. La aplicación exige el perfil de la sesión antes de consultar las finanzas. La protección en la base de datos corresponde a RLS, permisos por columna y la vista con `security_invoker`. Cada operación confirmada y la recuperación de foco vuelven a leer los datos.

## Reglas y límites

- Los importes son COP. Escribe valores sin separador de miles y con hasta dos decimales. El cliente lee los numéricos como texto, calcula en centavos con `bigint` y envía cadenas decimales. Solo convierte proporciones a número para dibujar gráficos. Las fechas contables se conservan como `YYYY-MM-DD` y el día inicial se obtiene en America/Bogota.
- Disponible = efectivo + bancos de ambos titulares + fondo común una sola vez. Patrimonio = disponible + ahorro. Las cuentas archivadas conservan el saldo y el historial. Se excluyen de movimientos nuevos en la interfaz. El contrato no impide su uso desde otro cliente.
- El resultado mensual suma ingresos y resta gastos según la fecha del movimiento. Excluye transferencias y saldos iniciales. Un gasto compartido descuenta el importe íntegro de la cuenta origen. Se permiten saldos negativos.
- No se actualizan saldos de manera optimista. Tras una respuesta de escritura incierta se comparan los registros del creador con los identificadores anteriores y el contenido enviado. Si la lectura falla, se vuelve a comprobar antes de reintentar en la misma sesión de página. El contrato carece de clave de idempotencia. Si se interrumpe la página o hay escrituras idénticas simultáneas, revisar el historial antes de repetir.
- El MVP recupera el historial completo por páginas. No incluye sincronización en tiempo real, bancos, deudas ni IA.

## Pruebas

```sh
npm run typecheck
npm test
npm run test:e2e
npm run build
npm run preview
```

Vitest comprueba las reglas contables. PGlite ejecuta el SQL original en una base PostgreSQL efímera que simula los roles y la función de identidad de Auth. Playwright usa Chrome instalado y una API interceptada para el flujo OTP. Ignora las variables del proyecto durante esas pruebas. Los servidores de desarrollo usan 4175 y 4176; las compilaciones reales de Pages y Android usan 4177 y 4178. Las capturas quedan en `test-results`. Se puede seleccionar Edge con `PW_CHANNEL=msedge` o el Chromium de Playwright con `PW_CHANNEL=chromium` (instalar antes con `npx playwright install chromium`).

Los casos de `tests/browser/hybrid.spec.ts` comprueban OTP incorrecto o vencido, reenvío y límite de solicitudes, acceso sin crear usuarios, restauración y renovación de sesión y cierre en ambos paquetes compilados. También verifican la instalabilidad de la PWA con Chromium, los PNG y las rutas bajo `/Gastos/`, el arranque de la interfaz sin conexión y una actualización entre dos compilaciones: recarga la versión nueva, conserva la sesión y elimina los recursos anteriores sin tocar cachés de otras aplicaciones. El paquete Android se prueba en navegador; esto no sustituye ejecutar el APK en un dispositivo.

### Comprobación de RLS en un entorno autorizado

Usar sesiones independientes y datos desechables en un entorno de prueba. Evitar el editor SQL con privilegios elevados para comprobar el acceso de un cliente. Verificar el resultado con una segunda lectura, porque un UPDATE o DELETE filtrado por RLS puede devolver cero filas sin error.

| Sesión | Resultado esperado |
| --- | --- |
| Sin sesión | Sin acceso a las cuatro tablas ni a la vista de saldos. |
| Autenticada sin perfil | Ninguna fila visible. No puede darse de alta ni crear cuentas o movimientos. |
| Primer miembro | Crea una cuenta, registra un ingreso y un gasto. Comprueba el saldo tras editar y eliminar su movimiento. |
| Segundo miembro | Ve los datos del primero. No puede cambiar sus registros ni su perfil. Sí puede registrar operaciones y editar las propias. |
| Ambos | No pueden modificar titular ni saldo inicial, suplantar al creador ni cambiar categorías. Verificar también un pago personal con pagador incorrecto y un traslado entre dos cuentas. |

Con ambos usuarios, comprobar entrega, caducidad y reenvío del OTP, recarga de sesión, cierre, actualización al volver a la pestaña y saldo tras un traslado a ahorros. Ninguna de estas verificaciones locales acredita la configuración de una instancia remota.

## GitHub Pages

Cada push a `main` activa [el workflow de Pages](.github/workflows/pages.yml). También se puede ejecutar manualmente desde Actions sobre `main`. El workflow instala con `npm ci`, ejecuta las pruebas unitarias, de SQL y de navegador, compila y publica solo `dist/` en [Gastos](https://theklooyd.github.io/Gastos/).

En **Settings → Pages** la fuente es **GitHub Actions**. En **Settings → Secrets and variables → Actions → Variables** deben existir las variables de repositorio `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. La compilación se detiene si faltan o tienen un formato incorrecto. Los valores compilados son públicos. No uses claves privadas. Si cambias una variable, vuelve a ejecutar el workflow.

Solo Pages utiliza `npm run build:pages`, con base `/Gastos/`. Para comprobar esa versión en local ejecuta después `npm run preview -- --base=/Gastos/` y abre la ruta `/Gastos/`. Las rutas internas conservan el fragmento de URL, por ejemplo `/Gastos/#/movimientos`. Para Android, `npm run android:sync` vuelve a generar `dist/` con modo `android` y base `/` antes de copiar los recursos. Esa compilación omite el manifest y el service worker: el APK carga sus propios archivos empaquetados.

### Instalar la PWA

Abre la URL HTTPS de Pages. En Chrome o Edge usa **Instalar Gastos** desde el menú o la barra de direcciones. En iPhone/iPad, abre Safari y selecciona **Compartir → Añadir a pantalla de inicio**. La aplicación se abre en modo `standalone`. El manifest se genera desde `vite.config.ts` con identidad, inicio y alcance relativos a `/Gastos/`; incluye iconos PNG de 192 y 512 píxeles, uno adaptable de 512 y un icono Apple de 180. Para regenerarlos desde el logotipo existente: `npm run icons`.

### Actualizaciones y caché

El service worker precarga solo HTML, JavaScript, CSS, fuentes e iconos de la interfaz. Las peticiones a Supabase Auth y REST no se guardan en Cache Storage. Sin conexión se puede abrir la interfaz ya instalada; iniciar sesión y consultar o guardar finanzas requiere conexión. La sesión continúa en el almacenamiento de Supabase que ya usaba la aplicación.

Se buscan actualizaciones al abrir, volver a primer plano, recuperar conexión y cada minuto mientras la aplicación está visible. La comprobación del worker evita la caché HTTP (`updateViaCache: 'none'`). Si hay una versión nueva, aparece **Actualizar ahora**: termina y guarda cualquier formulario antes de pulsarlo. La nueva versión se activa, las pestañas abiertas se recargan y Workbox elimina los recursos obsoletos del precache y las cachés antiguas de esta aplicación. Si todas las ventanas se cierran, el ciclo normal del navegador también permite activar el worker pendiente. No se borra la sesión ni el almacenamiento de otras aplicaciones. Una descarga interrumpida conserva la versión instalada hasta completar una actualización.

El registro se desactiva durante desarrollo y dentro de Capacitor. La estrategia sigue la [guía de actualización de Vite PWA](https://vite-pwa-org.netlify.app/guide/prompt-for-update) y la [limpieza de precache de Workbox](https://developer.chrome.com/docs/workbox/modules/workbox-precaching).

## Android

El directorio `android/` conserva `com.gastos.app`, nombre Gastos y recursos de `dist/`. Ambas versiones usan el mismo código de interfaz, repositorios y autenticación, con las mismas variables públicas de Supabase. Ningún workflow ejecuta SQL, migraciones ni cambios de RLS.

### Descargar un APK sin Android Studio

1. En **Settings → Secrets and variables → Actions → Variables**, conservar `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` del proyecto existente. Se rechazan configuraciones vacías, claves secretas y `service_role`; los valores válidos son públicos y quedan dentro de la web y el APK.
2. Abrir **Actions → Compilar APK de Gastos → Run workflow**. También se ejecuta con cambios de la aplicación en `main`.
3. Esperar a que termine y descargar **Artifacts → Gastos-APK-debug-<número>**. Descomprimir el ZIP e instalar `app-debug.apk` en Android, autorizando esa instalación en el dispositivo.

[El workflow Android](.github/workflows/android.yml) prepara Node 24, JDK 21 y SDK 37, ejecuta pruebas, compila la web para Android, sincroniza Capacitor y ejecuta `assembleDebug` con el Gradle Wrapper del repositorio. Los artefactos se conservan 14 días. No necesitas instalar herramientas Android en tu equipo.

El APK es de **pruebas**, firmado con la clave debug temporal del runner; no es una publicación de producción ni de Google Play. Las ejecuciones pueden usar certificados diferentes: para instalar otro APK puede ser necesario desinstalar el anterior, lo que elimina su sesión local. Los datos guardados en Supabase permanecen. Para distribución estable se necesita una firma propia guardada en Secrets de Actions, nunca en Git. No se almacenan claves de firma ni credenciales privadas en el repositorio o en los artefactos.

### Desarrollo Android local opcional

Con JDK 21 y Android SDK 37 configurados se puede compilar desde la terminal sin Android Studio. Android Studio es opcional para abrir el proyecto y depurar.

```sh
npm run android:sync
npx cap open android
```

Para compilar en Windows desde la raíz, después de sincronizar, usar `./android/gradlew.bat -p android assembleDebug`. En macOS o Linux usar `cd android && bash ./gradlew assembleDebug`. El resultado se genera en `android/app/build/outputs/apk/debug/`. Repetir la sincronización después de cada cambio web o de entorno. La sincronización de recursos por sí sola no comprueba el APK.

### Comprobar OTP con la conexión real

La autenticación sigue usando `signInWithOtp` con `shouldCreateUser: false` y `verifyOtp` con `type: 'email'`, [según Supabase](https://supabase.com/docs/guides/auth/auth-email-passwordless). El usuario introduce el código dentro de la aplicación, por lo que este flujo no necesita enlaces profundos ni nuevas URLs de redirección. No cambies el esquema ni las políticas de seguridad.

En la PWA instalada y en el APK, usar una cuenta ya autorizada para pedir el código, abrir su correo e introducirlo. Comprobar rechazo de un código vencido, reenvío, acceso a los datos, restauración después de cerrar y volver a abrir, renovación de sesión y cierre de sesión. Repetir con la segunda cuenta y confirmar el acceso al mismo proyecto. Después de publicar una actualización web, aplicar el aviso y comprobar que conserva la sesión. Estas pruebas reales dependen de la plantilla OTP y del servicio de correo ya configurados; la API simulada de las pruebas automáticas no certifica entrega de correo ni ejecución nativa.

## Organización

| Ruta | Contenido |
| --- | --- |
| `src/main.tsx`, `src/App.tsx` | Selección de entorno, sesión, guardia de acceso y navegación. |
| `src/pages`, `src/components`, `src/features` | Pantallas, controles, formularios, historial y gráficos. |
| `src/lib`, `src/hooks`, `src/types` | Cálculos, validación, repositorios, recarga y contrato TypeScript. |
| `tests/unit`, `tests/browser` | Casos contables, permisos y recorridos de interfaz. |
| `docs/gastos_schema_mvp.sql` | Contrato SQL adjunto sin modificar. |
