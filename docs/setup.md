# Puesta en marcha (T-001 y T-004)

Pasos que solo puedes hacer tú, porque requieren tus cuentas. Ninguno pide tarjeta de crédito.
Tiempo estimado: unos 45 minutos.

## 1. Herramientas en tu PC (Windows)

1. **Node.js 22 LTS**: <https://nodejs.org> (instalador .msi) o `nvm-windows`.
2. **pnpm** vía Corepack (viene con Node). En PowerShell:
   ```powershell
   corepack enable
   corepack prepare pnpm@10.28.0 --activate
   ```
3. **Git**: <https://git-scm.com>.
4. **Firebase CLI**: ya viene en el proyecto (`pnpm exec firebase …`); no hace falta instalarla global.
   Solo para desplegar a mano o conectar GitHub (sección 5):
   ```powershell
   pnpm exec firebase login
   ```
5. **Java 21 o superior** (lo exige el emulador de Firestore de firebase-tools 15; Java 17 no sirve):
   ```powershell
   winget install EclipseAdoptium.Temurin.21.JDK
   ```
   Cierra y abre la terminal, y comprueba con `java -version`.

## 2. Instalar y probar el proyecto

En la carpeta del proyecto (`C:\Users\Johan\Documents\Proyectos\Japon`):

```powershell
pnpm install
pnpm exec playwright install chromium webkit   # una sola vez, para los E2E
pnpm test          # tests unitarios
pnpm test:emulator # reglas de Firestore e integración offline (requiere Java 21; sin cuentas)
pnpm lint          # incluye la regla de "SDKs solo en src/adapters"
pnpm build         # build de producción con service worker
pnpm preview       # http://localhost:4173
pnpm e2e           # E2E en perfiles Android e iPhone (levanta el emulador; necesita Java 21)
```

Para probar en tu teléfono en la misma red WiFi: `pnpm dev --host` y abre la IP que muestra la consola.
El service worker solo funciona en `pnpm preview`, en el despliegue o en `localhost`.

## 3. Repositorio en GitHub (privado) ✅

Ya creado: <https://github.com/johanmos8/Tabi-Quest> (rama `main`), conectado a esta carpeta como `origin`.
Con cada push, **CI** (`.github/workflows/ci.yml`) corre formato, lint, tipos, tests, build, el emulador y los E2E.

## 4. Proyecto Firebase (plan Spark, gratis)

1. <https://console.firebase.google.com> → **Agregar proyecto** → nombre `tabi-quest`.
   La consola propone el **Project ID** debajo del nombre; si `tabi-quest` está tomado, le agrega un sufijo.
   ⚠️ El Project ID no se puede cambiar y es parte del link de la app (`<project-id>.web.app`): revísalo antes de crear.
   Google Analytics: **no** (no hace falta).
2. Anota el **Project ID** (p. ej. `tabi-quest` o `tabi-quest-ab12c`).
3. **Authentication → Comenzar → Método de acceso**: habilita **Google** y **Correo electrónico/contraseña → Vínculo de correo electrónico (acceso sin contraseña)**.
4. **Firestore Database → Crear base de datos** → edición **Standard** (la única con cuota gratis en Spark,
   tiempo real y caché offline; Enterprise exige Blaze) → modo producción → ubicación **`us-east1`**.
   ⚠️ La ubicación no se puede cambiar después. En modo producción la base niega todo hasta publicar las reglas
   del repo (paso 5.5).
5. **Hosting → Comenzar**: solo para activarlo. Pasa el asistente con **Siguiente** sin correr `firebase init`
   ni `firebase deploy` (el repo ya trae `firebase.json`; `firebase init` lo reescribiría).
6. `.firebaserc` ya apunta a `tabi-quest` ✅.
7. **Configuración del proyecto (⚙️) → General → Tus apps → Web (`</>`)** → registra una app web (apodo
   `tabi-quest-web`, **sin** marcar Hosting). Anota `apiKey` y `appId` del bloque `firebaseConfig`.

## 5. Conectar GitHub con Firebase Hosting (T-004)

### 5.1 Cuenta de servicio y secret ✅

`firebase init hosting:github` ya creó la cuenta de servicio y el secret **`FIREBASE_SERVICE_ACCOUNT_TABI_QUEST`**
en GitHub. Compruébalo en <https://github.com/johanmos8/Tabi-Quest/settings/secrets/actions>.
El workflow que genera ese comando no se usa (no instala pnpm ni hace el build): el despliegue es
`.github/workflows/deploy.yml`, que ya usa ese secret.

### 5.2 Variables del repositorio

En GitHub → **Settings → Secrets and variables → Actions → pestaña Variables → New repository variable**:

| Nombre                | Valor                    |
| --------------------- | ------------------------ |
| `FIREBASE_PROJECT_ID` | `tabi-quest`             |
| `FIREBASE_API_KEY`    | el `apiKey` del paso 4.7 |
| `FIREBASE_APP_ID`     | el `appId` del paso 4.7  |

Van como variables y no como secrets porque no son secretas: terminan en el JS que descarga cualquiera.
Sin `FIREBASE_PROJECT_ID` el workflow se salta el despliegue; sin las otras dos la app no arranca.

### 5.3 `.env.local` (para correr contra el proyecto real en tu PC)

Copia `.env.example` como `.env.local` y llena `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_API_KEY` y
`VITE_FIREBASE_APP_ID` con los mismos valores, y `VITE_FIREBASE_AUTH_DOMAIN=tabi-quest.web.app` (ADR-003; el
workflow lo pone solo). No se sube al repo. Sin este archivo la app sigue usando el emulador.

### 5.4 Dominios autorizados para el login

**Authentication → Configuración → Dominios autorizados**: `tabi-quest.web.app` y `tabi-quest.firebaseapp.com`
ya vienen. El enlace mágico vuelve al dominio desde el que se pidió, y cada preview tiene el suyo
(`tabi-quest--pr3-abc123.web.app`): cuando quieras iniciar sesión en una preview, agrega su dominio aquí.

### 5.5 Publicar las reglas de Firestore

El despliegue automático solo sube Hosting. Las reglas se publican a mano cada vez que cambie `firestore.rules`:

```powershell
firebase deploy --only firestore:rules
```

### 5.6 Primer despliegue

Las tareas viven en ramas encadenadas sobre `chore/fundaciones-m1a`; `main` aún solo tiene el commit inicial.
El workflow corre en cada PR (preview que expira en 7 días) y en cada push a `main` (producción). Para el primero:

1. Sube las ramas (`git push -u origin <rama>`), al menos hasta la última de la cadena.
2. Abre un PR de esa rama hacia `main`. El bot comenta una URL `https://tabi-quest--pr1-....web.app`.
3. Agrega ese dominio en 5.4, ábrela en tu teléfono, **añádela a la pantalla de inicio** y pon el modo avión:
   debe seguir abriendo.
4. Al fusionar a `main`, queda en producción en <https://tabi-quest.web.app>.

## 6. Cloudflare (lo usaremos en M2, T-053)

Crea la cuenta gratis en <https://dash.cloudflare.com/sign-up>. No hace falta configurar nada todavía.

## 7. Spike de login en iPhone (T-006)

Cuando el despliegue funcione, avísame y preparamos la página de prueba de login.
Necesitas a un amigo con iPhone durante unos 30 minutos.
