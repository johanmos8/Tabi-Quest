# Tabi Quest — contexto para Claude Code

PWA para que 6 amigos desde Colombia planeen en grupo un viaje a Japón (~15 días, nov. 2027)
y lo vivan como un juego. Desarrollador: Johan, Senior Android (Kotlin/Compose/MVVM), construye en su tiempo libre.
Nombre: **Tabi Quest** (旅 _tabi_ = viaje; requirements D12). Repo: `johanmos8/Tabi-Quest` (`origin`, rama `main`).
El prefijo interno `jq` (tokens `--jq-*`, claves de `localStorage` `jq.*`) viene del nombre anterior y se conserva.

Visión (requirements D9–D11): **una sola app y una sola travesía**, con juego desde el día 1. La preparación es el
Capítulo 0 (XP derivada de los datos, mapa de hitos, mascota kitsune original) y el viaje son los capítulos por ciudad.
Estética japonesa/anime original con skin base **Tradicional** (washi, índigo, sello hanko); Anime y JRPG llegan en M5.
Referencia visual: `docs/prototipo/viaje.html` (ilustrativo, no es código de producción).

## Fuente de verdad: specs aprobadas (Spec-Driven Development)

- `specs/requirements.md` — requisitos EARS con IDs (`REQ-PLAN-03`, `NFR-08`…), MoSCoW, MVP.
- `specs/design.md` — ADRs, modelo de datos Firestore, reglas, offline/conflictos, gamificación, skins.
- `specs/tasks.md` — tareas `T-0xx` (1–4 h) con dependencias, criterio de "terminado" y tests.

Antes de implementar algo, busca su tarea en `tasks.md` y respeta su criterio de terminado.
Si una decisión cambia, actualiza `design.md` en el mismo cambio. No inventes funciones fuera de las specs.

## Stack

React 19 + TypeScript 6 (strict) + Vite 8 · `vite-plugin-pwa` 2 (`injectManifest`, SW en `src/sw.ts`) ·
Tailwind CSS 4 con tokens en `src/ui/tokens.css` · Firebase (Auth, Firestore, Hosting; plan Spark, USD 0) ·
Vitest 5 · Playwright 1.63 (perfiles Android/Chromium e iPhone/WebKit).
TypeScript se queda en 6.0.x: typescript-eslint aún no soporta TS 7.

## Arquitectura (design §1, §10)

```
src/
  app/        bootstrap, DI (AppContainer), router, providers
  domain/     TypeScript puro: sin React ni SDKs; cobertura ≥ 90 %
  data/       interfaces de repositorio + modelos
  adapters/   ÚNICO lugar que importa firebase / maplibre-gl / pmtiles / cloudinary
  features/   pantallas + hooks (equivalen a ViewModels)
  ui/         componentes base, tokens, skins
  content/    JSON empaquetado (itinerario de ejemplo, frases, side quests)
```

ESLint (`eslint.config.js`) hace cumplir los límites de imports; `tests/lint/provider-imports.test.ts` lo verifica.

## Reglas que no se negocian

- UI 100 % en español. Montos guardados como enteros en JPY; COP/USD solo para mostrar.
- Colores solo vía tokens semánticos (`bg-surface`, `text-muted`…); nunca literales. Contraste ≥ 4,5:1 (test en `src/ui/tokens.contrast.test.ts`).
- Objetivos táctiles ≥ 48 px, respeta `prefers-reduced-motion`.
- Offline: IDs generados en el cliente, sin transacciones en flujos de usuario, estado derivado cuando hay concurrencia (design §5).
- Identidad visual 100 % original: nada de personajes, logos ni assets con derechos (REQ-SKIN-04).
- Fechas en UTC; Etapa 2 (viaje) en `Asia/Tokyo`.

## Comandos

```
pnpm install
pnpm dev | pnpm build | pnpm preview        # preview en :4173 (único modo con service worker)
pnpm lint | pnpm typecheck | pnpm format
pnpm test | pnpm test:coverage
pnpm test:emulator                           # reglas + integración en el emulador (Java 21; proyecto demo, sin cuentas)
pnpm e2e                                     # levanta el emulador; requiere: pnpm exec playwright install chromium webkit
```

El proyecto usa **pnpm** (CI corre `pnpm install --frozen-lockfile`). No uses npm: si aparece
`package-lock.json`, bórralo. Si `pnpm` no está en el PATH, `corepack pnpm …` funciona sin instalar nada.

## Definición de "terminado" (todas las tareas)

1. lint, typecheck, tests (unit + reglas/integración cuando existan) y build en verde.
2. Cobertura `src/domain` ≥ 90 %, global ≥ 70 %.
3. Probado en el canal de preview desde un teléfono real.
4. El commit/PR referencia `T-0xx` y los `REQ-…` que cubre.

