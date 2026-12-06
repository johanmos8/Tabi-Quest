# Tabi Quest — design.md

> Spec 2 de 3 (requirements → **design** → tasks). Estado: **BORRADOR, pendiente de aprobación**.
> Versión 0.2 · 2026-11-19 · Basado en `requirements.md` v0.3. Cambios de v0.2: travesía con juego desde el día 1 (§6.0, §6.5, §6.6), XP de la preparación derivada (§6.1), skins Tradicional/Anime/JRPG (§7), prototipo de referencia (§7.4).

---

## 0. Resumen en una página

| Pieza | Decisión | ADR |
|-------|----------|-----|
| Frontend | **PWA**: React + TypeScript + Vite, `vite-plugin-pwa` (Workbox) | 001 |
| Datos, tiempo real y offline | **Cloud Firestore** (plan Spark) con caché persistente en IndexedDB | 002, 004 |
| Autenticación | **Firebase Auth**: Google + enlace por correo | 003 |
| Hosting | **Firebase Hosting** (Spark) con dominio `*.web.app` | 005 |
| Tareas programadas y "backend" | **GitHub Actions** (cron) + Firebase Admin SDK; **Cloudflare Worker** (free) para lo que necesita servidor en línea | 009 |
| Mapas | **MapLibre GL JS** + OpenFreeMap en línea; extractos **PMTiles** por ciudad para offline | 006 |
| Fotos y adjuntos | **Cloudinary** (free, sin tarjeta) con subidas firmadas por el Worker. Plan B: Firebase Storage en Blaze | 007 |
| Notificaciones | **FCM Web Push**, con correo de respaldo (Resend) | 008 |
| Tasas de cambio | **open.er-api.com**, actualizado a diario por GitHub Actions en un documento de Firestore | 010 |
| Estilos y skins | **Tailwind CSS** + design tokens en variables CSS, con `data-skin` en `<html>`. Skin base **Tradicional** desde M1; Anime y JRPG en M5 | 011 |
| Experiencia | **Una sola travesía**: la preparación es el Capítulo 0 (XP derivada, mapa de hitos, mascota guía) y el viaje son los capítulos por ciudad | §6 |

**Costo:** USD 0, sin tarjeta de crédito en ningún proveedor (NFR-06). **Escalar** es pasar el proyecto de Firebase a Blaze (activa Functions y Storage). La lógica no cambia porque cada proveedor está detrás de un adaptador (NFR-06b).

**Para un dev Android, la equivalencia mental:**

| Android (lo que conoces) | Aquí |
|---|---|
| ViewModel + StateFlow | *Custom hook* (`useProposals()`) que expone estado derivado de un repositorio |
| Repository + Flow | `ProposalRepository.subscribe(): Unsubscribe` (callback de flujo) |
| Room (caché local) | Caché persistente de Firestore (IndexedDB), automática |
| WorkManager | Outbox de fotos en IndexedDB + jobs de GitHub Actions |
| Módulo de dominio puro (Kotlin) | `src/domain/*`: TypeScript puro, sin React ni Firebase, 100 % testeable |
| MaterialTheme + tokens | Variables CSS por skin + Tailwind |
| Hilt | Inyección manual con un `AppContainer` en un React Context |

---

## 1. Arquitectura general

```mermaid
flowchart LR
  subgraph Phone["📱 Teléfono (Android / iPhone) — PWA instalada"]
    UI["UI React<br/>(pantallas, skins)"]
    Hooks["Hooks = ViewModels"]
    Domain["Dominio puro TS<br/>votación · presupuesto · XP<br/>sugerencias · orden itinerario"]
    Repo["Repositorios (interfaces)"]
    subgraph Adapters["Adaptadores"]
      FSA["Firestore adapter"]
      PHA["Photo adapter"]
      MAPA["Map adapter"]
      PUSHA["Push adapter"]
    end
    Cache[("IndexedDB<br/>caché Firestore")]
    Outbox[("IndexedDB<br/>outbox de fotos")]
    SW["Service Worker<br/>(Workbox: app shell,<br/>fuentes, PMTiles, adjuntos)"]
    UI --> Hooks --> Domain
    Hooks --> Repo --> Adapters
    FSA <--> Cache
    PHA <--> Outbox
  end

  subgraph Firebase["Firebase (plan Spark, USD 0)"]
    Auth["Auth<br/>Google + enlace por correo"]
    FS[("Cloud Firestore")]
    Rules["Security Rules"]
    Hosting["Hosting<br/>(PWA estática)"]
    FCM["Cloud Messaging"]
  end

  subgraph Edge["Cloudflare Workers (free)"]
    W["/photos/sign · /preview<br/>/maps/resolve"]
  end

  subgraph GH["GitHub (free)"]
    GHA["Actions cron<br/>recordatorios · tasas ·<br/>resumen diario · reconciliar XP · backup"]
    Pages["Pages: extractos PMTiles"]
  end

  CLD[("Cloudinary<br/>fotos y adjuntos")]
  OFM["OpenFreeMap<br/>tiles en línea"]
  ER["open.er-api.com"]
  RS["Resend (correo)"]

  FSA <-->|tiempo real| FS
  FS --- Rules
  Phone -->|login| Auth
  Phone -->|descarga| Hosting
  PHA -->|firma| W -->|verifica token y membresía| FS
  PHA -->|sube / descarga firmada| CLD
  MAPA --> OFM
  MAPA --> Pages
  PUSHA -->|token| FCM
  GHA -->|Admin SDK| FS
  GHA --> FCM
  GHA --> RS
  GHA --> ER
```

**Principios**

1. **El cliente manda.** No hay servidor propio. La integridad la imponen las Security Rules; los cálculos derivados (estado de una propuesta, aprobación de un día, ranking) son funciones puras del dominio que corre en cada teléfono.
2. **Estado derivado, no almacenado, cuando hay concurrencia.** Por ejemplo, una propuesta no guarda `status = Aprobada`: guarda los votos, y el estado se calcula. Así dos votos offline nunca chocan (§5).
3. **Offline por defecto.** Toda escritura se hace con IDs generados en el cliente y sin transacciones en los flujos de usuario. Las transacciones no funcionan sin conexión.
4. **Proveedores intercambiables.** Ningún archivo fuera de `src/adapters/*` importa SDKs de Firebase, Cloudinary o MapLibre. Lo verifica una regla de ESLint (`no-restricted-imports`).

---

## 2. Decisiones de arquitectura (ADR)

Formato: contexto → opciones → decisión → consecuencias. Estado de todas: **Propuesta**.

### ADR-001 · Frontend

**Contexto.** Debe correr en Android e iPhone sin tienda (NFR-01), funcionar offline (OFF-01), ser accesible (NFR-08) y pesar poco (NFR-03). Lo construye una persona en su tiempo libre, apoyándose en IA.

| Opción | A favor | En contra |
|---|---|---|
| **React + TS + Vite (PWA)** | El ecosistema más grande; las herramientas de IA lo generan mejor que nada; dnd-kit, MapLibre y Radix son maduros; DOM real, así que es accesible | No es tu stack del día a día |
| SvelteKit (PWA) | Bundles más pequeños, menos código | Ecosistema y soporte de IA menores |
| Compose Multiplatform (Wasm) | Reutiliza tu Kotlin/Compose | Web todavía inmadura: dibuja en canvas (accesibilidad y selección de texto pobres), bundle grande, PWA/offline a mano, Safari iOS menos probado |
| Flutter Web | Una base para todo | También dibuja en canvas: bundle de varios MB y accesibilidad pobre; no cumple NFR-03 ni NFR-08 |
| Expo / React Native Web | Camino a apps nativas | La capa web añade complejidad sin beneficio si no vamos a tiendas |

**Decisión.** React 19 + TypeScript (strict) + Vite + `vite-plugin-pwa` (estrategia `injectManifest`), React Router y Zustand para estado de UI.
**Consecuencias.** Curva de aprendizaje de web moderada, que compensa la paridad Android/iOS. Si en el futuro quieren apps nativas, el dominio TS puro se reutiliza o se porta a Kotlin.

### ADR-002 · Datos, sincronización y tiempo real

**Contexto.** Tiempo real ≤ 3 s (NFR-04), offline con sincronización (OFF-03), privacidad por grupo (NFR-07), USD 0 sin tarjeta (NFR-06), 6 usuarios.

| Opción | Offline | Tiempo real | Costo / límites (2026) | Otros |
|---|---|---|---|---|
| **Cloud Firestore (Spark)** | **Integrado**: caché persistente, escrituras en cola que sobreviven reinicios | Integrado | 1 GiB, 50k lecturas/día, 20k escrituras/día. **Si se excede, el producto se apaga el resto del mes** | Sin Functions ni Storage en Spark |
| Supabase (free) | Hay que construirlo (o PowerSync/RxDB) | Sí (Postgres changes) | 500 MB DB, 1 GB archivos, 5 GB egress. **Se pausa tras 7 días sin actividad** | Postgres + RLS, Edge Functions y cron incluidos |
| PocketBase | A mano | Sí | Requiere servidor propio 24/7 | Open source |
| InstantDB / Convex | Parcial / no | Sí | Free tiers jóvenes, más riesgo de cambios | — |

**Decisión.** **Firestore.** El offline integrado y probado es el requisito más difícil (OFF-01 a 03) y el que más horas ahorra a un dev solo. Lo que Spark no trae lo cubren GitHub Actions y un Worker (ADR-009).
**Consecuencias.**
- Hay que diseñar para el presupuesto de lecturas (§3.3): pocos documentos grandes y suscripciones acotadas por pantalla.
- Modelo NoSQL con agregados (votos dentro del documento de la propuesta).
- Escalar = activar Blaze. Supabase queda como alternativa documentada si Firebase cambia sus condiciones; el adaptador lo permite.

