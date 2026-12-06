import { describe, expect, it } from 'vitest';
import {
  estimateTravel,
  haversineKm,
  OVERLOAD_MINUTES,
  resolveTravel,
  summarizeDay,
  travelsForDay,
  type LatLng,
} from './travel';

/** T-055 · ITIN-03, ADR-006. Puntos reales de Tokio (coordenadas públicas de cada lugar). */
const TOKIO = {
  shibuya: { lat: 35.658, lng: 139.7016 }, // estación de Shibuya
  hachiko: { lat: 35.6591, lng: 139.7006 }, // estatua de Hachikō
  shinjuku: { lat: 35.6896, lng: 139.7006 }, // estación de Shinjuku
  estacionTokio: { lat: 35.6812, lng: 139.7671 },
  sensoji: { lat: 35.7148, lng: 139.7967 },
  skytree: { lat: 35.7101, lng: 139.8107 },
} satisfies Record<string, LatLng>;

describe('haversineKm', () => {
  it.each([
    ['Shibuya → Shinjuku', TOKIO.shibuya, TOKIO.shinjuku, 3.51],
    ['Estación de Tokio → Senso-ji', TOKIO.estacionTokio, TOKIO.sensoji, 4.59],
    ['Senso-ji → Tokyo Skytree', TOKIO.sensoji, TOKIO.skytree, 1.37],
    ['Shibuya → Hachikō', TOKIO.shibuya, TOKIO.hachiko, 0.15],
  ])('%s ≈ %f km en línea recta', (_name, a, b, km) => {
    expect(haversineKm(a, b)).toBeCloseTo(km, 2);
  });

  it('es simétrica y vale 0 en el mismo punto', () => {
    expect(haversineKm(TOKIO.sensoji, TOKIO.skytree)).toBeCloseTo(
      haversineKm(TOKIO.skytree, TOKIO.sensoji),
      10,
    );
    expect(haversineKm(TOKIO.sensoji, TOKIO.sensoji)).toBe(0);
  });

  it('funciona a gran distancia (Bogotá → Tokio ≈ 14.300 km)', () => {
    const bogota = { lat: 4.711, lng: -74.0721 };
    expect(haversineKm(bogota, TOKIO.estacionTokio)).toBeGreaterThan(14_000);
    expect(haversineKm(bogota, TOKIO.estacionTokio)).toBeLessThan(14_600);
  });

  it('rechaza coordenadas inválidas', () => {
    expect(() => haversineKm({ lat: 91, lng: 0 }, TOKIO.sensoji)).toThrow('Coordenadas inválidas');
    expect(() => haversineKm(TOKIO.sensoji, { lat: 0, lng: 181 })).toThrow(RangeError);
    expect(() => haversineKm({ lat: Number.NaN, lng: 0 }, TOKIO.sensoji)).toThrow(RangeError);
  });
});

describe('estimateTravel (ADR-006)', () => {
  it('distancia corta: a pie a 4,5 km/h, sin costo', () => {
    // 0,152 km × 1,3 = 0,198 km → 2,6 min → 3 min
    expect(estimateTravel(TOKIO.shibuya, TOKIO.hachiko)).toEqual({
      minutes: 3,
      mode: 'walk',
      distanceKm: expect.closeTo(0.198, 3),
      costJpy: 0,
      estimated: true,
    });
  });

  it('desde 1,5 km de recorrido: transporte a 25 km/h + 10 min, costo desconocido', () => {
    // Senso-ji → Skytree: 1,368 × 1,3 = 1,778 km → 4,3 + 10 = 14,3 → 15 min
    expect(estimateTravel(TOKIO.sensoji, TOKIO.skytree)).toMatchObject({
      minutes: 15,
      mode: 'transit',
      costJpy: null,
      estimated: true,
    });
    // Shibuya → Shinjuku: 4,569 km → 11 + 10 = 20,97 → 21 min
    expect(estimateTravel(TOKIO.shibuya, TOKIO.shinjuku)?.minutes).toBe(21);
    // Estación de Tokio → Senso-ji: 5,972 km → 14,3 + 10 = 24,3 → 25 min
    expect(estimateTravel(TOKIO.estacionTokio, TOKIO.sensoji)?.minutes).toBe(25);
  });

  it('el umbral de 1,5 km se mide sobre el recorrido (× 1,3), y 1,5 exacto ya es transporte', () => {
    // 1,5 km de recorrido = 1,1538 km en línea recta. Un punto a esa distancia al norte:
    const kmPorGradoLat = haversineKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
    const lineaRecta = 1.5 / 1.3;
    const justoDebajo = { lat: (lineaRecta - 0.001) / kmPorGradoLat, lng: 0 };
    const justoEncima = { lat: (lineaRecta + 0.001) / kmPorGradoLat, lng: 0 };
    expect(estimateTravel({ lat: 0, lng: 0 }, justoDebajo)?.mode).toBe('walk');
    expect(estimateTravel({ lat: 0, lng: 0 }, justoEncima)?.mode).toBe('transit');
  });

  it('mismo lugar: al menos 1 minuto', () => {
    expect(estimateTravel(TOKIO.sensoji, TOKIO.sensoji)?.minutes).toBe(1);
  });

  it('sin alguna ubicación no hay estimación', () => {
    expect(estimateTravel(null, TOKIO.sensoji)).toBeNull();
    expect(estimateTravel(TOKIO.sensoji, undefined)).toBeNull();
  });
});