## Estado (19-nov-2026)

- Specs actualizadas a requirements v0.4 / design v0.2 / tasks v0.2 (travesía desde el día 1, skins renombradas:
  `normal` → `tradicional`, Videojuego → JRPG, Otaku → Anime; nombre Tabi Quest).

- Hecho: T-002 estructura, T-003 CI (`.github/workflows/ci.yml`), T-004 config de Hosting
  (`.github/workflows/deploy.yml`; secret creado, faltan las variables de `docs/setup.md` §5.2), T-005 PWA base,
  T-011 código de invitación,
  T-009 tokens y componentes base con skin Tradicional (`src/ui/components`: Button, Card, Input, Select,
  Sheet, Toast, EmptyState, Hanko), T-010 layout y navegación (React Router 8; `src/app/routes.tsx`,
  `src/features/shell`: barra inferior, FAB contextual, safe areas, páginas provisionales; tests con axe-core).
  A T-009 y T-010 les falta el criterio 3: probarlas en un teléfono real.
  T-017 moneda y formato (`src/domain/money.ts`) y T-021 votación y estado derivado (`src/domain/proposals.ts`,
  con `settledStatus` para PLAN-04.6, design §3.2); dominio al 100 % de cobertura.
- T-007 adaptador Firebase y DI (`src/adapters/firebase`, `src/data`, `src/app/container.ts`; el SDK va en un
  chunk perezoso) y T-008 emulador (`firestore.rules` que niega todo, `tests/rules`, `tests/integration`,
  `pnpm test:emulator`, job en `.github/workflows/ci.yml`); 6 tests de emulador en verde con Java 21
  (Temurin 21 instalado en el PC). Los errores del SDK se traducen por `code`, no con `instanceof`
  (en el emulador el error viene de otra copia de la clase).
- T-034 guía de instalación (`src/features/install`: detecta iPhone Safari/otros, Android y modo
  standalone; botón nativo con `beforeinstallprompt`; "Ahora no" la oculta 14 días). Está en la portada e Inicio.
- Dominio de M2 adelantado: T-041 orden fraccional (`src/domain/order.ts`), T-055 traslados
  (`src/domain/travel.ts`), T-058 presupuesto (`src/domain/budget.ts`); dominio al 100 % de cobertura.
- T-014 (parcial: dominio `src/domain/groups.ts`, `GroupRepository`, reglas de crear grupo; falta la pantalla,
  que espera el login) y T-019 (`src/domain/proposalDraft.ts`, `ProposalRepository`, reglas de propuestas).
  `firestore.rules` ya no niega todo: abre grupos, miembros, inviteCodes y propuestas (design §4.1).
  Tests de reglas con prueba de mutación; la integración usa las reglas reales con usuarios anónimos
  del emulador de Auth (`pnpm test:emulator` levanta firestore y auth).
- T-015 (reglas de unirse y `GroupRepository.join`; la pantalla, más abajo) y T-022 (parcial:
  `ProposalRepository.vote`; faltan los botones). En los tests negativos de reglas, cambiar UNA sola cosa
  respecto del caso válido: dos tests "pasaban" porque los rechazaba otra regla (lo destapó la mutación).
- Ramas locales sin subir: `t-014-t-019-grupos-propuestas`, `t-015-t-022-unirse-votar`, `t-029-decisiones`, `t-031-cierre-empate`, `t-025-feed`, `t-026-itinerario-ejemplo`, `t-012-login`, `t-013-onboarding`, `t-014-crear-grupo`, `t-015-unirse`, `t-016-invitacion`, `t-020-wishlist`, `t-022-votar`, `t-023-por-votar`, `t-024-filtros`, `t-026-boton-ejemplo`, `t-025-asentar`, `t-004-despliegue`, `t-027-tiempo-real` y `t-030-decisiones-ui`
  (encadenadas sobre `chore/fundaciones-m1a`, que sí está en GitHub sin PR).
- T-029 decisiones (`src/domain/decisions.ts`, `DecisionRepository`, reglas): opciones como mapa `o1…o10`;
  voto solo antes de `closesAt` (hora del servidor). T-031 (parcial): cierre anticipado y desempate del
  organizador; `resultOptionId` solo cuenta si hay empate real. Falta la pestaña "Decidido" y el toast.
- Pendiente de Johan: resto de T-001 (proyecto Firebase con ID `tabi-quest` o similar, `.firebaserc`,
  `.env.local`), ver `docs/setup.md`. El repo de GitHub ya existe.
- T-025 feed (datos y reglas): `settle` idempotente, override con registro, `recordClosed`, `FeedRepository`.
  En tests de reglas usar `clientTime()` (hora pasada) para "fecha del cliente" y sembrar con fechas pasadas.
