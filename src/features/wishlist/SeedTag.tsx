import type { Proposal } from '@data/index';
import { SEED_LABEL } from '@domain/seedItinerary';

/** ITIN-08.2: las del itinerario de ejemplo se marcan, con su día sugerido. */
export function SeedTag({ proposal }: { proposal: Proposal }) {
  if (proposal.source !== 'seed') return null;
  return (
    <p className="text-sm text-muted">
      {SEED_LABEL}
      {proposal.suggestedDay !== null && ` · Día ${proposal.suggestedDay}`}
    </p>
  );
}
