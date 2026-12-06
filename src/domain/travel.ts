/**
 * Traslados entre actividades y resumen del día (T-055 · ITIN-03, ADR-006).
 * Sin API de rutas (Google exige tarjeta): heurística sobre la distancia en línea recta, marcada como
 * "estimado". Lo que el grupo ingrese a mano siempre gana (ITIN-03.2).
 */

export interface LatLng {
  lat: number;
  lng: number;
}

export type TravelMode = 'walk' | 'transit' | 'manual';

export interface Travel {
  /** Minutos enteros, redondeados hacia arriba: mejor llegar temprano que tarde. */
  minutes: number;
  mode: TravelMode;
  /** Distancia estimada de recorrido (línea recta × 1,3); null si se ingresó a mano. */
  distanceKm: number | null;
  /** Costo en yenes; 0 a pie, null si no se conoce (transporte estimado). */
  costJpy: number | null;
  /** true si sale de la heurística (la UI lo muestra como "estimado"). */
  estimated: boolean;
}

export interface ManualTravel {
  minutes: number;
  costJpy?: number | null;
}

/** Parámetros de ADR-006. */
export const ROUTE_FACTOR = 1.3;
export const WALK_MAX_KM = 1.5;
export const WALK_KMH = 4.5;
export const TRANSIT_KMH = 25;
export const TRANSIT_WAIT_MIN = 10;
/** ITIN-03.4: más de 12 horas entre actividades y traslados es un "Día sobrecargado". */
export const OVERLOAD_MINUTES = 12 * 60;

const EARTH_RADIUS_KM = 6371.0088;

/** Distancia en línea recta (fórmula de haversine), en kilómetros. */
export function haversineKm(a: LatLng, b: LatLng): number {
  assertLatLng(a);
  assertLatLng(b);
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Traslado estimado (ITIN-03.1): recorrido = línea recta × 1,3. Menos de 1,5 km, a pie a 4,5 km/h;
 * si no, en transporte a 25 km/h más 10 min de espera. Null si falta alguna ubicación.
 */
export function estimateTravel(
  from: LatLng | null | undefined,
  to: LatLng | null | undefined,
): Travel | null {
  if (!from || !to) return null;
  const distanceKm = haversineKm(from, to) * ROUTE_FACTOR;
  if (distanceKm < WALK_MAX_KM) {
    return {
      minutes: ceilMinutes((distanceKm / WALK_KMH) * 60),
      mode: 'walk',
      distanceKm,
      costJpy: 0,
      estimated: true,
    };
  }
  return {
    minutes: ceilMinutes((distanceKm / TRANSIT_KMH) * 60 + TRANSIT_WAIT_MIN),
    mode: 'transit',
    distanceKm,
    costJpy: null,
    estimated: true,
  };
}

/** El traslado ingresado a mano gana sobre el estimado (ITIN-03.2). */
export function resolveTravel(
  manual: ManualTravel | null | undefined,
  from: LatLng | null | undefined,
  to: LatLng | null | undefined,
): Travel | null {
  if (manual) {
    assertMinutes(manual.minutes, 'minutos del traslado');
    if (manual.costJpy !== undefined && manual.costJpy !== null) {
      assertMinutes(manual.costJpy, 'costo del traslado');
    }
    return {
      minutes: manual.minutes,
      mode: 'manual',
      distanceKm: null,
      costJpy: manual.costJpy ?? null,
      estimated: false,
    };
  }
  return estimateTravel(from, to);
}

export interface DayActivity {
  durationMin: number;
  location?: LatLng | null;
  /** Traslado manual hacia la siguiente actividad (`travelToNext` en Firestore). */
  travelToNext?: ManualTravel | null;
}

/** Traslados entre cada par de actividades consecutivas (ya ordenadas). Largo: n − 1. */
export function travelsForDay(activities: readonly DayActivity[]): Array<Travel | null> {
  const travels: Array<Travel | null> = [];
  for (let i = 0; i < activities.length - 1; i++) {
    const current = activities[i]!;
    travels.push(
      resolveTravel(current.travelToNext, current.location, activities[i + 1]!.location),
    );
  }
  return travels;
}

export interface DaySummary {
  activityMinutes: number;
  /** ITIN-03.3: tiempo total en traslados conocidos. */
  travelMinutes: number;
  totalMinutes: number;
  /** ITIN-03.4 */
  overloaded: boolean;
  /** Traslados sin ubicación ni dato manual: la UI invita a completarlos. */
  unknownTravels: number;
  /** Suma de costos de traslado conocidos, en yenes. */
  travelCostJpy: number;
  /** Traslados en transporte sin costo conocido. */
  travelsWithoutCost: number;
}

export function summarizeDay(activities: readonly DayActivity[]): DaySummary {
  for (const a of activities) assertMinutes(a.durationMin, 'duración de la actividad');
  const travels = travelsForDay(activities);
  const known = travels.filter((t): t is Travel => t !== null);
  const activityMinutes = activities.reduce((sum, a) => sum + a.durationMin, 0);
  const travelMinutes = known.reduce((sum, t) => sum + t.minutes, 0);
  const totalMinutes = activityMinutes + travelMinutes;
  return {
    activityMinutes,
    travelMinutes,
    totalMinutes,
    overloaded: totalMinutes > OVERLOAD_MINUTES,
    unknownTravels: travels.length - known.length,
    travelCostJpy: known.reduce((sum, t) => sum + (t.costJpy ?? 0), 0),
    travelsWithoutCost: known.filter((t) => t.costJpy === null).length,
  };
}

// ---------------------------------------------------------------------------

function ceilMinutes(minutes: number): number {
  return Math.max(1, Math.ceil(minutes - 1e-9));
}

function assertLatLng({ lat, lng }: LatLng): void {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw new RangeError(`Coordenadas inválidas: ${lat}, ${lng}`);
  }
}

function assertMinutes(value: number, what: string): void {
  if (!Number.isInteger(value) || value < 0)
    throw new RangeError(`Valor inválido para ${what}: ${value}`);
}
