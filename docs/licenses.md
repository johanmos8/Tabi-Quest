# Registro de licencias de assets

REQ-SKIN-04 pide usar solo assets originales o con licencia libre que permita uso comercial y modificación, sin personajes, logos ni arte de series, videojuegos o estudios con derechos. Este archivo registra **cada** asset visual, tipográfico o sonoro de la app, propio o de terceros (design §4.2), y se revisa en cada PR que agrega uno.

Las fotos que suben los usuarios no entran aquí: son contenido privado del grupo (SKIN-04.4).

## Assets propios

| Asset                                                 | Dónde vive                                                  | Origen         | Notas                                                                          |
| ----------------------------------------------------- | ----------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------ |
| Iconos de la PWA (favicon, 192, 512, maskable, Apple) | `public/icons/`, generados por `scripts/generate-icons.mjs` | Propio (T-005) | Sol, montaña nevada genérica y chispa de XP. Ningún monte ni logo reconocible. |
| Iconos de trazo de la interfaz                        | `src/ui/icons.tsx`                                          | Propio (T-010) | 24 × 24, dibujados a mano en SVG.                                              |
| Sello hanko                                           | `src/ui/components/Hanko.tsx`                               | Propio (T-009) | Un kanji en texto (旅, 済, 序…) dentro de un borde. No es una imagen.          |
| 12 avatares                                           | `src/ui/avatars/Avatar.tsx`, ids en `src/domain/profile.ts` | Propio (T-013) | Ver detalle abajo.                                                             |

### Avatares (T-013 · ACC-03.3)

Dibujados en SVG dentro del componente, solo con figuras geométricas y con los colores de los tokens (`fill-primary`, `fill-accent`…), así que cambian con el tema y, en M5, con la skin. Ninguno representa un personaje, una mascota ni un logo.

Varios usan **motivos tradicionales japoneses de dominio público**, patrones textiles con siglos de uso libre. Lo que está aquí es un dibujo propio de cada patrón, no una copia de una ilustración ajena.

| Id          | Nombre               | Motivo                                    |
| ----------- | -------------------- | ----------------------------------------- |
| `sol`       | Sol naciente         | Disco rojo sobre papel                    |
| `luna`      | Luna creciente       | Dos círculos superpuestos                 |
| `nami`      | Olas                 | Seigaiha (青海波), olas concéntricas      |
| `yama`      | Montaña              | Triángulo con cumbre nevada, genérico     |
| `sakura`    | Flor de cerezo       | Cinco elipses rotadas                     |
| `asanoha`   | Hoja de cáñamo       | Asanoha (麻の葉), estrella de seis puntas |
| `kikko`     | Caparazón de tortuga | Kikkō (亀甲), hexágonos anidados          |
| `shippo`    | Siete tesoros        | Shippō (七宝), círculos entrelazados      |
| `uroko`     | Escamas              | Uroko (鱗), triángulos alternados         |
| `ichimatsu` | Damero               | Ichimatsu (市松), cuadros alternados      |
| `inazuma`   | Relámpago            | Rayo geométrico                           |
| `hoshi`     | Estrella             | Estrella de cinco puntas                  |

## Assets de terceros

| Asset                                                         | Paquete                       | Autor                               | Licencia                  | Uso                                                                          |
| ------------------------------------------------------------- | ----------------------------- | ----------------------------------- | ------------------------- | ---------------------------------------------------------------------------- |
| Fuente Shippori Mincho (solo el subconjunto latino, peso 700) | `@fontsource/shippori-mincho` | The Shippori Mincho Project Authors | SIL Open Font License 1.1 | Títulos (`--jq-font-display`). El texto japonés usa las fuentes del sistema. |

## Checklist para un PR que agrega un asset

- [ ] Es propio, o su licencia permite uso comercial y modificación (OFL, MIT, CC0, CC BY con atribución aquí).
- [ ] No recuerda a un personaje, logo o estilo distintivo de una obra con derechos.
- [ ] Quedó registrado en una de las tablas de arriba, con su origen.
