import { generateKeyBetween } from 'fractional-indexing';
import { describe, expect, it } from 'vitest';
import {
  compareOrdered,
  orderKeyAt,
  orderKeyBetween,
  orderKeysBetween,
  sortOrdered,
  type Ordered,
} from './order';

/** T-041 · ITIN-02.2, design §5.2. */

/** PRNG determinista (mulberry32) para que el test de 1.000 inserciones sea reproducible. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** La librería lanza si la clave no es válida: así se verifica que el sufijo no rompe nada. */
function expectValidKey(key: string) {
  expect(() => generateKeyBetween(key, null)).not.toThrow();
}

describe('orderKeyBetween', () => {
  it('genera claves estrictamente entre sus vecinos', () => {
    const random = seeded(1);
    const first = orderKeyBetween(null, null, random);
    const last = orderKeyBetween(first, null, random);
    const middle = orderKeyBetween(first, last, random);
    const head = orderKeyBetween(null, first, random);
    expect(head < first && first < middle && middle < last).toBe(true);
    [first, last, middle, head].forEach(expectValidKey);
  });

  it('dos clientes que insertan en el mismo hueco obtienen claves distintas', () => {
    const a = orderKeyBetween('a0', 'a1', seeded(7));
    const b = orderKeyBetween('a0', 'a1', seeded(8));
    expect(a).not.toBe(b);
    for (const k of [a, b]) expect(k > 'a0' && k < 'a1').toBe(true);
  });

  it('el sufijo nunca termina en cero, ni con random en sus extremos', () => {
    expect(orderKeyBetween(null, null, () => 0)).toBe('a011');
    expect(orderKeyBetween(null, null, () => 0.999_999_999)).toBe('a0zz');
    expect(orderKeyBetween(null, null, () => 1)).toBe('a0zz');
  });

  it('regresión: si la base es prefijo del vecino de arriba, el sufijo no lo sobrepasa', () => {
    // generateKeyBetween('a0xx', 'a1yy') devuelve 'a1', prefijo de 'a1yy'; 'a1' + 'zz' > 'a1yy'.
    expect(generateKeyBetween('a0xx', 'a1yy')).toBe('a1');
    for (const r of [() => 0, () => 0.5, () => 0.999]) {
      const key = orderKeyBetween('a0xx', 'a1yy', r);
      expect(key > 'a0xx' && key < 'a1yy').toBe(true);
      expectValidKey(key);
    }
  });

  it('rechaza vecinos iguales o invertidos', () => {
    expect(() => orderKeyBetween('a1', 'a1')).toThrow(RangeError);
    expect(() => orderKeyBetween('a2', 'a1')).toThrow('No hay hueco');
  });
});

describe('orderKeysBetween', () => {
  it('genera n claves ordenadas y dentro del rango', () => {
    const keys = orderKeysBetween('a0', 'a1', 15, seeded(3));
    expect(keys).toHaveLength(15);
    expect([...keys].sort()).toEqual(keys);
    expect(new Set(keys).size).toBe(15);
    for (const k of keys) {
      expect(k > 'a0' && k < 'a1').toBe(true);
      expectValidKey(k);
    }
  });

  it('funciona al inicio, al final y en una lista vacía', () => {
    expect(orderKeysBetween(null, null, 3, seeded(4))).toHaveLength(3);
    expect(orderKeysBetween(null, 'a0', 2, seeded(4)).every((k) => k < 'a0')).toBe(true);
    expect(orderKeysBetween('a5', null, 2, seeded(4)).every((k) => k > 'a5')).toBe(true);
    expect(orderKeysBetween(null, null, 0)).toEqual([]);
  });

  it('rechaza cantidades inválidas y rangos vacíos', () => {
    expect(() => orderKeysBetween(null, null, -1)).toThrow('Cantidad inválida');
    expect(() => orderKeysBetween(null, null, 1.5)).toThrow(RangeError);
    expect(() => orderKeysBetween('a1', 'a0', 2)).toThrow('No hay hueco');
  });
});

