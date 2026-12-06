# Tabi Quest

[![CI](https://github.com/johanmos8/Tabi-Quest/actions/workflows/ci.yml/badge.svg)](https://github.com/johanmos8/Tabi-Quest/actions/workflows/ci.yml)

**旅 (tabi) = viaje.** App web instalable (PWA) para que seis amigos desde Colombia planeen en grupo el viaje a
Japón de noviembre de 2027 y lo vivan como un juego: la preparación es el Capítulo 0 y el viaje, un mundo por ciudad.

- **Specs:** [`specs/requirements.md`](specs/requirements.md) · [`specs/design.md`](specs/design.md) · [`specs/tasks.md`](specs/tasks.md)
- **Puesta en marcha:** [`docs/setup.md`](docs/setup.md)
- **Prototipo visual del modo viaje:** [`docs/prototipo/viaje.html`](docs/prototipo/viaje.html)

## Stack

React 19 + TypeScript + Vite · `vite-plugin-pwa` (Workbox, `injectManifest`) · Tailwind CSS v4 con design tokens ·
Radix UI · React Router · Firebase (Auth, Firestore, Hosting, plan Spark) · Vitest · Playwright.

## Empezar

Requisitos: **Node.js 22+**, **pnpm** vía Corepack (viene con Node) y **Java 21+** (solo para el emulador de
Firebase). Detalle e instalación en Windows: [`docs/setup.md`](docs/setup.md).

```powershell
git clone https://github.com/johanmos8/Tabi-Quest.git
cd Tabi-Quest
corepack enable
pnpm install
pnpm dev
```

Sin configurar nada, la app usa el proyecto `demo-tabi-quest`, que solo existe en el emulador local: se puede
desarrollar y probar sin cuentas. Para apuntar al proyecto real, copia `.env.example` como `.env.local` y llénalo.

## Flujo de trabajo

1. Cada tarea sale de [`specs/tasks.md`](specs/tasks.md) y se trabaja en su propia rama desde `main`,
   por ejemplo `t-019-propuestas`.
2. Antes de abrir el PR: `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm test:coverage`, `pnpm test:emulator`
   y `pnpm build` en verde.
3. El commit y el PR nombran la tarea y los requisitos que cubre (`T-019`, `PLAN-01.1`…). Si cambia una decisión,
   se actualiza `specs/design.md` en el mismo PR.
4. El PR se fusiona a `main` cuando el CI pasa y la tarea se probó en un teléfono real.

## Comandos

| Comando                                        | Qué hace                                                         |
| ---------------------------------------------- | ---------------------------------------------------------------- |
| `pnpm dev`                                     | Servidor de desarrollo                                           |
| `pnpm build` / `pnpm preview`                  | Build de producción con service worker / servirlo en :4173       |
| `pnpm lint` · `pnpm typecheck` · `pnpm format` | Calidad                                                          |
| `pnpm test` · `pnpm test:coverage`             | Tests unitarios (umbral: 90 % en `src/domain`, 70 % global)      |
| `pnpm test:emulator`                           | Reglas de Firestore e integración offline (emulador; Java 21)    |
| `pnpm e2e`                                     | E2E en Android (Chromium) e iPhone (WebKit), con el emulador     |
| `pnpm icons`                                   | Regenera los iconos de la PWA desde `scripts/generate-icons.mjs` |

Si `pnpm` no está en el PATH: `corepack pnpm <comando>`.

## Arquitectura en una línea

`features/` (pantallas + hooks, como ViewModels) → `domain/` (TS puro, testeado) → `data/` (interfaces de repositorio)
← `adapters/` (único lugar donde se importan Firebase, MapLibre o Cloudinary; lo hace cumplir ESLint).
Detalle en `specs/design.md`.

## Estado

| Tarea                                         | Estado                                              |
| --------------------------------------------- | --------------------------------------------------- |
| T-001 Cuentas y proyectos                     | ⏳ Repo creado; falta Firebase (`docs/setup.md`)    |
| T-002 Estructura · T-005 PWA base             | ✅                                                  |
| T-003 CI base                                 | ✅ `.github/workflows/ci.yml`                       |
| T-004 Hosting y previews                      | ⚙️ Workflow listo; faltan variables (setup §5.2)    |
| T-006 Spike de login en iPhone                | ⏳ Necesita un iPhone real                          |
| T-007 Adaptador Firebase · T-008 Emulador     | ✅                                                  |
| T-009 Tokens y componentes · T-010 Navegación | ✅ (falta probar en teléfono real)                  |
| T-011 · T-017 · T-021 Dominio de M1           | ✅                                                  |
| T-012 Login y sesión                          | ⚙️ Hecho contra el emulador; Google espera T-006    |
| T-013 Prólogo: apodo y avatar                 | ✅ (falta probar en teléfono real)                  |
| T-014 Crear grupo                             | ✅ (falta probar en teléfono real)                  |
| T-019 Propuestas: repositorio y reglas        | ✅                                                  |
| T-015 Unirse por link o código                | ✅ (falta probar en teléfono real)                  |
| T-016 Compartir y regenerar invitación        | ✅ (falta probar en teléfono real)                  |
| T-020 Formulario de propuesta                 | ✅ (falta probar en teléfono real)                  |
| T-022 Votar                                   | ✅ (falta probar en teléfono real)                  |
| T-023 Vista "Por votar"                       | ✅ (falta probar en teléfono real)                  |
| T-024 Lista de la wishlist (filtros y orden)  | ✅ (falta USD desde Perfil y teléfono real)         |
| T-026 Itinerario de ejemplo (botón)           | ✅ (falta probar en teléfono real)                  |
| T-025 Feed y asentar resultados (pantalla)    | ✅ (falta probar en teléfono real)                  |
| T-027 E2E de tiempo real                      | ✅                                                  |
| T-029 Decisiones: modelo y reglas             | ✅                                                  |
| T-030 UI de decisiones                        | ✅ (falta probar en teléfono real)                  |
| T-031 Cierre y empate de decisiones           | ⚙️ Datos y reglas listos; falta la pestaña          |
| T-025 Feed de aprobaciones y decisiones       | ⚙️ Datos y reglas listos; falta el hook de la UI    |
| T-026 Itinerario de ejemplo como propuestas   | ⚙️ Contenido, datos y reglas listos; falta el botón |
| T-034 Guía de instalación                     | ✅ adelantada                                       |
| T-041 · T-055 · T-058 Dominio de M2           | ✅ adelantadas                                      |
