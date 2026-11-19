import { describe, expect, it } from 'vitest';
import {
  normalizeProposalDraft,
  PROPOSAL_CATEGORIES,
  PROPOSAL_CATEGORY_LABEL,
  type ProposalDraft,
} from './proposalDraft';

/** T-019 · PLAN-01.1 a 01.3. */
const minimal: ProposalDraft = { title: 'Fushimi Inari al amanecer', category: 'temple' };

describe('normalizeProposalDraft', () => {
  it('con solo título y categoría basta (PLAN-01.1, 01.6); sin ciudad queda "Por definir" (01.3)', () => {
    expect(normalizeProposalDraft(minimal)).toEqual({
      ok: true,
      value: {
        title: 'Fushimi Inari al amanecer',
        category: 'temple',
        cityId: 'tbd',
        costJpy: null,
        link: null,
        note: null,
      },
    });
  });

  it('normaliza espacios y convierte textos vacíos en null', () => {
    const result = normalizeProposalDraft({
      title: '  Ramen   en Ichiran ',
      category: 'food',
      cityId: ' osaka ',
      costJpy: 1_500,
      link: '   ',
      note: ' Abierto 24 h ',
    });
    expect(result).toEqual({
      ok: true,
      value: {
        title: 'Ramen en Ichiran',
        category: 'food',
        cityId: 'osaka',
        costJpy: 1_500,
        link: null,
        note: 'Abierto 24 h',
      },
    });
  });

  it('acepta costo cero y links http(s)', () => {
    const ok = normalizeProposalDraft({
      ...minimal,
      costJpy: 0,
      link: 'https://maps.app.goo.gl/abc123',
    });
    expect(ok).toMatchObject({
      ok: true,
      value: { costJpy: 0, link: 'https://maps.app.goo.gl/abc123' },
    });
  });

  it('devuelve todos los errores a la vez, por campo', () => {
    const result = normalizeProposalDraft({
      title: '   ',
      category: 'karaoke',
      cityId: 'x'.repeat(41),
      costJpy: 12.5,
      link: 'javascript:alert(1)',
      note: 'n'.repeat(1001),
    });
    expect(result).toEqual({
      ok: false,
      errors: {
        title: 'Escribe un título, por ejemplo "Fushimi Inari al amanecer".',
        category: 'Elige una categoría.',
        cityId: 'Ciudad inválida.',
        costJpy: 'Escribe un costo válido en números, sin decimales.',
        link: 'Pega un link que empiece con https://',
        note: 'Usa máximo 1000 caracteres.',
      },
    });
  });

  it.each([
    ['título de 121 caracteres', { title: 'a'.repeat(121) }, 'title'],
    ['costo negativo', { costJpy: -1 }, 'costJpy'],
    ['costo por encima del tope', { costJpy: 100_000_001 }, 'costJpy'],
    ['link sin protocolo', { link: 'maps.google.com' }, 'link'],
    ['link de más de 500 caracteres', { link: 'https://a.co/' + 'x'.repeat(500) }, 'link'],
  ] as const)('rechaza %s', (_name, override, field) => {
    const result = normalizeProposalDraft({ ...minimal, ...override });
    expect(result.ok).toBe(false);
    expect(result.ok ? {} : result.errors).toHaveProperty(field);
  });
});

describe('categorías (PLAN-01.2)', () => {
  it('son las 10 del requisito, en español', () => {
    expect(PROPOSAL_CATEGORIES.map((c) => PROPOSAL_CATEGORY_LABEL[c])).toEqual([
      'Lugar y turismo',
      'Templo o santuario',
      'Comida',
      'Anime y otaku',
      'Naturaleza',
      'Vida nocturna',
      'Compras',
      'Experiencia',
      'Alojamiento',
      'Otro',
    ]);
  });
});
