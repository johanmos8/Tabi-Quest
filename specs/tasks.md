# Tabi Quest — tasks.md

> Spec 3 de 3 (requirements → design → **tasks**). Estado: **BORRADOR, pendiente de aprobación**.
> Versión 0.2 · 2026-11-19 · Basado en `requirements.md` v0.3 y `design.md` v0.2. Cambios de v0.2: travesía desde el día 1 (T-170 a T-174 en M2), skin base Tradicional en T-009, skins Anime y JRPG en M5, T-091/T-092/T-125 reducidas.

---

## 0. Supuestos del plan

| # | Supuesto | Si no se cumple |
|---|----------|-----------------|
| P1 | [SUPUESTO] **10 h/semana** de tiempo libre en promedio (2 noches + un bloque de fin de semana). Menos en vacaciones de diciembre y Semana Santa. | Con 6 h/semana: M5 se recorta a una sola skin alternativa (la que gane P-G11) y M1b se corre a mediados de enero. |
| P2 | Las estimaciones suponen desarrollo **asistido por IA** (Claude/Kiro/Amazon Q) y tu experiencia senior. Una tarea = **1–4 h**, nunca más de una sesión. | Si una tarea pasa de 4 h reales, se parte en dos antes de seguir. |
| P3 | [SUPUESTO] El MVP sale en **dos entregas**: **M1a "Wishlist votable" el 20-dic-2026** (el grupo ya puede proponer y votar el itinerario de ejemplo en vacaciones) y **M1b "Decisiones" el 17-ene-2027**. El 30-nov no cabe: M1a suma ~72 h (spike de iOS, base técnica, PWA, CI y reglas con tests). | Para llegar antes, recortar T-018 (usar tasa manual) y T-016 (compartir el código a mano): ~5 h menos. |
| P4 | [SUPUESTO] Tienes o creas cuentas gratuitas de GitHub (repo privado), Firebase, Cloudflare y Cloudinary, sin tarjeta. | — |
| P5 | [SUPUESTO] Un amigo con iPhone te presta 30 min en la semana 1 para el spike de login (T-006). | El spike se hace con el simulador de Safari de Xcode solo si alguien tiene Mac; si no, es bloqueante. |
| P6 | La tarjeta de contingencia (Blaze con alerta de USD 5) **no** se registra ahora: es una decisión tuya en M6 (T-152). | — |

**Formato de cada tarea**

```
- [ ] **T-000** Título · ⏱ horas · 📎 requisitos · ⛓ dependencias
  ✅ Hecho cuando: criterio verificable. 🧪 Tests: qué se prueba.
```

**Definición de "terminado" (aplica a TODAS las tareas, además de su criterio propio)**
1. CI en verde: lint (incluida la regla de imports de proveedores), typecheck, tests unitarios, tests de reglas/integración en el emulador y build.
2. Cobertura de `src/domain/` ≥ 90 % y global ≥ 70 % (NFR-13). Las tareas de dominio no bajan la cobertura.
3. Probado en el **canal de preview** desde un teléfono real (no solo en escritorio).
4. Sin textos en inglés en la UI, sin colores literales fuera de tokens, objetivos táctiles ≥ 48 px.
5. El PR referencia la tarea y los IDs de requisito; si cambia una decisión, se actualiza `design.md`.

---

## 1. Cronograma (nov 2026 – nov 2027)

```mermaid
gantt
  title Tabi Quest — plan a ~10 h/semana
  dateFormat YYYY-MM-DD
  axisFormat %b
  section Construcción
  M1a Fundaciones + wishlist votable   :m1a, 2026-11-02, 2026-12-20
  M1b Decisiones (vacaciones, ritmo bajo) :m1b, 2026-12-21, 2027-01-17
  M2 Itinerario + presupuesto + Capítulo 0 :m2, 2027-01-18, 2027-03-28
  M3 Reservas + recordatorios          :m3, 2027-03-29, 2027-05-09
  M4 Modo viaje + bitácora             :m4, 2027-05-10, 2027-07-18
  M5 Skins Anime y JRPG + ruta otaku   :m5, 2027-07-19, 2027-08-29
  Congelamiento de funciones           :milestone, 2027-09-01, 0d
  M6 Offline + pulido                  :m6, 2027-09-01, 2027-10-24
  Solo correcciones                    :crit, fix, 2027-10-25, 2027-11-05
  section Viaje (grupo)
  Cerrar ciudades y fechas en la app   :g1, 2026-12-21, 2027-02-14
  Ventana para comprar vuelos          :g2, 2027-02-01, 2027-06-30
  Reservar alojamiento                 :g3, 2027-04-01, 2027-08-31
  Ensayo del modo viaje en Colombia    :milestone, 2027-07-17, 0d
  Ensayo general offline               :milestone, 2027-10-17, 0d
  Viaje (~15 días)                     :crit, trip, 2027-11-08, 15d
```

| Hito | Fechas | Capacidad (h) | Tareas (h estimadas) | Holgura | Entregable para el grupo |
|---|---|---|---|---|---|
| **M1a** | 2-nov → 20-dic-2026 (7 sem) | 70 | 72 | −3 % ⚠️ | Entran con el link, proponen y votan el itinerario de ejemplo, ya con la identidad Tradicional |
| **M1b** | 21-dic-2026 → 17-ene-2027 (vacaciones, ~5 h/sem) | 20 | 19 | 5 % | Tablero de decisiones (ciudades, fechas, presupuesto, estilo); inicio "Te toca" |
| **M2** | 18-ene → 28-mar-2027 (10 sem) | 100 | 97 | 3 % ⚠️ | Itinerario arrastrable, aprobación de días, mapa, presupuesto, sugerencias, gestión de miembros + **Capítulo 0**: XP, rango, mapa de hitos, mascota y logros de la preparación |
| **M3** | 29-mar → 9-may-2027 (6 sem, incluye Semana Santa) | 55 | 48 | 13 % | Checklist de reservas con responsables y notificaciones push/correo |
| **M4** | 10-may → 18-jul-2027 (10 sem) | 100 | 68 | 32 % | Modo viaje completo + ensayo de un día en Colombia |
| **M5** | 19-jul → 29-ago-2027 (6 sem) | 60 | 33 | 45 % | Skins Anime y JRPG + ruta otaku |
| **M6** | 1-sep → 24-oct-2027 (8 sem) | 80 | 55 | 31 % | Mapas offline, frases, modo taxista, "Preparar para el viaje", v1.0 |
| **Total** | | **485** | **392** | 19 % | |

> Las fechas del viaje en el gantt (8 al 22 de noviembre de 2027) son un **placeholder** hasta que el grupo lo decida en la app.
> Las ventanas de vuelos y alojamiento son orientativas: cada responsable las verifica cuando le toque.
> M1a va justo: si en la semana 4 llevas menos de 35 h hechas, aplica el recorte de P3. La holgura crece en hitos posteriores a propósito: es donde más probable es que la vida se cruce (R6).
> Las reservas del grupo arrancan antes que M3. Hasta abril los vuelos se coordinan con decisiones del tablero (M1b); el checklist formal llega en M3, a tiempo para alojamiento y entradas.

---

## 2. M1a — Fundaciones + wishlist votable (2-nov → 20-dic-2026)

### 2.1 Fundaciones

- [ ] **T-001** Crear cuentas y proyectos · ⏱ 1 · 📎 NFR-06 · ⛓ —
  ✅ Proyecto Firebase en Spark con Auth (Google + enlace por correo) y Firestore habilitados (región `us-east1` [SUPUESTO], no se puede cambiar después); repo privado `tabi-quest` en GitHub; cuenta de Cloudflare. Ninguno con tarjeta. 🧪 N/A (checklist en `docs/setup.md`).

- [ ] **T-002** Scaffold del proyecto · ⏱ 2 · 📎 NFR-13 · ⛓ T-001
  ✅ Vite + React 19 + TS strict + pnpm; ESLint con `no-restricted-imports` (SDKs solo en `src/adapters/**`); Prettier; Vitest; aliases `@domain`, `@features`…; estructura de carpetas de design §10. 🧪 Test de ejemplo en `domain/` y test que verifica que la regla de lint falla si `features/` importa `firebase/*`.

- [ ] **T-003** CI base · ⏱ 2 · 📎 design §12 · ⛓ T-002
  ✅ `ci.yml` en PR: install con caché, lint, typecheck, unit, build. Badge en el README. 🧪 PR de prueba con un test roto → CI en rojo.