### ADR-003 · Autenticación

**Contexto.** Login sin contraseña (ACC-03), iPhone incluido (D6), USD 0 (Apple Sign-In descartado).

**Decisión.** Firebase Auth con:
1. **Google** con `signInWithRedirect`. Se configura `authDomain` igual al dominio de Hosting para evitar problemas de almacenamiento de terceros en Safari.
2. **Enlace por correo** (email link), para iCloud u otros correos.

**Riesgo conocido en iOS.** Una PWA instalada en iPhone tiene almacenamiento separado de Safari, y los enlaces del correo se abren en Safari, no en la app. Mitigación:
- La pantalla de login de la PWA muestra **"Pega aquí el enlace que te llegó"**, y la app valida el enlace pegado con `isSignInWithEmailLink(url)`.
- Google por redirección funciona dentro de la PWA instalada; es el camino recomendado en iPhone.
- **Spike obligatorio en M1** (tarea en `tasks.md`): probar ambos flujos en un iPhone real del grupo antes de construir más.

**Consecuencias.** La sesión dura indefinidamente con refresh tokens (ACC-03.2). Si el spike falla en iOS, el plan B es OTP por correo con Supabase Auth como proveedor externo. Cuesta cerca de 1 día de trabajo; queda documentado.

**Implementado (T-012).** La UI solo ve `AuthRepository` (`src/data/auth.ts`); el adaptador es `src/adapters/firebase/auth.ts`. Si el spike obliga al plan B, cambian esa implementación y `features/auth/LoginPage.tsx`, nada más.
- El correo al que se envió el enlace se guarda en `localStorage` (`jq.emailForSignIn`). Si el enlace se abre en un navegador que no lo tiene (Safari en vez de la PWA), la pantalla pide confirmar el correo.
- Lo pegado se limpia con `extractLink` (`src/domain/auth.ts`, acepta texto alrededor y puntuación final) y lo valida `isSignInWithEmailLink`.
- **Cerrar sesión solo con conexión:** `clearIndexedDbPersistence` borra también las escrituras sin subir, así que sin red el botón se desactiva y lo explica. Con otra pestaña abierta la caché no se puede borrar: la sesión igual se cierra y se borra en el siguiente cierre.
- Errores de Auth → `DataError` (`auth/too-many-requests` → `resource-exhausted`, enlace vencido o usado → `invalid-argument`); la UI arma el mensaje según qué se intentaba (`features/auth/loginErrors.ts`).
- En local, Google por redirección no se puede probar con el emulador: su iframe queda en otro origen (`127.0.0.1:9099`) y el navegador bloquea su almacenamiento, el mismo problema que en producción evita `authDomain` = Hosting. El enlace por correo sí está cubierto de punta a punta (`tests/e2e/login.spec.ts`).

### ADR-004 · Estrategia offline (tecnología)

**Decisión.** Tres capas:

| Capa | Qué guarda | Tecnología |
|---|---|---|
| App shell y estáticos | HTML/JS/CSS, fuentes, iconos, frases, side quests curadas, itinerario de ejemplo | Workbox precache (se actualiza con cada versión) |
| Datos del grupo | Todas las colecciones del grupo | Firestore `persistentLocalCache` + `persistentMultipleTabManager` |
| Binarios | Fotos pendientes de subir; adjuntos marcados "necesario en el viaje"; extractos de mapa | IndexedDB (outbox, vía `idb`) + Cache Storage (adjuntos y PMTiles) |

Además, la app pide `navigator.storage.persist()` y muestra el uso con `storage.estimate()` (OFF-04). El detalle de sincronización y conflictos está en §5.

### ADR-005 · Hosting

| Opción | Pro | Contra |
|---|---|---|
| **Firebase Hosting (Spark)** | Mismo dominio que `authDomain` (clave para ADR-003); canales de vista previa por PR; CDN | 360 MB/día de transferencia en Spark: no sirve para mapas |
| Cloudflare Pages | Ancho de banda generoso | Otro dominio, lo que complica el auth en iOS |
| GitHub Pages | Gratis, admite Range y CORS | Sin vistas previas por PR |

**Decisión.** Firebase Hosting para la app; **GitHub Pages solo para los extractos PMTiles** (ADR-006).

### ADR-006 · Mapas

**Contexto.** Mapa por día (ITIN-05), mapas offline (OFF-02), sin API key de pago. Google Maps JS exige cuenta de facturación (tarjeta), así que queda descartado.

**Decisión.**
- **En línea:** MapLibre GL JS + tiles vectoriales de **OpenFreeMap** (gratis, sin key) con un estilo propio por skin.
- **Offline:** un extracto **PMTiles** por zona del itinerario (Tokio centro, Hakone, Kioto, Nara, Osaka, Hiroshima/Miyajima), generado con `pmtiles extract` desde el build de Protomaps, con `maxzoom` 15. Se publica en un repo de GitHub Pages (archivos < 100 MB) y se descarga completo a Cache Storage en "Preparar para el viaje". El estilo offline usa los mismos tokens.
- **Navegación:** un botón abre Google Maps o Apple Maps con las coordenadas (deep link). Las rutas de transporte reales no son de la app (fuera de alcance §8.4).
- **Tiempo de traslado** (ITIN-03) cuando no se ingresa manualmente, con una heurística sin API: distancia en línea recta × 1,3. Si son < 1,5 km, se calcula a pie a 4,5 km/h; si no, en transporte a 25 km/h + 10 min de espera. Se marca como "estimado". Implementado en `src/domain/travel.ts` (T-055): minutos redondeados hacia arriba (mínimo 1); costo 0 a pie y **desconocido** en transporte estimado (la UI invita a ingresarlo, ITIN-03.2), así el costo por día nunca inventa tarifas.
- **Geocodificación:** se extraen coordenadas de links de Google Maps. Los links cortos (`maps.app.goo.gl`) los resuelve el Worker (`/maps/resolve`). Búsqueda por nombre con Nominatim, a 1 petición/s como pide su política.

[SUPUESTO — validar en spike M6] Tamaño de los extractos: entre 20 y 80 MB por zona (NFR-12: ≤ 300 MB en total). Si se pasa, se reduce `maxzoom` a 14 fuera de los centros.
**Fallback** (OFF-02.3): dirección en japonés + coordenadas + recomendación de descargar Organic Maps (OSM, offline) antes del viaje.

### ADR-007 · Fotos y adjuntos

**Contexto.** Desde el **3-feb-2026**, Cloud Storage for Firebase exige el plan Blaze (cuenta de facturación) incluso para el bucket por defecto. Necesidad: unos 2.000 fotos comprimidas (~300 KB cada una, ~600 MB) y PDFs de reservas, todo privado para el grupo (NFR-07). No se necesita antes de M3/M4.

| Opción | Tarjeta | Privacidad | Comentario |
|---|---|---|---|
| **Cloudinary Free** | No | Subida firmada + entrega `authenticated` con URL firmada que expira, generada por el Worker | Miniaturas y conversión a WebP gratis; límite por créditos de 30 días |
| Firebase Storage en Blaze | **Sí** | Security Rules nativas (lo más simple) | USD 0 dentro de la cuota gratuita, pero Google no permite poner tope duro de gasto |
| Supabase Storage | No | RLS, pero con otro sistema de auth | 1 GB y pausa por inactividad |
| Cloudflare R2 | Sí | — | — |

**Decisión.** **Cloudinary** detrás de `PhotoStorage` (interfaz `upload(blob, meta) → ref`, `url(ref, size) → string firmada`). El Worker verifica el ID token de Firebase (JWKS de Google) y la membresía (lectura de `groups/{gid}/members/{uid}` vía REST de Firestore con el token del usuario) antes de firmar.
**Plan B documentado.** Si Johan acepta registrar una tarjeta: Firebase Storage en Blaze con alerta de presupuesto de USD 1. Solo cambia el adaptador.
[SUPUESTO — spike en M3] Confirmar en la documentación oficial de Cloudinary que el plan Free admite entrega `authenticated` con URLs firmadas, y su equivalencia de créditos.

### ADR-008 · Notificaciones

**Decisión.**
- **Push:** FCM Web. En Android (Chrome) funciona siempre; en iPhone, solo con la PWA en la pantalla de inicio (NFR-01). Cada dispositivo guarda su token en `users/{uid}/devices/{deviceId}`.
- **Envío:** job horario en GitHub Actions con el Admin SDK (ADR-009).
- **Respaldo por correo:** Resend (plan gratis, sin tarjeta [SUPUESTO — verificar al configurar]) para usuarios sin token válido o en recordatorios críticos (RES-03.3). Alternativa: SMTP de Gmail con contraseña de aplicación.
- **Deduplicación:** antes de enviar se escribe `groups/{gid}/sent/{reminderKey}` (ej. `res_abc_7d`); si ya existe, no se envía.

### ADR-009 · Lógica de servidor sin servidor

**Contexto.** En Spark no hay Cloud Functions. Se necesita:
- en segundo plano: recordatorios, tasas, resumen diario, reconciliación de XP y backup;
- en línea: firmar fotos, vista previa de links y resolver links cortos de Maps.

**Decisión.**
- **GitHub Actions (cron)** en el repo privado, con el Admin SDK y la cuenta de servicio como *secret*:
  - `jobs-hourly`: recordatorios de reservas y decisiones por cerrar.
  - `jobs-daily` (02:00 Colombia): tasas de cambio, resumen diario de propuestas nuevas y reconciliación de XP.
  - `backup-weekly`: exporta el grupo a JSON como artefacto (NFR-11).

  Consumo estimado: unos 24 × 30 × 1 min ≈ 720 min/mes, dentro de los 2.000 min/mes gratis de repos privados. Los crons de GitHub pueden retrasarse varios minutos, lo cual es aceptable para recordatorios con días de antelación.