- T-026 itinerario de ejemplo (`src/content/seed-itinerary.json`, `src/domain/seedItinerary.ts`, `loadSeed`/`removeSeed`):
  propuestas `seed-dNN-…` sin votos, con `suggestedDay`; falta el botón del organizador.
- Con esto la capa de datos de M1a/M1b está completa.
- T-012 login (adelantado a T-006, contra el emulador): `AuthRepository`, `src/features/auth` (`/login`,
  `RequireSession`, `useSession`/`useSessionUser`, `SignOutButton`). Sin `.env.local` la app usa el emulador
  (`demo-tabi-quest`): para probar en local, `firebase emulators:start --only firestore,auth --project demo-tabi-quest`.
  `pnpm e2e` levanta el emulador. Google por redirección no se puede probar en local (ADR-003, "Implementado").
  Si T-006 obliga al plan B, solo cambian el adaptador de auth y `LoginPage`.
- T-013 Prólogo (apodo y avatar): `/onboarding`, `RequireProfile`, `useMyProfile` (`src/features/profile`),
  12 avatares originales en `src/ui/avatars` (registrados en `docs/licenses.md`), `ProfileRepository` y reglas
  de `users/{uid}`.
- T-014 crear grupo: `/new-group` (`src/features/groups`), grupo activo en `users/{uid}.activeGroupId`
  (`ProfileRepository.setActiveGroup`); la portada entra directo al grupo. Las escrituras que navegan o
  recargan justo después esperan `localWriteApplied` (design §5.1).
- T-015 unirse: `/join/:code` y `/join` (`src/features/groups/JoinPage.tsx`). Sin sesión el código queda en
  `localStorage` `jq.pendingInvite` y la portada lo retoma tras el login (el enlace del correo vuelve sin estado
  del router). Espera `committed` antes de recordar el grupo.
- T-016 invitación: tarjeta en Más (`InviteCard`, `useGroup`), compartir con Web Share o copiar; el organizador
  regenera (`regenerateInviteCode`: código nuevo + grupo + borrar el viejo en un batch; necesita red).
  `renderAt` usa `createFakeGroups` (`src/test/fakeGroups.ts`) por defecto.
- T-020 propuesta: `/g/:gid/wishlist/new` (`src/features/wishlist`), `ChipGroup`, `Textarea` y `PageHeader` en
  `src/ui/components`, `parseAmountInput` en `money.ts`. Sin tasas (T-018 pendiente) solo se escribe en yenes.
  La Wishlist tiene una lista básica; `renderAt` también trae `createFakeProposals`/`createFakeRates`.
  E2E con dos personas a la vez: navegadores separados, no contextos (WebKit), y `test.slow()`.
- T-022 votar: `VoteBar` en cada propuesta (puntaje, quién votó qué con avatar y apodo).
- T-023 "Por votar": `/g/:gid/wishlist/vote` (`VoteQueuePage`), cola de `votingQueue` (vacía si aún no hay
  miembros). En E2E, navegar con la interfaz y no con `page.goto` justo después de escribir (WebKit deja la
  página nueva como pestaña secundaria de Firestore).
- T-024 filtros y orden: `wishlistView` (dominio), `WishlistFiltersPanel`, filtros en la URL (`wishlistParams.ts`),
  estado de cada propuesta a la vista. Falta USD opcional (Perfil).
- T-026 botón: `SeedExampleCard` (organizador) carga/quita el ejemplo; `SeedTag` lo marca con su día. Con esto
  la meta M1a "wishlist votable" queda completa salvo el hook que asienta resultados (T-025) y el teléfono
  real.
- T-025 pantalla: `useSettleResults` asienta con `pendingSettlements` (lista completa = `memberCount`, y ≥ 2
  miembros); "Opciones del organizador" (override); "Lo último del grupo" en Inicio (`src/features/feed`).
  Con esto M1a "wishlist votable" está completa en código. Sigue: T-030/T-031 (decisiones, M1b).
- T-027 E2E de tiempo real (`tests/e2e/realtime.spec.ts`): Chromium ↔ WebKit en ≤ 3 s. Con esto todo el código de
  M1a está hecho; T-028 (release) espera Firebase (T-001) y los teléfonos reales.
- T-030 decisiones: `src/features/decisions` (tablero, votar, `/g/:gid/decisions/new`, `useNow`), `fakeDecisions.ts`.
  Las cerradas se ven en solo lectura; faltan cierre anticipado, desempate y "Decidido" (T-031).
- ⚠️ Error conocido (T-014/T-016): recargar justo después de crear el grupo, antes de que llegue al servidor, hace que las reglas nieguen la lectura; el listener muere y la pantalla queda en "No eres parte de este grupo" hasta volver a recargar.
  Hace fallar a veces `invite.spec.ts`; no es un problema del test.
- Meta M1a "wishlist votable": 20-dic-2026.
