// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from '@domain/contrast';

/**
 * design §7.3 / NFR-08: cada par semántico de texto/fondo debe tener ≥ 4,5:1 en cada skin y esquema.
 * Lee tokens.css directamente para que el test falle si alguien cambia un color sin revisar contraste.
 */
const css = readFileSync(fileURLToPath(new URL('./tokens.css', import.meta.url)), 'utf8');

const primitives = Object.fromEntries(
  [...css.matchAll(/--(c-[\w-]+):\s*(#[0-9a-fA-F]{3,6})/g)].map((m) => [m[1], m[2]]),
);

function semanticBlock(selectorRegex: RegExp): Record<string, string> {
  const block = selectorRegex.exec(css)?.[1] ?? '';
  return Object.fromEntries(
    [...block.matchAll(/--(jq-[\w-]+):\s*var\(--(c-[\w-]+)\)/g)].map((m) => [
      m[1]!,
      primitives[m[2]!]!,
    ]),
  );
}

const schemes = {
  'tradicional / claro': semanticBlock(/\[data-skin='tradicional'\]\s*\{([^}]*)\}/),
  'tradicional / oscuro (sistema)': semanticBlock(
    /prefers-color-scheme: dark\)\s*\{[^{]*\{([^}]*)\}/,
  ),
  'tradicional / oscuro (forzado)': semanticBlock(
    /\[data-skin='tradicional'\]\[data-scheme='dark'\]\s*\{([^}]*)\}/,
  ),
};

/** [texto, fondo]: todos los pares que la UI usa para leer. */
const pairs: Array<[string, string]> = [
  ['jq-text', 'jq-bg'],
  ['jq-text', 'jq-surface'],
  ['jq-text', 'jq-surface-2'],
  ['jq-text-muted', 'jq-bg'],
  ['jq-text-muted', 'jq-surface'],
  ['jq-text-muted', 'jq-surface-2'],
  ['jq-on-primary', 'jq-primary'],
  ['jq-primary', 'jq-surface'],
  ['jq-primary', 'jq-bg'],
  ['jq-accent', 'jq-surface'],
  ['jq-accent', 'jq-bg'],
  ['jq-on-accent-soft', 'jq-accent-soft'],
  ['jq-success', 'jq-surface'],
  ['jq-warning', 'jq-surface'],
  ['jq-danger', 'jq-surface'],
];

describe('contraste de tokens', () => {
  it('los dos bloques oscuros definen los mismos valores', () => {
    expect(schemes['tradicional / oscuro (forzado)']).toEqual(
      schemes['tradicional / oscuro (sistema)'],
    );
  });

  for (const [scheme, tokens] of Object.entries(schemes)) {
    it(`${scheme}: tokens resueltos`, () => {
      expect(Object.keys(tokens).length).toBeGreaterThanOrEqual(15);
    });
    for (const [fg, bg] of pairs) {
      it(`${scheme}: ${fg} sobre ${bg} ≥ 4.5:1`, () => {
        expect(tokens[fg], `falta --${fg}`).toBeDefined();
        expect(tokens[bg], `falta --${bg}`).toBeDefined();
        expect(contrastRatio(tokens[fg]!, tokens[bg]!)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});