- **Cloudflare Worker** (free: 100k peticiones/día, sin tarjeta) con tres endpoints, todos con token de Firebase obligatorio.

**Escalado.** Con Blaze, estos jobs se mueven a Cloud Functions programadas sin tocar el cliente.

### ADR-010 · Tasas de cambio

**Decisión.** `open.er-api.com/v6/latest/JPY` (gratis, sin key, actualización diaria, incluye COP y USD). El job diario lo escribe en `meta/rates` (`{ jpyToCop, jpyToUsd, fetchedAt, source }`). Los clientes leen un solo documento, que queda en caché offline (PRES-05.3). La tasa manual del organizador vive en `groups/{gid}.trip.planningRate` y tiene prioridad (PRES-05.4).
Todos los montos se guardan como **enteros en JPY**; COP y USD solo se calculan para mostrar.

### ADR-011 · Estilos, componentes y skins

**Decisión.** Tailwind CSS v4 que lee variables CSS, primitivas accesibles de **Radix UI** (diálogos, menús, tabs) y **dnd-kit** para arrastrar (soporta táctil y teclado, ITIN-02.3). El detalle de los skins está en §7. La skin base es **Tradicional** desde M1 (D10); Anime y JRPG se agregan en M5 sin tocar componentes, solo tokens, `SkinSlot` y microcopy.

---

## 3. Modelo de datos

### 3.1 Diagrama ER

```mermaid
erDiagram
  USER ||--o{ MEMBER : "es"
  GROUP ||--o{ MEMBER : "tiene"
  GROUP ||--|| INVITE_CODE : "usa"
  GROUP ||--o{ PROPOSAL : "contiene"
  PROPOSAL ||--o{ COMMENT : "tiene"
  GROUP ||--o{ DECISION : "contiene"
  GROUP ||--o{ DAY : "tiene"
  DAY ||--o{ ACTIVITY : "agenda"
  PROPOSAL |o--o{ ACTIVITY : "se agenda como"
  GROUP ||--o{ RESERVATION : "contiene"
  RESERVATION |o--o| ACTIVITY : "vincula"
  GROUP ||--o{ BUDGET_LINE : "contiene"
  GROUP ||--o{ SIDE_QUEST : "contiene"
  GROUP ||--o{ COMPLETION : "registra"
  ACTIVITY ||--o{ COMPLETION : "misión principal"
  SIDE_QUEST ||--o{ COMPLETION : "side quest"
  USER ||--o{ COMPLETION : "completa"
  GROUP ||--o{ PLAYER_STATS : "tiene"
  GROUP ||--o{ LOG_ENTRY : "bitácora"
  GROUP ||--o{ FEED_EVENT : "feed"
  GROUP ||--o{ CHANGE_LOG : "historial"
  USER ||--o{ DEVICE : "registra"

  GROUP {
    string id PK
    string name
    string inviteCode
    int memberCount
    map settings
    map trip
  }
  MEMBER {
    string uid PK
    string role
    string nickname
    string avatarId
    timestamp joinedAt
    string status
  }
  PROPOSAL {
    string id PK
    string title
    string category
    string cityId
    int costJpy
    map votes
    string manualStatus
    string source
    map location
    timestamp deletedAt
  }
  DECISION {
    string id PK
    string question
    array options
    bool multi
    timestamp closesAt
    map votes
    string kind
    string resultOptionId
  }
  DAY {
    string id PK
    int index
    string cityId
    map dayVotes
    timestamp contentChangedAt
  }
  ACTIVITY {
    string id PK
    string dayId
    string orderKey
    string kind
    string proposalId
    string slot
    int durationMin
    map travelToNext
    string tripState
  }
  RESERVATION {
    string id PK
    string title
    string type
    array assigneeIds
    timestamp dueAt
    string status
    bool critical
    int costJpy
    string costUnit
  }
  BUDGET_LINE {
    string id PK
    string category
    int amountJpy
    string unit
  }
  SIDE_QUEST {
    string id PK
    string scope
    string dayId
    string cityId
    string title
    int xp
    string personalFor
    string source
  }
  COMPLETION {
    string id PK "missionId_uid"
    string missionType
    string uid
    string dayId
    timestamp at
    string photoRef
    bool verified
    map objections
    bool undone
    int xp
  }
  PLAYER_STATS {
    string uid PK
    int xp
    map achievements
    bool hidden
  }
  LOG_ENTRY {
    string id PK
    string dayId
    string authorId
    string text
    array photoRefs
    map reactions
  }
```

### 3.2 Colecciones de Firestore

```
users/{uid}                       nickname, avatarId, skin: tradicional|anime|jrpg, hideGuide?,
                                  notifPrefs, activeGroupId
users/{uid}/devices/{deviceId}    fcmToken, platform, updatedAt
users/{uid}/private/inventory     items[], checks{ 'YYYY-MM-DD': {itemId: true} }
users/{uid}/private/dismissed     suggestionKeys{ key: dataHash }

inviteCodes/{code}                groupId                       (solo get, nunca list)
meta/rates                        jpyToCop, jpyToUsd, fetchedAt

groups/{gid}                      name, inviteCode, memberCount, ownerIds[],
                                  settings{ majority, guestsEnabled },
                                  trip{ startDate?, durationDays, cityIds[], planningRate? }
groups/{gid}/members/{uid}        role: owner|member|guest, nickname, avatarId, joinedAt, status
groups/{gid}/proposals/{pid}      ... votes{ uid: -1|0|1 }, manualStatus?, manualBy?, manualAt?, settledStatus?,
                                  source: user|seed, suggestedDay? (solo seed; ids fijos seed-dNN-…)
groups/{gid}/proposals/{pid}/comments/{cid}
groups/{gid}/decisions/{did}      ... votes{ uid: [optionId] }, closesAt, closedAt?, resultOptionId?
groups/{gid}/days/{dayId}         index, cityId, dayVotes{ uid: timestamp }, contentChangedAt
groups/{gid}/activities/{aid}     dayId|null, orderKey, kind: planned|custom|unplanned,
                                  proposalId?, title?, slot, startTime?, durationMin,
                                  travelToNext{ min, costJpy, estimated }, tripState: todo|done|skipped,
                                  skipReason?, plannedDayId?   ← para comparar planeado vs real (ITIN-10.9)
groups/{gid}/reservations/{rid}
groups/{gid}/budgetLines/{id}
groups/{gid}/sideQuests/{qid}
groups/{gid}/completions/{missionId_uid}
groups/{gid}/stats/{uid}          xp (solo del viaje), achievements{ id: unlockedAt }, hidden
                                  (la XP de la preparación no se guarda: se deriva, §6.1)
groups/{gid}/log/{eid}
groups/{gid}/feed/{eventId}       type, refId, actorId|null, at, data{…}; ids deterministas 'approved_{pid}',
                                  'discarded_{pid}', 'closed_{did}'; overrides: 'manual_{pid}_{nonce}'
groups/{gid}/history/{hid}        itinerario: actor, activityId, from, to, at
groups/{gid}/phrases/{id}         frases propias (las base vienen empaquetadas)
groups/{gid}/sent/{reminderKey}   dedupe de notificaciones (solo Admin)
```

**Decisiones de modelado**

| Decisión | Por qué |
|---|---|
| Votos como **mapa dentro de la propuesta** (`votes.{uid}`) | Una lectura por propuesta en vez de 6; cada usuario actualiza solo su campo (`update({['votes.'+uid]: 1})`), sin conflicto entre usuarios. |
| **Estado de la propuesta derivado** (`deriveProposalStatus({ votes, memberIds, majorityThreshold, manualStatus, settledStatus })`, `src/domain/proposals.ts`) | Sin escrituras concurrentes sobre `status`; offline-safe. Recibe los **ids** de los miembros actuales, no solo cuántos son: así los votos de quien salió del grupo no cuentan y "Sin consenso" (PLAN-04.4) sabe si votaron todos. Prioridad: `manualStatus` (solo lo escribe el organizador; `open` fuerza reabrir) → `settledStatus` → votos. |
| **`settledStatus` en la propuesta** (v0.2, T-021) | PLAN-04.6 pide que un cambio en el número de miembros no revierta lo ya aprobado o descartado, y eso no se logra con un estado 100 % derivado (con 8 miembros la mayoría sube a 5). El primer cliente que deriva Aprobada o Descartada escribe `settledStatus` en la misma escritura que `feed/approved_{pid}` (T-025). Es idempotente: si dos clientes lo escriben a la vez, escriben lo mismo. |
| **Aprobación del día derivada**: `dayVotes{uid: ts}` cuenta solo si `ts > contentChangedAt` | Al editar un día aprobado basta actualizar `contentChangedAt`, y los votos viejos dejan de contar solos (ITIN-09.4). |
| Actividades en colección **plana** con `dayId` + `orderKey` (fractional indexing) | Mover una actividad = actualizar un documento. Dos personas moviendo actividades distintas nunca chocan. |
| `completions/{missionId_uid}` con id determinista | Completar dos veces offline es idempotente; deshacer pone `undone: true` (nunca se borra). |
| `stats/{uid}.xp` con `FieldValue.increment` | Los incrementos son conmutativos y se combinan bien offline. El job diario recalcula desde `completions` y corrige desvíos. |
| **Borrado lógico** (`deletedAt`) | Una edición offline que llega después de un borrado no "resucita" el documento. |
| Tasas, frases base, side quests curadas, itinerario de ejemplo **fuera del grupo** | Cero lecturas de Firestore: van empaquetados en la app o en un solo documento. |

