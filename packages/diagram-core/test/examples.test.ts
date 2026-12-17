import { describe, expect, it } from 'vite-plus/test';
import { EXAMPLES, getExample } from '../src/index';

describe('examples', () => {
  it('getExample は ID の作例を返し、無い ID は undefined', () => {
    expect(getExample('cloudflare-basic')).toBe(EXAMPLES[0]);
    expect(getExample('nope')).toBeUndefined();
  });
  it('作例の ID は重複しない', () => {
    expect(new Set(EXAMPLES.map((x) => x.id)).size).toBe(EXAMPLES.length);
  });
});
