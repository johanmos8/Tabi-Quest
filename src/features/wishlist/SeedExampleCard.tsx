import { useState } from 'react';
import { useAppContainer } from '@app/appContainerContext';
import { useOnlineStatus } from '@app/useOnlineStatus';
import type { Proposal } from '@data/index';
import type { SeedItem } from '@domain/seedItinerary';
import { Button, Card, useToast } from '@ui/components';
import { SEED_FAILED_MESSAGE } from './messages';

/** Lee el JSON empaquetado solo cuando hace falta: no pesa en el arranque de la app. */
async function loadSeedItems(): Promise<SeedItem[]> {
  const { default: seed } = await import('@content/seed-itinerary.json');
  return seed.items.map((item) => ({
    id: item.id,
    day: item.day,
    cityId: item.cityId,
    category: item.category,
    title: item.title,
    costJpy: item.costJpy ?? null,
    note: item.note ?? null,
  }));
}

/**
 * Itinerario de ejemplo (T-026 · ITIN-08.1, 08.2, 08.4), solo para el organizador: cargar las
 * actividades del Anexo A como propuestas abiertas para votar, o quitarlas todas con confirmación.
 * Necesita red: hay que saber qué partes del ejemplo ya existen.
 */
export function SeedExampleCard({
  groupId,
  uid,
  proposals,
}: {
  groupId: string;
  uid: string;
  proposals: readonly Proposal[];
}) {
  const repo = useAppContainer().proposals;
  const online = useOnlineStatus();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seeds = proposals.filter((p) => p.source === 'seed').length;

  async function run(action: () => Promise<string>) {
    setBusy(true);
    setError(null);
    try {
      toast({ title: await action(), tone: 'success' });
      setConfirming(false);
    } catch {
      setError(SEED_FAILED_MESSAGE);
    } finally {
      setBusy(false);
    }
  }

  const load = () =>
    run(async () => {
      const { value } = await repo.loadSeed(groupId, uid, await loadSeedItems());
      const total = value.created + value.restored;
      return total === 1
        ? 'Cargamos 1 propuesta del ejemplo'
        : `Cargamos ${total} propuestas del ejemplo`;
    });

  const remove = () =>
    run(async () => {
      const { value } = await repo.removeSeed(groupId);
      return value.removed === 1
        ? 'Quitamos 1 propuesta del ejemplo'
        : `Quitamos ${value.removed} propuestas del ejemplo`;
    });

  return (
    <Card as="section" aria-labelledby="ejemplo" className="mb-3 flex flex-col gap-3">
      <h2 id="ejemplo" className="font-bold">
        Itinerario de ejemplo
      </h2>
      {error && (
        <p role="alert" className="text-sm font-bold text-danger">
          {error}
        </p>
      )}
      {seeds === 0 ? (
        <>
          <p className="text-sm text-muted">
            ¿Empezamos con un plan? Carga las actividades de un viaje de 15 días como propuestas
            para que el grupo las vote. Luego las pueden quitar todas.
          </p>
          <Button block disabled={busy || !online} onClick={() => void load()}>
            {busy ? 'Cargando…' : 'Cargar el itinerario de ejemplo'}
          </Button>
        </>
      ) : confirming ? (
        <>
          <p className="text-sm">
            Se quitan las {seeds} propuestas del ejemplo, con sus votos. Las que propusieron ustedes
            no se tocan.
          </p>
          <Button block variant="danger" disabled={busy} onClick={() => void remove()}>
            {busy ? 'Quitando…' : 'Sí, quitar el ejemplo'}
          </Button>
          <Button block variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>
            Cancelar
          </Button>
        </>
      ) : (
        <>
          <p className="text-sm text-muted">
            Hay {seeds === 1 ? '1 propuesta' : `${seeds} propuestas`} del ejemplo en la wishlist.
          </p>
          <Button block variant="ghost" disabled={!online} onClick={() => setConfirming(true)}>
            Quitar el itinerario de ejemplo
          </Button>
        </>
      )}
      {!online && (
        <p className="text-sm text-muted">Necesitas conexión para cargar o quitar el ejemplo.</p>
      )}
    </Card>
  );
}
