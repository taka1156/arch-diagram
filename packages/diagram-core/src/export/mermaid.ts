// Mermaid（flowchart）の文字列（既存の toMermaid を移植。アイコンは含まない）
import type { DiagramDoc, DiagramNode, FrameNode } from "../diagram/schema";
import { insideFrame, sortedFrames } from "../render/geometry";
import { iconOrFallback } from "../render/svg";

export function toMermaid(doc: DiagramDoc): string {
  const ids: Record<string, string> = {};
  let i = 0;
  const nid = (id: string) => ids[id] || (ids[id] = "n" + ++i);
  const q = (s: string | undefined) =>
    '"' +
    String(s || "")
      .replaceAll('"', "#quot;")
      .replaceAll("\n", "<br/>") +
    '"';
  const frames = sortedFrames(doc);
  // いちばん小さい親の枠
  const parentOf = (n: DiagramNode): FrameNode | null =>
    frames
      .filter((f) => f.id !== n.id && insideFrame(f, n))
      .sort((a, b) => a.w * a.h - b.w * b.h)[0] || null;
  const linked = new Set(doc.edges.flatMap((e) => [e.from, e.to]));
  const items = doc.nodes.filter(
    (n) => n.type === "frame" || n.type === "icon" || linked.has(n.id),
  );
  const kids = new Map<string, Array<DiagramNode>>();
  for (const n of items) {
    const p = parentOf(n);
    const k = p ? p.id : "";
    const list = kids.get(k);
    if (list) {
      list.push(n);
    } else {
      kids.set(k, [n]);
    }
  }
  const out = ["flowchart LR"];
  const walk = (pid: string, depth: number) => {
    for (const n of (kids.get(pid) || []).sort(
      (a, b) => a.x - b.x || a.y - b.y,
    )) {
      const pad = "    ".repeat(depth);
      if (n.type === "frame") {
        out.push(`${pad}subgraph ${nid(n.id)}[${q(n.label || "グループ")}]`);
        walk(n.id, depth + 1);
        out.push(`${pad}end`);
      } else {
        const fallback = n.type === "icon" ? iconOrFallback(n.icon).label : "";
        out.push(`${pad}${nid(n.id)}[${q(n.label || fallback)}]`);
      }
    }
  };
  walk("", 1);
  for (const e of doc.edges) {
    const dashed = e.style === "dashed";
    const op =
      e.arrow === "none"
        ? dashed
          ? "-.-"
          : "---"
        : e.arrow === "both"
          ? dashed
            ? "<-.->"
            : "<-->"
          : dashed
            ? "-.->"
            : "-->";
    out.push(
      `    ${nid(e.from)} ${op}${e.label ? "|" + q(e.label) + "|" : ""} ${nid(e.to)}`,
    );
  }
  return out.join("\n") + "\n";
}