- [ ] **T-004** Hosting y despliegues · ⏱ 2 · 📎 ADR-005 · ⛓ T-001, T-003
  ✅ `deploy.yml` despliega `main` a `*.web.app`; cada PR crea un canal de preview (expira en 7 días) y comenta la URL. 🧪 Un PR muestra la URL y abre en el teléfono.

- [ ] **T-005** PWA base · ⏱ 3 · 📎 NFR-01, NFR-15, OFF-01.1 · ⛓ T-002
  ✅ `vite-plugin-pwa` (`injectManifest`, `registerType: 'prompt'`); manifest en español; iconos provisionales originales; precache del app shell; aviso "Nueva versión, recargar". 🧪 Playwright: tras la primera carga, `setOffline(true)` + recargar muestra el shell. Lighthouse: PWA instalable.

- [ ] **T-006** 🔴 **Spike: login en PWA instalada en iPhone y Android** · ⏱ 4 · 📎 ACC-03, ADR-003, R2 · ⛓ T-004, T-005
  ✅ Página mínima con Google (`signInWithRedirect`, `authDomain` = dominio de Hosting) y enlace por correo con campo "pega aquí el enlace". Probada **instalada en pantalla de inicio** en 1 iPhone y 1 Android reales. Resultado en `docs/adr/003-resultado.md` con decisión: seguir o pasar al plan B (OTP). 🧪 Manual, con capturas. **Bloquea T-012.**

- [ ] **T-007** Adaptador Firebase y DI · ⏱ 3 · 📎 ADR-002, ADR-004, NFR-06b · ⛓ T-002
  ✅ `adapters/firebase/init.ts` con `persistentLocalCache` + `persistentMultipleTabManager`; `AppContainer` (contexto React) que expone repositorios por interfaz; helper `subscribe()` con desuscripción. 🧪 Test de integración en emulador: escribir con `disableNetwork()`, leer de caché, reconectar y confirmar.

- [ ] **T-008** Emulador en local y CI · ⏱ 2 · 📎 design §11 · ⛓ T-003, T-007
  ✅ `firebase emulators:exec` en CI para `tests/rules` y `tests/integration`; `firestore.rules` base que niega todo. 🧪 Test de reglas: lectura anónima denegada.

- [ ] **T-009** Tokens y componentes base (skin Tradicional) · ⏱ 4 · 📎 NFR-08, ADR-011, SKIN-01.5, SKIN-06 · ⛓ T-002
  ✅ `tokens.css` en tres niveles (design §7.1) con `data-skin="tradicional"` claro/oscuro (renombra la skin `normal` actual; referencia visual en `docs/prototipo/viaje.html`); Tailwind limitado a tokens; Shippori Mincho autoalojada solo en subconjuntos latinos y fuentes japonesas del sistema para cuerpo y kanji (design §7.1); componente `Hanko` (sello) para estados completado/aprobado; Button, Card, Input, Select, Sheet, Toast, EmptyState sobre Radix. 🧪 `tokens.contrast.test.ts` (≥ 4,5:1); test de componentes con tamaño táctil ≥ 48 px.

- [ ] **T-010** Layout y navegación Etapa 1 · ⏱ 2 · 📎 design §9 · ⛓ T-009
  ✅ Barra inferior (Inicio, Wishlist, Itinerario, Decisiones, Más), rutas `/g/:gid/...` con placeholders, botón flotante contextual, safe areas de iPhone. 🧪 Test de componentes: navegación por tabs; axe sin violaciones.

### 2.2 Acceso al grupo

- [ ] **T-011** Dominio: código de invitación · ⏱ 1 · 📎 ACC-01.1 · ⛓ T-002
  ✅ `generateInviteCode()` de 6 caracteres sin `0 O 1 I L`. 🧪 Unit: alfabeto, longitud y distribución en 10k muestras.

- [ ] **T-012** Login y sesión · ⏱ 3 · 📎 ACC-03.1, ACC-03.2 · ⛓ T-006, T-007, T-009
  ✅ Pantalla de login con Google, enlace por correo y "pegar enlace"; sesión persistente; cierre de sesión que limpia la caché (design §4.2). 🧪 E2E con emulador de Auth: login por enlace, recarga y sigue logueado.
  **Avance:** hecho contra el emulador, antes del spike (T-006), con el login aislado en `AuthRepository` para que el plan B solo cambie esa pieza. `/login` (Google por redirección, enlace por correo, "pega aquí el enlace" y confirmar el correo si el enlace se abre en otro navegador), `RequireSession` en `/g/:gid`, "Cerrar sesión" en Más y en la portada (solo con conexión). E2E `tests/e2e/login.spec.ts` en Android e iPhone; `pnpm e2e` ahora levanta el emulador. **Sin verificar:** Google por redirección en local (el iframe del emulador queda en otro origen y el navegador bloquea su almacenamiento; en producción lo resuelve `authDomain` = Hosting, y lo prueba T-006).

- [ ] **T-013** Onboarding: apodo y avatar · ⏱ 2 · 📎 ACC-03.3, SKIN-04 · ⛓ T-012
  ✅ Apodo de 2–20 caracteres; 12 avatares SVG **originales** (formas geométricas y colores de la app) registrados en `docs/licenses.md`; guardado en `users/{uid}`. 🧪 Unit de validación; test de reglas: solo el propio usuario escribe su documento.
  **Avance:** hecho contra el emulador. Prólogo en `/onboarding` (`src/features/profile`), guardia `RequireProfile` en `/g/:gid`, avatares en `src/ui/avatars`, `ProfileRepository` y reglas de `users/{uid}`, que verifican que la lista de avatares coincida con el dominio. Apodo sugerido desde la cuenta. Guardar funciona sin red. El aviso "la app ya abre sin conexión" ahora se oculta solo: tapaba el botón del Prólogo en iPhone.

- [ ] **T-014** Crear grupo y viaje · ⏱ 3 · 📎 ACC-01, S1, S2 · ⛓ T-011, T-012
  ✅ Crear grupo → `groups/{gid}` (15 días, ciudades del Anexo A, JPY, mayoría = mitad + 1) + `members/{uid}` como owner + `inviteCodes/{code}` en un batch. 🧪 Reglas: el creador queda owner; un tercero no puede leer el grupo. **Avance:** hecho contra el emulador. Pantalla `/new-group` (`src/features/groups`): solo pide el nombre; apodo y avatar salen del perfil. El grupo se recuerda en `users/{uid}.activeGroupId` y la portada entra directo en él. E2E `tests/e2e/group.spec.ts`. Falta probarlo en un teléfono real.

- [ ] **T-015** Unirse por link o código · ⏱ 4 · 📎 ACC-02.2–02.4, ACC-02.6 · ⛓ T-014
  ✅ `/join/:code` funciona sin sesión (login y luego unión automática); ingreso manual de código; error genérico "Código inválido o vencido"; `memberCount` en el mismo batch. 🧪 Reglas negativas: código viejo, grupo con 12, rol `owner` autoasignado y `inviteCodes` listado → denegados. **Avance:** reglas (camino de `update` para que quien se une incremente `memberCount`, design §4.1) y `GroupRepository.join` hechos y probados en el emulador; pantalla hecha contra el emulador: `/join/:code` y `/join` (`src/features/groups/JoinPage.tsx`). Sin sesión guarda el código en `localStorage` (`jq.pendingInvite`) y la portada lo retoma al volver del login aunque sea en otra pestaña; sin viajero pasa antes por el Prólogo. Espera la confirmación del servidor para poder decir "Código inválido o vencido" o que el grupo está lleno, y luego deja el grupo como activo. La portada sin grupo ofrece "Tengo un código de invitación". E2E `tests/e2e/join.spec.ts`. Falta probarlo en un teléfono real; el aviso al organizador cuando el grupo llega a 12 (ACC-02.6) espera las notificaciones.

- [ ] **T-016** Compartir y regenerar invitación · ⏱ 2 · 📎 ACC-02.1, ACC-02.5 · ⛓ T-015
  ✅ Web Share API con texto listo para WhatsApp; fallback "copiar link"; regenerar código invalida el anterior al instante. 🧪 Reglas: unirse con código regenerado falla; los miembros existentes conservan acceso. **Avance:** hecho contra el emulador. Tarjeta "Grupo e invitación" en Más (`src/features/groups/InviteCard.tsx`): código, link, miembros, "Compartir invitación" (menú nativo; sin él, "Copiar mensaje para WhatsApp") y "Copiar link". El organizador regenera con confirmación: `GroupRepository.regenerateInviteCode` crea el código nuevo, mueve el grupo y borra el viejo en un batch (regla nueva de `delete` en `inviteCodes`, con prueba de mutación). Necesita red. E2E `tests/e2e/invite.spec.ts`. Falta probarlo en un teléfono real.

