import { describe, expect, it } from 'vite-plus/test';
import {
  EXAMPLES,
  bounds,
  buildDrawio,
  buildExportSvg,
  creditsFor,
  edgeGeom,
  nodeBox,
  nodeLookup,
  nodeRect,
  textWidth,
  toMermaid,
  type DiagramDoc,
  type IconNode,
  type TextNode,
} from '../src/index';
import { edge, frame, icon, text } from './fixtures/build';

const doc = (nodes: DiagramDoc['nodes'], edges: DiagramDoc['edges'] = []): DiagramDoc => ({ nodes, edges });

describe('geometry', () => {
  it('textWidth：全角は fs、半角は 0.6fs', () => {
    expect(textWidth('ab', 10)).toBe(12);
    expect(textWidth('あい', 10)).toBe(20);
  });
  it('アイコンの箱：ラベル無し／1行／2行／大きさ', () => {
    expect(nodeBox(icon('a', 0, 0) as IconNode)).toEqual({ l: -36, r: 36, t: -36, b: 34 });
    expect(nodeBox(icon('a', 0, 0, { label: 'x' }) as IconNode).b).toBe(34 + 19);
    expect(nodeBox(icon('a', 0, 0, { label: 'x\ny' }) as IconNode).b).toBe(34 + 34);
    expect(nodeBox(icon('a', 0, 0, { size: 'xl' }) as IconNode)).toEqual({ l: -68, r: 68, t: -68, b: 66 });
  });
  it('テキストの箱は文字数と大きさで決まる', () => {
    const b = nodeBox(text('t', 0, 0, { label: 'abcd', size: 'l' }) as TextNode);
    // 幅 4*0.6*20=48、高さ 20*1.35=27
    expect(b).toEqual({ l: -32, r: 32, t: -19.5, b: 19.5, fs: 20 });
  });
  it('直線のエッジは箱の縁から縁へ', () => {
    const d = doc([icon('a', 0, 0), icon('b', 200, 0)], [edge('e', 'a', 'b')]);
    expect(edgeGeom(d.edges[0]!, nodeLookup(d))).toEqual({ d: 'M36 0L164 0', mx: 100, my: 0 });
  });
  it('カギ線は横長なら横→縦→横', () => {
    const d = doc([icon('a', 0, 0), icon('b', 200, 100)], [edge('e', 'a', 'b', { route: 'elbow' })]);
    expect(edgeGeom(d.edges[0]!, nodeLookup(d))).toEqual({ d: 'M36 0H100V100H164', mx: 100, my: 50 });
  });
  it('カギ線は縦長なら縦→横→縦', () => {
    const d = doc([icon('a', 0, 0), icon('b', 50, 200)], [edge('e', 'a', 'b', { route: 'elbow' })]);
    expect(edgeGeom(d.edges[0]!, nodeLookup(d))).toEqual({ d: 'M0 34V99H50V164', mx: 25, my: 99 });
  });
  it('端のノードが無い・枠のときは経路なし', () => {
    const d = doc(
      [icon('a', 0, 0), frame('f', 100, 100, 96, 64)],
      [edge('e', 'a', 'x'), edge('g', 'a', 'f')],
    );
    expect(edgeGeom(d.edges[0]!, nodeLookup(d))).toBeNull();
    expect(edgeGeom(d.edges[1]!, nodeLookup(d))).toBeNull();
  });
  it('全体範囲は枠とラベル幅を含む', () => {
    expect(bounds(doc([]))).toBeNull();
    const d = doc([icon('a', 0, 0, { label: 'とても長いラベル' }), frame('f', 100, 100, 96, 64)]);
    // ラベル幅 8*12/2 = 48 > 36
    expect(bounds(d)).toEqual({ x: -48, y: -36, w: 244, h: 200 });
    expect(nodeRect(d.nodes[0]!).x0).toBe(-48);
  });
});

describe('svg / 書き出し', () => {
  const ex = EXAMPLES[0]!.diagram.doc;
  const dataOf = (id: string) => `data:${id}`;
  it('書き出し SVG は全体範囲＋余白の大きさで、出典が入る', () => {
    const b = bounds(ex)!;
    const { svg, w, h } = buildExportSvg(ex, { dataOf });
    expect(w).toBe(Math.ceil(Math.max(b.w + 64, w)));
    expect(h).toBeGreaterThan(b.h + 64);
    expect(svg).toContain('<desc>Cloudflare icons');
    expect(svg).toContain('href="data:workers"');
    expect(svg.match(/class="node icon"/g)).toHaveLength(5);
  });
  it('credit: false なら出典を入れない', () => {
    expect(buildExportSvg(ex, { dataOf, settings: { credit: false } }).svg).not.toContain('<desc>');
  });
  it('空の図は書き出せない', () => {
    expect(() => buildExportSvg(doc([]), { dataOf })).toThrow('図が空です');
  });
  it('出典は使ったアイコンの素材だけ（Vue・Yarn は個別に追加）', () => {
    expect(creditsFor(['workers']).map((c) => c.short)).toEqual([
      'Cloudflare Developer Documentation (CC BY 4.0, recolored)',
    ]);
    expect(creditsFor(['g-user'])).toEqual([]);
    expect(creditsFor(['si-vuedotjs', 'gh-actions']).map((c) => c.short)).toEqual([
      'GitHub Octicons (MIT)',
      'Simple Icons (CC0)',
      'Vue.js logo: vuejs/art (CC BY-NC-SA 4.0)',
    ]);
  });
  it('draw.io はノード・エッジ・出典のセルを持つ', () => {
    const xml = buildDrawio(ex, { dataOf });
    expect(xml.match(/vertex="1"/g)).toHaveLength(6 + 1);
    expect(xml.match(/edge="1"/g)).toHaveLength(4);
    expect(xml).toContain('source="cw" target="cr"');
  });
  it('Mermaid は枠を subgraph にし、線の種類を変える', () => {
    expect(toMermaid(ex)).toBe(
      [
        'flowchart LR',
        '    n1["ユーザー"]',
        '    subgraph n2["Cloudflare"]',
        '        n3["Access"]',
        '        n4["Workers"]',
        '        n5["R2"]',
        '        n6["D1"]',
        '    end',
        '    n1 -->|"HTTPS"| n3',
        '    n3 --> n4',
        '    n4 -.->|"Binding"| n5',
        '    n4 -.->|"Binding"| n6',
        '',
      ].join('\n'),
    );
  });
});
