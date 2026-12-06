import { describe, expect, it } from 'vitest';
import {
  FEED_TYPE_LABEL,
  FEED_TYPES,
  feedEventId,
  feedEventText,
  manualFeedEventId,
  type FeedType,
} from './feed';

/** T-025: ids deterministas para que dos clientes que detectan lo mismo escriban un solo evento. */
describe('feedEventId', () => {
  it('arma el id de cada evento automático', () => {
    expect(feedEventId('proposal-approved', 'p1')).toBe('approved_p1');
    expect(feedEventId('proposal-discarded', 'p1')).toBe('discarded_p1');
    expect(feedEventId('decision-closed', 'd1')).toBe('closed_d1');
  });

  it('los cambios manuales llevan un id propio por cada cambio', () => {
    expect(manualFeedEventId('p1', 'abc')).toBe('manual_p1_abc');
  });

  it('cada tipo tiene un texto en español', () => {
    expect(FEED_TYPES.map((t) => FEED_TYPE_LABEL[t])).toEqual([
      'Propuesta aprobada por el grupo',
      'Propuesta descartada por el grupo',
      'Cambio del organizador',
      'Decisión cerrada',
    ]);
  });
});

describe('feedEventText (T-025)', () => {
  const ev = (type: FeedType, data: Record<string, string | null> = {}) => ({ type, data });

  it.each<[ReturnType<typeof ev>, string | null, string | null, string]>([
    [ev('proposal-approved'), 'Fushimi Inari', null, 'El grupo aprobó «Fushimi Inari»'],
    [ev('proposal-discarded'), null, null, 'El grupo descartó una propuesta'],
    [ev('proposal-manual', { manualStatus: 'approved' }), 'Ramen', 'Ana', 'Ana aprobó «Ramen»'],
    [ev('proposal-manual', { manualStatus: 'discarded' }), 'Ramen', 'Ana', 'Ana descartó «Ramen»'],
    [
      ev('proposal-manual', { manualStatus: 'open' }),
      'Ramen',
      null,
      'El organizador reabrió «Ramen»',
    ],
    [
      ev('proposal-manual', { manualStatus: null }),
      'Ramen',
      'Ana',
      'Ana devolvió «Ramen» a los votos',
    ],
    [ev('decision-closed'), '¿JR Pass?', null, 'Se cerró la decisión «¿JR Pass?»'],
    [ev('decision-closed'), null, null, 'Se cerró una decisión'],
  ])('%#', (event, title, actor, text) => {
    expect(feedEventText(event, title, actor)).toBe(text);
  });
});
