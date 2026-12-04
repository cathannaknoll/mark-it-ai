import { cleanParams } from './analytics';

describe('GA4 parameters (A11)', () => {
  it('drops anything that could carry content', () => {
    const p = cleanParams({ mode: 'research', rating: 2, domain: 'example.org', question: 'secret plan', text: 'x', reason: 'not specific at all' } as never);
    expect(p).toEqual({ mode: 'research', rating: 2, domain: 'example.org' });
  });
});