describe('compareOrdered / sortOrdered', () => {
  it('ordena por clave y desempata por id, por código de carácter', () => {
    const items: Ordered[] = [
      { id: 'b', orderKey: 'a1' },
      { id: 'z', orderKey: 'a0V' },
      { id: 'a', orderKey: 'a1' },
      { id: 'Z', orderKey: 'a0V' }, // mayúscula antes que minúscula, como en Firestore
    ];
    expect(sortOrdered(items).map((i) => i.id)).toEqual(['Z', 'z', 'a', 'b']);
    expect(items[0]!.id).toBe('b'); // no muta la lista original
  });

  it('es 0 solo para el mismo elemento', () => {
    expect(compareOrdered({ id: 'x', orderKey: 'a0' }, { id: 'x', orderKey: 'a0' })).toBe(0);
  });
});

describe('orderKeyAt', () => {
  const list = (...keys: string[]): Ordered[] =>
    keys.map((k, i) => ({ id: `id${i}`, orderKey: k }));

  it('inserta al inicio, en medio y al final', () => {
    const sorted = list('a0', 'a1', 'a2');
    const r = seeded(5);
    expect(orderKeyAt(sorted, 0, r) < 'a0').toBe(true);
    const mid = orderKeyAt(sorted, 2, r);
    expect(mid > 'a1' && mid < 'a2').toBe(true);
    expect(orderKeyAt(sorted, 3, r) > 'a2').toBe(true);
    expect(orderKeyAt([], 0, r)).toMatch(/^a0/);
  });

  it('con vecinos empatados, la nueva clave queda justo después del grupo', () => {
    const sorted = list('a0', 'a0V11', 'a0V11', 'a1');
    const key = orderKeyAt(sorted, 2, seeded(6)); // entre los dos empatados: no hay hueco
    expect(key > 'a0V11' && key < 'a1').toBe(true);
    // Si todo lo que sigue está empatado, va al final.
    expect(orderKeyAt(list('a0', 'a0'), 1, seeded(6)) > 'a0').toBe(true);
  });

  it('rechaza posiciones fuera de la lista', () => {
    expect(() => orderKeyAt(list('a0'), -1)).toThrow(RangeError);
    expect(() => orderKeyAt(list('a0'), 2)).toThrow('Posición fuera de la lista');
    expect(() => orderKeyAt(list('a0'), 0.5)).toThrow(RangeError);
  });
});

describe('1.000 inserciones aleatorias concurrentes (criterio de T-041)', () => {
  it('mantienen un orden total y respetan los vecinos que cada cliente vio', () => {
    const random = seeded(2027);
    let items: Ordered[] = [];
    let nextId = 0;
    const checks: Array<{ id: string; left: string | null; right: string | null }> = [];

    let inserted = 0;
    while (inserted < 1000) {
      const snapshot = sortOrdered(items);
      const index = Math.floor(random() * (snapshot.length + 1));
      const left = index > 0 ? snapshot[index - 1]!.id : null;
      const right = index < snapshot.length ? snapshot[index]!.id : null;

      // 40 % de las veces, 2 o 3 clientes insertan sin red en el mismo hueco, desde la misma vista.
      const writers = random() < 0.4 ? 2 + Math.floor(random() * 2) : 1;
      const batch: Ordered[] = [];
      for (let w = 0; w < writers && inserted < 1000; w++) {
        const id = `act-${String(nextId++).padStart(4, '0')}`;
        batch.push({ id, orderKey: orderKeyAt(snapshot, index, random) });
        checks.push({ id, left, right });
        inserted++;
      }
      items = items.concat(batch); // llegan al servidor después, en cualquier orden
    }

    const sorted = sortOrdered(items);
    expect(sorted).toHaveLength(1000);

    // Orden total: estrictamente creciente con (orderKey, id), sin pares iguales.
    for (let i = 1; i < sorted.length; i++) {
      expect(compareOrdered(sorted[i - 1]!, sorted[i]!)).toBe(-1);
    }
    // El orden no depende del orden de llegada.
    expect(sortOrdered([...items].reverse())).toEqual(sorted);

    // Cada elemento quedó entre los vecinos que su cliente vio al insertarlo.
    const position = new Map(sorted.map((item, i) => [item.id, i]));
    for (const { id, left, right } of checks) {
      const p = position.get(id)!;
      if (left) expect(position.get(left)!).toBeLessThan(p);
      if (right) expect(position.get(right)!).toBeGreaterThan(p);
    }

    // Todas las claves siguen siendo válidas para la librería.
    for (const { orderKey } of sorted) expectValidKey(orderKey);
  });
});
