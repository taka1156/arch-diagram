import { describe, expect, it } from 'vite-plus/test';
import { EXAMPLES, decodeDiagram, editHash, editPayloadFromHash, encodeDiagram } from '../src/index';

describe('edit-url', () => {
  const f = EXAMPLES[1]!.diagram;
  it('encode → decode で元に戻る（v と doc だけを入れる）', () => {
    const withExtra = { ...f, settings: { credit: false } };
    expect(decodeDiagram(encodeDiagram(withExtra))).toEqual({ v: 1, doc: f.doc });
  });
  it('URL にそのまま入る文字だけ', () => {
    expect(encodeDiagram(f)).toMatch(/^[A-Za-z0-9+\-$]+$/);
  });
  it('ハッシュから取り出す（#about などは対象外）', () => {
    const h = editHash(f);
    expect(h.startsWith('#d=')).toBe(true);
    expect(editPayloadFromHash(h)).toBe(encodeDiagram(f));
    expect(editPayloadFromHash('d=abc')).toBe('abc');
    expect(editPayloadFromHash('#about')).toBeNull();
    expect(editPayloadFromHash('')).toBeNull();
  });
  it('壊れた値は Error', () => {
    expect(() => decodeDiagram('')).toThrow();
    expect(() => decodeDiagram('%%%')).toThrow();
  });
});
