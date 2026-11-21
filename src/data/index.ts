import type { AuthRepository } from './auth';
import type { DecisionRepository } from './decisions';
import type { FeedRepository } from './feed';
import type { GroupRepository } from './groups';
import type { ProposalRepository } from './proposals';
import type { RatesRepository } from './rates';

export * from './subscription';
export * from './auth';
export * from './rates';
export * from './groups';
export * from './proposals';
export * from './decisions';
export * from './feed';

/**
 * Lo que el resto de la app conoce de los datos: solo interfaces (NFR-06b).
 * Cada tarea agrega su repositorio aquí (T-040 días, T-070 reservas…).
 */
export interface Repositories {
  auth: AuthRepository;
  rates: RatesRepository;
  groups: GroupRepository;
  proposals: ProposalRepository;
  decisions: DecisionRepository;
  feed: FeedRepository;
}