### 2.3 Wishlist y votación

> ⚠️ **Error conocido (T-014/T-016, hallado en T-030):** recargar justo después de crear el grupo, antes de que llegue al servidor, hace que las reglas nieguen la lectura; el listener muere y la pantalla queda en "No eres parte de este grupo" hasta volver a recargar. Confirmado en Chromium con una sonda; hace fallar a veces `invite.spec.ts`.

- [ ] **T-017** Dominio: moneda y formato · ⏱ 2 · 📎 NFR-09, PRES-05 · ⛓ T-002
  ✅ `toJpy(amount, currency, rates)`, `fromJpy()`, `formatJpy` (¥1.500), `formatCop` (COP 52.300), `formatUsd` (2 decimales); prioridad de la tasa manual. 🧪 Unit con casos límite: redondeo, 0 y montos grandes.

- [ ] **T-018** Job diario de tasas · ⏱ 3 · 📎 PRES-05.1–05.3, ADR-009, ADR-010 · ⛓ T-001, T-017
  ✅ `jobs/rates.ts` + `jobs-daily.yml` (02:00 Colombia) escribe `meta/rates`; secret de cuenta de servicio; hook `useRates()` con fecha de actualización y aviso de tasa guardada. 🧪 Unit del parser con respuesta de ejemplo; ejecución manual (`workflow_dispatch`) exitosa.

- [ ] **T-019** Propuestas: modelo, repositorio y reglas · ⏱ 3 · 📎 PLAN-01.1, PLAN-01.7 · ⛓ T-008, T-014
  ✅ Tipo `Proposal`, `ProposalRepository` (subscribe, create, update, softDelete), reglas de design §4.1; `settledStatus` lo puede escribir cualquier miembro una sola vez y solo con `approved` o `discarded` (design §3.2). 🧪 Reglas: crear como otro autor falla; editar la propuesta ajena falla salvo owner; cambiar un `settledStatus` ya escrito falla.

- [ ] **T-020** Formulario de propuesta · ⏱ 4 · 📎 PLAN-01.1–01.3, PLAN-01.5, PLAN-01.6 · ⛓ T-017, T-019
  ✅ Solo título y categoría obligatorios; 10 categorías; ciudad "Por definir" por defecto; costo en JPY/COP/USD guardado en JPY; link y nota. 🧪 Test de componentes: creación mínima en ≤ 3 interacciones; unit de normalización de costo. **Avance:** hecho contra el emulador. `/g/:gid/wishlist/new` (`src/features/wishlist`), al que lleva el botón flotante "Nueva propuesta". Título y categoría arriba con "Proponer" a la vista; ciudad, costo, link y nota debajo. Categoría, ciudad y moneda son chips (`ChipGroup`, radios nativos). El costo se lee con `parseAmountInput` (formato colombiano) y se guarda en yenes con `toJpy`; COP y USD se desactivan mientras no haya tasa (T-018 o la manual del organizador). La Wishlist muestra una lista básica (más nuevas primero, costo en yenes y pesos, cuántos quieren) que T-024 completa con filtros y orden. E2E `tests/e2e/wishlist.spec.ts`. Falta probarlo en un teléfono real.

- [ ] **T-021** Dominio: votación y estado derivado · ⏱ 3 · 📎 PLAN-04.1–04.4, PLAN-04.6, PLAN-04.7 · ⛓ T-002
  ✅ `deriveProposalStatus()`, `majority(memberCount, setting)`, `sortProposals()`, estado "Sin consenso". 🧪 Unit con tabla de casos (6 miembros: 4 Quiero + 0 Paso = Aprobada; 4 Paso = Descartada; todos votaron sin mayoría = Sin consenso; cambio de miembros no revierte el override manual). Cobertura 100 %.

- [ ] **T-022** Votar · ⏱ 3 · 📎 PLAN-03.1–03.3, PLAN-03.5 · ⛓ T-019, T-021
  ✅ Botones Quiero / Me da igual / Paso con avatares de quién votó; voto automático del autor; `update` solo de `votes.{uid}`. 🧪 Reglas: votar en la clave de otro falla. Integración: dos votos offline de usuarios distintos se combinan. **Avance:** `ProposalRepository.vote` (escribe solo `votes.{uid}` con `FieldPath`), reglas y la integración de votos offline combinados hechos. Botones hechos contra el emulador: `VoteBar` en cada propuesta de la Wishlist (`src/features/wishlist/VoteBar.tsx`) con Quiero / Me da igual / Paso (`aria-pressed`), puntaje, "N de M votaron" y quién votó qué con avatar y apodo; solo cuentan los miembros actuales (`tallyVotes`). `VOTE_OPTIONS` y `formatScore` en `src/domain/proposals.ts`. E2E `tests/e2e/vote.spec.ts` con dos personas en navegadores separados: el voto del otro llega sin recargar. Falta probarlo en un teléfono real.

- [ ] **T-023** Vista "Por votar" · ⏱ 3 · 📎 PLAN-03.4 · ⛓ T-022
  ✅ Una tarjeta por pantalla con las propuestas abiertas no votadas, botones grandes y gesto de deslizar opcional; contador "faltan N". 🧪 Componentes: tras votar pasa a la siguiente; estado vacío "¡Estás al día!". **Avance:** hecho contra el emulador. `/g/:gid/wishlist/vote` (`src/features/wishlist/VoteQueuePage.tsx`); la cola sale de `votingQueue` (`src/domain/proposals.ts`): abiertas que no votaste, de la más antigua a la más nueva. Deslizar a la derecha es Quiero y a la izquierda, Paso (80 px). Al votar pasa a la siguiente sin esperar al servidor; si falla, la propuesta vuelve. La Wishlist muestra "Por votar · Te faltan N" mientras queden. E2E `tests/e2e/queue.spec.ts`. Falta probarlo en un teléfono real.

- [ ] **T-024** Lista de la wishlist · ⏱ 3 · 📎 PLAN-05 · ⛓ T-022, T-018
  ✅ Filtros combinables (ciudad, categoría, estado, autor), orden (puntaje, costo, fecha), costo en JPY + COP (USD opcional en Perfil). 🧪 Unit de filtros y orden; e2e: filtrar Kioto + Comida. **Avance:** hecho contra el emulador. `wishlistView` (`src/domain/wishlistView.ts`) filtra por ciudad, categoría, estado derivado y autor, combinados, y ordena por puntaje (por defecto, PLAN-04.1), costo o más nuevas. Panel plegable "Filtros y orden" con chips (`WishlistFiltersPanel`); los filtros viven en la URL (`?ciudad=kyoto&categoria=food&orden=cost`). Cada propuesta muestra su estado (Abierta, Aprobada, Descartada, Sin consenso) y el costo en yenes con los pesos debajo. Falta: USD opcional desde Perfil (espera la pantalla de Perfil) y probarlo en un teléfono real. E2E `tests/e2e/filters.spec.ts`.

- [ ] **T-025** Feed de aprobaciones y override del organizador · ⏱ 2 · 📎 PLAN-04.2, PLAN-04.5 · ⛓ T-021, T-022
  ✅ El cliente que provoca la aprobación o el descarte escribe `feed/approved_{pid}` y `settledStatus` en un mismo batch (idempotente, PLAN-04.6); el organizador puede aprobar, descartar o reabrir con registro. 🧪 Integración: dos clientes que aprueban a la vez producen un solo evento. Incluye `feed/closed_{did}` de las decisiones (movido desde T-031). **Avance:** hecho en datos y reglas (`settle`, `setManualStatus`, `recordClosed`, `FeedRepository`); pantalla hecha contra el emulador. `useSettleResults` (Wishlist y "Por votar") asienta con `pendingSettlements` (dominio): solo con la lista completa de miembros (igual a `memberCount`) y con al menos 2 miembros. "Opciones del organizador" en cada propuesta (aprobar, descartar, reabrir, volver a los votos) y "Marcada como … por …". "Lo último del grupo" en Inicio (`src/features/feed`, `feedEventText`). E2E `tests/e2e/settle.spec.ts`: el voto que completa la mayoría aprueba, queda un solo evento y el feed lo cuenta. Falta probarlo en un teléfono real.

