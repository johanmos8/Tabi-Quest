import type { RatesRepository } from './rates';

export * from './subscription';
export * from './rates';

/**
 * Lo que el resto de la app conoce de los datos: solo interfaces (NFR-06b).
 * Cada tarea agrega su repositorio aquí (T-019 propuestas, T-029 decisiones…).
 */
export interface Repositories {
  rates: RatesRepository;
}
