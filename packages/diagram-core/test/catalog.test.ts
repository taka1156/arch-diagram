import { describe, expect, it } from 'vite-plus/test';
import {
  ICONS,
  OCTICONS_ALL_CATEGORY,
  categories,
  getIcon,
  iconLicense,
  searchCatalog,
  suggestIcons,
} from '../src/index';

describe('catalog', () => {
  it('既存エディターの ICONS と同じ件数（Cloudflare 60・GitHub 16・ロゴ 33・Octicons 408・汎用 8）', () => {
    expect(ICONS).toHaveLength(525);
    expect(new Set(ICONS.map((i) => i.id)).size).toBe(525);
    expect(categories().find((c) => c.category === OCTICONS_ALL_CATEGORY)?.count).toBe(408);
  });
  it('汎用以外はファイルを持ち、汎用は SVG を持つ', () => {
    for (const ic of ICONS) expect(ic.family === 'generic' ? !!ic.svg : !!ic.file).toBe(true);
  });
  it('既定では Octicons 全件を返さない。検索・指定すれば返す', () => {
    expect(searchCatalog().some((i) => i.category === OCTICONS_ALL_CATEGORY)).toBe(false);
    expect(searchCatalog({ includeAllOcticons: true })).toHaveLength(525);
    expect(searchCatalog({ query: 'database' }).map((i) => i.id)).toContain('oct-database');
    expect(searchCatalog({ family: 'cloudflare' })).toHaveLength(60);
    expect(searchCatalog({ category: 'AI' }).map((i) => i.id)).toContain('workers-ai');
  });
  it('カタログの項目に画像・パスを含めない', () => {
    for (const it0 of searchCatalog({ includeAllOcticons: true })) {
      expect(it0).not.toHaveProperty('file');
      expect(it0).not.toHaveProperty('svg');
    }
  });
  it('ライセンス：Vue.js は注意つき', () => {
    expect(iconLicense(getIcon('si-vuedotjs')!)).toMatchObject({
      license: 'CC-BY-NC-SA-4.0',
      attributionRequired: true,
    });
    expect(searchCatalog({ query: 'vue' })[0]).toHaveProperty('note');
    expect(iconLicense(getIcon('workers')!).license).toBe('CC-BY-4.0');
    expect(iconLicense(getIcon('si-deno')!).license).toBe('MIT');
  });
  it('近い候補', () => {
    expect(suggestIcons('worker')).toContain('workers');
    expect(suggestIcons('github')[0]).toBe('gh-github');
    expect(suggestIcons('')).toEqual([]);
  });
});
