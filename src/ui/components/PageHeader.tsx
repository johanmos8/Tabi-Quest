/** Encabezado de sección: capítulo arriba y título (design §9). */
export function PageHeader({
  title,
  chapter = 'Capítulo 0 · La preparación',
}: {
  title: string;
  chapter?: string;
}) {
  return (
    <header className="mb-2">
      <p className="text-sm tracking-wide text-muted">{chapter}</p>
      <h1 className="mt-1 font-display text-2xl font-bold">{title}</h1>
    </header>
  );
}