### 3.3 Presupuesto de cuota (Spark)

Supuestos: 6 usuarios; unos 450 documentos de grupo (200 propuestas, 15 días, 100 actividades, 30 decisiones, 40 reservas, 60 side quests).

| Fase | Lecturas/día estimadas | Escrituras/día | Límite |
|---|---|---|---|
| Planeación (uso normal: 6 × 3 aperturas) | Caché persistente + listeners por pantalla: ~6 × 3 × 150 = **2,7k**. Peor caso (reinicio de listeners tras > 30 min offline relee todo): ~6 × 5 × 450 = **13,5k** | < 500 | 50k / 20k |
| Viaje (6 × 15 aperturas, más cambios) | Listeners del día actual (~40 docs) + feed: ~6 × 15 × 80 = **7,2k**; peor caso ~**25k** | ~1k | 50k / 20k |

**Reglas para no pasarse:** nunca suscribirse a una colección completa del viaje desde la pantalla de inicio; el ranking lee `stats` (6 docs), no `completions`; el feed se pagina de 30 en 30; el job diario registra el uso. Si se supera el 60 % de la cuota dos días seguidos, se alerta a Johan por correo.
Almacenamiento: < 20 MB de 1 GiB.

---

## 4. Seguridad y privacidad

### 4.1 Security Rules (núcleo)

```js
function signedIn() { return request.auth != null; }
function member(gid) { return signedIn() && exists(/databases/$(database)/documents/groups/$(gid)/members/$(request.auth.uid)); }
function role(gid) { return get(/databases/$(database)/documents/groups/$(gid)/members/$(request.auth.uid)).data.role; }
function canWrite(gid) { return member(gid) && role(gid) in ['owner', 'member']; }
function isOwner(gid) { return member(gid) && role(gid) == 'owner'; }
function onlyChanged(keys) { return request.resource.data.diff(resource.data).affectedKeys().hasOnly(keys); }

match /groups/{gid} {
  allow read: if member(gid);
  allow update: if isOwner(gid);

  // Unirse: crear tu propio member doc presentando el código vigente del grupo.
  match /members/{uid} {
    allow read: if member(gid);
    allow create: if signedIn() && uid == request.auth.uid
      && request.resource.data.role == 'member'
      && request.resource.data.inviteCode == get(/databases/$(database)/documents/groups/$(gid)).data.inviteCode
      && get(/databases/$(database)/documents/groups/$(gid)).data.memberCount < 12;
    allow update, delete: if isOwner(gid) || (uid == request.auth.uid && onlyChanged(['nickname','avatarId']));
  }

  match /proposals/{pid} {
    allow read: if member(gid);
    allow create: if canWrite(gid) && request.resource.data.authorId == request.auth.uid;
    // Votar: solo tu propia clave dentro de votes.
    allow update: if canWrite(gid) && (
         (onlyChanged(['votes']) &&
          request.resource.data.votes.diff(resource.data.get('votes', {})).affectedKeys().hasOnly([request.auth.uid]))
      || (resource.data.authorId == request.auth.uid && !('manualStatus' in request.resource.data.diff(resource.data).affectedKeys()))
      || isOwner(gid));
  }

  match /decisions/{did} {
    allow update: if canWrite(gid) && onlyChanged(['votes'])
      && request.time < resource.data.closesAt            // hora del servidor: un voto offline tardío se rechaza
      && request.resource.data.votes.diff(resource.data.get('votes', {})).affectedKeys().hasOnly([request.auth.uid]);
  }

  match /completions/{cid} {
    allow create, update: if canWrite(gid) && request.resource.data.uid == request.auth.uid
      && cid == request.resource.data.missionId + '_' + request.auth.uid;
  }
  match /sent/{k} { allow read, write: if false; }        // solo Admin SDK
}
match /inviteCodes/{code} { allow get: if signedIn(); allow list: if false; }  // + create y delete del organizador (T-014, T-016)
match /users/{uid}/{document=**} { allow read, write: if request.auth.uid == uid; }
```

> **Implementado (T-013).** `users/{uid}` es más estricto que el esquema de arriba: solo su dueño lo lee y escribe, con `nickname` (2–20), `avatarId` de la lista de `src/domain/profile.ts` (`tests/rules/profile.rules.test.ts` comprueba que coincidan) y `updatedAt` del servidor; nada de borrar. Las subcolecciones y los demás campos (`skin`, `hideGuide`, `notifPrefs`, `activeGroupId`) se abren en sus tareas. Un perfil incompleto cuenta como "sin perfil" y la guardia `RequireProfile` vuelve a mostrar el Prólogo.

> **Implementado (T-014).** `activeGroupId` se abre: solo puede apuntar a un grupo del que ya eres miembro (`existsAfter` del miembro) o a ninguno, y si no cambia no se vuelve a verificar. La app lo escribe en una escritura aparte, justo después de crear (o, en T-015, de unirse), así el miembro ya existe cuando llega. La portada lo usa para entrar directo al grupo; la PWA arranca en `/`.

> La versión completa vive en `firestore.rules` y cada regla tiene tests en el emulador (§11). Las reglas por entidad (reservas, días, actividades…) siguen el mismo patrón `canWrite` + validación de tipos.
>
> **Implementado (v0.2, T-014, T-015, T-019, T-022, T-025, T-026, T-029 y T-031)** y probado con 182 tests de emulador, más pruebas de mutación sobre autoría, votos, `settledStatus`, el tope de 12 miembros, el voto tardío, el cierre y desempate de decisiones y el emparejamiento del feed. Diferencias con el núcleo de arriba:
> - **Crear grupo:** `create` de `groups/{gid}` exige en el mismo batch el miembro `owner` y la entrada de `inviteCodes` (`getAfter`); el miembro `owner` solo se crea si el grupo aún no existe. Valida tipos, tamaños, formato del código y `createdAt == request.time`.
> - **Propuestas:** validan campos con los mismos límites que `src/domain/proposalDraft.ts`; nacen con el voto del autor y nada más; las ediciones exigen `updatedAt == request.time`; `settledStatus` se escribe una sola vez; `delete` siempre negado (borrado lógico).
> - **Unirse con código (T-015):** la regla de unión de arriba pedía `memberCount < 12`, pero quien se une también debe incrementar `memberCount` en el mismo batch y el `update` del grupo solo lo permitía al organizador. Se resolvió con dos caminos que solo valen juntos: el miembro nuevo (`role == 'member'`, con el código vigente guardado en `inviteCode`, grupo por debajo de 12 y `getAfter(grupo).memberCount == memberCount + 1`) y el `update` del grupo (solo `memberCount` + 1, de alguien que aún no era miembro y cuyo miembro nuevo existe después del batch). `GroupRepository.join` necesita red para consultar `inviteCodes`; si la persona ya era miembro no escribe nada, para que abrir el link dos veces no falle.
> - **Pantallas de decisiones (T-030):** la fecha de cierre se escribe y se muestra en la hora del teléfono y se guarda en UTC. Voto múltiple: no se puede dejar vacío (las reglas exigen al menos una opción). No se muestran conteos hasta tener los miembros. `useNow` refresca el estado al vencer el próximo cierre.
> - **Decisiones (T-029):** `options` se guarda como mapa `{o1: texto, …}` (no como lista de objetos) porque las reglas no pueden recorrer listas, pero sí verificar `options.keys().hasAll(voto)`; el orden sale del número del id. El voto (`votes.{uid}`, lista) se acepta solo antes de `closesAt` según la hora del servidor y si `closedAt == null`; una sola opción si `multi == false`; sin repetir. El estado (abierta, cerrada, empate) se deriva con `deriveDecisionResult` y el tablero (abiertas, por resolver, "Decidido") con `buildDecisionBoard` (`src/domain/decisions.ts`).
> - **Cierre y desempate (T-031):** solo el organizador. Cerrar antes de tiempo: una vez, con la hora del servidor, antes de `closesAt` y con `votes.size() >= memberCount`. Desempatar: una vez, con la decisión cerrada y una opción existente. Las reglas no pueden contar votos por opción, así que **la derivación solo respeta `resultOptionId` si de verdad hay empate y la opción está entre las empatadas** (con ganadora clara, gana la ganadora). Límite pendiente para ACC-05: `memberCount` incluye a los invitados, que no votan; cuando existan, el cierre anticipado necesitará un contador de votantes.
> - **Feed (T-025):** solo se crea. `settledStatus` exige `existsAfter` de su evento (`approved_{pid}` o `discarded_{pid}`) y el evento exige `getAfter` de la propuesta asentada con ese valor: van juntos o no va ninguno. Los automáticos no llevan actor. Si dos clientes asientan a la vez, el segundo batch choca y `ProposalRepository.settle` lo da por bueno tras releer (`idempotentCommit`); queda un solo evento. El override del organizador exige `manualBy == uid` y `manualAt == request.time` (PLAN-04.5) y deja un evento `manual_{pid}_{nonce}`. `closed_{did}` solo se crea si la decisión de verdad cerró (fecha o `closedAt`).
> - **Itinerario de ejemplo (T-026):** `src/content/seed-itinerary.json` (48 actividades del Anexo A, validado con zod en los tests; zod es dependencia de desarrollo y el JSON no entra al bundle principal). Cada actividad es una propuesta con id fijo `seed-dNN-…`, `source: seed`, `suggestedDay` y **sin votos**: el voto automático del autor (PLAN-03.5) sesgaría 48 propuestas a favor de quien las cargó, e ITIN-08.2 pide votarlas igual que las demás. Solo un organizador las crea; cualquier organizador las quita o restaura en bloque con borrado lógico (ITIN-08.4). `ProposalRepository.loadSeed` crea lo que falta y restaura lo eliminado (cargar dos veces no duplica); si dos organizadores cargan a la vez, el segundo batch choca y `idempotentCommit` lo da por bueno al ver todo visible.
> - **Tests de reglas y la hora:** los casos negativos que comparan con `request.time` usan una hora del cliente claramente pasada (`clientTime()` en `tests/rules/helpers.ts`) y las siembras usan fechas pasadas: con `new Date()` el emulador, en la misma máquina, a veces coincidía en el mismo milisegundo y los tests eran intermitentes.
> - **Límite conocido:** las reglas no pueden derivar el estado de una propuesta, así que confían en que el cliente escriba `settledStatus` bien; entre amigos es aceptable y el organizador corrige con `manualStatus`.