- [ ] **T-026** Itinerario de ejemplo como propuestas · ⏱ 3 · 📎 ITIN-08.1, ITIN-08.2, ITIN-08.4 · ⛓ T-020
  ✅ `content/seed-itinerary.json` con unas 45 actividades del Anexo A (título, ciudad, categoría, costo estimado, día sugerido, etiqueta "Del itinerario de ejemplo"); el organizador lo carga o lo elimina en bloque. 🧪 Unit: el JSON valida contra el schema (zod); integración: cargar dos veces no duplica. **Avance:** JSON (48 actividades, schema zod), `loadSeed`/`removeSeed` y reglas hechos. Botón hecho contra el emulador: tarjeta "Itinerario de ejemplo" en la Wishlist, solo para el organizador (`SeedExampleCard`): cargar (arriba, mientras no hay ejemplo) y quitar con confirmación (al final de la lista, una vez cargado). Necesita red. El JSON se importa al tocar el botón y queda en su propio chunk (6 kB). Cada propuesta del ejemplo muestra "Del itinerario de ejemplo · Día N" (Wishlist y "Por votar"). E2E `tests/e2e/seed.spec.ts`. Falta probarlo en un teléfono real.

- [ ] **T-027** E2E de tiempo real · ⏱ 2 · 📎 NFR-04 · ⛓ T-023, T-024
  ✅ Playwright con dos contextos (Chromium Pixel 7 + WebKit iPhone 14): A crea una propuesta y B la ve; B vota y A ve el voto en ≤ 3 s. 🧪 El propio test. **Avance:** hecho (`tests/e2e/realtime.spec.ts`). Navegadores separados en vez de contextos (WebKit comparte la conexión al emulador entre contextos); corre en los dos proyectos con los motores cruzados: Chromium → WebKit y WebKit → Chromium. Pasa con la suite completa en paralelo.

- [ ] **T-028** 🚀 **Release M1a** · ⏱ 1 · ⛓ T-001…T-027
  ✅ Producción desplegada; itinerario de ejemplo cargado; mensaje al grupo con el link y la guía de instalación provisional; los 6 dentro. 🧪 Checklist manual en Android e iPhone.

---

## 3. M1b — Decisiones + cierre del MVP (21-dic-2026 → 17-ene-2027)

- [ ] **T-029** Decisiones: modelo y reglas · ⏱ 3 · 📎 PLAN-08.1, PLAN-08.3 · ⛓ T-019
  ✅ `Decision` con opciones, simple/múltiple, `closesAt`; regla `request.time < closesAt`; solo tu clave en `votes`. 🧪 Reglas: voto tardío rechazado; voto ajeno rechazado. Unit `deriveDecisionResult()` con empate. **Avance:** hecho. Dominio (`src/domain/decisions.ts`), `DecisionRepository` y reglas, con integración del voto tardío sin red.

- [ ] **T-030** UI de decisiones · ⏱ 4 · 📎 PLAN-08.1, PLAN-08.2 · ⛓ T-029
  ✅ Crear (2–10 opciones), votar, conteo en vivo y "faltan por votar". 🧪 Componentes; e2e de crear y votar. **Avance:** hecho contra el emulador (`src/features/decisions`): formulario en `/g/:gid/decisions/new`, voto simple y múltiple, conteo en vivo, quién falta y cierre visible al llegar la hora. Las cerradas se ven en solo lectura (la pestaña "Decidido" es T-031). E2E `tests/e2e/decisions.spec.ts`. Falta probarlo en un teléfono real.

- [ ] **T-031** Cierre, empate y pestaña "Decidido" · ⏱ 3 · 📎 PLAN-08.3–08.6 · ⛓ T-030
  ✅ Cierre derivado por fecha; empate marcado "decide el organizador"; cierre anticipado si votaron todos; evento `feed/closed_{did}`; historial. 🧪 Unit con reloj simulado; toast en la UI cuando el voto llega tarde. **Avance:** reglas de cierre anticipado y desempate, `closeEarly`/`resolveTie` en el repositorio y `buildDecisionBoard` (abiertas, por resolver, "Decidido") con tests de reloj simulado. El evento `feed/closed_{did}` pasa a T-025 (un solo diseño de feed); faltan la pestaña y el toast de voto tardío.

- [ ] **T-032** Decisiones semilla y aplicar resultado · ⏱ 2 · 📎 PLAN-08.7, PLAN-08.8 · ⛓ T-031
  ✅ Sugerencias: ciudades, fechas, presupuesto objetivo, tipo de alojamiento, pase de tren, eSIM vs Pocket WiFi, estilo visual favorito (P-G11). Las decisiones de ciudades y fechas aplican su resultado al viaje con un toque. 🧪 Integración: aplicar fechas actualiza `trip.startDate`.

- [ ] **T-033** Inicio "Te toca" v1 · ⏱ 2 · 📎 RES-03.4 · ⛓ T-023, T-031
  ✅ Tarjetas: N propuestas por votar, decisiones que cierran en ≤ 3 días, aprobadas recientes. 🧪 Unit del selector; componentes del estado vacío.

- [ ] **T-034** Guía de instalación · ⏱ 1 · 📎 NFR-01 · ⛓ T-005
  ✅ Detecta modo `standalone`; si no está instalada, muestra pasos ilustrados (Safari: Compartir → Añadir a pantalla de inicio; Chrome: Instalar). Se puede descartar. 🧪 Componentes con `matchMedia` simulado.

- [ ] **T-035** Calidad: Lighthouse CI y axe · ⏱ 2 · 📎 NFR-03, NFR-08 · ⛓ T-027
  ✅ Lighthouse CI con presupuestos (Performance ≥ 80, Accessibility ≥ 90, JS inicial ≤ 250 KB gzip); axe en los e2e. 🧪 El build falla si se rompe un presupuesto.

- [ ] **T-036** Backup semanal · ⏱ 1 · 📎 NFR-11 · ⛓ T-018
  ✅ `backup-weekly.yml` exporta el grupo a JSON como artefacto (90 días). 🧪 Ejecución manual; el JSON se puede volver a importar en el emulador (script `jobs/restore.ts`).

- [ ] **T-037** 🚀 **Release M1b (MVP completo)** · ⏱ 1 · ⛓ T-029…T-036
  ✅ Criterios del MVP de requirements §7: 6 miembros instalados, cada uno con ≥ 10 votos, ≥ 2 decisiones abiertas, test de reglas de privacidad en verde. 🧪 Checklist manual.

---

## 4. M2 — Itinerario + presupuesto (18-ene → 28-mar-2027)

### 4.1 Días y actividades

- [ ] **T-040** Días y actividades: modelo y reglas · ⏱ 3 · 📎 ITIN-01, ITIN-07 · ⛓ T-019
  ✅ `days`, `activities`, `history`; repositorios; reglas `canWrite`. 🧪 Reglas: un invitado no escribe; un miembro sí.

- [ ] **T-041** Dominio: orden fraccional · ⏱ 2 · 📎 ITIN-02.2, design §5.2 · ⛓ T-002
  ✅ Wrapper de `fractional-indexing` con sufijo aleatorio y orden estable `(orderKey, id)`. 🧪 Unit: 1.000 inserciones aleatorias concurrentes mantienen un orden total.

- [ ] **T-042** Generar días desde el viaje · ⏱ 3 · 📎 ITIN-01.1–01.4 · ⛓ T-040
  ✅ N días con fecha y día de la semana si hay fecha de inicio; ciudad base editable (incluye "En tránsito"); al reducir la duración, las actividades sobrantes van a "Sin agendar" tras confirmar. 🧪 Unit de generación; integración de reducción.

- [ ] **T-043** Vista de itinerario · ⏱ 3 · 📎 ITIN-01, ITIN-04 · ⛓ T-042
  ✅ Lista de días con ciudad, número de actividades, costo por persona y estado. 🧪 Componentes.

- [ ] **T-044** Detalle del día y panel "Sin agendar" · ⏱ 3 · 📎 ITIN-02.1, ITIN-02.4, ITIN-02.7 · ⛓ T-043
  ✅ Panel de aprobadas sin agendar filtrable por ciudad; campos de hora o franja, duración y nota; elementos propios (check-in, traslado largo, tiempo libre). 🧪 Componentes.

