# Tabi Quest — requirements.md

> Spec 1 de 3 (requirements → design → tasks). Estado: **BORRADOR, pendiente de aprobación**.
> Versión 0.4 · 2026-11-19 · Autor: Johan (PO/dev) + Claude (arquitectura/producto)

---

## 0. Decisiones y supuestos de partida

### 0.1 Decisiones confirmadas por Johan (v0.2)

| # | Decisión |
|---|----------|
| D1 | Grupo de **6 personas**. El diseño soporta hasta 12 por si se suma alguien. |
| D2 | Viaje de **~15 días** en noviembre de 2027. Fechas exactas por decidir en la app. |
| D3 | Se carga un **itinerario de ejemplo** (Anexo A) como punto de partida. El grupo lo vota y lo modifica. |
| D4 | Frontend: **el mejor stack para web**, que se elige y justifica en `design.md`. Debe correr en Android y en iPhone. |
| D5 | MVP con **USD 0** de infraestructura. La arquitectura debe poder pasar a planes pagos sin reescribirse cuando haga falta. |
| D6 | **Habrá iPhones** en el grupo: iOS tiene el mismo nivel de soporte que Android. |
| D7 | Itinerario **100 % grupal** (sin subgrupos). Los **imprevistos** durante el viaje son de primera clase: cambiar de plan, agregar una parada no planeada o saltarse algo. |
| D8 | El **grupo aprueba** el itinerario. La app **genera sugerencias** que ayudan a decidir. |
| D9 | (v0.3) **Una sola app y una sola travesía.** La app es un juego desde el día 1: la preparación (nov-2026 → oct-2027) es el **Capítulo 0** y el viaje son los capítulos por ciudad. Proponer, votar, decidir y reservar dan XP; el progreso y el rango se acumulan hasta el viaje. Las "etapas" son dos modos de la misma app, no dos apps. |
| D10 | (v0.3) **Identidad visual de inspiración japonesa y anime, 100 % original.** Dirección base "mezcla": Japón tradicional (papel washi, tinta índigo, sellos hanko) con toques anime (una mascota guía original) y mecánicas de RPG (mundos, niveles, XP). Referencia: prototipo en `docs/prototipo/viaje.html`. |
| D11 | (v0.3) [SUPUESTO] **App con alma de juego**, no un mapa explorable con avatar: pantallas funcionales con narrativa, mapa ilustrado, XP, logros, animaciones y mascota. Cabe en el tiempo libre disponible. |
| D12 | (v0.4) **Nombre: Tabi Quest** (旅 *tabi* = viaje). Repo `johanmos8/Tabi-Quest`; identificador técnico `tabi-quest` (paquete, proyecto demo del emulador y Project ID sugerido de Firebase). |

### 0.2 Supuestos restantes

| # | Supuesto | Por qué importa |
|---|----------|-----------------|
| S1 | 6 miembros (D1); máximo técnico de **12** por grupo. Mayoría = **4 de 6**. | Dimensiona la votación (quórum), el ranking y el free tier. |
| S2 | 15 días (D2); fechas exactas por decidir **en la app** (tablero de decisiones). | El constructor de itinerario debe permitir días sin fecha ("Día 1…N") hasta que se fijen. |
| S3 | Ciudades del itinerario de ejemplo: Tokio, Hakone, Kioto, Nara, Osaka, Hiroshima/Miyajima. Se confirman o cambian **en la app**. | La primera decisión del grupo probablemente sea "¿qué ciudades?". |
| S4 | [SUPUESTO] Presupuesto se registra **sin vuelos** como total principal; los vuelos van en una categoría aparte que se puede incluir o excluir. | Los vuelos desde Colombia pueden pesar casi lo mismo que el resto del viaje y distorsionan la comparación. |
| S5 | [SUPUESTO] Un solo grupo activo por usuario en el MVP (este viaje). El modelo no debe impedir varios grupos más adelante. | Simplifica navegación y permisos. |
| S6 | [SUPUESTO] Todos los miembros tienen smartphone propio con datos o WiFi en Colombia; en Japón al menos 1 eSIM/Pocket WiFi por cada 2 personas. | Define qué tan "offline-first" debe ser la Etapa 2. |
| S7 | [SUPUESTO] Los datos son solo del grupo: nada se publica, nada se comparte en redes desde la app en el MVP. | Privacidad y alcance. |

---

## 1. Visión y objetivos

**Problema.** Un grupo de amigos en Colombia tiene 12 meses para convertir "queremos ir a Japón" en un viaje reservado y coordinado. Hoy eso vive en un chat de WhatsApp: las ideas se pierden, nadie sabe qué está decidido, quién reservó qué ni cuánto va a costar.

**Solución.** Una app web instalable, compartida por el grupo, que se vive como **una sola travesía** con estética japonesa y anime original (D9, D10). La misma app tiene dos modos:
1. **Capítulo 0, la preparación (nov 2026 – oct 2027):** proponer → votar → decidir → agendar → presupuestar → reservar. Cada acción da XP, cada decisión cerrada y cada reserva avanzan el mapa de la preparación, y una mascota guía dice qué toca.
2. **Capítulos 1…N, el viaje (nov 2027):** cada ciudad es un mundo y cada día un nivel; las actividades aprobadas son misiones. Funciona sin conexión. La XP, el rango y los logros vienen acumulados desde la preparación.

**Objetivos medibles**

| ID | Objetivo | Métrica | Meta |
|----|----------|---------|------|
| O1 | Sacar la planeación del chat | % de miembros que proponen o votan al menos 1 vez en el primer mes de uso | ≥ 80 % |
| O2 | Decidir lo estructural a tiempo | Ciudades y fechas cerradas en el tablero de decisiones | antes del **31-ene-2027** [SUPUESTO] |
| O3 | Ninguna reserva crítica se pasa | Ítems críticos del checklist vencidos sin completar | 0 |
| O4 | Presupuesto conocido | Desviación entre presupuesto estimado y gasto real por persona (medido al volver) | ≤ 20 % |
| O5 | Que el modo juego se use | Días del viaje con al menos 1 misión marcada por cada miembro | ≥ 80 % de los días |

---

## 2. Glosario

| Término | Definición |
|---------|------------|
| **Grupo** | El conjunto de miembros que viajan juntos. Tiene un código de invitación y una sola configuración de viaje. |
| **Viaje** | Configuración del grupo: fechas (o duración si aún no hay fechas), ciudades elegidas, moneda base (JPY) y tasas de cambio. |
| **Propuesta** | Idea de un miembro para la wishlist: lugar, comida, actividad, compra o alojamiento. Tiene título, categoría, ciudad, costo estimado, link y foto opcionales. |
| **Voto** | Valoración de un miembro sobre una propuesta: 👍 **Quiero** (+1), 😐 **Me da igual** (0), 👎 **Paso** (−1). Un voto por miembro por propuesta, editable. |
| **Puntaje** | Suma de votos de una propuesta. Base de la priorización automática. |
| **Estado de propuesta** | `Abierta` → `Aprobada` / `Descartada`. Una propuesta aprobada puede agendarse. |
| **Decisión** | Pregunta abierta del grupo (p. ej. "¿JR Pass o pases regionales?") con opciones, votación y fecha de cierre. Al cerrar queda un resultado registrado. |
| **Día** | Unidad del itinerario. Tiene número (Día 1…N), fecha si ya existe, y ciudad base. |
| **Actividad agendada** | Propuesta aprobada colocada en un día, con hora aproximada y orden. |
| **Estado del día** | `Borrador` → `Propuesto` → `Aprobado`. Un día aprobado cambió con el visto bueno de la mayoría del grupo. |
| **Itinerario de ejemplo** | Itinerario de 15 días (Anexo A) que la app trae precargado como borrador para que el grupo no arranque de cero. |
| **Sugerencia** | Recomendación generada por la app a partir de reglas (p. ej. "esta propuesta ya tiene mayoría", "el Día 4 está sobrecargado"). Nunca cambia nada sin que alguien la acepte. |
| **Imprevisto** | Cambio decidido en el momento durante el viaje: una parada no planeada ("paramos a comer en Z"), un cambio de destino o saltarse una actividad. |
| **Traslado** | Tramo entre dos actividades consecutivas con duración y costo estimados. |
| **Ítem de reserva** | Tarea del checklist (vuelo, hotel, entrada, seguro…) con responsable, fecha límite, estado y costo. |
| **Responsable** | Miembro asignado a un ítem de reserva o a una propuesta. |
| **Travesía** | La experiencia completa de la app como juego, desde la creación del grupo hasta el regreso (D9). |
| **Capítulo 0 / Preparación** | Primera parte de la travesía: la planeación en Colombia. Avanza por **hitos de preparación** (ciudades decididas, fechas, vuelos, alojamiento…). |
| **Hito de preparación** | Meta del Capítulo 0 que se cumple sola a partir de los datos (p. ej. la decisión "¿Qué ciudades?" cerrada). |
| **Mascota guía** | Personaje original de la app (una kitsune) que da avisos y celebra logros en burbujas de diálogo. Nunca bloquea una acción. |
| **Mundo** | En modo juego, cada **ciudad** del viaje. |
| **Nivel** | En modo juego, cada **día** del itinerario dentro de su mundo. |
| **Misión principal** | Actividad agendada del itinerario, vista en modo juego. Es para todo el grupo. |
| **Side quest** | Misión opcional que no está en el itinerario (p. ej. "probar un melon pan de konbini"). Puede ser del grupo o personal. |
| **XP** | Puntos de experiencia que gana un jugador al participar en la preparación (proponer, votar, decidir, reservar) y al completar misiones y logros en el viaje. |
| **Nivel de jugador** | Rango que se sube al acumular XP. No confundir con "Nivel" (día). En la UI: "Rango" [SUPUESTO para evitar ambigüedad]. |
| **Logro** | Medalla por cumplir una condición (p. ej. "10 templos visitados"). |
| **Ranking** | Clasificación amistosa por XP entre los miembros. |
| **Inventario** | Checklist diario de objetos personales (pasaporte, IC card, efectivo, cargador…). |
| **Bitácora** | Fotos y notas del grupo, agrupadas por día. |
| **Skin** | Tema visual elegido por cada usuario (Tradicional, Anime, JRPG). Cambia la presentación y los textos, no los datos. |
| **Ruta otaku** | Conjunto de side quests temáticas que se activan con la skin Anime. |
| **Organizador** | Rol con permisos de administración del grupo. |