**Excepción a "votar a nombre de otros":** marcar "lo hicimos todos" (GAME-03.3) crea las `completions` de otros jugadores. Se permite si el documento lleva `markedBy == auth.uid` y el jugador destino puede deshacerlo en 24 h.

### 4.2 Otras medidas

| Riesgo | Medida |
|---|---|
| Fuerza bruta al código de invitación | 31 símbolos^6 ≈ 887M combinaciones; `inviteCodes` solo admite `get` autenticado; el organizador puede regenerar. Could: App Check con reCAPTCHA v3. |
| Fotos accesibles por URL | Cloudinary con entrega `authenticated`: URLs firmadas que expiran en 1 h y que el Worker solo genera para miembros. |
| Datos en el teléfono | La caché de IndexedDB queda en el dispositivo; "Cerrar sesión" ejecuta `clearIndexedDbPersistence` y vacía el outbox. |
| Secretos | La cuenta de servicio y las claves de Cloudinary/Resend solo existen en GitHub Secrets y en Worker Secrets; nunca en el bundle. La config pública de Firebase no es secreta. |
| Ubicación | Solo se pide al completar una misión o crear un imprevisto, y solo se guarda `verified: bool`, no las coordenadas del usuario (GAME-06.2). |
| Observabilidad sin datos personales | Errores a la consola + un colector mínimo propio en Firestore (`errors/`, TTL 30 días); sin texto de usuario (NFR-14). |
| Contenido con derechos | Registro de licencias en `docs/licenses.md`, revisado en cada PR que agrega assets (SKIN-04). |

---

## 5. Sincronización offline y resolución de conflictos

### 5.1 Ciclo de vida de una escritura

```mermaid
stateDiagram-v2
  [*] --> Local: el usuario actúa
  Local --> Pendiente: Firestore la aplica a la caché<br/>(UI se actualiza al instante)
  Pendiente --> Confirmada: hay red y el servidor la acepta
  Pendiente --> Rechazada: las reglas la rechazan<br/>(ej. voto tras el cierre)
  Rechazada --> [*]: toast explicativo, la caché revierte
  Confirmada --> [*]
```

- **`value` de una escritura = ya está en el teléfono.** Los adaptadores esperan `localWriteApplied(ref)` (`adapters/firebase/subscribe.ts`, una lectura de caché que Firestore atiende después de la escritura) antes de devolver `value`. Sin eso, una recarga inmediata podía perder la escritura en WebKit (lo destapó el E2E de T-014). Se aplica a crear y unirse a un grupo y al perfil; el resto de escrituras lo adopta cuando su pantalla navegue o recargue justo después.
- **Unirse espera al servidor (T-015).** Unirse ya necesita red (consultar `inviteCodes`), así que la pantalla espera `committed` antes de recordar el grupo: así puede decir que el código cambió o que el grupo está lleno en vez de entrar a un grupo que el servidor rechazó. Sin red avisa sin intentarlo. El código de un link abierto sin sesión se guarda en `localStorage` (`jq.pendingInvite`) porque el enlace del correo vuelve en otra navegación sin el estado del router; la portada lo retoma y se borra al terminar el intento, salga como salga.
- **Regenerar el código (T-016).** Un solo batch: crea `inviteCodes/{nuevo}`, cambia `groups/{gid}.inviteCode` y borra `inviteCodes/{viejo}`. Borrar el viejo hace que el link anterior dé "Código inválido o vencido" (ACC-02.4) en vez de un rechazo del servidor. La regla de `delete` exige ser organizador del grupo al que apunta el código y que el grupo ya no lo use después del batch. Se lee el grupo del servidor antes (no de la caché) y se espera la confirmación: un código que solo está en el teléfono no le sirve a nadie, así que regenerar necesita red.
- **Leer `inviteCodes` del servidor (T-020).** `join` usa `getDocFromServer`: con la caché podría "encontrar" un código ya regenerado. Crear una propuesta también espera `localWriteApplied`, porque la pantalla vuelve a la Wishlist enseguida.
- **E2E con dos personas a la vez:** cada una en su propio navegador (`browser.browserType().launch()`), no en dos contextos del mismo. En WebKit dos contextos comparten las conexiones al emulador y la segunda sesión se quedaba sin respuesta de Firestore; en la vida real son dos teléfonos. Las pruebas de dos personas usan `test.slow()` (dos inicios de sesión no caben en 30 s con todo en paralelo), y la de cerrar sesión espera la recarga de la portada antes de navegar a otra ruta.
- **Recargar justo después de escribir, en WebKit (T-023).** La página nueva queda como pestaña secundaria de Firestore (multi-pestaña) hasta que la anterior suelta la caché compartida: no ve ni sube lo pendiente durante varios segundos. En la app no pasa porque se navega sin recargar; los E2E también navegan con la interfaz (botón "Nueva propuesta") y, antes de cerrar un navegador, esperan a que los documentos lleguen al servidor (`waitForServerCount`). Si en un iPhone real se ve que algo tarda en subir tras cerrar y abrir la PWA, este es el sospechoso.
- **Cuándo se asienta un resultado (T-025).** Las reglas no pueden contar votos y `settledStatus` se escribe una sola vez, así que el cliente decide con cuidado (`pendingSettlements`): solo si la lista de miembros que tiene coincide con `groups/{gid}.memberCount` (una lista a medias de la caché podría aprobar con menos gente) y solo con 2 miembros o más (el organizador solo, antes de invitar, aprobaría todo lo que propone). Mientras está solo, la etiqueta derivada puede decir "Aprobada", pero no se asienta y vuelve a "Abierta" cuando entra alguien.
- **Sin miembros cargados, nada está "abierto" (T-023).** `majority(0)` lanza; `votingQueue` devuelve una cola vacía mientras `members` no llega (lo destapó el E2E: la Wishlist se caía al abrirla).
- **Indicador de pendientes** (OFF-01.4): el adaptador cuenta las escrituras emitidas y aún no confirmadas (`await` de la promesa de `setDoc`/`updateDoc`), persistido en IndexedDB, y lo combina con `metadata.hasPendingWrites`.
- **Fotos:** se guardan primero en el outbox con id local. El documento (log o completion) se escribe de inmediato con `photoRefs: ['local:abc']`. Al subir, el adaptador reemplaza `local:abc` por la referencia de Cloudinary. Los reintentos usan backoff exponencial y se disparan con el evento `online`, al traer la app al frente y cada 60 s con la app abierta. iOS no admite Background Sync, así que no se depende de él.
- **Orden:** Firestore mantiene el orden de las escrituras de un mismo cliente.

### 5.2 Reglas de conflicto (deterministas)

| Entidad / caso | Regla | Garantía de REQ-OFF-03.3 |
|---|---|---|
| Votos de propuestas, decisiones y días | Cada usuario escribe solo su clave del mapa, así que no hay conflicto entre usuarios. Si el mismo usuario vota en dos dispositivos, gana la última escritura que llega. | — |
| Estado de propuesta y de día | **Derivado** en cada cliente con la misma función pura, así que todos ven lo mismo. | — |
| Edición de campos (título, costo…) | `updateDoc` solo con los campos cambiados: last-write-wins **por campo**. | — |
| Mover la misma actividad | Last-write-wins sobre `dayId`/`orderKey` (orden de llegada al servidor). En el mismo batch se escribe en `history`. El cliente que "pierde" ve un toast: "X movió esta actividad al Día 5". | La actividad nunca se duplica ni se pierde. |
| Dos inserciones en la misma posición | Fractional indexing (`fractional-indexing` 4, `src/domain/order.ts`) con sufijo aleatorio de 2 caracteres base 62 (sin `0`, que la librería no acepta al final); empate final ordenado por `(orderKey, id)` comparando por código de carácter, como Firestore. Si la clave base sale prefijo del vecino superior (p. ej. `a1` entre `a0xx` y `a1yy`), se busca otra, porque el sufijo la dejaría por encima. Insertar entre dos claves empatadas deja la nueva justo después del grupo (`orderKeyAt`). | — |
| Completar vs deshacer la misma misión | Documento idempotente por `(misión, jugador)`; gana el último `at`. | La completación es un documento propio: no la borra un cambio del itinerario. |
| Saltar una actividad mientras otro la completa | `tripState` hace last-write-wins, pero la `completion` existe aparte y conserva su XP. La UI muestra "completada por A" aunque esté saltada. | Ninguna XP se pierde. |
| XP | `increment()` es conmutativo. El job diario recalcula y corrige. | — |
| Editar algo borrado | Borrado lógico: el documento sigue borrado y la edición se conserva en el historial. | Nada se pierde en silencio. |
| Nota o foto de bitácora | Solo se crean (append-only); editar es del autor. | Nunca colisionan. |
| Voto de decisión después del cierre | La regla con `request.time` lo rechaza; toast "Tu voto llegó después del cierre". | — |

---

## 6. Gamificación

### 6.0 La travesía (D9)

Una sola app y una sola progresión. No hay "app de planear" y "app de jugar": hay dos modos de la misma pantalla de inicio.