- [ ] **T-045** Arrastrar y soltar · ⏱ 4 · 📎 ITIN-02.2 · ⛓ T-041, T-044
  ✅ dnd-kit con sensores táctiles (mantener presionado 200 ms), reordenar dentro del día y mover entre panel y día; un batch con `history`. 🧪 E2E con gestos táctiles simulados en WebKit y Chromium.

- [ ] **T-046** Alternativa sin arrastre · ⏱ 2 · 📎 ITIN-02.3, NFR-08 · ⛓ T-044
  ✅ Menú "Mover a día…" y botones subir/bajar; navegable con lector de pantalla. 🧪 Axe y test de teclado.

- [ ] **T-047** Advertencias del día · ⏱ 2 · 📎 ITIN-02.5, ITIN-02.6 · ⛓ T-045
  ✅ Aviso si la ciudad no coincide con la base del día; confirmación al duplicar una propuesta. 🧪 Unit de reglas de advertencia.

- [ ] **T-048** Historial y aviso de conflictos · ⏱ 3 · 📎 ITIN-07 · ⛓ T-045
  ✅ Pantalla de historial; toast "X movió esta actividad al Día N" cuando un snapshot cambia algo que el usuario estaba viendo. 🧪 Integración: dos clientes mueven la misma actividad → un solo resultado y aviso al perdedor.

- [ ] **T-049** Ubicar el ejemplo en sus días · ⏱ 2 · 📎 ITIN-08.3 · ⛓ T-042, T-026
  ✅ Las propuestas aprobadas del ejemplo se colocan en su día sugerido; los días quedan en Borrador. 🧪 Integración.

### 4.2 Aprobación del itinerario

- [ ] **T-050** Dominio: aprobación del día · ⏱ 2 · 📎 ITIN-09 · ⛓ T-021
  ✅ `deriveDayStatus(dayVotes, contentChangedAt, majority)`. 🧪 Unit: los votos anteriores a un cambio no cuentan; con 4 votos válidos queda Aprobado.

- [ ] **T-051** UI de aprobación de días · ⏱ 3 · 📎 ITIN-09.1–09.5 · ⛓ T-050, T-044
  ✅ Botón "Proponer día", votos 👍/👎, progreso "N de 15 días aprobados"; cualquier edición actualiza `contentChangedAt` y avisa. 🧪 E2E con dos contextos.

### 4.3 Ubicación, traslados y mapa

- [ ] **T-052** Ubicación en propuestas y actividades · ⏱ 3 · 📎 ITIN-06 · ⛓ T-020
  ✅ Coordenadas y direcciones en latino y japonés; extracción de coordenadas de links largos de Google Maps. 🧪 Unit del parser con 10 formatos de URL reales.

- [ ] **T-053** Cloudflare Worker base · ⏱ 4 · 📎 ADR-009, PLAN-01.4, ITIN-06.2 · ⛓ T-001
  ✅ `worker/` con verificación del ID token de Firebase (JWKS) y de membresía; `/preview` (Open Graph, timeout 5 s) y `/maps/resolve` (links cortos); despliegue con wrangler desde CI. 🧪 Unit con tokens firmados de prueba (válido, vencido, otra audiencia); petición sin token → 401.

- [ ] **T-054** Autocompletar desde un link · ⏱ 2 · 📎 PLAN-01.4, ITIN-06.2 · ⛓ T-053, T-052
  ✅ Al pegar un link se completan título, imagen y coordenadas; si falla, nunca bloquea el guardado. 🧪 Componentes con Worker simulado lento (> 5 s).

- [ ] **T-055** Dominio: traslados · ⏱ 2 · 📎 ITIN-03, ADR-006 · ⛓ T-002
  ✅ Heurística (haversine × 1,3; a pie o en transporte), total del día y "día sobrecargado" (> 12 h). 🧪 Unit con distancias conocidas entre puntos de Tokio.

- [ ] **T-056** Traslados en el día · ⏱ 3 · 📎 ITIN-03.1–03.4 · ⛓ T-055, T-044
  ✅ Tramo entre actividades con duración estimada o manual y costo; indicador "estimado". 🧪 Componentes.

- [ ] **T-057** Mapa del día · ⏱ 4 · 📎 ITIN-05 · ⛓ T-052
  ✅ MapLibre + OpenFreeMap tras `MapAdapter`, marcadores numerados en orden y botón para abrir en Google Maps / Apple Maps. Lazy-load: no entra en el bundle inicial. 🧪 Unit de URLs de deep link; prueba manual en ambos teléfonos.

### 4.4 Presupuesto

- [ ] **T-058** Dominio: presupuesto · ⏱ 3 · 📎 PRES-01, PRES-02, PRES-03.1, ITIN-04 · ⛓ T-017
  ✅ Agregación por categoría, por persona y por grupo; con y sin vuelos; costo por día; comparación con el objetivo y top 3 de excesos. 🧪 Unit con escenario completo de 6 personas y 15 días.

- [ ] **T-059** Líneas de presupuesto y costo por día · ⏱ 3 · 📎 PRES-02.1, ITIN-04 · ⛓ T-058, T-043
  ✅ CRUD de montos estimados (p. ej. comida ¥X/día); costo por persona en cada día. 🧪 Reglas e integración.

- [ ] **T-060** Pantalla de presupuesto · ⏱ 4 · 📎 PRES-02.2–02.4, PRES-05.4 · ⛓ T-059
  ✅ Total por persona en JPY/COP/USD, por categoría, barra contra el objetivo, aviso de exceso, tasa manual del organizador. 🧪 Componentes; axe.

- [ ] **T-061** Ahorro mensual sugerido · ⏱ 1 · 📎 PRES-04 · ⛓ T-060
  ✅ COP por mes hasta la fecha del viaje. 🧪 Unit.

### 4.5 Colaboración y sugerencias

- [ ] **T-062** Comentarios en propuestas · ⏱ 3 · 📎 PLAN-06.1 · ⛓ T-019
  ✅ Lista y creación de comentarios con autor y hora. 🧪 Reglas: solo miembros comentan.

- [ ] **T-063** Responsable de propuesta y duplicados · ⏱ 2 · 📎 PLAN-09, PLAN-07 · ⛓ T-020
  ✅ Asignar responsable; aviso de duplicado por título normalizado o link. 🧪 Unit de normalización (acentos, mayúsculas).

- [ ] **T-064** Dominio: sugerencias · ⏱ 4 · 📎 ITIN-11.1 · ⛓ T-050, T-055, T-058
  ✅ Las 6 reglas de ITIN-11.1 como funciones puras que devuelven `{key, dataHash, mensaje, acción}`. 🧪 Unit: un caso positivo y uno negativo por regla.

- [ ] **T-065** Sugerencias en Inicio · ⏱ 3 · 📎 ITIN-11.2, ITIN-11.3 · ⛓ T-064, T-033
  ✅ Tarjetas con Aplicar/Descartar; lo descartado no reaparece mientras `dataHash` no cambie. 🧪 Integración.

- [ ] **T-066** Feed de actividad · ⏱ 3 · 📎 SOC-02 · ⛓ T-025
  ✅ Feed paginado de 30 en 30 con propuestas, aprobaciones, decisiones y días aprobados. 🧪 Componentes.

### 4.6 Travesía: Capítulo 0 (v0.2, D9)

> La XP de la preparación se deriva de los datos (design §6.1), así que todo lo que el grupo hizo desde M1 cuenta al activar estas tareas. Si M2 se aprieta (holgura 3 %), T-174 pasa al inicio de M3 (holgura 13 %).

- [ ] **T-170** Dominio: XP de la preparación y rango · ⏱ 3 · 📎 GAME-09.1, GAME-09.2, GAME-09.4, GAME-04.2 · ⛓ T-021, T-029
  ✅ `domain/planningXp.ts` con la tabla de design §6.1 (sin escrituras) y `rank(xp)` de design §6.2, compartido con el viaje. 🧪 Unit: el voto automático del autor no suma, las propuestas eliminadas no suman, los votos de días viejos (`ts ≤ contentChangedAt`) no suman, umbrales de rango. Cobertura 100 %.

- [ ] **T-171** XP y rango en Inicio · ⏱ 2 · 📎 GAME-09.3, GAME-05.1 · ⛓ T-170, T-033
  ✅ Hook `useTravesiaXp()` sobre las suscripciones que ya existen (sin listeners nuevos de colección completa, design §3.3); tarjeta con rango, barra al siguiente rango y aviso al subir; ranking de la preparación en Más. 🧪 Componentes; unit del selector de ranking.

