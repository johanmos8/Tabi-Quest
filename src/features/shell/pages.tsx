import { Link, useParams } from 'react-router';
import { Card, EmptyState, Hanko, PageHeader } from '@ui/components';
import { cn, TOUCH_TARGET } from '@ui/cn';
import { SignOutButton } from '@features/auth';
import { GroupFeed } from '@features/feed';
import { InviteCard } from '@features/groups';
import { InstallGuide } from '@features/install/InstallGuide';

/**
 * Pantallas provisionales de la Etapa 1 (T-010). Cada una se reemplaza en su tarea:
 * Inicio (T-033), Wishlist (T-023/T-024), Itinerario (T-043), Decisiones (T-030), Más (varias).
 */
export function HomePage() {
  const { gid = '' } = useParams();
  return (
    <>
      <PageHeader title="Inicio" />
      <InstallGuide />
      <div className="my-4">
        <GroupFeed groupId={gid} />
      </div>
      <EmptyState
        illustration={<Hanko char="旅" size="lg" tone="muted" />}
        title="Aquí verás lo que te toca"
        description="Propuestas por votar, decisiones por cerrar y reservas por vencer, en un solo vistazo."
      />
    </>
  );
}

export function ItineraryPage() {
  return (
    <>
      <PageHeader title="Itinerario" />
      <EmptyState
        illustration={<Hanko char="日" size="lg" tone="muted" />}
        title="Arma los días del viaje"
        description="Cuando el grupo apruebe propuestas, las podrán ubicar día por día."
      />
    </>
  );
}

export function DecisionsPage() {
  return (
    <>
      <PageHeader title="Decisiones" />
      <EmptyState
        illustration={<Hanko char="決" size="lg" tone="muted" />}
        title="Decidan lo importante"
        description="Ciudades, fechas y presupuesto se votan aquí, cada pregunta con su fecha de cierre."
      />
    </>
  );
}

const MORE_ITEMS = [
  { title: 'Presupuesto', text: 'Costo por persona y por día, en yenes y pesos.' },
  { title: 'Reservas', text: 'Vuelos, alojamiento y entradas con responsable y fecha límite.' },
  { title: 'Frases y Modo taxista', text: 'Japonés útil y direcciones a pantalla completa.' },
  { title: 'Perfil', text: 'Apodo, avatar, estilo y notificaciones.' },
] as const;

export function MorePage() {
  const { gid = '' } = useParams();
  return (
    <>
      <PageHeader title="Más" />
      <div className="mb-6">
        <InviteCard groupId={gid} />
      </div>
      <ul className="flex flex-col gap-2">
        {MORE_ITEMS.map((item) => (
          <Card as="li" key={item.title} className="flex items-center gap-3">
            <div className="flex-1">
              <h2 className="font-bold">{item.title}</h2>
              <p className="text-sm text-muted">{item.text}</p>
            </div>
            <span className="rounded-control bg-surface-2 px-2 py-1 text-xs font-bold text-muted">
              Próximamente
            </span>
          </Card>
        ))}
      </ul>
      <section aria-labelledby="sesion" className="mt-6 flex flex-col gap-2">
        <h2 id="sesion" className="font-bold">
          Sesión
        </h2>
        <SignOutButton />
      </section>
    </>
  );
}

export function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4">
      <EmptyState
        illustration={<Hanko char="迷" size="lg" tone="muted" />}
        title="Esta página no existe"
        description="Puede que el link esté incompleto. Vuelve al inicio y sigue desde ahí."
        action={
          <Link
            to="/"
            className={cn(
              TOUCH_TARGET,
              'inline-flex items-center justify-center rounded-control border border-primary bg-primary px-4 font-bold text-on-primary',
            )}
          >
            Volver al inicio
          </Link>
        }
      />
    </main>
  );
}