| Capítulo | Cuándo | Qué es el "juego" | Barra inferior |
|---|---|---|---|
| **Prólogo** | Al unirse | Apodo, avatar y presentación de la mascota guía | — |
| **Capítulo 0 · Preparación** | nov-2026 → oct-2027 | XP por participar (derivada), mapa de hitos de Colombia a Japón, logros de preparación, ranking | Inicio · Wishlist · Itinerario · Decisiones · Más |
| **Capítulos 1…N · Viaje** | nov-2027 | Mundos (ciudades), niveles (días), misiones, side quests, imprevistos | Hoy · Mundos · Bitácora · Ranking · Más |
| **Epílogo** | Al volver | Bitácora completa, logros y estadísticas del grupo | (Etapa 2 en solo lectura) |

La XP total de un jugador es `planningXp(uid) + stats/{uid}.xp`. Los rangos, el ranking y los logros usan ese total, así que llegar al viaje con mucha participación en la preparación se nota.

### 6.1 XP

**Preparación (GAME-09): derivada, sin escrituras.** `domain/planningXp.ts` calcula la XP desde los documentos que la app ya lee (propuestas con `votes`, decisiones con `votes`, días con `dayVotes`, reservas). No hay contador que mantener, funciona offline, no hay conflictos y lo hecho antes de M2 también cuenta.

| Acción en la preparación | XP | Notas |
|---|---|---|
| Crear una propuesta | **10** | No cuentan propuestas eliminadas (`deletedAt`) |
| Propuesta propia aprobada | **+20** | Según `deriveProposalStatus()` |
| Votar una propuesta ajena | **2** | El voto automático del autor no cuenta (GAME-09.4) |
| Votar en una decisión | **5** | — |
| Decisión cerrada en la que votaste | **+10** | — |
| Aprobar un día del itinerario | **5** | Solo votos vigentes (`ts > contentChangedAt`) |
| Ítem de reserva completado como responsable | **30** | M3 en adelante |
| Hito de preparación cumplido (§6.5) | **+50** | A todo el grupo |

**Estimación de la preparación:** ~30 propuestas × 10 + 10 aprobadas × 20 + 200 votos × 2 + 30 decisiones × 15 + 15 días × 5 + 5 reservas × 30 + 7 hitos × 50 ≈ **1.900 XP** por jugador activo (rango 7 al llegar al viaje).

**Viaje (GAME-01 a 08): con escrituras**, porque una completación es un hecho nuevo que no está en otros documentos.

| Acción en el viaje | XP | Notas |
|---|---|---|
| Misión principal completada | **100** | — |
| Side quest del grupo / personal | **50** / **30** | Las curadas pueden tener valores propios (30–150) |
| Parada no planeada (imprevisto) completada | **60** | Máximo 4 por día con XP (ITIN-10.8) |
| Foto adjunta a una misión | **+10** | Una vez por misión |
| Ubicación verificada (≤ 500 m) | **+10** | Solo si concedió el permiso |
| Inventario del día completo | **+20** | — |
| Nivel completado (todas las misiones principales del día) | **+150** | A cada jugador que completó todas |
| Logro | 50–300 | Según rareza |
| Saltar una actividad | **0** | Nunca resta (ITIN-10.8) |

**Estimación del viaje:** 15 días × (5 principales × 100 + 3 side × 50 + ~250 de bonos) ≈ **13.500 XP** por jugador activo.

### 6.2 Rango del jugador

`rango(xp) = floor(sqrt(xp / 50)) + 1`, con `xp` = total de la travesía. Umbral del rango *n*: `50 × (n−1)²`.
Rango 2 = 50 XP (la primera propuesta y unos votos ya suben de rango), rango 7 ≈ 1.800 (fin de la preparación), rango 10 = 4.050, rango 18 ≈ 14.450. Unos **18 rangos en toda la travesía**: 6 en el año de preparación y el resto en el viaje, con subidas frecuentes al principio de cada capítulo. Los nombres de rango son originales y varían por skin; la propuesta base sigue la jerarquía de la skin Tradicional (Aprendiz → Rōnin → Samurái → Shōgun, con subniveles), pendiente de validar con el grupo (P-G12).

### 6.3 Logros (tipos)

| Tipo | Ejemplo | Condición evaluada |
|---|---|---|
| Preparación | "Primera piedra": primera propuesta · "Voz del consejo": votó todas las propuestas abiertas · "Sello del clan": 5 decisiones cerradas | Derivado de propuestas, votos y decisiones (GAME-09) |
| Contador | "Peregrino": 10 templos | Completions con `category = templo` ≥ 10 |
| Colección | "Gourmet de konbini": 5 side quests de comida distintas | Conjunto de ids |
| Racha | "Imparable": 5 días seguidos con nivel completo | Días consecutivos |
| Descubrimiento | "Explorador": 5 paradas no planeadas | `kind = unplanned` |
| Grupo | "Escuadrón": los 6 completan el mismo nivel | Evaluado por cualquier cliente; escrito con id determinista |
| Secreto | Oculto hasta desbloquearse | Lista curada |

Los logros se definen como datos (`achievements.json`) con un evaluador puro en `domain/achievements.ts`. Se evalúan al completar una misión y en la reconciliación diaria.

### 6.4 Anti-trampa (entre amigos)

1. **Ráfaga:** más de 10 completaciones en 10 min marca `flagged: true`. Se ve con un icono 🤔, sin bloquear (GAME-06.1).
2. **Sello de verificación:** se muestra cuando la ubicación está a ≤ 500 m de la misión (GAME-06.2).
3. **Objeción:** `objections.{uid} = true`. Con objeción de la mayoría de los otros jugadores (4 de 5), la completación vale 0 XP en el recálculo (GAME-06.3).
4. **Ventana:** solo se pueden completar misiones del día actual o del anterior (hora de Japón). Las de días futuros no.
5. **Reconciliación:** el job diario recalcula la XP desde las completaciones, así que manipular `stats` a mano no dura más de un día.
6. **Preparación:** la XP derivada no se puede inflar escribiendo contadores; solo crece con propuestas y votos reales, que el grupo ve. El tope natural es el número de propuestas y decisiones.

### 6.5 Mapa de la preparación (Capítulo 0, GAME-10)

Camino ilustrado (SVG original) de Bogotá a Japón con 8 hitos. Cada hito es una función pura en `domain/milestones.ts` sobre datos que ya existen; nadie los marca a mano.

| Hito | Se cumple cuando | Disponible desde |
|---|---|---|
| Grupo completo | `memberCount` ≥ 6 (o el tamaño fijado por el organizador) | M1 |
| Ciudades decididas | Decisión semilla "ciudades" cerrada y aplicada (`trip.cityIds`) | M1b |
| Fechas decididas | `trip.startDate` definido | M1b |
| Presupuesto objetivo | Decisión semilla "presupuesto" cerrada | M1b |
| Itinerario aprobado | Todos los días en estado `Aprobado` (ITIN-09) | M2 |
| Vuelos reservados | Todos los ítems de reserva de categoría vuelo completados | M3 |
| Alojamiento reservado | Todas las noches con ítem de alojamiento completado | M3 |
| Listos para viajar | "Preparar para el viaje" completado por todos (OFF-04) | M6 |

El hito que se cumple escribe `feed/milestone_{id}` con id determinista (igual que `approved_{pid}`), así que dos clientes que lo detectan a la vez producen un solo evento. Los hitos de funciones que aún no existen se ven como "próximamente" (GAME-10.4).

### 6.6 Mascota guía (GAME-11)

- **Personaje:** una kitsune original de la app, dibujada en SVG con 3 poses (saluda, celebra, piensa). Registrada en `docs/licenses.md` como asset propio (SKIN-04).
- **Qué dice:** el aviso de mayor prioridad del selector "Te toca" (votos pendientes, decisión que cierra pronto, reserva por vencer) o una sugerencia de `domain/suggestions.ts`; en el viaje, el consejo del día. Un aviso por pantalla, nunca un diálogo que bloquee.
- **Cómo lo dice:** `copy[skin].guide.*` (§7.2). Tradicional: sobrio ("Buen día, viajeros…"); Anime: efusivo ("¡Ohayō, nakama!"); JRPG: ventana de diálogo ("KITSUNE: …").
- **Celebraciones:** logros, subidas de rango e hitos usan la pose "celebra" y la animación de sello; con `prefers-reduced-motion` solo cambia la pose.
- **Ocultable** desde Perfil (`users/{uid}.hideGuide`).

---

## 7. Sistema de temas / skins

### 7.1 Tokens en tres niveles

```
primitivos   --c-indigo-900, --c-sakura-300, --font-sans, --radius-2 ...   (paleta cruda)
semánticos   --color-bg, --color-surface, --color-text, --color-text-muted,
             --color-primary, --color-on-primary, --color-success, --color-warning,
             --color-danger, --color-xp, --font-body, --font-display,
             --radius-card, --shadow-card, --motion-scale
componente   --btn-bg, --card-border, --hud-height, --dialog-frame ...
```

- Cada skin solo redefine **semánticos y de componente** bajo `[data-skin="tradicional|anime|jrpg"]`. Los componentes nunca usan primitivos ni colores literales (regla de lint con `stylelint` y la configuración de Tailwind limitada a los tokens).
- Modo claro/oscuro: Tradicional y Anime definen ambos (`[data-skin="anime"][data-scheme="dark"]`). JRPG es solo oscuro por diseño, y su contraste se verifica igual.
- v0.2: la skin `normal` del código actual (`src/ui/tokens.css`) pasa a llamarse `tradicional` en T-009.
- **Fuentes y rendimiento (T-009):** las fuentes japonesas de Fontsource vienen en ~120 subconjuntos por peso; importarlas completas agregaba ~130 KB gzip de `@font-face` al CSS que bloquea el render (NFR-03) y ~23 MB al build. Por eso solo se autoalojan los subconjuntos **latinos** de las fuentes de títulos (van al precache), y el japonés se apoya en las fuentes del sistema, que Android e iOS ya traen. Si una skin necesita kanji con su propia fuente, se carga por chunk y la cachea el SW al usarse (§7.2 paso 4).