- [ ] **T-172** Mapa del Capítulo 0 · ⏱ 4 · 📎 GAME-10 · ⛓ T-170, T-032, T-051
  ✅ `domain/milestones.ts` con los 8 hitos de design §6.5 como funciones puras; SVG original de Colombia a Japón; hitos futuros "próximamente"; evento `feed/milestone_{id}` idempotente y celebración. 🧪 Unit por hito; integración: dos clientes que cumplen el hito a la vez producen un solo evento; axe.

- [ ] **T-173** Mascota guía · ⏱ 3 · 📎 GAME-11, SKIN-04 · ⛓ T-009, T-033
  ✅ Kitsune original en SVG con 3 poses (saluda, celebra, piensa), registrada en `docs/licenses.md`; burbuja en Inicio con el aviso de mayor prioridad de "Te toca"; textos en `copy.tradicional`; ocultable desde Perfil; respeta reduced motion. 🧪 Unit del selector de aviso; componentes.

- [ ] **T-174** Logros de la preparación · ⏱ 3 · 📎 GAME-04.3, GAME-04.4 · ⛓ T-170
  ✅ `content/achievements.json` inicial con ≥ 8 logros de preparación (tipo "Preparación" de design §6.3) y schema zod; evaluador base en `domain/achievements.ts` (contador y colección); aviso con la mascota y evento en el feed. 🧪 Unit: un caso por logro.

- [ ] **T-067** E2E y 🚀 **release M2** · ⏱ 3 · ⛓ T-040…T-066, T-170…T-174
  ✅ E2E: agendar, aprobar un día con dos contextos, conflicto de mover; XP y hitos visibles con los datos reales del grupo. Release y nota al grupo con los cambios. 🧪 Checklist en ambos teléfonos.

---

## 5. M3 — Reservas + recordatorios (29-mar → 9-may-2027)

- [ ] **T-070** Reservas: modelo y reglas · ⏱ 3 · 📎 RES-01.1 · ⛓ T-040
  ✅ `reservations` con estados, críticos, responsables, costo y vínculo opcional. 🧪 Reglas.

- [ ] **T-071** Checklist de reservas · ⏱ 4 · 📎 RES-01.3–01.5 · ⛓ T-070
  ✅ Orden por fecha límite; rojo si está vencido, ámbar si vence en ≤ 7 días; filtro "Mis reservas". 🧪 Unit del clasificador de vencimiento con reloj simulado.

- [ ] **T-072** Plantilla de reservas · ⏱ 2 · 📎 RES-01.2 · ⛓ T-071
  ✅ Aplicar con un toque los ítems de RES-01.2 (incluido "Visa / requisitos de entrada — verificar"). 🧪 Integración idempotente.

- [ ] **T-073** Responsables y vínculo con el itinerario · ⏱ 3 · 📎 RES-02.1, RES-06 · ⛓ T-071, T-044
  ✅ Asignar varios responsables; vincular a actividad o día; indicador en el itinerario si falta reservar. 🧪 Componentes.

- [ ] **T-074** Reservas en el presupuesto · ⏱ 2 · 📎 PRES-02.1 · ⛓ T-058, T-070
  ✅ Los costos de reservas alimentan el presupuesto por persona o grupo. 🧪 Unit.

- [ ] **T-075** Push: registro de dispositivos · ⏱ 4 · 📎 RES-03, ADR-008, NFR-01 · ⛓ T-005
  ✅ FCM Web tras `PushAdapter`; permiso pedido con explicación (nunca al abrir); en iPhone solo si está instalada; token en `users/{uid}/devices`. 🧪 Prueba manual: notificación de prueba llega a Android e iPhone instalados.

- [ ] **T-076** Preferencias de notificación · ⏱ 2 · 📎 RES-04 · ⛓ T-075
  ✅ Interruptores por tipo; resumen diario por defecto para propuestas nuevas. 🧪 Componentes.

- [ ] **T-077** Job horario de recordatorios · ⏱ 4 · 📎 RES-02.3, RES-03.1, RES-03.2 · ⛓ T-075, T-071
  ✅ `jobs/reminders.ts`: ventanas de 14/7/1 días, vencidos cada 3 días, críticos sin responsable a 30 días; deduplicación con `sent/`. 🧪 Unit del calculador de ventanas con 20 casos; ejecución contra el emulador.

- [ ] **T-078** Correo de respaldo · ⏱ 3 · 📎 RES-03.3, ADR-008 · ⛓ T-077
  ✅ Resend (verificar plan sin tarjeta) tras `MailAdapter`; plantillas en español; se envía si no hay token válido o el ítem es crítico. 🧪 Unit de selección de canal; correo real a ti mismo.

- [ ] **T-079** Más notificaciones · ⏱ 3 · 📎 RES-02.2, PLAN-06.2, RES-04.2 · ⛓ T-077
  ✅ Asignación, comentario en mi propuesta, decisión por cerrar y resumen diario a las 20:00 Colombia. 🧪 Unit.

- [ ] **T-080** 🔴 **Spike: Cloudinary privado** · ⏱ 3 · 📎 ADR-007, R12 · ⛓ T-053
  ✅ Confirmar en la documentación oficial y con una prueba real que el plan Free admite subida firmada y entrega `authenticated` con URL que expira. Decisión registrada: Cloudinary o plan B (Firebase Storage en Blaze). 🧪 Manual: una URL vencida devuelve 401.

- [ ] **T-081** Adaptador de fotos y firma · ⏱ 4 · 📎 ADR-007, NFR-07 · ⛓ T-080
  ✅ `PhotoStorage` (upload, url), Worker `/photos/sign` (subida y entrega), compresión a ≤ 2048 px WebP en el cliente. 🧪 Unit de compresión; Worker: no miembro → 403.

- [ ] **T-082** Adjuntos de reservas · ⏱ 3 · 📎 RES-05 · ⛓ T-081, T-071
  ✅ PDF o imagen de ≤ 5 MB; marca "necesario en el viaje". 🧪 Componentes: archivo de 6 MB rechazado con mensaje.

- [ ] **T-083** Fotos en propuestas · ⏱ 2 · 📎 PLAN-01.1 · ⛓ T-081
  ✅ Foto opcional al crear o editar. 🧪 Componentes.

- [ ] **T-084** Invitado de solo lectura · ⏱ 3 · 📎 ACC-05 · ⛓ T-015
  ✅ Link de invitado separado, sin controles de edición ni montos. 🧪 Reglas: un invitado no escribe nada ni lee presupuesto.

- [ ] **T-085** E2E y 🚀 **release M3** · ⏱ 3 · ⛓ T-070…T-084
  ✅ E2E de reservas; prueba manual de notificaciones en los 6 teléfonos. 🧪 Checklist.

---

## 6. M4 — Gamificación + bitácora (10-may → 18-jul-2027)

### 6.1 Base del modo viaje

- [ ] **T-090** Contenido del juego · ⏱ 3 · 📎 GAME-02.3, GAME-04.3, SKIN-04 · ⛓ T-002, T-174
  ✅ `side-quests.json` (≥ 8 por ciudad, textos propios) y logros del viaje en `achievements.json` (≥ 20 más, los tipos de viaje de design §6.3) con schema zod. 🧪 Unit de validación de schema.

- [ ] **T-091** Dominio: XP del viaje · ⏱ 1 · 📎 GAME-04.1 · ⛓ T-170
  ✅ Tabla de XP del viaje de design §6.1, con tope de 4 imprevistos por día; reutiliza `rank()` de T-170 sobre la XP total. 🧪 Unit: tope de imprevistos y suma preparación + viaje.

- [ ] **T-092** Dominio: logros del viaje · ⏱ 2 · 📎 GAME-04.3 · ⛓ T-090, T-091, T-174
  ✅ Extiende el evaluador de T-174 con los tipos de viaje (racha, descubrimiento, grupo, secreto) a partir de completaciones y datos del día. 🧪 Unit: un caso por logro de ejemplo y racha que se rompe.

- [ ] **T-093** Completaciones, stats y side quests: modelo y reglas · ⏱ 4 · 📎 GAME-03, design §3.2, §4.1 · ⛓ T-040
  ✅ Id determinista `missionId_uid`, `markedBy`, `increment` en `stats`. 🧪 Reglas: no se crea completación de otro sin `markedBy`; id inválido rechazado.

