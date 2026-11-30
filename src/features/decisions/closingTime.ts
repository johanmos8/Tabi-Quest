/**
 * Fecha de cierre: se escribe y se muestra en la hora del teléfono, y se guarda en milisegundos UTC.
 */
const DISPLAY = new Intl.DateTimeFormat('es-CO', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export function formatClosing(ms: number): string {
  return DISPLAY.format(ms);
}

/** Valor de un `<input type="datetime-local">` para ese instante. */
export function toLocalInput(ms: number): string {
  const d = new Date(ms);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** NaN si está vacío o incompleto. Sin zona en el texto, `Date` lo lee como hora local. */
export function fromLocalInput(value: string): number {
  return value ? new Date(value).getTime() : Number.NaN;
}

/** Cierre sugerido: dentro de una semana, a las 8 p. m. */
export function defaultClosing(now: number): number {
  const d = new Date(now);
  d.setDate(d.getDate() + 7);
  d.setHours(20, 0, 0, 0);
  return d.getTime();
}