---

## 3. Personas y roles

### 3.1 Personas

- **Johan — organizador y dev.** Crea el grupo, configura el viaje, empuja las decisiones. Quiere que la app lo libere de ser "el que pregunta en el chat".
- **Miembro entusiasta.** Propone mucho (anime, comida), vota todo, quiere ver el itinerario armado.
- **Miembro ocupado.** Entra una vez por semana o menos. Necesita ver en 30 segundos qué le toca votar o reservar.
- **Invitado de solo lectura (opcional).** Familiar o pareja que quiere ver el plan y el viaje en vivo sin poder cambiar nada.

### 3.2 Matriz de permisos

| Acción | Organizador | Miembro | Invitado |
|--------|:-:|:-:|:-:|
| Ver todo el contenido del grupo | ✅ | ✅ | ✅ |
| Crear/editar sus propias propuestas, votos, notas, fotos | ✅ | ✅ | ❌ |
| Editar/eliminar propuestas de otros | ✅ | ❌ | ❌ |
| Aprobar/descartar propuestas manualmente | ✅ | ❌ | ❌ |
| Crear decisiones | ✅ | ✅ | ❌ |
| Cerrar decisiones antes de su fecha | ✅ | ❌ | ❌ |
| Editar el itinerario | ✅ | ✅ [SUPUESTO] | ❌ |
| Crear/asignar ítems de reserva | ✅ | ✅ | ❌ |
| Ver montos de presupuesto | ✅ | ✅ | ❌ [SUPUESTO] |
| Configurar viaje (fechas, ciudades, tasas) | ✅ | ❌ | ❌ |
| Invitar / regenerar código / expulsar miembros | ✅ | ❌ | ❌ |
| Ganar XP y aparecer en el ranking | ✅ | ✅ | ❌ |

Puede haber más de un organizador.

---

## 4. Requisitos funcionales