describe('resolveTravel (ITIN-03.2: lo manual gana)', () => {
  it('usa el dato manual aunque haya ubicaciones', () => {
    expect(resolveTravel({ minutes: 40, costJpy: 210 }, TOKIO.shibuya, TOKIO.shinjuku)).toEqual({
      minutes: 40,
      mode: 'manual',
      distanceKm: null,
      costJpy: 210,
      estimated: false,
    });
  });

  it('manual sin costo deja el costo desconocido', () => {
    expect(resolveTravel({ minutes: 15 }, null, null)?.costJpy).toBeNull();
    expect(resolveTravel({ minutes: 15, costJpy: null }, null, null)?.costJpy).toBeNull();
  });

  it('sin dato manual, estima', () => {
    expect(resolveTravel(null, TOKIO.shibuya, TOKIO.hachiko)?.mode).toBe('walk');
  });

  it('rechaza minutos o costos manuales inválidos', () => {
    expect(() => resolveTravel({ minutes: -5 }, null, null)).toThrow('minutos del traslado');
    expect(() => resolveTravel({ minutes: 2.5 }, null, null)).toThrow(RangeError);
    expect(() => resolveTravel({ minutes: 5, costJpy: -1 }, null, null)).toThrow(
      'costo del traslado',
    );
  });
});

describe('travelsForDay / summarizeDay (ITIN-03.3, 03.4)', () => {
  const diaShibuya = [
    { durationMin: 90, location: TOKIO.hachiko }, // Hachikō y el cruce
    { durationMin: 120, location: TOKIO.shibuya }, // Shibuya Sky
    { durationMin: 180, location: TOKIO.shinjuku, travelToNext: { minutes: 25, costJpy: 180 } },
    { durationMin: 60, location: null }, // cena sin ubicación todavía
    { durationMin: 60, location: TOKIO.sensoji },
  ];

  it('calcula un traslado entre cada par de actividades consecutivas', () => {
    const travels = travelsForDay(diaShibuya);
    expect(travels).toHaveLength(4);
    expect(travels.map((t) => t?.mode ?? null)).toEqual(['walk', 'transit', 'manual', null]);
  });

  it('suma actividades y traslados conocidos, y cuenta los pendientes', () => {
    const summary = summarizeDay(diaShibuya);
    expect(summary.activityMinutes).toBe(510);
    expect(summary.travelMinutes).toBe(3 + 21 + 25);
    expect(summary.totalMinutes).toBe(559);
    expect(summary.overloaded).toBe(false);
    expect(summary.unknownTravels).toBe(1);
    expect(summary.travelCostJpy).toBe(180);
    expect(summary.travelsWithoutCost).toBe(1); // el tramo Shibuya → Shinjuku estimado
  });

  it('más de 12 horas es "Día sobrecargado"; 12 exactas no', () => {
    expect(summarizeDay([{ durationMin: OVERLOAD_MINUTES }]).overloaded).toBe(false);
    expect(summarizeDay([{ durationMin: OVERLOAD_MINUTES + 1 }]).overloaded).toBe(true);
    // Lo que lo sobrecarga puede ser el traslado.
    const conTraslado = summarizeDay([
      { durationMin: 700, location: TOKIO.estacionTokio },
      { durationMin: 0, location: TOKIO.sensoji },
    ]);
    expect(conTraslado.totalMinutes).toBe(725);
    expect(conTraslado.overloaded).toBe(true);
  });

  it('un día vacío o de una sola actividad no tiene traslados', () => {
    expect(summarizeDay([])).toMatchObject({
      totalMinutes: 0,
      overloaded: false,
      unknownTravels: 0,
    });
    expect(travelsForDay([{ durationMin: 60 }])).toEqual([]);
  });

  it('rechaza duraciones inválidas', () => {
    expect(() => summarizeDay([{ durationMin: -10 }])).toThrow('duración de la actividad');
  });
});
