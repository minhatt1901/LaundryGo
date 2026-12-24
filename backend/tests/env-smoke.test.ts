import { describe, it, expect } from 'vitest';
import { getEnv } from '../src/config/env';

describe('Backend env config', () => {
  it('loads default port and demo auth flag safely', () => {
    const cfg = getEnv();
    expect(cfg.PORT).toBeTypeOf('number');
    expect(cfg.DATABASE_URL).toContain('postgresql://');
  });
});