Convenciones:
- ID: `REQ-<ÉPICA>-<nn>`. Cada user story agrupa criterios EARS numerados `.1`, `.2`…
- Prioridad MoSCoW: **M** (Must), **S** (Should), **C** (Could), **W** (Won't, por ahora).
- Hito: M1…M6 según el plan del prompt (se detalla en `tasks.md`).
- EARS: *Ubicuo* (THE SYSTEM SHALL), *Evento* (WHEN), *Estado* (WHILE), *No deseado* (IF … THEN), *Opcional* (WHERE).

---

### Épica ACC — Grupo y acceso

> No estaba en la lista del prompt, pero sin esto no hay nada más. Se separa para que el MVP sea explícito.

**REQ-ACC-01 · Crear el grupo** — M · M1
*Como organizador, quiero crear el grupo del viaje para empezar a invitar amigos.*
1. WHEN un usuario autenticado crea un grupo con nombre, THE SYSTEM SHALL crear el grupo, asignarle el rol Organizador y generar un código de invitación de 6 caracteres alfanuméricos sin caracteres ambiguos (0/O, 1/I/L).
2. WHEN se crea el grupo, THE SYSTEM SHALL crear un Viaje con moneda base JPY, duración por defecto de 15 días [S2, D2] y la lista de ciudades candidatas de [S3].

**REQ-ACC-02 · Invitar por link o código** — M · M1
*Como organizador, quiero compartir un link o código por WhatsApp para que mis amigos entren sin fricción.*
1. THE SYSTEM SHALL ofrecer un link de invitación que contenga el código y un botón "Compartir" que use el menú nativo de compartir del teléfono cuando esté disponible.
2. WHEN una persona abre el link de invitación sin sesión, THE SYSTEM SHALL pedirle iniciar sesión y, al terminar, unirla al grupo sin volver a pedir el código.
3. WHEN una persona ingresa un código válido, THE SYSTEM SHALL unirla al grupo con rol Miembro.
4. IF el código no existe o fue regenerado, THEN THE SYSTEM SHALL mostrar "Código inválido o vencido" y no revelar si el grupo existe.
5. WHEN el organizador regenera el código, THE SYSTEM SHALL invalidar el código anterior inmediatamente sin afectar a los miembros actuales.
6. IF el grupo ya tiene 12 miembros [S1], THEN THE SYSTEM SHALL rechazar nuevas uniones y avisar al organizador.

**REQ-ACC-03 · Login simple** — M · M1
*Como miembro, quiero entrar sin crear otra contraseña.*
1. THE SYSTEM SHALL permitir iniciar sesión con Google y con enlace mágico por correo (sin contraseña). Ambos funcionan igual en Android y en iPhone (D6).
   > Iniciar sesión con Apple queda como **Won't** en el MVP: exige el Apple Developer Program (USD 99/año) y rompe D5. El enlace mágico funciona con cualquier correo, incluido iCloud.
2. WHILE la sesión esté vigente, THE SYSTEM SHALL mantener al usuario autenticado entre aperturas de la app durante al menos 30 días.
3. WHEN un usuario entra por primera vez, THE SYSTEM SHALL pedirle un apodo (2–20 caracteres) y un avatar elegido de un set original de la app.

**REQ-ACC-04 · Gestionar miembros** — S · M1
1. WHEN el organizador expulsa a un miembro, THE SYSTEM SHALL revocar su acceso al grupo en la siguiente sincronización y conservar su contenido histórico atribuido a "Ex miembro (apodo)".
2. WHEN el organizador promueve a un miembro a organizador, THE SYSTEM SHALL otorgarle todos los permisos de Organizador.
3. IF el único organizador intenta salir del grupo, THEN THE SYSTEM SHALL exigir que antes promueva a otro miembro.

**REQ-ACC-05 · Invitado de solo lectura** — C · M3
1. WHERE el organizador habilite invitados, THE SYSTEM SHALL generar un link de invitado separado que otorgue rol Invitado.
2. WHILE un usuario tenga rol Invitado, THE SYSTEM SHALL ocultar todos los controles de edición y los montos de presupuesto.

---

### Épica PLAN — Planeación colaborativa (wishlist, votación, decisiones)

**REQ-PLAN-01 · Proponer** — M · M1
*Como miembro, quiero proponer un lugar, comida o actividad con el mínimo esfuerzo.*
1. THE SYSTEM SHALL permitir crear una propuesta con: título (obligatorio), categoría (obligatoria), ciudad, costo estimado, link, foto y nota.
2. THE SYSTEM SHALL ofrecer las categorías: Lugar/turismo, Templo/santuario, Comida, Anime/otaku, Naturaleza, Vida nocturna, Compras, Experiencia, Alojamiento, Otro. [SUPUESTO: lista editable por el organizador en S]
3. WHEN una propuesta se crea sin ciudad, THE SYSTEM SHALL asignarle la ciudad "Por definir".
4. WHEN el usuario pega un link, THE SYSTEM SHALL intentar completar título e imagen a partir de la vista previa del link; IF no lo logra en 5 s, THEN THE SYSTEM SHALL dejar los campos editables vacíos sin bloquear el guardado.
5. WHEN el costo estimado se ingresa, THE SYSTEM SHALL aceptarlo en JPY, COP o USD y guardarlo normalizado en JPY con la tasa vigente (ver REQ-PRES-05).
6. THE SYSTEM SHALL permitir crear una propuesta llenando solo título y categoría en menos de 20 segundos.
7. WHEN una propuesta se crea, THE SYSTEM SHALL registrar autor y fecha, y mostrarla a todos los miembros en tiempo real (ver NFR-04).

**REQ-PLAN-02 · Compartir a la app desde otra app** — C · M6
1. WHERE el sistema operativo lo soporte, THE SYSTEM SHALL aparecer como destino de "Compartir" para links (p. ej. desde Instagram, TikTok, Google Maps) y abrir el formulario de propuesta con el link precargado.

**REQ-PLAN-03 · Votar** — M · M1
*Como miembro, quiero votar rápido las propuestas para que se note qué quiere el grupo.*
1. THE SYSTEM SHALL permitir a cada Miembro/Organizador emitir un voto por propuesta: Quiero (+1), Me da igual (0) o Paso (−1).
2. WHEN un miembro cambia su voto, THE SYSTEM SHALL reemplazar el anterior (nunca acumular).
3. THE SYSTEM SHALL mostrar en cada propuesta el puntaje y el desglose de votos con los avatares de quién votó qué. [SUPUESTO: votos públicos dentro del grupo; ver P-G6]
4. THE SYSTEM SHALL ofrecer una vista "Por votar" que muestre solo las propuestas abiertas que el usuario no ha votado, una por pantalla, con gestos o botones grandes para votar.
5. IF el usuario es autor de la propuesta, THEN THE SYSTEM SHALL registrar automáticamente su voto como Quiero (+1), editable.

**REQ-PLAN-04 · Priorización y aprobación por el grupo** — M · M1
> Regla (D8): **el grupo aprueba con sus votos**. El organizador solo interviene en empates o casos especiales.
1. THE SYSTEM SHALL ordenar la wishlist por defecto por puntaje descendente; en empate, por número de votos "Quiero"; en segundo empate, por fecha de creación (más antigua primero).
2. WHEN una propuesta abierta tiene votos "Quiero" de la **mayoría del grupo** (4 de 6) y ningún "Paso", THE SYSTEM SHALL marcarla como `Aprobada` y notificarlo en el feed.
3. WHEN una propuesta tiene votos "Paso" de la mayoría del grupo, THE SYSTEM SHALL marcarla como `Descartada`.
4. IF una propuesta tiene votos de todos los miembros y no cumple 04.2 ni 04.3, THEN THE SYSTEM SHALL marcarla "Sin consenso" y generar una sugerencia para el organizador: aprobar, descartar o convertirla en decisión del tablero.
5. THE SYSTEM SHALL permitir al organizador aprobar, descartar o reabrir manualmente cualquier propuesta, registrando quién y cuándo y mostrándolo en el feed.
6. WHEN cambia el número de miembros del grupo, THE SYSTEM SHALL recalcular la mayoría sin revertir propuestas ya aprobadas o descartadas.
7. THE SYSTEM SHALL permitir al organizador ajustar el umbral de mayoría (por defecto mitad + 1).

**REQ-PLAN-05 · Explorar la wishlist** — M · M1
1. THE SYSTEM SHALL permitir filtrar por ciudad, categoría, estado y autor, y combinar filtros.
2. THE SYSTEM SHALL permitir ordenar por puntaje, costo y fecha de creación.
3. THE SYSTEM SHALL mostrar el costo de cada propuesta en JPY y, debajo, su equivalente en COP (y USD si el usuario lo activa).

**REQ-PLAN-06 · Comentar propuestas** — S · M2
1. THE SYSTEM SHALL permitir comentarios de texto en cada propuesta, con autor y hora.
2. WHEN alguien comenta una propuesta que yo creé, THE SYSTEM SHALL notificarme según mis preferencias de notificación (REQ-RES-04).

**REQ-PLAN-07 · Detectar duplicados** — C · M2
1. WHEN un miembro crea una propuesta cuyo título o link coincide con otra existente (comparación normalizada sin acentos ni mayúsculas, o mismo link), THE SYSTEM SHALL advertirlo y ofrecer votar la existente en vez de duplicar.

**REQ-PLAN-08 · Tablero de decisiones** — M · M1
*Como grupo, queremos cerrar preguntas abiertas (fechas, ciudades, JR Pass) con un voto con fecha límite.*
1. THE SYSTEM SHALL permitir crear una decisión con: pregunta, descripción, 2–10 opciones, tipo de voto (una opción / varias opciones) y fecha de cierre.
2. WHILE una decisión esté abierta, THE SYSTEM SHALL mostrar el conteo actual y quién falta por votar.
3. WHEN llega la fecha de cierre, THE SYSTEM SHALL cerrar la decisión, registrar la opción ganadora y bloquear nuevos votos.
4. IF al cerrar hay empate, THEN THE SYSTEM SHALL marcar la decisión como "Empate — decide el organizador" y notificar a los organizadores.
5. WHEN todos los miembros votaron antes de la fecha de cierre, THE SYSTEM SHALL permitir al organizador cerrarla anticipadamente.
6. THE SYSTEM SHALL mostrar una pestaña "Decidido" con el historial de decisiones cerradas y su resultado.
7. WHEN se crea el grupo, THE SYSTEM SHALL sugerir (sin crear automáticamente) estas decisiones semilla: ciudades del viaje, fechas exactas, presupuesto objetivo por persona, tipo de alojamiento, JR Pass vs pases regionales, eSIM vs Pocket WiFi.
8. WHEN se cierra una decisión de tipo "ciudades" o "fechas", THE SYSTEM SHALL ofrecer al organizador aplicar el resultado a la configuración del Viaje con un toque. [S]

**REQ-PLAN-09 · Asignar responsable a una propuesta** — S · M2
1. THE SYSTEM SHALL permitir asignar un responsable a una propuesta aprobada (p. ej. "investiga horarios y precio").

---

### Épica ITIN — Itinerario

**REQ-ITIN-01 · Estructura de días** — M · M2
1. THE SYSTEM SHALL generar N días (N = duración del viaje) numerados "Día 1…N".
2. WHERE el viaje tenga fecha de inicio, THE SYSTEM SHALL mostrar también la fecha y el día de la semana de cada día.
3. THE SYSTEM SHALL permitir asignar a cada día una ciudad base (incluido "En tránsito").
4. WHEN el organizador cambia la duración y hay actividades en días que dejarían de existir, THE SYSTEM SHALL pedir confirmación y moverlas a "Sin agendar" en lugar de borrarlas.

**REQ-ITIN-02 · Agendar actividades** — M · M2
*Como miembro, quiero arrastrar actividades aprobadas a los días para armar el plan.*
1. THE SYSTEM SHALL mostrar un panel "Sin agendar" con las propuestas aprobadas, filtrable por ciudad.
2. THE SYSTEM SHALL permitir mover una actividad a un día y reordenarla dentro del día mediante arrastrar y soltar en pantalla táctil.
3. THE SYSTEM SHALL ofrecer una alternativa sin arrastre (menú "Mover a día…" y botones subir/bajar) por accesibilidad.
4. THE SYSTEM SHALL permitir a cada actividad agendada: hora de inicio aproximada (o franja Mañana/Tarde/Noche), duración estimada y nota.
5. IF se agenda una actividad cuya ciudad no coincide con la ciudad base del día, THEN THE SYSTEM SHALL mostrar una advertencia visible (sin bloquear).
6. THE SYSTEM SHALL permitir agendar la misma propuesta en más de un día solo si el usuario lo confirma explícitamente.
7. THE SYSTEM SHALL permitir agregar al itinerario elementos que no vienen de la wishlist (traslado largo, check-in, tiempo libre).

**REQ-ITIN-03 · Traslados** — S · M2
1. WHEN dos actividades consecutivas de un día tienen ubicación, THE SYSTEM SHALL mostrar entre ellas un traslado con duración estimada en transporte público o a pie.
2. IF no se puede calcular el traslado automáticamente, THEN THE SYSTEM SHALL permitir ingresar duración y costo manualmente.
3. THE SYSTEM SHALL sumar en el resumen del día el tiempo total en traslados.
4. IF la suma de duraciones de actividades y traslados de un día supera 12 horas, THEN THE SYSTEM SHALL marcar el día como "Día sobrecargado".

> [SUPUESTO] El cálculo automático de traslados depende de la API de mapas elegida en `design.md` y de su free tier. El manual (ITIN-03.2) es el mínimo garantizado.

**REQ-ITIN-04 · Costo por día** — M · M2
1. THE SYSTEM SHALL mostrar por día el costo estimado por persona (actividades + traslados + comida estimada + alojamiento de esa noche) en JPY y COP.

**REQ-ITIN-05 · Vista de mapa por día** — S · M2
1. THE SYSTEM SHALL mostrar en un mapa las actividades del día en orden, numeradas.
2. THE SYSTEM SHALL permitir abrir cualquier actividad en la app de mapas del teléfono (Google Maps / Apple Maps) para navegar.

**REQ-ITIN-06 · Ubicación y dirección en japonés** — M · M2
1. THE SYSTEM SHALL permitir guardar por propuesta/actividad: coordenadas, dirección en alfabeto latino y dirección en japonés.
2. WHEN se pega un link de Google Maps en una propuesta, THE SYSTEM SHALL intentar extraer coordenadas y nombre. [S]

**REQ-ITIN-07 · Conflictos de edición del itinerario** — M · M2
1. WHEN dos miembros mueven la misma actividad casi al mismo tiempo, THE SYSTEM SHALL conservar un único resultado consistente para todos y mostrar al otro usuario que la actividad fue movida por X.
2. THE SYSTEM SHALL registrar un historial de cambios del itinerario (quién movió qué, cuándo) consultable por cualquier miembro. [S]

**REQ-ITIN-08 · Itinerario de ejemplo precargado** — M · M1 (como propuestas) / M2 (como días)
*Como grupo, queremos partir de un plan razonable en vez de una hoja en blanco.*
1. WHEN se crea el grupo, THE SYSTEM SHALL ofrecer al organizador cargar el itinerario de ejemplo del Anexo A.
2. WHEN se carga el ejemplo en M1, THE SYSTEM SHALL crear cada actividad como **propuesta abierta**, marcada "Del itinerario de ejemplo", con ciudad, categoría y costo estimado, para que el grupo la vote igual que las demás.
3. WHEN existe el constructor de itinerario (M2), THE SYSTEM SHALL ubicar las propuestas aprobadas del ejemplo en su día sugerido, con los días en estado `Borrador`.
4. THE SYSTEM SHALL permitir eliminar todo el ejemplo con una acción del organizador y confirmación.

**REQ-ITIN-09 · Aprobación del itinerario por el grupo** — M · M2
*Como grupo, queremos que el plan de cada día lo validemos todos, no una sola persona.*
1. THE SYSTEM SHALL manejar por día los estados `Borrador` → `Propuesto` → `Aprobado`.
2. WHEN un miembro marca un día como `Propuesto`, THE SYSTEM SHALL pedir a cada miembro que vote 👍 / 👎 sobre ese día y notificarlo.
3. WHEN un día propuesto recibe 👍 de la mayoría del grupo, THE SYSTEM SHALL marcarlo `Aprobado`.
4. WHEN alguien modifica un día `Aprobado` durante la Etapa 1, THE SYSTEM SHALL devolverlo a `Propuesto`, conservar los votos como referencia y avisar al grupo del cambio.
5. THE SYSTEM SHALL mostrar el avance general: "9 de 15 días aprobados".
6. WHILE el viaje esté en curso (Etapa 2), THE SYSTEM SHALL **no** exigir aprobación para cambios en el día: aplican los imprevistos (ITIN-10).

**REQ-ITIN-10 · Imprevistos durante el viaje** — M · M4 (base) / M6 (offline completo)
*Como grupo, queremos cambiar de plan en el momento ("paramos a comer en Z", "hoy mejor vamos a X") sin que la app estorbe.*
1. THE SYSTEM SHALL permitir agregar una **parada no planeada** al día actual en ≤ 3 toques: nombre (obligatorio), categoría y foto/nota opcionales; la ubicación actual se adjunta solo si el usuario tiene el permiso concedido.
2. WHEN se agrega una parada no planeada, THE SYSTEM SHALL insertarla en el itinerario del día en la posición actual (por hora), visible para todo el grupo, y marcarla como "Imprevisto".
3. THE SYSTEM SHALL permitir **saltar** una actividad del día con motivo opcional (cansancio, clima, cerrado, sin tiempo); WHEN se salta, THE SYSTEM SHALL enviarla a "Pendientes del viaje" y sugerir días restantes de la misma ciudad donde quepa.
4. THE SYSTEM SHALL permitir **cambiar el destino** de una actividad por otra (de la wishlist o nueva) conservando el horario.
5. WHEN cambia el día por un imprevisto, THE SYSTEM SHALL recalcular horas estimadas y traslados de lo que resta del día y avisar si ya no cabe algo con reserva (ver RES-06).
6. IF una actividad saltada tiene una reserva con hora fija, THEN THE SYSTEM SHALL pedir confirmación antes de saltarla y mostrar el costo que se perdería.
7. THE SYSTEM SHALL permitir todas las acciones de este requisito sin conexión (OFF-01.3).
8. THE SYSTEM SHALL otorgar XP por paradas no planeadas completadas (logro tipo "Explorador") y **no restar** XP por actividades saltadas.
9. THE SYSTEM SHALL registrar el itinerario **planeado** y el **real** por separado para compararlos en la bitácora del día. [S]

**REQ-ITIN-11 · Sugerencias generadas por la app** — S · M2
*Como grupo, queremos que la app nos diga qué falta o qué está mal, sin decidir por nosotros.*
1. THE SYSTEM SHALL generar sugerencias por reglas a partir de los datos del grupo, como mínimo:
   - Una propuesta aprobada en la ciudad X sin agendar, cuando existen días en X con espacio.
   - Un día sobrecargado (ITIN-03.4) o un día sin actividades.
   - Un día con actividades de más de una ciudad sin traslado entre ellas.
   - Una propuesta con mayoría a la que le falta 1 voto ("falta que voten A y B").
   - Una actividad que requiere reserva sin ítem en el checklist.
   - Un día cuyo costo supera el promedio diario objetivo en más de 30 %.
2. THE SYSTEM SHALL mostrar cada sugerencia con acciones "Aplicar" y "Descartar"; IF el usuario la descarta, THEN THE SYSTEM SHALL no repetirla mientras los datos que la generaron no cambien.
3. THE SYSTEM SHALL no aplicar ninguna sugerencia sin acción de un miembro.
4. WHERE en el futuro se integre un modelo de IA para sugerir planes, THE SYSTEM SHALL tratarlo como otra fuente de sugerencias con las mismas reglas 11.2 y 11.3. [C — fuera del MVP por D5]

---

### Épica PRES — Presupuesto

**REQ-PRES-01 · Categorías de gasto** — M · M2
1. THE SYSTEM SHALL manejar las categorías: Vuelos, Alojamiento, Transporte interno, Comida, Entradas/actividades, Compras, Conectividad, Seguro y trámites, Otros.
2. THE SYSTEM SHALL tratar la categoría Vuelos como separada y permitir ver totales con y sin vuelos [S4].

**REQ-PRES-02 · Presupuesto estimado por persona** — M · M2
1. THE SYSTEM SHALL calcular el estimado por persona a partir de: costos de actividades agendadas, ítems de reserva con costo, y montos estimados manuales por categoría (p. ej. comida: ¥X por día).
2. THE SYSTEM SHALL mostrar el total por persona y por categoría en JPY, COP y USD.
3. WHERE el grupo haya fijado un presupuesto objetivo por persona (decisión REQ-PLAN-08), THE SYSTEM SHALL mostrar el estimado contra el objetivo con una barra de progreso.
4. IF el estimado supera el objetivo, THEN THE SYSTEM SHALL resaltar el exceso y las 3 categorías que más aportan.

**REQ-PRES-03 · Costos compartidos vs individuales** — S · M2
1. THE SYSTEM SHALL permitir marcar un costo como "por persona" o "total del grupo"; los totales del grupo se dividen entre los participantes.
2. ~~Costos que aplican solo a algunos miembros~~ → **Won't** en v0.2: el itinerario es 100 % grupal (D7).

**REQ-PRES-04 · Ahorro mensual sugerido** — C · M2
1. WHERE exista un objetivo por persona, THE SYSTEM SHALL mostrar cuánto debería ahorrar cada persona por mes hasta la fecha del viaje, en COP.

**REQ-PRES-05 · Tasas de cambio** — M · M1
1. THE SYSTEM SHALL mantener tasas JPY→COP y JPY→USD actualizadas al menos una vez al día desde una fuente pública gratuita.
2. THE SYSTEM SHALL mostrar la fecha de la última actualización de la tasa junto a cualquier conversión.
3. IF no se puede obtener la tasa (offline o falla de la fuente), THEN THE SYSTEM SHALL usar la última tasa guardada e indicarlo.
4. THE SYSTEM SHALL permitir al organizador fijar una tasa manual de planeación que reemplace la automática (p. ej. para presupuestar con margen). [S]

**REQ-PRES-06 · Registro de gasto real** — C · M6
1. WHERE el viaje esté en curso, THE SYSTEM SHALL permitir registrar gastos reales por categoría y compararlos con lo estimado.

> Dividir cuentas entre amigos (quién le debe a quién) queda **fuera de alcance**; ver §8.

---

### Épica RES — Reservas y recordatorios

**REQ-RES-01 · Checklist de reservas** — M · M3
*Como grupo, queremos ver qué falta reservar, quién lo hace y para cuándo.*
1. THE SYSTEM SHALL permitir crear ítems de reserva con: título, tipo, responsable(s), fecha límite, estado (Pendiente / En curso / Reservado / No aplica), costo, link, número de confirmación y archivo adjunto opcional.
2. THE SYSTEM SHALL ofrecer una plantilla inicial que el organizador puede aplicar con un toque, con estos ítems: Vuelos, Visa/requisitos de entrada [verificar requisitos para pasaporte colombiano, ver P-G9], Pasaporte vigente, Alojamiento por ciudad, JR Pass o pases regionales, Seguro de viaje, eSIM/Pocket WiFi, Museo Ghibli, teamLab, Restaurantes con reserva, Tarjeta IC (Suica/PASMO/ICOCA).
3. THE SYSTEM SHALL permitir marcar un ítem como "crítico" (si se pasa, se pierde: p. ej. entradas que se agotan).
4. THE SYSTEM SHALL ordenar el checklist por fecha límite y resaltar: vencidos (rojo), vencen en ≤ 7 días (ámbar).
5. THE SYSTEM SHALL permitir ver "Mis reservas": solo los ítems donde soy responsable.

> [SUPUESTO] Las fechas límite de la plantilla (p. ej. "las entradas del Museo Ghibli salen a la venta aproximadamente un mes antes") son orientativas y cada responsable debe verificarlas en la fuente oficial. La app no promete fechas de apertura de venta.

**REQ-RES-02 · Asignación de responsables** — M · M3
1. THE SYSTEM SHALL permitir asignar uno o más responsables a cada ítem.
2. WHEN se asigna un responsable, THE SYSTEM SHALL notificarle.
3. IF un ítem crítico no tiene responsable 30 días antes de su fecha límite, THEN THE SYSTEM SHALL notificar a los organizadores.

**REQ-RES-03 · Recordatorios** — M · M3
1. WHEN faltan 14, 7 y 1 días para la fecha límite de un ítem no completado, THE SYSTEM SHALL notificar a sus responsables.
2. WHEN un ítem vence sin completarse, THE SYSTEM SHALL notificar a responsables y organizadores, y repetir cada 3 días hasta que cambie de estado. [SUPUESTO]
3. IF las notificaciones push no están disponibles en el dispositivo del usuario, THEN THE SYSTEM SHALL enviar el recordatorio por correo.
4. THE SYSTEM SHALL mostrar en la pantalla de inicio un resumen "Te toca": votos pendientes, decisiones por cerrar y reservas próximas del usuario.

**REQ-RES-04 · Preferencias de notificación** — S · M3
1. THE SYSTEM SHALL permitir a cada usuario activar/desactivar por tipo: nuevas propuestas, decisiones nuevas/por cerrar, recordatorios de reserva, comentarios, actividad del juego.
2. THE SYSTEM SHALL agrupar notificaciones de nuevas propuestas en un resumen diario como máximo, por defecto. [SUPUESTO: para no saturar]

**REQ-RES-05 · Documentos de reserva** — S · M3
1. THE SYSTEM SHALL permitir adjuntar a un ítem un PDF o imagen (confirmación, voucher) de hasta 5 MB.
2. WHERE el usuario lo marque como "necesario en el viaje", THE SYSTEM SHALL dejar ese adjunto disponible sin conexión (ver OFF).

**REQ-RES-06 · Vínculo reserva ↔ itinerario** — S · M3
1. THE SYSTEM SHALL permitir vincular un ítem de reserva a una actividad agendada o a un día, y mostrar en el itinerario el estado de la reserva.
2. IF una actividad agendada requiere reserva y su ítem no está en estado Reservado, THEN THE SYSTEM SHALL mostrar un indicador en el itinerario.

---

### Épica GAME — Gamificación (toda la travesía)

> v0.3: el juego ya no empieza en el viaje (D9). GAME-09 a GAME-11 cubren el Capítulo 0 (preparación) y llegan en M2; GAME-01 a GAME-08 siguen siendo el modo viaje (M4).

**REQ-GAME-01 · Mapa de mundos y niveles** — M · M4
1. THE SYSTEM SHALL mostrar un mapa de mundo donde cada ciudad del viaje es un Mundo, en el orden del itinerario.
2. THE SYSTEM SHALL mostrar dentro de cada Mundo sus Niveles (días) con estado: bloqueado (futuro), en curso (hoy), completado (pasado).
3. WHEN un día termina, THE SYSTEM SHALL marcar su Nivel como completado y mostrar un resumen: misiones hechas/total y XP ganada por el grupo.
4. WHILE el viaje no haya empezado, THE SYSTEM SHALL permitir ver el mapa de mundos en modo "vista previa".

**REQ-GAME-02 · Misiones principales y side quests** — M · M4
1. THE SYSTEM SHALL convertir automáticamente cada actividad agendada en una Misión principal del Nivel correspondiente.
2. THE SYSTEM SHALL permitir a cualquier miembro crear side quests para un Nivel, un Mundo o para todo el viaje, marcadas como "del grupo" o "personal".
3. THE SYSTEM SHALL incluir una lista curada de side quests sugeridas por ciudad (p. ej. "comer en un izakaya", "probar 3 sabores de KitKat"), con contenido propio de la app.

**REQ-GAME-03 · Completar misión** — M · M4
1. WHEN un jugador marca una misión como completada, THE SYSTEM SHALL registrar fecha/hora, sumar la XP correspondiente y mostrar una animación de recompensa acorde a su skin.
2. THE SYSTEM SHALL permitir adjuntar una foto opcional al completar.
3. WHEN una misión principal se completa, THE SYSTEM SHALL permitir que cada miembro presente la marque para sí mismo; THE SYSTEM SHALL permitir que un jugador marque "lo hicimos todos" para los miembros que seleccione. [SUPUESTO: evita que 8 personas tengan que tocar el mismo botón]
4. WHEN una misión se completa, THE SYSTEM SHALL reflejarlo a todos los miembros en la siguiente sincronización (ver OFF y NFR-04).
5. THE SYSTEM SHALL permitir deshacer una misión completada hasta 24 horas después, revirtiendo la XP.

**REQ-GAME-04 · XP, rango y logros** — M · M4
1. THE SYSTEM SHALL otorgar XP por misión principal, side quest y logro, con valores definidos en `design.md`.
2. THE SYSTEM SHALL calcular el rango del jugador a partir de su XP acumulada.
3. THE SYSTEM SHALL otorgar logros cuando se cumplan sus condiciones (p. ej. visitar N templos, completar todas las misiones de un Nivel, primera foto en la bitácora).
4. WHEN un jugador desbloquea un logro o sube de rango, THE SYSTEM SHALL mostrarlo al jugador y publicarlo en el feed del grupo.

**REQ-GAME-05 · Ranking** — S · M4
1. THE SYSTEM SHALL mostrar un ranking del grupo por XP total (preparación + viaje) y, durante el viaje, por XP del día.
2. THE SYSTEM SHALL permitir a cada jugador ocultarse del ranking sin perder su XP. [SUPUESTO]

**REQ-GAME-06 · Anti-trampa entre amigos** — S · M4
1. IF un jugador completa más de 10 misiones en 10 minutos, THEN THE SYSTEM SHALL marcar esas completaciones como "por revisar" visibles para el grupo, sin bloquearlas.
2. WHERE el jugador haya concedido permiso de ubicación, THE SYSTEM SHALL registrar si estaba a menos de 500 m de la misión al completarla y mostrar un sello "verificado" en ese caso. [SUPUESTO: sin ubicación no se penaliza]
3. THE SYSTEM SHALL permitir a cualquier miembro objetar una completación; WHEN la mayoría de los demás miembros la objeta, THE SYSTEM SHALL anular su XP.

**REQ-GAME-07 · Inventario diario** — M · M4
1. THE SYSTEM SHALL ofrecer un checklist personal de inventario con ítems por defecto: pasaporte, tarjeta IC, efectivo en yenes, tarjeta bancaria, cargador/power bank, eSIM/Pocket WiFi, pase de tren del día.
2. THE SYSTEM SHALL permitir a cada usuario agregar, quitar y reordenar sus ítems.
3. WHEN empieza un nuevo día del viaje, THE SYSTEM SHALL reiniciar las marcas del inventario y mostrarlo como primera pantalla del día hasta que se complete o se descarte. [SUPUESTO]

**REQ-GAME-08 · Activación de la Etapa 2** — M · M4
1. WHEN llega la fecha de inicio del viaje (hora de Japón), THE SYSTEM SHALL cambiar la pantalla de inicio al modo viaje.
2. THE SYSTEM SHALL permitir al organizador activar el modo viaje manualmente para pruebas o ensayos.
3. THE SYSTEM SHALL manejar todas las fechas del modo viaje en zona horaria Asia/Tokyo.

**REQ-GAME-09 · XP de la preparación** — M · M2
1. THE SYSTEM SHALL otorgar XP por participar en la preparación: crear propuestas, votar propuestas y decisiones, tener propuestas aprobadas, aprobar días del itinerario y completar ítems de reserva como responsable, con valores definidos en `design.md`.
2. THE SYSTEM SHALL calcular esa XP a partir de los datos que ya existen (propuestas, votos, decisiones, días, reservas), de modo que la participación anterior a esta función también cuente.
3. THE SYSTEM SHALL mostrar en Inicio la XP, el rango y el progreso hacia el siguiente rango de cada jugador.
4. THE SYSTEM SHALL NOT otorgar XP por votar las propias propuestas ni por propuestas eliminadas.

**REQ-GAME-10 · Mapa de la preparación (Capítulo 0)** — M · M2
1. THE SYSTEM SHALL mostrar el Capítulo 0 como un camino ilustrado de Colombia a Japón con hitos de preparación: grupo completo, ciudades decididas, fechas decididas, presupuesto objetivo, itinerario aprobado, vuelos reservados, alojamiento reservado y "Preparar para el viaje".
2. THE SYSTEM SHALL marcar cada hito como cumplido automáticamente a partir de los datos (decisión cerrada, días aprobados, ítems de reserva completados), sin que nadie lo marque a mano.
3. WHEN se cumple un hito, THE SYSTEM SHALL celebrarlo a todo el grupo y publicarlo en el feed.
4. WHILE un hito dependa de una función que aún no existe (p. ej. reservas antes de M3), THE SYSTEM SHALL mostrarlo como "próximamente".

**REQ-GAME-11 · Mascota guía** — S · M2
1. THE SYSTEM SHALL incluir una mascota guía original (SKIN-04) que muestre en Inicio, en una burbuja, el aviso más relevante para el usuario (votos pendientes, decisiones por cerrar, reservas por vencer y, en el viaje, consejos del día).
2. THE SYSTEM SHALL usar la mascota para celebrar logros, subidas de rango e hitos, con textos que cambian según la skin.
3. THE SYSTEM SHALL permitir ocultar la mascota desde el perfil. [SUPUESTO]

---

### Épica SKIN — Temas / skins

**REQ-SKIN-01 · Elegir skin** — M (Tradicional) / S (Anime) / S (JRPG) · M1 (Tradicional), M5 (Anime y JRPG)
1. THE SYSTEM SHALL ofrecer tres skins: Tradicional, Anime y JRPG.
2. THE SYSTEM SHALL permitir a cada usuario cambiar su skin en cualquier momento desde su perfil, sin recargar la app ni perder datos.
3. THE SYSTEM SHALL recordar la skin elegida por usuario y aplicarla en todos sus dispositivos.
4. THE SYSTEM SHALL mostrar a todos los usuarios el mismo contenido compartido, independientemente de su skin.
5. THE SYSTEM SHALL usar la skin Tradicional por defecto desde M1 y como única skin en M1–M4. [SUPUESTO: el grupo puede elegir otra como predeterminada con el prototipo de `docs/prototipo/viaje.html`, P-G11]

**REQ-SKIN-06 · Skin Tradicional** — M · M1
1. THE SYSTEM SHALL presentar la skin Tradicional con una estética de Japón tradicional diseñada desde cero: fondo tipo papel washi, tinta índigo, sello rojo (hanko) para lo completado y aprobado, títulos en tipografía mincho y cuerpo en sans japonesa.
2. THE SYSTEM SHALL mantener en la skin Tradicional los mínimos de NFR-08, incluido el uso al sol.

**REQ-SKIN-02 · Skin JRPG** — S · M5
1. WHILE la skin JRPG esté activa, THE SYSTEM SHALL presentar: HUD con barra de XP y rango, ventanas de diálogo tipo RPG clásico para confirmaciones y logros, tipografía pixelada solo en títulos y paleta nocturna saturada.

**REQ-SKIN-03 · Skin Anime y ruta temática** — S · M5
1. WHILE la skin Anime esté activa, THE SYSTEM SHALL aplicar una estética inspirada en el anime en general (contornos de manga, colores vivos, burbujas, tipografía redondeada) diseñada desde cero, con más protagonismo de la mascota guía.
2. WHEN un usuario activa la skin Anime por primera vez, THE SYSTEM SHALL desbloquear la Ruta otaku: side quests en Akihabara, Nakano Broadway, Ikebukuro (Otome Road), tiendas de figuras, cafés temáticos y peregrinación a locaciones de anime.
3. THE SYSTEM SHALL permitir agregar las side quests de la Ruta otaku a la wishlist del grupo como propuestas normales.
4. THE SYSTEM SHALL describir las locaciones de peregrinación por su nombre real de lugar (p. ej. una escalera o estación) y, si se menciona la obra, solo con texto, sin imágenes ni logos de la obra.

**REQ-SKIN-04 · Originalidad de la identidad visual (restricción)** — M · todas
1. THE SYSTEM SHALL usar únicamente ilustraciones, iconos, avatares, fuentes y sonidos originales o con licencia libre que permita uso comercial y modificación.
2. THE SYSTEM SHALL NOT incluir personajes, logos, capturas, música ni assets de series, videojuegos o estudios con derechos.
3. THE SYSTEM SHALL mantener un registro de licencias de todo asset de terceros (fuente, autor, licencia).
4. IF un usuario sube una foto a la bitácora o a una propuesta, THEN THE SYSTEM SHALL tratarla como contenido privado del grupo; esta restricción aplica a los assets de la app, no a las fotos personales.

**REQ-SKIN-05 · Accesibilidad por skin** — M · M5
1. THE SYSTEM SHALL garantizar en cada skin los mínimos de contraste y tamaño de toque de NFR-08.
2. WHERE el usuario active "reducir movimiento" en su sistema operativo, THE SYSTEM SHALL desactivar animaciones no esenciales en todas las skins.

---

### Épica OFF — Offline

**REQ-OFF-01 · Contenido disponible sin conexión** — M · M6 (base técnica desde M1)
1. THE SYSTEM SHALL abrir y funcionar sin conexión después de haberse abierto al menos una vez con conexión.
2. WHILE no haya conexión, THE SYSTEM SHALL mostrar: itinerario completo, detalles de actividades, direcciones en japonés, frases útiles, inventario, checklist de reservas, adjuntos marcados como "necesario en el viaje" y el mapa de mundos/niveles.
3. WHILE no haya conexión, THE SYSTEM SHALL permitir: completar misiones, agregar notas y fotos a la bitácora, marcar inventario, crear side quests y propuestas, votar.
4. WHILE no haya conexión, THE SYSTEM SHALL mostrar un indicador persistente "Sin conexión — X cambios pendientes".

**REQ-OFF-02 · Mapas guardados** — M · M6
1. THE SYSTEM SHALL permitir descargar con antelación los mapas de las zonas de cada ciudad del itinerario.
2. WHILE no haya conexión, THE SYSTEM SHALL mostrar las actividades del día sobre el mapa descargado.
3. IF la descarga de mapas no es viable dentro de la plataforma elegida, THEN THE SYSTEM SHALL ofrecer como mínimo: coordenadas, dirección en japonés y un botón para abrir la ubicación en una app de mapas del teléfono con mapas offline previamente descargados. [SUPUESTO: la viabilidad se resuelve en `design.md`]

**REQ-OFF-03 · Sincronización al reconectar** — M · M6
1. WHEN se recupera la conexión, THE SYSTEM SHALL enviar los cambios pendientes en el orden en que se hicieron y descargar los cambios de los demás.
2. THE SYSTEM SHALL subir fotos en segundo plano, después de los datos, y reanudar subidas interrumpidas.
3. IF dos cambios offline entran en conflicto, THEN THE SYSTEM SHALL resolverlo con reglas deterministas definidas en `design.md` y nunca perder silenciosamente una completación de misión, una foto o una nota.
4. THE SYSTEM SHALL no requerir ninguna acción del usuario para sincronizar en el caso normal.

**REQ-OFF-04 · Preparación para el viaje** — S · M6
1. THE SYSTEM SHALL ofrecer un botón "Preparar para el viaje" que descargue todo lo necesario offline y muestre un checklist de verificación (itinerario ✔, mapas ✔, adjuntos ✔, frases ✔) con el tamaño ocupado.
2. IF el dispositivo libera el almacenamiento offline de la app, THEN THE SYSTEM SHALL detectarlo en la siguiente apertura con conexión y avisar al usuario para volver a preparar.

**REQ-OFF-05 · Frases y direcciones en japonés** — M · M6
1. THE SYSTEM SHALL incluir un banco de frases útiles en español → japonés (escritura japonesa + romaji), agrupadas por situación: restaurante, transporte, compras, emergencias, hotel, alergias/dieta.
2. THE SYSTEM SHALL ofrecer un "Modo taxista" que muestre a pantalla completa, en letra grande y alto contraste, la dirección en japonés del destino seleccionado y una frase de cortesía.
3. THE SYSTEM SHALL permitir a los miembros añadir frases propias al banco del grupo.
4. WHERE el dispositivo tenga síntesis de voz en japonés, THE SYSTEM SHALL permitir reproducir la frase en audio. [C]

---

### Épica SOC — Social

**REQ-SOC-01 · Bitácora del grupo** — M · M4
1. THE SYSTEM SHALL permitir publicar en la bitácora del día fotos (hasta 10 por publicación) y notas de texto.
2. THE SYSTEM SHALL mostrar la bitácora agrupada por día, con autor y hora.
3. THE SYSTEM SHALL incluir automáticamente en la bitácora las fotos adjuntas al completar misiones.
4. THE SYSTEM SHALL comprimir las fotos antes de subirlas (lado mayor ≤ 2048 px) y conservar el original solo en el dispositivo. [SUPUESTO por free tier]

**REQ-SOC-02 · Feed de actividad** — S · M2
1. THE SYSTEM SHALL mostrar un feed con la actividad reciente del grupo: propuestas nuevas, propuestas aprobadas, decisiones cerradas, reservas completadas y, en el viaje, misiones y logros.

**REQ-SOC-03 · Reacciones** — C · M4
1. THE SYSTEM SHALL permitir reaccionar con emojis a publicaciones de la bitácora y a misiones completadas.

**REQ-SOC-04 · Exportar recuerdos** — W (después del viaje)
1. Exportar la bitácora como álbum o PDF queda para después del viaje.

**REQ-SOC-05 · Presencia** — C · M4
1. THE SYSTEM SHALL mostrar qué miembros han estado activos en las últimas 24 h (sin ubicación).

---

## 5. Requisitos no funcionales

| ID | Requisito (EARS) | Medición / verificación | Prioridad |
|----|------------------|-------------------------|-----------|
| **NFR-01 Plataforma** | THE SYSTEM SHALL funcionar en Android (Chrome, últimas 2 versiones mayores) e iPhone (Safari, iOS 17+ [SUPUESTO]) sin instalarse desde una tienda, y SHALL poder añadirse a la pantalla de inicio como app. WHEN el usuario abre la app en iPhone desde Safari sin haberla añadido a la pantalla de inicio, THE SYSTEM SHALL mostrarle cómo hacerlo (en iOS las notificaciones push web solo funcionan con la app añadida a la pantalla de inicio). | Prueba manual en ≥ 1 Android y ≥ 1 iPhone reales del grupo antes de cada hito. Evaluación PWA vs alternativas en `design.md` (ADR). | M |
| **NFR-02 Mobile-first** | THE SYSTEM SHALL diseñarse para pantallas de 360–430 px de ancho y SHALL ser usable en escritorio sin layout roto. | Revisión visual en 360 px y 1280 px. | M |
| **NFR-03 Rendimiento** | WHEN se abre la app con datos en caché, THE SYSTEM SHALL mostrar la pantalla de inicio con contenido en ≤ 2 s en un teléfono gama media en red 4G simulada lenta. | Lighthouse móvil (perfil throttling por defecto): Performance ≥ 80; tamaño JS inicial ≤ 250 KB gzip [SUPUESTO]. | M |
| **NFR-04 Tiempo real** | WHILE dos miembros estén conectados, THE SYSTEM SHALL reflejar los cambios de uno en la pantalla del otro en ≤ 3 s. | Test E2E con 2 sesiones. | M |
| **NFR-05 Conexión irregular** | IF una petición falla por red, THEN THE SYSTEM SHALL conservar el cambio localmente, reintentarlo automáticamente y no mostrar errores bloqueantes. | Test con red cortada/intermitente en DevTools. | M |
| **NFR-06 Costo** | THE SYSTEM SHALL operar con **USD 0** (sin tarjeta de pago obligatoria, cuando se pueda) para 6 usuarios, ~2.000 fotos y 12 meses de uso (D5). | Estimación de consumo en `design.md`; alertas de cuota en los proveedores. | M |
| **NFR-06b Escalabilidad del costo** | THE SYSTEM SHALL encapsular cada servicio externo (base de datos/sync, auth, almacenamiento de fotos, mapas, push) detrás de una interfaz propia, de modo que pasar a un plan pago o cambiar de proveedor no obligue a reescribir la lógica de dominio ni la UI. | Revisión de arquitectura en `design.md`; ningún import directo de un SDK de proveedor fuera de su adaptador (regla de lint). | M |
| **NFR-07 Privacidad** | THE SYSTEM SHALL restringir la lectura y escritura de todos los datos del grupo (incluidas fotos y adjuntos) a usuarios autenticados que sean miembros del grupo. | Tests de reglas de seguridad: un usuario de otro grupo y uno anónimo reciben acceso denegado. | M |
| **NFR-08 Accesibilidad y uso al sol** | THE SYSTEM SHALL cumplir contraste de texto ≥ 4.5:1 (≥ 7:1 en Modo taxista y pantallas del viaje), objetivos táctiles ≥ 48×48 dp, texto base ≥ 16 px, soporte de tamaño de fuente del sistema y etiquetas accesibles en controles. | axe/Lighthouse Accessibility ≥ 90; revisión manual con lector de pantalla en 3 flujos clave. | M |
| **NFR-09 Idioma y formato** | THE SYSTEM SHALL presentar la interfaz en español; montos en JPY sin decimales (¥1.500), COP sin decimales con separador de miles (COP 52.300), USD con 2 decimales. | Tests unitarios de formateo. | M |
| **NFR-10 Zona horaria** | THE SYSTEM SHALL guardar fechas en UTC y mostrar: hora de Colombia en Etapa 1 y hora de Japón (Asia/Tokyo) en Etapa 2 y en todo lo relativo a días del itinerario. | Tests unitarios de conversión. | M |
| **NFR-11 Durabilidad** | THE SYSTEM SHALL no perder datos confirmados por el servidor y SHALL permitir exportar todos los datos del grupo en JSON. | Export manual mensual; test de restauración una vez antes del viaje. | S |
| **NFR-12 Almacenamiento offline** | THE SYSTEM SHALL ocupar ≤ 300 MB en el dispositivo con el viaje preparado (excluyendo mapas descargados por apps externas). | Medición en "Preparar para el viaje". | S |
| **NFR-13 Mantenibilidad** | THE SYSTEM SHALL mantener cobertura de tests ≥ 70 % en lógica de dominio (votación, priorización, presupuesto, XP, sincronización). | Reporte de cobertura en CI. | S |
| **NFR-14 Observabilidad** | THE SYSTEM SHALL registrar errores de cliente con contexto mínimo (pantalla, versión), sin datos personales ni contenido de fotos. | Revisión del panel de errores semanal. | C |
| **NFR-15 Actualizaciones** | WHEN se publica una nueva versión, THE SYSTEM SHALL ofrecer al usuario recargar para actualizar y SHALL no interrumpir una edición en curso. | Prueba manual tras cada despliegue. | S |

---

## 6. Resumen MoSCoW

| Épica | Must | Should | Could | Won't (ahora) |
|-------|------|--------|-------|---------------|
| ACC | 01, 02, 03 | 04 | 05 | — |
| PLAN | 01, 03, 04, 05, 08 | 06, 09 | 02, 07 | — |
| ITIN | 01, 02, 04, 06, 07, 08, 09, 10 | 03, 05, 11 | 11.4 (IA) | Subgrupos |
| PRES | 01, 02, 05 | 03.1 | 04, 06 | Dividir cuentas, 03.2 |
| RES | 01, 02, 03 | 04, 05, 06 | — | — |
| GAME | 01, 02, 03, 04, 07, 08, 09, 10 | 05, 06, 11 | — | Mapa explorable con avatar |
| SKIN | 01 (Tradicional), 04, 05, 06 | 01 (Anime/JRPG), 02, 03 | — | — |
| OFF | 01, 02, 03, 05 | 04 | 05.4 | — |
| SOC | 01 | 02 | 03, 05 | 04 |

---

## 7. Definición del MVP (M1 — "Empezar a planear YA")

**Objetivo:** que el grupo deje de planear en el chat **en noviembre de 2026** y cierre las decisiones estructurales (ciudades, fechas, presupuesto objetivo). Desde el primer día se ve como Tabi Quest (skin Tradicional, D10), pero la XP, el mapa de la preparación y la mascota llegan en M2. Como la XP de la preparación se calcula desde los datos (GAME-09.2), lo que el grupo haga en M1 también cuenta. Nada de modo viaje, skins alternativas ni offline avanzado.

**Entra en M1**

| Requisito | Qué aporta |
|-----------|-----------|
| REQ-ACC-01, 02, 03 (+04 si alcanza) | Crear grupo, invitar por WhatsApp, login sin contraseña |
| REQ-PLAN-01 (sin 01.4 autocompletar link si atrasa) | Wishlist |
| REQ-PLAN-03, 04, 05 | Votación y priorización |
| REQ-PLAN-08 | Tablero de decisiones: **la pieza más urgente**, porque ciudades y fechas aún no están definidas |
| REQ-ITIN-08.1, 08.2 | El itinerario de ejemplo entra como ~45 propuestas para votar desde el día 1 |
| REQ-PRES-05 | Conversión JPY/COP/USD en las propuestas |
| REQ-SKIN-01.5, SKIN-06 | Identidad visual Tradicional desde la primera versión |
| NFR-01, 02, 04, 05, 06, 07, 08, 09 | Instalable, tiempo real, privado, legible, gratis |
| Base técnica de OFF-01.1 | Que la app abra sin red aunque aún no haya funciones offline completas |

**Criterio de "MVP listo"**
1. Todos los miembros del grupo están dentro, desde su propio teléfono, usando la app instalada en la pantalla de inicio.
2. El itinerario de ejemplo está cargado como propuestas, cada miembro ha votado al menos 10 y hay ≥ 2 decisiones abiertas (ciudades y fechas).
3. Un miembro en Android y otro en iPhone ven en ≤ 3 s el voto del otro.
4. Ningún usuario fuera del grupo puede leer nada (verificado con test de reglas).

**No entra en M1:** itinerario, presupuesto detallado, reservas, notificaciones push, XP y mapa de la preparación, mascota, modo viaje, skins Anime y JRPG, mapas, offline completo.

**Hitos siguientes (detalle en `tasks.md`):**
M2 itinerario + presupuesto + Capítulo 0 (XP, mapa de la preparación, mascota) · M3 reservas + recordatorios · M4 modo viaje + bitácora · M5 skins Anime y JRPG + ruta otaku · M6 offline completo + pulido antes del viaje.

---

## 8. Fuera de alcance (explícito)

1. **Comprar o reservar dentro de la app** (vuelos, hoteles, entradas). La app solo registra y recuerda; las reservas se hacen en los sitios oficiales.
2. **Dividir cuentas / deudas entre amigos** (estilo Splitwise). Se recomienda usar una app existente; puede reconsiderarse después del MVP.
2b. **Subgrupos o planes paralelos** dentro del itinerario (D7). Si un día alguien se separa, se maneja como imprevisto o nota.
2c. **Iniciar sesión con Apple** (cuesta USD 99/año, ver ACC-03).
2d. **Sugerencias con IA** en el MVP (costo de API, D5). Las sugerencias del MVP son por reglas (ITIN-11).
3. **Chat en tiempo real** dentro de la app. Los comentarios por propuesta cubren lo necesario; el chat sigue en WhatsApp.
4. **Navegación paso a paso / rutas de transporte en vivo.** Se delega a Google Maps / Apple Maps.
5. **Traducción automática general** (cámara, voz). Solo banco de frases y direcciones.
6. **Publicación en apps de tiendas** (Google Play / App Store).
7. **Uso por grupos ajenos / multi-tenant público**, registro abierto o monetización.
8. **Contenido con propiedad intelectual de terceros** en la identidad visual (ver REQ-SKIN-04).
9. **Seguimiento de ubicación en vivo** de los miembros.
10. **Precios en tiempo real** de vuelos, hoteles o entradas.
11. **Idiomas de interfaz distintos al español.**
12. **Exportar álbum/recuerdos** (REQ-SOC-04): se evalúa después del viaje.
13. **Mapa explorable con avatar** (mover un personaje por un mapa 2D para entrar a ciudades o misiones) (D11). El mapa de mundos y el del Capítulo 0 son ilustraciones que se tocan, no escenarios que se recorren.

---

## 9. Preguntas abiertas

### 9.1 Para el grupo (pueden convertirse en las primeras decisiones dentro de la app)

| ID | Pregunta | Afecta |
|----|----------|--------|
| P-G1 | ¿Las 6 personas son fijas o puede sumarse o bajarse alguien durante el año? | S1, mayoría de PLAN-04 |
| P-G2 | ¿Fechas exactas dentro de noviembre? (Las hojas de otoño en Kioto suelen estar en su punto a mediados o finales de mes, y eso puede pesar.) | S2, ITIN-01 |
| P-G3 | ¿El itinerario de ejemplo (Anexo A) va bien como punto de partida? ¿Algo "sí o sí" que falte (Kamakura, Nikko, Monte Fuji, Universal Studios)? | S3, ITIN-08 |
| P-G4 | ¿Presupuesto objetivo por persona, con o sin vuelos? | S4, PRES-02.3 |
| P-G6 | ¿Los votos deben ser públicos dentro del grupo (se ve quién votó qué) o anónimos? | PLAN-03.3 |
| P-G7 | ¿Les interesa el ranking competitivo o prefieren algo más cooperativo (XP del grupo, metas compartidas)? | GAME-05 |
| P-G8 | ¿Alguien del grupo tiene restricciones alimentarias que deban ir en las frases útiles? (No hace falta decir cuál en la app; solo si se necesita la categoría.) | OFF-05.1 |
| P-G9 | ¿Alguien ya revisó requisitos de entrada a Japón para pasaporte colombiano (visa o exención vigente en 2027)? Debe confirmarse en el consulado/embajada; la app solo lo incluye como ítem del checklist. | RES-01.2 |
| P-G10 | ¿Habrá invitados de solo lectura (familia)? | ACC-05 |
| P-G11 | ¿Qué estilo prefieren como predeterminado: Tradicional, Anime o JRPG? Se responde probando el prototipo (`docs/prototipo/viaje.html`) y se puede llevar al tablero como decisión semilla. | SKIN-01.5, D10 |
| P-G12 | ¿Les gusta la mascota guía (kitsune) y los nombres de rango propuestos, o prefieren otros? | GAME-11, design §6.2 |

### 9.2 Para ti (producto / técnica)

| ID | Pregunta | Afecta |
|----|----------|--------|
| P-T1 | ¿Fecha objetivo para tener el MVP en manos del grupo? Propongo **antes del 30-nov-2026** (~4 semanas de tiempo libre). | Cronograma |
| P-T2 | ¿Cuántas horas por semana puedes dedicar de forma realista (p. ej. 6–8 h)? | `tasks.md` |
| P-T7 | En la Etapa 1, ¿cualquier miembro puede mover actividades en un día `Borrador` (propuesta actual), o solo los organizadores? Al quedar aprobado, cualquier cambio vuelve a votación (ITIN-09.4). | Matriz §3.2 |
| P-T8 | ¿La Etapa 2 debe abrirse sola en la fecha del viaje (GAME-08.1) o prefieres un botón "Empezar aventura"? | GAME-08 |

Resueltas en v0.2: P-T3 → D6 + ACC-03 · P-T4 → D4 · P-T5 → D5 · P-T6 → D8 + PLAN-04 · P-G5 → D7.

## 10. Trazabilidad

Cada requisito tiene ID estable. `design.md` referenciará los IDs en cada ADR y componente; `tasks.md` referenciará al menos un ID por tarea. Los requisitos se versionan en este archivo; los cambios después de aprobado se registran en un changelog al final.

---

## Anexo A — Itinerario de ejemplo (PLACEHOLDER, 15 días)

> [PLACEHOLDER] Es un punto de partida para que el grupo vote y edite (ITIN-08), no una recomendación cerrada. Supone **entrada por Tokio y salida por Osaka (KIX)**, lo que evita volver a Tokio. Si los vuelos desde Colombia salen más baratos ida y vuelta por Tokio, los Días 14–15 se reemplazan por el regreso a Tokio en shinkansen. Horarios, precios y disponibilidad deben verificarse más cerca del viaje.

| Día | Mundo (ciudad base) | Plan | Etiquetas |
|-----|---------------------|------|-----------|
| 1 | Tokio | Llegada (Narita/Haneda), tarjeta IC, check-in en Shinjuku o Ueno, paseo suave y primera konbini. Día de jet lag. | Llegada |
| 2 | Tokio | Asakusa y Senso-ji, calle Nakamise, Tokyo Skytree; tarde en el parque de Ueno y Ameyoko. | Templos, comida |
| 3 | Tokio | Santuario Meiji, Harajuku (Takeshita), cruce de Shibuya y Shibuya Sky; noche en Shinjuku (Omoide Yokocho, Golden Gai). | Ciudad, noche |
| 4 | Tokio | **Ruta otaku:** Akihabara por la mañana; Ikebukuro (Sunshine City, Otome Road) por la tarde. | Anime/otaku, compras |
| 5 | Tokio | Museo Ghibli (Mitaka, con reserva) + Kichijoji; noche en teamLab (con reserva). | Anime, experiencia |
| 6 | Tokio | Excursión de un día: Kamakura (Gran Buda, Hase-dera) **o** Nikko. Noche: Nakano Broadway o izakaya. | Templos, naturaleza |
| 7 | Hakone | Traslado a Hakone: teleférico, lago Ashi, vista al Fuji si el clima ayuda; noche en ryokan con onsen. | Naturaleza, experiencia |
| 8 | Kioto | Shinkansen a Kioto. Tarde: Kiyomizu-dera, Sannenzaka y Ninenzaka; noche en Gion. | Templos |
| 9 | Kioto | Fushimi Inari temprano; tarde en el mercado de Nishiki y Pontocho. | Templos, comida |
| 10 | Kioto | Arashiyama (bosque de bambú, Tenryu-ji), Kinkaku-ji. | Templos, naturaleza, otoño |
| 11 | Kioto → Osaka | Nara (Todai-ji, parque de los ciervos) y llegada a Osaka por la tarde. | Templos |
| 12 | Osaka | Castillo de Osaka, Shinsekai; noche de comida callejera en Dotonbori (takoyaki, okonomiyaki). | Comida, noche |
| 13 | Osaka | Excursión de un día a Hiroshima (Parque y Museo de la Paz) y Miyajima (torii flotante). | Historia, naturaleza |
| 14 | Osaka | Día libre: Universal Studios Japan **o** Den Den Town y compras (Shinsaibashi, Namba). | Compras, otaku |
| 15 | Osaka | Últimas compras y salida desde Kansai (KIX). | Salida |

**Decisiones que este ejemplo deja abiertas** (candidatas para el tablero, PLAN-08.7): Kamakura vs Nikko (Día 6) · USJ vs compras (Día 14) · un pase de tren nacional vs regionales vs pagar cada tramo · hotel fijo por ciudad vs moverse · si el Día 13 merece la pena por el tiempo de tren.

---

## Changelog

| Versión | Fecha | Cambios |
|---------|-------|---------|
| 0.1 | 2026-10-30 | Borrador inicial. |
| 0.2 | 2026-10-30 | D1–D8: 6 personas, 15 días, itinerario de ejemplo (Anexo A), stack web, USD 0 escalable (NFR-06b), soporte iPhone (NFR-01, ACC-03), itinerario 100 % grupal, imprevistos (ITIN-10), aprobación del itinerario por el grupo (PLAN-04, ITIN-09), sugerencias por reglas (ITIN-11). |
| 0.3 | 2026-11-19 | D9–D11: una sola travesía con juego desde el día 1, identidad japonesa/anime original con base Tradicional y app con alma de juego (sin avatar explorable). Nuevos GAME-09 (XP de la preparación, derivada de los datos), GAME-10 (mapa del Capítulo 0), GAME-11 (mascota guía) y SKIN-06 (skin Tradicional). Skins renombradas: Normal → Tradicional, Videojuego → JRPG, Otaku → Anime. Visión §1, glosario, MoSCoW, MVP §7, fuera de alcance §8.13 y preguntas P-G11, P-G12. |
| 0.4 | 2026-11-19 | D12: el proyecto se llama **Tabi Quest** (antes "Japan Quest 2027"). ACC-01.2: la duración por defecto es 15 días (decía 14, en contradicción con D2 y T-014). |
