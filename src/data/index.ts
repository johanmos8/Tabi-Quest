import type { GroupRepository } from './groups';
import type { ProposalRepository } from './proposals';
import type { RatesRepository } from './rates';

export * from './subscription';
export * from './rates';
export * from './groups';
export * from './proposals';

/**
 * Lo que el resto de la app conoce de los datos: solo interfaces (NFR-06b).
 * Cada tarea agrega su repositorio aquí (T-029 decisiones, T-040 días…).
 */
export interface Repositories {
  rates: RatesRepository;
  groups: GroupRepository;
  proposals: ProposalRepository;
}