- [ ] **T-094** Activación del modo viaje · ⏱ 3 · 📎 GAME-08, NFR-10 · ⛓ T-042
  ✅ Cambio automático en la fecha de inicio (hora de Japón) y activación manual del organizador para ensayos; barra inferior de Etapa 2. 🧪 Unit de `dates.ts` en Asia/Tokyo vs America/Bogota.

- [ ] **T-095** Mapa de mundos y niveles · ⏱ 4 · 📎 GAME-01 · ⛓ T-094
  ✅ Mapa SVG original con ciudades como mundos, días como niveles con estado, y vista previa antes del viaje. 🧪 Componentes; axe.

- [ ] **T-096** Pantalla "Hoy" · ⏱ 3 · 📎 GAME-02.1 · ⛓ T-094
  ✅ Misiones principales del día desde las actividades, en orden, con traslados. 🧪 Componentes.

- [ ] **T-097** Completar misión · ⏱ 4 · 📎 GAME-03 · ⛓ T-093, T-096, T-091
  ✅ XP, animación (respeta reduced motion), foto opcional, "lo hicimos todos" con selección, deshacer en 24 h. 🧪 Integración: completar offline dos veces = una completación.

- [ ] **T-098** Outbox de fotos · ⏱ 4 · 📎 OFF-03.2, design §5.1 · ⛓ T-081, T-097
  ✅ Blob en IndexedDB, `local:` → `cld:`, reintentos con backoff al recuperar red, al traer la app al frente y cada 60 s. 🧪 Integración con red cortada a mitad de la subida.

- [ ] **T-099** Side quests · ⏱ 3 · 📎 GAME-02.2, GAME-02.3 · ⛓ T-093, T-090
  ✅ Crear del grupo o personales por nivel, mundo o viaje; agregar curadas. 🧪 Componentes.

### 6.2 Imprevistos

- [ ] **T-100** Imprevisto rápido · ⏱ 3 · 📎 ITIN-10.1, ITIN-10.2, ITIN-10.7 · ⛓ T-096
  ✅ Botón (+) en Hoy: nombre, categoría y foto en ≤ 3 toques; se inserta según la hora; funciona offline. 🧪 E2E offline.

- [ ] **T-101** Saltar y cambiar destino · ⏱ 4 · 📎 ITIN-10.3–10.6 · ⛓ T-100, T-073
  ✅ Saltar con motivo → "Pendientes del viaje" con días sugeridos; cambiar destino conservando la hora; recálculo del resto del día; confirmación si hay reserva con costo. 🧪 Unit del recálculo; componentes.

- [ ] **T-102** Planeado vs real · ⏱ 2 · 📎 ITIN-10.9 · ⛓ T-101
  ✅ Comparación en el resumen del día usando `plannedDayId`. 🧪 Unit.

### 6.3 Progreso, social y anti-trampa

- [ ] **T-103** Inventario diario · ⏱ 3 · 📎 GAME-07 · ⛓ T-094
  ✅ Ítems por defecto, edición, reinicio por día (Tokio) y primera pantalla del día. 🧪 Unit de reinicio.

- [ ] **T-104** Logros, rango y ranking · ⏱ 3 · 📎 GAME-04.4, GAME-05 · ⛓ T-092, T-097
  ✅ Aviso de logro o rango y evento en el feed; ranking total y del día desde `stats`; opción de ocultarse. 🧪 Componentes.

- [ ] **T-105** Anti-trampa · ⏱ 4 · 📎 GAME-06 · ⛓ T-097
  ✅ Ráfaga marcada 🤔, sello de ubicación ≤ 500 m (sin guardar coordenadas), objeciones por mayoría, ventana hoy/ayer. 🧪 Unit de cada regla.

- [ ] **T-106** Job de reconciliación de XP · ⏱ 3 · 📎 design §6.4 · ⛓ T-093
  ✅ `jobs/reconcile.ts` en el job diario: recalcula XP y logros desde las completaciones y corrige `stats`. 🧪 Unit con stats manipulados.

- [ ] **T-107** Bitácora · ⏱ 4 · 📎 SOC-01 · ⛓ T-098
  ✅ Publicaciones con hasta 10 fotos y nota por día; fotos de misiones incluidas automáticamente. 🧪 Componentes; integración offline.

- [ ] **T-108** Resumen del nivel · ⏱ 2 · 📎 GAME-01.3 · ⛓ T-104
  ✅ Al cambiar el día: misiones hechas sobre el total y XP del grupo. 🧪 Unit.

- [ ] **T-109** Reacciones y presencia · ⏱ 2 · 📎 SOC-03, SOC-05 · ⛓ T-107
  ✅ Emojis en bitácora y misiones; "activo en las últimas 24 h". 🧪 Reglas: solo tu clave en `reactions`.

- [ ] **T-110** E2E de conflictos offline · ⏱ 4 · 📎 OFF-03.3, design §5.2 · ⛓ T-097, T-101
  ✅ Un test de integración por fila de la tabla §5.2 y un E2E de misión completada offline que aparece en el ranking de otro contexto al reconectar. 🧪 Los propios tests.

- [ ] **T-111** 🚀 **Release M4 + ensayo de un día** · ⏱ 3 · ⛓ T-090…T-110
  ✅ Itinerario de prueba de un día en tu ciudad; el grupo (o quienes puedan) lo juega en modo viaje con activación manual; lista de fallos priorizada. 🧪 Feedback recogido en `docs/ensayo-1.md`.

---

## 7. M5 — Skins Anime y JRPG + ruta otaku (19-jul → 29-ago-2027)

> v0.2: la skin Tradicional (T-009) y la mascota (T-173) ya existen desde M1–M2. M5 agrega las dos skins alternativas sobre esa base.

- [ ] **T-120** Infraestructura de skins · ⏱ 3 · 📎 SKIN-01.1–01.4 · ⛓ T-009
  ✅ `data-skin` con script inline anti-parpadeo, guardado en `users/{uid}` y `localStorage` (try/catch), selector en Perfil, cambio sin recargar. 🧪 E2E: cambiar de skin no recarga y conserva un formulario abierto.

- [ ] **T-121** Microcopy por skin y `SkinSlot` · ⏱ 3 · 📎 design §7.2 · ⛓ T-120
  ✅ `copy.<skin>.json` con claves tipadas (falla el typecheck si falta una); `SkinSlot`; chunks perezosos por skin. 🧪 Unit: los tres diccionarios tienen las mismas claves.

- [ ] **T-122** Skin JRPG: diseño · ⏱ 4 · 📎 SKIN-02, SKIN-04 · ⛓ T-120
  ✅ Paleta nocturna, DotGothic16 autoalojada (subset) solo en títulos, marcos SVG originales de ventana RPG; solo esquema oscuro (design §7.1). 🧪 Contraste ≥ 4,5:1.

- [ ] **T-123** Skin JRPG: HUD y diálogos · ⏱ 4 · 📎 SKIN-02 · ⛓ T-122, T-104
  ✅ HUD con barra de XP y rango, diálogos tipo juego en confirmaciones y logros, animaciones de recompensa. 🧪 Componentes; reduced motion.

- [ ] **T-124** Estilo de mapa por skin · ⏱ 2 · 📎 SKIN-01 · ⛓ T-057, T-120
  ✅ Estilos MapLibre derivados de los tokens. 🧪 Manual.

- [ ] **T-125** Skin Anime: diseño · ⏱ 3 · 📎 SKIN-03.1, SKIN-04 · ⛓ T-120, T-173
  ✅ Colores vivos, M PLUS Rounded 1c, contornos de manga, burbujas y líneas de velocidad; la mascota de T-173 con más protagonismo (poses adaptadas al estilo). 🧪 Contraste; revisión IP con el checklist de `docs/licenses.md`.

- [ ] **T-126** Skin Anime: componentes y microcopy · ⏱ 3 · 📎 SKIN-03.1 · ⛓ T-125, T-121
  ✅ Variantes de tarjetas, diálogos y logros. 🧪 Componentes.

- [ ] **T-127** Ruta otaku · ⏱ 4 · 📎 SKIN-03.2–03.4 · ⛓ T-125, T-099
  ✅ `otaku-route.json` (Akihabara, Nakano Broadway, Ikebukuro/Otome Road, tiendas de figuras, cafés temáticos, peregrinación con nombres de lugares reales y obras solo en texto); desbloqueo al activar la skin; "Agregar a la wishlist". 🧪 Unit de schema; integración del desbloqueo.

