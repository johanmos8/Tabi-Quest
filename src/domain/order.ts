import { BASE_62_DIGITS, generateKeyBetween } from 'fractional-indexing';

/**
 * Orden fraccional de actividades dentro de un día (T-041 · ITIN-02.2, design §5.2).
 * Mover una actividad es cambiar un solo campo (`orderKey`), así que dos personas reordenando cosas
 * distintas nunca chocan. Para que dos inserciones offline en el mismo hueco no generen la misma clave,
 * cada clave lleva un sufijo aleatorio; si aun así coinciden, desempata el `id`.
 */

export interface Ordered {
  id: string;
  orderKey: string;
}

/** Una clave no puede terminar en el dígito cero (la librería la rechaza), así que el sufijo lo evita. */
const SUFFIX_ALPHABET = BASE_62_DIGITS.slice(1);
const SUFFIX_LENGTH = 2;

function randomSuffix(random: () => number): string {
  let suffix = '';
  for (let i = 0; i < SUFFIX_LENGTH; i++) {
    const index = Math.min(
      Math.floor(random() * SUFFIX_ALPHABET.length),
      SUFFIX_ALPHABET.length - 1,
    );
    suffix += SUFFIX_ALPHABET[index];
  }
  return suffix;
}

/**
 * Clave que ordena estrictamente entre `before` y `after` (null = sin vecino de ese lado).
 * `random` se inyecta para tests deterministas.
 */
export function orderKeyBetween(
  before: string | null,
  after: string | null,
  random: () => number = Math.random,
): string {
  if (before !== null && after !== null && before >= after) {
    throw new RangeError(`No hay hueco entre "${before}" y "${after}".`);
  }
  return baseKeyBetween(before, after) + randomSuffix(random);
}

/**
 * Clave base (sin sufijo) que NO es prefijo de `after`. Si lo fuera (p. ej. "a1" entre "a0xx" y
 * "a1yy"), al agregarle el sufijo podría pasar por encima de `after`. Una base que no es prefijo y es
 * menor que `after` difiere en algún carácter menor, así que cualquier sufijo la deja por debajo.
 */
function baseKeyBetween(before: string | null, after: string | null): string {
  let base = generateKeyBetween(before, after);
  while (after !== null && after.startsWith(base)) {
    base = generateKeyBetween(base, after);
  }
  return base;
}

/**
 * `n` claves ordenadas entre `before` y `after`, p. ej. para ubicar el itinerario de ejemplo en un día
 * (T-049). Bisección recursiva sobre `orderKeyBetween`: cada clave pasa por la misma protección del
 * sufijo y las longitudes crecen como log(n), no como n.
 */
export function orderKeysBetween(
  before: string | null,
  after: string | null,
  n: number,
  random: () => number = Math.random,
): string[] {
  if (!Number.isInteger(n) || n < 0) throw new RangeError(`Cantidad inválida: ${n}`);
  if (before !== null && after !== null && before >= after) {
    throw new RangeError(`No hay hueco entre "${before}" y "${after}".`);
  }
  if (n === 0) return [];
  const leftCount = Math.floor(n / 2);
  const middle = orderKeyBetween(before, after, random);
  return [
    ...orderKeysBetween(before, middle, leftCount, random),
    middle,
    ...orderKeysBetween(middle, after, n - leftCount - 1, random),
  ];
}

/**
 * Orden total y estable: primero `orderKey`, luego `id`. Compara por código de carácter (no por
 * idioma), igual que Firestore, para que todos los clientes vean exactamente el mismo orden.
 */
export function compareOrdered(a: Ordered, b: Ordered): number {
  if (a.orderKey !== b.orderKey) return a.orderKey < b.orderKey ? -1 : 1;
  if (a.id !== b.id) return a.id < b.id ? -1 : 1;
  return 0;
}

export function sortOrdered<T extends Ordered>(items: readonly T[]): T[] {
  return [...items].sort(compareOrdered);
}

/**
 * Clave para insertar en la posición `index` (0 = al inicio, `length` = al final) de una lista YA
 * ordenada con `compareOrdered`. Si los vecinos tienen la misma clave (dos inserciones offline con el
 * mismo sufijo), la nueva clave queda justo después del grupo empatado, que es lo más cercano posible.
 */
export function orderKeyAt(
  sorted: readonly Ordered[],
  index: number,
  random: () => number = Math.random,
): string {
  if (!Number.isInteger(index) || index < 0 || index > sorted.length) {
    throw new RangeError(`Posición fuera de la lista: ${index}`);
  }
  const before = index > 0 ? sorted[index - 1]!.orderKey : null;
  let afterIndex = index;
  while (afterIndex < sorted.length && before !== null && sorted[afterIndex]!.orderKey <= before) {
    afterIndex++;
  }
  const after = afterIndex < sorted.length ? sorted[afterIndex]!.orderKey : null;
  return orderKeyBetween(before, after, random);
}
