import { describe, expect, it } from 'vitest';
import { FEED_TYPE_LABEL, FEED_TYPES, feedEventId, manualFeedEventId } from './feed';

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
