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
4. **Firestore Database → Crear base de datos** → modo producción → ubicación **`us-east1`**.
   ⚠️ La ubicación no se puede cambiar después. Las reglas seguras llegan en T-008.
5. **Hosting → Comenzar** (solo para activarlo; el CLI hace el resto).
6. En el repo, reemplaza `REEMPLAZA-CON-TU-PROJECT-ID` en `.firebaserc` por tu Project ID.

## 5. Conectar GitHub con Firebase Hosting (T-004)

La forma rápida es dejar que el CLI cree la cuenta de servicio y el secret:

```powershell
firebase init hosting:github
```

- Repositorio: `johanmos8/Tabi-Quest`.
- Cuando pregunte por scripts de build o por crear workflows, responde **No**: el repo ya trae su workflow de despliegue.
- Mueve `docs/workflows/deploy.yml` a `.github/workflows/deploy.yml` **después** de crear el secret y la variable
  de abajo (antes fallaría en cada push).
- El CLI crea el secret `FIREBASE_SERVICE_ACCOUNT_<PROYECTO>`. En GitHub → **Settings → Secrets and variables → Actions**:
  - Renómbralo (o crea uno nuevo con el mismo valor) como **`FIREBASE_SERVICE_ACCOUNT`**.
  - En la pestaña **Variables**, crea **`FIREBASE_PROJECT_ID`** con tu Project ID.

Comprobación: abre un PR cualquiera. El bot comenta una URL de preview `https://<proyecto>--pr1-....web.app`.
Ábrela en tu teléfono, **añádela a la pantalla de inicio** y pon el modo avión: debe seguir abriendo.

## 6. Cloudflare (lo usaremos en M2, T-053)

Crea la cuenta gratis en <https://dash.cloudflare.com/sign-up>. No hace falta configurar nada todavía.

## 7. Spike de login en iPhone (T-006)

Cuando el despliegue funcione, avísame y preparamos la página de prueba de login.
Necesitas a un amigo con iPhone durante unos 30 minutos.