| Skin | Dirección visual (original) | Tipografía (licencia OFL, autoalojada) |
|---|---|---|
| **Tradicional** (base, M1) | Japón tradicional: fondo papel washi, tinta índigo (aizome), sello rojo bermellón (hanko) para lo completado y aprobado, líneas finas. Sobria y legible al sol. | Títulos: Shippori Mincho (solo subconjuntos latinos, autoalojada) · cuerpo y kanji: fuentes japonesas del sistema (Noto CJK en Android, Hiragino en iOS) |
| **Anime** (M5) | Inspiración general del anime: contornos de manga, colores vivos, sombras planas desplazadas, burbujas de diálogo, mascota con más protagonismo | Títulos y cuerpo: M PLUS Rounded 1c (cuerpo con Noto Sans JP de respaldo) |
| **JRPG** (M5) | RPG clásico: ventanas con marco doble, HUD con barra de XP, paleta nocturna con dorado, cursor ▶ | Títulos: DotGothic16 · cuerpo: Noto Sans JP (la pixel font nunca en texto largo, por legibilidad) |

### 7.2 Cómo se cambia de skin

1. Se elige en Perfil y se guarda en `users/{uid}.skin` y en `localStorage` (en `try/catch`).
2. Un script inline en `index.html` lee `localStorage` antes de pintar y pone `data-skin`, para que no haya parpadeo.
3. El cambio aplica al instante: solo cambian variables CSS, sin recargar (SKIN-01.2).
4. Los assets pesados de cada skin (fuentes, marcos SVG, sonidos) se cargan en un *chunk* aparte solo al elegirla, y quedan en caché offline.
5. **Microcopy por skin:** diccionario `copy[skin][key]` (p. ej. "Sellar misión" / "¡Misión cumplida!" / "▶ COMPLETAR"), incluidos los textos de la mascota guía (§6.6). El contenido del grupo no cambia nunca.
6. **Diferencias estructurales** (el HUD del modo juego): `<SkinSlot name="hud" />` renderiza un componente por skin. Es el único lugar donde la lógica conoce la skin.
7. **Ruta otaku** (SKIN-03.2): al activar la skin Anime por primera vez se marca `users/{uid}.unlocks.otakuRoute`. Las side quests otaku (empaquetadas en `content/otaku-route.json`) se muestran con "Agregar a la wishlist".

### 7.3 Garantía de accesibilidad por skin

Un test en CI (`tokens.contrast.test.ts`) calcula el contraste WCAG de cada par semántico (`text/bg`, `on-primary/primary`…) en cada skin y esquema. Falla si un par baja de 4,5:1, o de 7:1 en los tokens `--trip-*` usados en Modo taxista y en la pantalla Hoy (NFR-08). `prefers-reduced-motion` pone `--motion-scale: 0` (SKIN-05.2).

### 7.4 Prototipo de referencia

`docs/prototipo/viaje.html` (publicado como página privada para mostrarlo al grupo) es la referencia visual de la travesía en modo viaje: pantallas Hoy, Mundos, Bitácora, Ranking y Más; completar misión con sello y XP; imprevistos; Modo taxista; simulación sin señal; y selector de las tres skins con su microcopy. Sus colores, textos de la mascota, nombres de rango y datos son **ilustrativos**: los valores definitivos salen de T-009 (tokens con test de contraste), T-173 (mascota) y T-128 (rangos). No es código de producción ni se importa desde `src/`.

---

## 8. Flujos principales

### 8.1 Proponer → votar → aprobar → agendar → aprobar el día

```mermaid
sequenceDiagram
  autonumber
  actor A as Ana (miembro)
  actor B as Beto (miembro)
  participant AppA as PWA de Ana
  participant FS as Firestore
  participant AppB as PWA de Beto
  participant W as Worker

  A->>AppA: Nueva propuesta + link
  AppA->>W: GET /preview?url= (token)
  W-->>AppA: título, imagen (o timeout 5 s → campos vacíos)
  AppA->>FS: set proposals/p1 {votes:{ana:+1}, source:user}
  FS-->>AppB: snapshot (≤ 3 s)
  B->>AppB: 👍 Quiero
  AppB->>FS: update proposals/p1 votes.beto = +1
  Note over AppA,AppB: Cada cliente: deriveProposalStatus(votes, 6, mayoría=4)
  AppB->>AppB: Llega al 4.º "Quiero" → estado Aprobada (derivado)
  AppB->>FS: set feed/approved_p1 (id determinista, idempotente)
  FS-->>AppA: snapshot → aparece en "Sin agendar"
  A->>AppA: Arrastra p1 al Día 3
  AppA->>FS: batch: set activities/a1 {dayId:d3, orderKey}, update days/d3.contentChangedAt, add history
  A->>AppA: "Proponer Día 3"
  AppA->>FS: update days/d3 votes.ana = now
  FS-->>AppB: notificación local + snapshot
  B->>AppB: 👍 al Día 3
  AppB->>FS: update days/d3 dayVotes.beto = now
  Note over AppA,AppB: Al llegar a 4 votos con ts > contentChangedAt → Día 3 Aprobado (derivado)
```

### 8.2 Completar misión (offline) → sincronizar → ranking

```mermaid
sequenceDiagram
  autonumber
  actor C as Carlos
  participant App as PWA de Carlos
  participant Cache as Caché Firestore (IndexedDB)
  participant Out as Outbox fotos (IndexedDB)
  participant FS as Firestore
  participant CLD as Cloudinary (vía Worker)
  participant Others as PWAs del grupo

  Note over App: Sin señal en Fushimi Inari
  C->>App: Completar "Fushimi Inari" + foto
  App->>Out: guarda blob (local:f1), comprimido a ≤ 2048 px WebP
  App->>Cache: set completions/a7_carlos {xp:110, photoRef:'local:f1', at}
  App->>Cache: update stats/carlos xp += 110 (increment)
  App-->>C: Animación de recompensa + "1 cambio pendiente"
  Note over App: Vuelve la señal
  Cache->>FS: envía escrituras pendientes en orden
  FS-->>Others: snapshot: completion + stats
  Others->>Others: Ranking recalculado desde stats (6 docs)
  App->>CLD: POST /photos/sign → upload firmado
  CLD-->>App: ref cld:abc
  App->>FS: update completions/a7_carlos photoRef = 'cld:abc' y crea entrada de bitácora
  App->>Out: borra local:f1
  Note over FS: 02:00 Colombia — job de reconciliación recalcula XP desde completions
```

---

## 9. Pantallas y navegación

```mermaid
flowchart TD
  Login[Login / Unirse con código] --> Onb["Prólogo: apodo + avatar + mascota guía"]
  Onb --> Tabs1

  subgraph Tabs1["Etapa 1 · Capítulo 0 — barra inferior"]
    H["🏠 Inicio<br/>mascota con el aviso del día · XP y rango<br/>mapa de la preparación · 'Te toca'"]
    WL["💡 Wishlist<br/>lista · filtros · 'Por votar' (tarjetas)"]
    IT["🗓 Itinerario<br/>días · Sin agendar · mapa del día"]
    DC["🗳 Decisiones<br/>abiertas · decididas"]
    MS["☰ Más"]
  end
  WL --> PD[Detalle de propuesta + comentarios] --> PF[Crear/editar propuesta]
  IT --> DD[Detalle del día: actividades, traslados, costo, aprobar]
  DC --> DEC[Detalle de decisión]
  MS --> PR[Presupuesto] & RS[Reservas] & FR[Frases y Modo taxista] & GR[Grupo e invitación] & PF2[Perfil · skin · notificaciones] & PREP[Preparar para el viaje] & RK1[Ranking y logros de la preparación]
  H --> CH0[Mapa del Capítulo 0: hitos de Colombia a Japón]

  Tabs1 -. "fecha de inicio o activación manual" .-> Tabs2
  subgraph Tabs2["Etapa 2 · Capítulos 1…N — barra inferior"]
    HOY["⚔️ Hoy (Nivel)<br/>inventario → misiones → imprevisto (+)"]
    MAP["🗺 Mundos<br/>mapa de mundos y niveles"]
    LOG["📸 Bitácora"]
    RK["🏆 Ranking y logros"]
    MS2["☰ Más<br/>(frases, taxista, reservas, plan)"]
  end
  HOY --> MIS[Detalle de misión: completar, foto, saltar, cambiar]
  HOY --> IMP["Imprevisto rápido (≤ 3 toques)"]
```

- **Una sola app (D9):** las dos barras inferiores son modos de la misma app, con la misma sesión, datos, XP y skin. La referencia visual del modo viaje es el prototipo de §7.4.
- **Botón flotante (+)** contextual: en Wishlist crea una propuesta; en Hoy, un imprevisto.
- **Modo taxista:** se abre desde cualquier actividad con dirección, a pantalla completa, con brillo sugerido al máximo.
- **Rutas** (React Router 8, data router): `/g/:gid/{home,wishlist,itinerary,decisions,more/...}`, `/g/:gid/trip/{today,worlds,log,ranking}`, `/join/:code`. `/g/:gid` redirige a `home`; cualquier otra ruta muestra "Esta página no existe". Hasta T-012/T-014, `/` es la portada provisional con un enlace a la vista previa (`/g/vista-previa/home`). El árbol vive en `src/app/routes.tsx` y los tests lo montan con un router en memoria.
- **Botón flotante (FAB) en código** (T-010): `features/shell/Fab.tsx` decide la acción por ruta (Wishlist → "Nueva propuesta", Decisiones → "Nueva decisión"); en Etapa 2 sumará "Imprevisto" en Hoy.