- [ ] **T-128** Nombres de rango por skin · ⏱ 1 · 📎 design §6.2 · ⛓ T-121
  ✅ 17+ nombres originales por skin. 🧪 Unit: hay nombre para cada rango alcanzable.

- [ ] **T-129** Accesibilidad de las 3 skins · ⏱ 3 · 📎 SKIN-05, NFR-08 · ⛓ T-122, T-125
  ✅ Contraste 3 skins × 2 esquemas (7:1 en tokens `--trip-*`), reduced motion y axe en las pantallas principales de cada skin. 🧪 Tests en CI.

- [ ] **T-130** Revisión de licencias · ⏱ 1 · 📎 SKIN-04.3 · ⛓ T-129
  ✅ `docs/licenses.md` completo (fuentes OFL, iconos, sonidos); ningún asset sin registrar. 🧪 Script que compara `public/` contra el registro.

- [ ] **T-131** 🚀 **Release M5** · ⏱ 2 · ⛓ T-120…T-130
  ✅ Los 6 eligen skin; encuesta rápida de qué ajustar. 🧪 Checklist.

**🧊 1-sep-2027: congelamiento de funciones.** Desde aquí solo M6, correcciones y lo que el grupo pida del ensayo.

---

## 8. M6 — Offline + pulido antes del viaje (1-sep → 24-oct-2027)

### 8.1 Japonés útil

- [ ] **T-140** Banco de frases · ⏱ 4 · 📎 OFF-05.1 · ⛓ T-002
  ✅ `phrases.json` con unas 80 frases en español → japonés + romaji, en 6 situaciones (restaurante, transporte, compras, emergencias, hotel, dieta). **Revisadas** contra una fuente confiable o por un hablante nativo, con la fuente anotada. 🧪 Unit de schema; revisión humana registrada.

- [ ] **T-141** Pantalla de frases · ⏱ 3 · 📎 OFF-05.3, OFF-05.4 · ⛓ T-140
  ✅ Búsqueda, frases del grupo y audio con `speechSynthesis` ja-JP si existe. 🧪 Componentes; prueba manual del audio en iPhone.

- [ ] **T-142** Modo taxista · ⏱ 2 · 📎 OFF-05.2, NFR-08 · ⛓ T-052
  ✅ Pantalla completa con la dirección en japonés en letra grande, contraste ≥ 7:1 y frase de cortesía; se abre desde cualquier actividad. 🧪 Contraste; e2e offline.

### 8.2 Mapas y preparación offline

- [ ] **T-143** 🔴 **Spike: extractos PMTiles** · ⏱ 4 · 📎 ADR-006, NFR-12, R8 · ⛓ T-057
  ✅ Extractos por zona del itinerario final con `pmtiles extract`, tamaños medidos, publicados en GitHub Pages; verificar Range y CORS desde la PWA. Decisión sobre `maxzoom`. 🧪 Manual: un mapa carga desde el extracto.

- [ ] **T-144** Mapas offline · ⏱ 4 · 📎 OFF-02.1, OFF-02.2 · ⛓ T-143
  ✅ Descarga completa a Cache Storage y protocolo `pmtiles` leyendo del archivo local; estilo por skin; fallback de OFF-02.3 (Organic Maps + dirección en japonés). 🧪 E2E con `setOffline(true)`: el mapa del día carga.

- [ ] **T-145** "Preparar para el viaje" · ⏱ 4 · 📎 OFF-04.1, ADR-004 · ⛓ T-144, T-082
  ✅ Precalienta las consultas del viaje, descarga adjuntos marcados y mapas, llama a `storage.persist()`, muestra el espacio usado y un checklist ✔. 🧪 E2E: tras preparar y cortar la red, todas las pantallas de OFF-01.2 cargan.

- [ ] **T-146** Detección de almacenamiento liberado · ⏱ 2 · 📎 OFF-04.2, R4 · ⛓ T-145
  ✅ Marca guardada en IndexedDB y servidor; si falta al abrir con red, aviso "Vuelve a preparar". 🧪 Unit.

- [ ] **T-147** Indicador de pendientes · ⏱ 2 · 📎 OFF-01.4 · ⛓ T-007
  ✅ Barra "Sin conexión — N cambios pendientes" persistente. 🧪 Integración.

- [ ] **T-148** Auditoría offline completa · ⏱ 4 · 📎 OFF-01.3 · ⛓ T-145, T-147
  ✅ Matriz de acción × offline (completar, notas, fotos, inventario, side quests, propuestas, votos, imprevistos) con un E2E por fila. 🧪 Los propios tests.

### 8.3 Extras y endurecimiento

- [ ] **T-149** Compartir links hacia la app · ⏱ 3 · 📎 PLAN-02 · ⛓ T-054
  ✅ `share_target` en el manifest (Android); en iOS, guía para copiar y pegar. 🧪 Manual en Android.

- [ ] **T-150** Gasto real · ⏱ 3 · 📎 PRES-06 · ⛓ T-060
  ✅ Registro de gastos durante el viaje y comparación con lo estimado. 🧪 Unit.

- [ ] **T-151** Monitoreo de cuota · ⏱ 2 · 📎 R1, design §3.3 · ⛓ T-018
  ✅ El job diario estima lecturas y escrituras (contadores del cliente agregados) y alerta por correo al 60 %. 🧪 Unit del umbral.

- [ ] **T-152** Decisión: contingencia Blaze · ⏱ 1 · 📎 R1 · ⛓ T-151
  ✅ Tú decides si registras la tarjeta con alerta de USD 5 la semana anterior al viaje; queda escrito en `design.md`. 🧪 N/A.

- [ ] **T-153** Rendimiento · ⏱ 3 · 📎 NFR-03 · ⛓ T-035
  ✅ Rutas perezosas, imágenes con tamaños, presupuesto de bundle respetado con las 3 skins. 🧪 Lighthouse CI.

- [ ] **T-154** Prueba de campo offline · ⏱ 3 · 📎 OFF-01..05 · ⛓ T-148
  ✅ Un día completo en modo avión con 2 iPhone y 2 Android; registro de fallos. 🧪 `docs/ensayo-2.md`.

- [ ] **T-155** Pulido según feedback · ⏱ 8 · ⛓ T-111, T-131, T-154
  ✅ Bolsa de horas para los fallos priorizados de los ensayos. 🧪 Según cada arreglo.

- [ ] **T-156** Ensayo general del grupo · ⏱ 2 · ⛓ T-155
  ✅ Reunión de los 6: itinerario final cargado, "Preparar para el viaje" en todos los teléfonos, push y Modo taxista probados. 🧪 Checklist por persona.

- [ ] **T-157** 🚀 **Release v1.0** · ⏱ 1 · ⛓ T-156
  ✅ Etiqueta `v1.0`; desde el 25-oct solo correcciones; backup manual antes de viajar. 🧪 Checklist final.

---

## 9. Trazabilidad de requisitos → tareas

| Requisito | Tareas |
|---|---|
| ACC-01..05 | T-011–T-016, T-068 (ACC-04), T-084 (ACC-05) |
| PLAN-01..09 | T-019–T-026, T-029–T-032, T-054, T-062, T-063, T-083, T-149 |
| ITIN-01..11 | T-040–T-057, T-064, T-065, T-100–T-102, T-026, T-049 |
| PRES-01..06 | T-017, T-018, T-058–T-061, T-074, T-150 |
| RES-01..06 | T-033, T-070–T-079, T-082 |
| GAME-01..08 | T-090–T-099, T-103–T-106, T-108 |
| GAME-09..11 | T-170–T-174 |
| SKIN-01..06 | T-009, T-120–T-130, T-173 |
| OFF-01..05 | T-005, T-007, T-098, T-140–T-148 |
| SOC-01..05 | T-066, T-107, T-109 |
| NFR | T-003–T-005, T-027, T-035, T-036, T-151, T-153 |

> **Nota:** REQ-ACC-04 (expulsar, promover, salida del único organizador, Should) no tiene tarea propia en M1 para no inflar el MVP. Se agrega como **T-068** (3 h) al inicio de M2, cuando el grupo ya esté dentro y sea útil.

- [ ] **T-068** Gestión de miembros · ⏱ 3 · 📎 ACC-04 · ⛓ T-015
  ✅ Expulsar (contenido atribuido a "Ex miembro"), promover a organizador y bloquear la salida del único organizador. 🧪 Reglas: un miembro no puede expulsar; el expulsado pierde lectura.