---

## 10. Estructura del proyecto

```
tabi-quest/
├─ src/
│  ├─ app/            # bootstrap, AppContainer (DI), router, providers
│  ├─ domain/         # TS puro: voting.ts, dayApproval.ts, budget.ts, currency.ts,
│  │                  # xp.ts, achievements.ts, suggestions.ts, ordering.ts, travel.ts, dates.ts
│  ├─ data/           # interfaces de repositorio + modelos
│  ├─ adapters/       # firebase/, cloudinary/, maplibre/, fcm/   ← único lugar con SDKs
│  ├─ features/       # wishlist/, itinerary/, decisions/, budget/, reservations/,
│  │                  # trip/, log/, phrases/, group/, profile/  (pantallas + hooks)
│  ├─ ui/             # componentes base, SkinSlot, tokens.css, skins/*.css
│  ├─ content/        # phrases.json, side-quests.json, otaku-route.json, seed-itinerary.json,
│  │                  # achievements.json, copy.<skin>.json
│  └─ sw.ts           # service worker (Workbox injectManifest)
├─ worker/            # Cloudflare Worker (photos/sign, preview, maps/resolve)
├─ jobs/              # scripts Node de GitHub Actions (reminders, rates, digest, reconcile, backup)
├─ firestore.rules · firestore.indexes.json · firebase.json
├─ tests/  rules/ · integration/ · e2e/
├─ docs/  licenses.md · adr/
└─ specs/ requirements.md · design.md · tasks.md
```

---

## 11. Estrategia de testing

| Nivel | Herramienta | Qué cubre | Meta |
|---|---|---|---|
| Unitario de dominio | Vitest | Votación y umbrales, aprobación de días, presupuesto y conversión, XP y rangos, logros, sugerencias, fractional ordering, heurística de traslado, zonas horarias | ≥ 90 % de líneas en `domain/` (NFR-13 pide ≥ 70 %) |
| Reglas de seguridad | `@firebase/rules-unit-testing` + emulador | Cada `allow`, con casos negativos: no miembro, invitado, voto ajeno, voto tardío, unirse con código viejo, grupo lleno | 100 % de las reglas con al menos un test positivo y uno negativo |
| Integración | Vitest + emulador de Firestore/Auth | Repositorios reales: escribir offline (`disableNetwork`), reconectar, conflictos de §5.2 | Un test por fila de la tabla §5.2 |
| Componentes | Testing Library + jsdom | Formularios, vista "Por votar", lista de días con alternativa sin arrastre | Flujos clave |
| E2E | Playwright: Chromium (Pixel 7) + **WebKit** (iPhone 14) | Unirse con código → proponer → votar en dos contextos (tiempo real ≤ 3 s); `context.setOffline(true)` para completar misiones y sincronizar | Flujos de cada hito |
| Accesibilidad | `@axe-core/playwright` + contraste de tokens | Pantallas principales en las 3 skins | 0 violaciones serias |
| Rendimiento | Lighthouse CI | Performance ≥ 80, PWA instalable, Accessibility ≥ 90, JS inicial ≤ 250 KB gzip | Presupuestos que fallan el build |
| Manual en dispositivos | Checklist por hito | 1 Android + 1 iPhone reales: instalación, login, push, offline real (modo avión) | Antes de cada release a amigos |

## 12. CI/CD

```mermaid
flowchart LR
  PR[Pull request] --> L[lint + typecheck<br/>+ no-restricted-imports]
  L --> U[unit + contrast]
  U --> E[emulator: rules + integration]
  E --> B[build]
  B --> P[Playwright + axe]
  P --> LH[Lighthouse CI]
  LH --> PV["Deploy a canal de preview<br/>Firebase Hosting, expira en 7 días<br/>+ comentario con URL"]
  M[merge a main] --> D["deploy: hosting + rules + indexes<br/>+ worker con wrangler"]
  D --> T["tag de versión → la PWA muestra Nueva versión, recargar"]
```

- Workflows: `ci.yml` (PR), `deploy.yml` (main), `jobs-hourly.yml`, `jobs-daily.yml`, `backup-weekly.yml`.
- `pnpm`, Node LTS, caché de dependencias y del emulador de Firebase.
- La actualización de la PWA usa el prompt de `vite-plugin-pwa` (`registerType: 'prompt'`). Nunca recarga sola si hay un formulario sucio (NFR-15).

---

## 13. Riesgos y mitigaciones

| # | Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|---|
| R1 | Se excede la cuota de Firestore Spark y **el producto se apaga el resto del mes** (peor en pleno viaje) | Baja | **Muy alto** | Presupuesto §3.3; alerta al 60 %. **Plan de contingencia del viaje:** activar Blaze con alerta de USD 5 la semana antes de viajar (decisión de Johan en M6). La caché offline mantiene la app usable aun con el servicio caído. |
| R2 | Login en la PWA instalada en iPhone (almacenamiento separado de Safari) | Media | Alto | Spike en M1 (ADR-003); flujo "pega el enlace"; Google por redirección; plan B con OTP. |
| R3 | Push en iOS falla o el usuario no instala la PWA | Media | Medio | Guía de instalación (NFR-01); correo de respaldo; resumen "Te toca" al abrir. |
| R4 | iOS/Android borran el almacenamiento offline | Baja (PWA instalada) | Alto en el viaje | `storage.persist()`; detección y aviso (OFF-04.2); "Preparar para el viaje" 48 h antes y de nuevo en el hotel con WiFi. |
| R5 | Los free tiers cambian (como Firebase Storage en feb-2026) | Media en 12 meses | Medio | Adaptadores (NFR-06b); ADR con plan B en cada proveedor; revisión de condiciones cada trimestre. |
| R6 | Johan tiene menos tiempo libre del previsto | Alta | Alto | MVP mínimo (M1); hitos independientes; M5 (skins) es recortable; congelar funciones el 1-sep-2027. |
| R7 | El grupo no adopta la app y sigue en WhatsApp | Media | Alto | Itinerario de ejemplo precargado (votar desde el día 1); enlaces compartibles a WhatsApp; resumen diario por notificación. |
| R8 | Los extractos de mapa son demasiado grandes | Media | Medio | `maxzoom` ajustable; fallback a Organic Maps (ADR-006). |
| R9 | Problemas de propiedad intelectual en la skin Anime o en la mascota | Baja | Medio | SKIN-04 + `licenses.md` + revisión de PR; mascota y arte propios; nada que recuerde a un personaje existente. |
| R13 | El juego en la preparación se siente forzado o el grupo lo ve como ruido | Media | Medio | Mascota ocultable (GAME-11.3), ranking ocultable (GAME-05.2), XP que no exige acciones extra (se deriva de lo que ya hacen); validar con el prototipo antes de M2 (P-G11, P-G12). |
| R10 | Errores de zona horaria (Colombia vs Japón, 14 h de diferencia) | Media | Medio | Todo en UTC; `dates.ts` con tests; el modo viaje fija Asia/Tokyo (NFR-10). |
| R11 | Retrasos del cron de GitHub Actions | Alta (minutos) | Bajo | Recordatorios con días de antelación; el resumen "Te toca" se calcula también en el cliente. |
| R12 | Cloudinary Free no admite entrega privada o se queda corto | Media | Medio | Spike en M3; plan B Firebase Storage en Blaze. |

---

## 14. Trazabilidad (resumen)

| Requisito | Sección de diseño |
|---|---|
| ACC-01..05 | ADR-003, §3.2 (`members`, `inviteCodes`), §4.1 |
| PLAN-01..09 | §3.2 (`proposals`, `decisions`), §8.1, ADR-009 (preview) |
| ITIN-01..11 | §3.2 (`days`, `activities`, `history`), §5.2, ADR-006 (traslados), `domain/suggestions.ts` |
| PRES-01..06 | ADR-010, `domain/budget.ts` (sumas exactas a nivel de grupo y división por persona al final; cada día se redondea al yen, así que la suma de días puede diferir del total en 1 yen por día; objetivo sin vuelos por defecto, S4), §3.2 (`budgetLines`) |
| RES-01..06 | ADR-008, ADR-009, ADR-007 (adjuntos), §3.2 (`reservations`, `sent`) |
| GAME-01..08 | §6, §3.2 (`completions`, `stats`, `sideQuests`), §8.2 |
| GAME-09..11 | §6.0, §6.1 (`domain/planningXp.ts`), §6.5 (`domain/milestones.ts`), §6.6 |
| SKIN-01..06 | §7, ADR-011, §7.4 (prototipo) |
| OFF-01..05 | ADR-004, ADR-006, §5 |
| SOC-01..05 | §3.2 (`log`, `feed`), ADR-007 |
| NFR-01..15 | ADR-001/005 (01–03), §3.3 (06), §4 (07), §7.3 (08), §11–12 (13, 15) |

---

## 15. Fuentes consultadas (oct-2026)

- [Firebase — Cambios en Cloud Storage for Firebase (sept-2024, efectivo feb-2026)](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024)
- [Firebase — Planes de precios (Spark vs Blaze)](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans)
- [Resumen de cambios del free tier de Firebase 2026](https://agentdeals.dev/vendor/firebase)
- [Límites del free tier de Supabase 2026](https://automationatlas.io/answers/supabase-free-tier-limits-2026/)
- [Cloudinary — FAQ del plan Free](https://cloudinary.com/documentation/developer_onboarding_faq_free_plan)
- [Protomaps — PMTiles](https://protomaps.com/about)
