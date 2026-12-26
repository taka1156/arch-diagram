// 検証ルール。構造ルールは1件ずつ、レイアウトルールは構造が正しい要素だけを対象にする
import { getIcon, suggestIcons } from "../catalog/catalog";
import {
  EDGE_ARROWS,
  EDGE_ROUTES,
  EDGE_STYLES,
  FRAME_MIN_H,
  FRAME_MIN_W,
  GRID,
  HEX_COLOR,
  ICON_SIZES,
  NODE_TYPES,
  TEXT_SIZES,
} from "../diagram/schema";
import type {
  DiagramEdge,
  DiagramNode,
  DiagramSettings,
  FrameNode,
  IconNode,
  NodeType,
  TextNode,
} from "../diagram/schema";
import {
  edgeLabelRect,
  frameLabelRect,
  inflate,
  nodeLookup,
  nodeRect,
  overlaps,
  rectGap,
} from "../render/geometry";
import type { Rect } from "../render/geometry";
import { issue, oneOf, show } from "./messages";
import type { Issue } from "./messages";

/** 文字の上下左右に空ける余白（SVG の座標単位 = px） */
export const TEXT_MARGIN = 5;
/** ノード（アイコン・文字。ラベル込み）どうしの最小の隙間 */
export const MIN_NODE_GAP = GRID;
/** エッジのラベル板とノードの接触として許す幅（px） */
export const EDGE_LABEL_TOUCH_TOLERANCE = 1;

/** オブジェクトなら、その項目を Map にして返す（配列・null・ほかの値は null） */
export const fieldsOf = (v: unknown): Map<string, unknown> | null =>
  typeof v === "object" && v !== null && !Array.isArray(v)
    ? new Map<string, unknown>(Object.entries(v))
    : null;
const isNodeType = (v: unknown): v is NodeType =>
  typeof v === "string" && (NODE_TYPES as ReadonlyArray<string>).includes(v);
const isNum = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);

const NODE_KEYS: Record<NodeType, ReadonlyArray<string>> = {
  icon: ["id", "type", "icon", "label", "x", "y", "size"],
  text: ["id", "type", "label", "x", "y", "size"],
  frame: ["id", "type", "label", "x", "y", "w", "h", "color", "fill"],
};
const EDGE_KEYS = ["id", "from", "to", "label", "style", "arrow", "route"];

// ---------------------------------------------------------------- structure

const COLOR_KEYS = ["iconColor", "genericColor", "ghColor"] as const;

/** 表示設定の色の検査。色はそのまま描画に使うので、正しくない色は除いて返す */
export function checkSettings(
  raw: Map<string, unknown>,
  out: Array<Issue>,
): Partial<DiagramSettings> {
  const settings = new Map(raw);
  for (const k of COLOR_KEYS) {
    const v = raw.get(k);
    if (v === undefined || (typeof v === "string" && HEX_COLOR.test(v))) {
      continue;
    }
    if (k === "ghColor" && v === "auto") {
      continue;
    }
    settings.delete(k);
    out.push(
      issue(
        "FIELD_INVALID",
        `$.settings.${k}`,
        `settings の ${k} は #rrggbb の形${k === "ghColor" ? 'か "auto" ' : ""}にするか、省略してください（値: ${show(v)}）。`,
      ),
    );
  }
  return Object.fromEntries(settings);
}

/** ノード1件の構造検査。問題が無ければ型付きのノードを返す */
export function checkNode(
  input: unknown,
  i: number,
  out: Array<Issue>,
): DiagramNode | null {
  const p = `doc.nodes[${i}]`;
  const raw = fieldsOf(input);
  if (!raw) {
    out.push(
      issue(
        "FIELD_INVALID",
        p,
        `${p} がオブジェクトではありません（値: ${show(input)}）。{ "id", "type", "x", "y", ... } の形にしてください。`,
      ),
    );
    return null;
  }
  const rawId = raw.get("id"),
    rawIcon = raw.get("icon"),
    rawColor = raw.get("color");
  const id = typeof rawId === "string" && rawId ? rawId : undefined;
  const t = { nodeId: id };
  const before = out.length;
  if (rawId === undefined) {
    out.push(
      issue(
        "FIELD_MISSING",
        `${p}.id`,
        `${p} に id がありません。図の中で重複しない文字列の id を付けてください。`,
      ),
    );
  } else if (!id) {
    out.push(
      issue(
        "FIELD_INVALID",
        `${p}.id`,
        `${p}.id は空でない文字列にしてください（値: ${show(rawId)}）。`,
      ),
    );
  }

  const type = raw.get("type");
  if (type === undefined) {
    out.push(
      issue(
        "FIELD_MISSING",
        `${p}.type`,
        `ノード ${show(id ?? i)} に type がありません。${oneOf(NODE_TYPES)} のどれかを指定してください。`,
        t,
      ),
    );
    return null;
  }
  if (!isNodeType(type)) {
    out.push(
      issue(
        "NODE_TYPE_INVALID",
        `${p}.type`,
        `ノード ${show(id ?? i)} の type ${show(type)} は使えません。${oneOf(NODE_TYPES)} のどれかにしてください（アイコンは "icon" にして icon にアイコンIDを入れる）。`,
        t,
      ),
    );
    return null;
  }
  for (const k of ["x", "y"] as const) {
    if (raw.get(k) === undefined) {
      out.push(
        issue(
          "FIELD_MISSING",
          `${p}.${k}`,
          `ノード ${show(id)} に ${k} がありません。16 の倍数の数値を入れてください。`,
          t,
        ),
      );
    } else if (!isNum(raw.get(k))) {
      out.push(
        issue(
          "FIELD_INVALID",
          `${p}.${k}`,
          `ノード ${show(id)} の ${k} が数値ではありません（値: ${show(raw.get(k))}）。16 の倍数の数値にしてください。`,
          t,
        ),
      );
    }
  }
  if (raw.get("label") !== undefined && typeof raw.get("label") !== "string") {
    out.push(
      issue(
        "FIELD_INVALID",
        `${p}.label`,
        `ノード ${show(id)} の label は文字列にしてください（改行は \\n）。値: ${show(raw.get("label"))}`,
        t,
      ),
    );
  }

  if (type === "icon") {
    if (rawIcon === undefined || rawIcon === "") {
      out.push(
        issue(
          "FIELD_MISSING",
          `${p}.icon`,
          `アイコンノード ${show(id)} に icon がありません。get_icon_catalog で調べたアイコンIDを入れてください。`,
          t,
        ),
      );
    } else if (typeof rawIcon !== "string") {
      out.push(
        issue(
          "FIELD_INVALID",
          `${p}.icon`,
          `アイコンノード ${show(id)} の icon は文字列のアイコンIDにしてください（値: ${show(rawIcon)}）。`,
          t,
        ),
      );
    } else if (!getIcon(rawIcon)) {
      const sug = suggestIcons(rawIcon);
      out.push(
        issue(
          "ICON_UNKNOWN",
          `${p}.icon`,
          `アイコン ${show(rawIcon)} はカタログにありません。${sug.length ? `近い候補: ${sug.join(", ")}。` : ""}get_icon_catalog で実在するIDを確認して置き換えてください。`,
          t,
        ),
      );
    }
    if (
      raw.get("size") !== undefined &&
      !(ICON_SIZES as ReadonlyArray<unknown>).includes(raw.get("size"))
    ) {
      out.push(
        issue(
          "FIELD_INVALID",
          `${p}.size`,
          `アイコンノード ${show(id)} の size ${show(raw.get("size"))} は使えません。${oneOf(ICON_SIZES)} のどれかにするか、省略してください（省略時 "m"）。`,
          t,
        ),
      );
    }
  } else if (type === "text") {
    if (
      raw.get("size") !== undefined &&
      !(TEXT_SIZES as ReadonlyArray<unknown>).includes(raw.get("size"))
    ) {
      out.push(
        issue(
          "FIELD_INVALID",
          `${p}.size`,
          `テキストノード ${show(id)} の size ${show(raw.get("size"))} は使えません。${oneOf(TEXT_SIZES)} のどれかにするか、省略してください（省略時 "m"）。`,
          t,
        ),
      );
    }
  } else {
    for (const k of ["w", "h"] as const) {
      if (raw.get(k) === undefined) {
        out.push(
          issue(
            "FIELD_MISSING",
            `${p}.${k}`,
            `枠 ${show(id)} に ${k} がありません。16 の倍数の数値（w ≥ ${FRAME_MIN_W}, h ≥ ${FRAME_MIN_H}）を入れてください。`,
            t,
          ),
        );
      } else if (!isNum(raw.get(k))) {
        out.push(
          issue(
            "FIELD_INVALID",
            `${p}.${k}`,
            `枠 ${show(id)} の ${k} が数値ではありません（値: ${show(raw.get(k))}）。`,
            t,
          ),
        );
      }
    }
    if (
      rawColor !== undefined &&
      (typeof rawColor !== "string" || !HEX_COLOR.test(rawColor))
    ) {
      out.push(
        issue(
          "FIELD_INVALID",
          `${p}.color`,
          `枠 ${show(id)} の color ${show(rawColor)} は "#rrggbb" 形式にしてください（例: "#F38020"）。`,
          t,
        ),
      );
    }
    if (raw.get("fill") !== undefined && typeof raw.get("fill") !== "boolean") {
      out.push(
        issue(
          "FIELD_INVALID",
          `${p}.fill`,
          `枠 ${show(id)} の fill は true / false にしてください（値: ${show(raw.get("fill"))}）。`,
          t,
        ),
      );
    }
  }
  const allowed = NODE_KEYS[type];
  for (const k of raw.keys()) {
    if (!allowed.includes(k)) {
      out.push(
        issue(
          "FIELD_UNKNOWN",
          `${p}.${k}`,
          `${type} ノード ${show(id)} に使えない項目 ${show(k)} があります。使える項目は ${allowed.join(", ")} です。消してください。`,
          t,
        ),
      );
    }
  }

  // FIELD_UNKNOWN だけなら描画はできるので、ノードとして扱う
  const fatal = out.slice(before).some((x) => x.code !== "FIELD_UNKNOWN");
  // 検査を通った値で型の付いたノードを作る（余分な項目もそのまま残す）
  const x = raw.get("x"),
    y = raw.get("y");
  if (fatal || id === undefined || !isNum(x) || !isNum(y)) {
    return null;
  }
  if (type === "frame") {
    const w = raw.get("w"),
      h = raw.get("h");
    return isNum(w) && isNum(h)
      ? { ...Object.fromEntries(raw), id, type, x, y, w, h }
      : null;
  }
  if (type === "icon") {
    const icon = rawIcon;
    return typeof icon === "string"
      ? { ...Object.fromEntries(raw), id, type, icon, x, y }
      : null;
  }
  return { ...Object.fromEntries(raw), id, type, x, y };
}

/** エッジ1件の構造検査（接続先の存在は別に見る） */
export function checkEdge(
  input: unknown,
  i: number,
  out: Array<Issue>,
): DiagramEdge | null {
  const p = `doc.edges[${i}]`;
  const raw = fieldsOf(input);
  if (!raw) {
    out.push(
      issue(
        "FIELD_INVALID",
        p,
        `${p} がオブジェクトではありません（値: ${show(input)}）。{ "id", "from", "to", ... } の形にしてください。`,
      ),
    );
    return null;
  }
  const rawId = raw.get("id");
  const id = typeof rawId === "string" && rawId ? rawId : undefined;
  const t = { edgeId: id };
  const before = out.length;
  if (rawId === undefined) {
    out.push(
      issue(
        "FIELD_MISSING",
        `${p}.id`,
        `${p} に id がありません。ノードとも重複しない文字列の id を付けてください。`,
      ),
    );
  } else if (!id) {
    out.push(
      issue(
        "FIELD_INVALID",
        `${p}.id`,
        `${p}.id は空でない文字列にしてください（値: ${show(rawId)}）。`,
      ),
    );
  }
  for (const k of ["from", "to"] as const) {
    if (raw.get(k) === undefined) {
      out.push(
        issue(
          "FIELD_MISSING",
          `${p}.${k}`,
          `エッジ ${show(id ?? i)} に ${k} がありません。繋ぐノードの id を入れてください。`,
          t,
        ),
      );
    } else if (typeof raw.get(k) !== "string") {
      out.push(
        issue(
          "FIELD_INVALID",
          `${p}.${k}`,
          `エッジ ${show(id ?? i)} の ${k} はノードの id（文字列）にしてください（値: ${show(raw.get(k))}）。`,
          t,
        ),
      );
    }
  }
  if (raw.get("label") !== undefined && typeof raw.get("label") !== "string") {
    out.push(
      issue(
        "FIELD_INVALID",
        `${p}.label`,
        `エッジ ${show(id)} の label は文字列にしてください（値: ${show(raw.get("label"))}）。`,
        t,
      ),
    );
  }
  const enums: Array<[string, ReadonlyArray<string>, string]> = [
    ["style", EDGE_STYLES, "solid"],
    ["arrow", EDGE_ARROWS, "end"],
    ["route", EDGE_ROUTES, "straight"],
  ];
  for (const [k, vs, def] of enums) {
    const v = raw.get(k);
    if (v !== undefined && !(typeof v === "string" && vs.includes(v))) {
      out.push(
        issue(
          "FIELD_INVALID",
          `${p}.${k}`,
          `エッジ ${show(id)} の ${k} ${show(raw.get(k))} は使えません。${oneOf(vs)} のどれかにするか、省略してください（省略時 "${def}"）。`,
          t,
        ),
      );
    }
  }
  for (const k of raw.keys()) {
    if (!EDGE_KEYS.includes(k)) {
      out.push(
        issue(
          "FIELD_UNKNOWN",
          `${p}.${k}`,
          `エッジ ${show(id)} に使えない項目 ${show(k)} があります。使える項目は ${EDGE_KEYS.join(", ")} です。消してください。`,
          t,
        ),
      );
    }
  }
  const fatal = out.slice(before).some((x) => x.code !== "FIELD_UNKNOWN");
  // 検査を通った値で型の付いたエッジを作る（余分な項目もそのまま残す）
  const from = raw.get("from"),
    to = raw.get("to");
  if (
    fatal ||
    id === undefined ||
    typeof from !== "string" ||
    typeof to !== "string"
  ) {
    return null;
  }
  return { ...Object.fromEntries(raw), id, from, to };
}

/** IDの重複を調べ、最初に出てきたものだけを残す */
export function checkIds(
  nodes: Array<{ n: DiagramNode; i: number }>,
  edges: Array<{ e: DiagramEdge; i: number }>,
  out: Array<Issue>,
): {
  nodes: Array<{ n: DiagramNode; i: number }>;
  edges: Array<{ e: DiagramEdge; i: number }>;
} {
  const seenN = new Map<string, number>();
  const keptN = nodes.filter(({ n, i }) => {
    const first = seenN.get(n.id);
    if (first !== undefined) {
      out.push(
        issue(
          "NODE_ID_DUPLICATE",
          `doc.nodes[${i}].id`,
          `ノードID ${show(n.id)} が doc.nodes[${first}] と重複しています。別の id にしてください（エッジの from / to も合わせて直す）。`,
          { nodeId: n.id },
        ),
      );
      return false;
    }
    seenN.set(n.id, i);
    return true;
  });
  const seenE = new Map<string, number>();
  const keptE = edges.filter(({ e, i }) => {
    const first = seenE.get(e.id);
    if (first !== undefined) {
      out.push(
        issue(
          "EDGE_ID_DUPLICATE",
          `doc.edges[${i}].id`,
          `エッジID ${show(e.id)} が doc.edges[${first}] と重複しています。別の id にしてください。`,
          { edgeId: e.id },
        ),
      );
      return false;
    }
    if (seenN.has(e.id)) {
      out.push(
        issue(
          "ID_CONFLICT",
          `doc.edges[${i}].id`,
          `エッジID ${show(e.id)} がノードの id と同じです。ノードとエッジの id は全体で重複しないようにしてください（例: エッジは "e1", "e2" ...）。`,
          { edgeId: e.id },
        ),
      );
      return false;
    }
    seenE.set(e.id, i);
    return true;
  });
  return { nodes: keptN, edges: keptE };
}

/** エッジの接続先を調べ、描けるエッジだけを返す */
export function checkEndpoints(
  nodes: Array<DiagramNode>,
  edges: Array<{ e: DiagramEdge; i: number }>,
  out: Array<Issue>,
  /** 入力にはあるが構造の問題で使えないノードの id */
  brokenIds: ReadonlySet<string> = new Set(),
): Array<{ e: DiagramEdge; i: number }> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const pairs = new Map<string, string>();
  return edges.filter(({ e, i }) => {
    const p = `doc.edges[${i}]`;
    const t = { edgeId: e.id };
    let ok = true;
    for (const k of ["from", "to"] as const) {
      const n = byId.get(e[k]);
      if (!n && brokenIds.has(e[k])) {
        out.push(
          issue(
            "EDGE_ENDPOINT_INVALID",
            `${p}.${k}`,
            `エッジ ${show(e.id)} の ${k} のノード ${show(e[k])} に問題があるため、このエッジも使えません。ノード ${show(e[k])} のエラーを直せば解消します（エッジ側は直さなくてよい）。`,
            t,
          ),
        );
        ok = false;
      } else if (!n) {
        out.push(
          issue(
            "EDGE_ENDPOINT_MISSING",
            `${p}.${k}`,
            `エッジ ${show(e.id)} の ${k} ${show(e[k])} というノードがありません。存在するノードの id にするか、エッジを消してください。`,
            t,
          ),
        );
        ok = false;
      } else if (n.type === "frame") {
        out.push(
          issue(
            "EDGE_ENDPOINT_FRAME",
            `${p}.${k}`,
            `エッジ ${show(e.id)} の ${k} ${show(e[k])} は枠（frame）です。枠には線を繋げません。枠の中のアイコンノードに繋いでください。`,
            t,
          ),
        );
        ok = false;
      }
    }
    if (!ok) {
      return false;
    }
    if (e.from === e.to) {
      out.push(
        issue(
          "EDGE_SELF_LOOP",
          p,
          `エッジ ${show(e.id)} が同じノード ${show(e.from)} どうしを繋いでいます。from と to は別のノードにしてください。`,
          t,
        ),
      );
      return false;
    }
    const key = e.from + "\u0000" + e.to;
    const dup = pairs.get(key);
    if (dup !== undefined) {
      out.push(
        issue(
          "EDGE_DUPLICATE",
          p,
          `エッジ ${show(e.id)} はエッジ ${show(dup)} と同じ向きで同じ2つのノード（${show(e.from)} → ${show(e.to)}）を繋いでいます。どちらかを消してください（ラベルは1本にまとめる）。`,
          t,
        ),
      );
      return false;
    }
    pairs.set(key, e.id);
    return true;
  });
}

// ---------------------------------------------------------------- layout

const nearestGrid = (v: number) => Math.round(v / GRID) * GRID;
const ceilGrid = (v: number) => Math.ceil(v / GRID) * GRID;
const fmt = (v: number) => String(Math.round(v * 10) / 10);

export function checkGrid(
  nodes: Array<{ n: DiagramNode; i: number }>,
  out: Array<Issue>,
): void {
  for (const { n, i } of nodes) {
    const values: Array<[string, number]> =
      n.type === "frame"
        ? [
            ["x", n.x],
            ["y", n.y],
            ["w", n.w],
            ["h", n.h],
          ]
        : [
            ["x", n.x],
            ["y", n.y],
          ];
    for (const [k, v] of values) {
      if (v % GRID !== 0) {
        out.push(
          issue(
            "OFF_GRID",
            `doc.nodes[${i}].${k}`,
            `ノード ${show(n.id)} の ${k}=${v} が ${GRID} の倍数ではありません。${nearestGrid(v)} にしてください。`,
            { nodeId: n.id },
          ),
        );
      }
    }
  }
}

export function checkFrameSize(
  nodes: Array<{ n: DiagramNode; i: number }>,
  out: Array<Issue>,
): void {
  for (const { n, i } of nodes) {
    if (n.type !== "frame") {
      continue;
    }
    if (n.w < FRAME_MIN_W || n.h < FRAME_MIN_H) {
      out.push(
        issue(
          "FRAME_TOO_SMALL",
          `doc.nodes[${i}]`,
          `枠 ${show(n.id)} が小さすぎます（w=${n.w}, h=${n.h}）。w は ${FRAME_MIN_W} 以上、h は ${FRAME_MIN_H} 以上にしてください。`,
          { nodeId: n.id },
        ),
      );
    }
  }
}

type Placed = { n: IconNode | TextNode; i: number; r: Rect };

/** ノード（ラベル込み）どうしが詰まりすぎていないか */
export function checkSpacing(placed: Array<Placed>, out: Array<Issue>): void {
  for (const [a, A] of placed.entries()) {
    for (const B of placed.slice(a + 1)) {
      const gap = rectGap(A.r, B.r);
      if (gap >= MIN_NODE_GAP) {
        continue;
      }
      // 離しやすい方向（重なりが小さい方向）に、必要な分だけ動かす提案
      const gx = Math.max(A.r.x0 - B.r.x1, B.r.x0 - A.r.x1),
        gy = Math.max(A.r.y0 - B.r.y1, B.r.y0 - A.r.y1);
      const horiz = gx >= gy;
      const need = ceilGrid(MIN_NODE_GAP - (horiz ? gx : gy));
      const dir = horiz
        ? B.n.x >= A.n.x
          ? "右"
          : "左"
        : B.n.y >= A.n.y
          ? "下"
          : "上";
      out.push(
        issue(
          "NODES_TOO_CLOSE",
          `doc.nodes[${B.i}]`,
          `ノード ${show(A.n.id)} と ${show(B.n.id)} が近すぎます（ラベルを含めた隙間 ${fmt(gap)}px、必要 ${MIN_NODE_GAP}px 以上）。${show(B.n.id)} を${dir}へ ${need}px 以上動かしてください（${horiz ? "x" : "y"} を ${horiz ? B.n.x + (dir === "右" ? need : -need) : B.n.y + (dir === "下" ? need : -need)} に）。`,
          { nodeId: B.n.id },
        ),
      );
    }
  }
}

/** ノードの文字・カードが枠の境界線にかかっていないか（内側なら5px以上離す） */
export function checkFrameBorders(
  placed: Array<Placed>,
  frames: Array<{ n: FrameNode; i: number }>,
  out: Array<Issue>,
): void {
  for (const { n, i, r } of placed) {
    for (const { n: f } of frames) {
      const fr = nodeRect(f);
      if (!overlaps(inflate(r, TEXT_MARGIN), fr)) {
        continue;
      } // 枠の外で十分離れている
      const inner = inflate(fr, -TEXT_MARGIN);
      const inside =
        r.x0 >= inner.x0 &&
        r.x1 <= inner.x1 &&
        r.y0 >= inner.y0 &&
        r.y1 <= inner.y1;
      if (inside) {
        continue;
      }
      const centerIn =
        n.x > f.x && n.x < f.x + f.w && n.y > f.y && n.y < f.y + f.h;
      const hint = centerIn
        ? `枠の内側に収めてください（ノードの範囲 x:${fmt(r.x0)}〜${fmt(r.x1)}, y:${fmt(r.y0)}〜${fmt(r.y1)} が、枠の内側 x:${fmt(inner.x0)}〜${fmt(inner.x1)}, y:${fmt(inner.y0)}〜${fmt(inner.y1)} に入るように、ノードを動かすか枠を広げる）`
        : `枠の外に ${TEXT_MARGIN}px 以上離して置くか、枠の内側に入れてください`;
      out.push(
        issue(
          "NODE_ON_FRAME_BORDER",
          `doc.nodes[${i}]`,
          `ノード ${show(n.id)}（ラベルを含む）が枠 ${show(f.id)} の境界線にかかっているか、${TEXT_MARGIN}px 未満です。${hint}。`,
          { nodeId: n.id },
        ),
      );
    }
  }
}

const contains = (o: Rect, x: Rect) =>
  x.x0 >= o.x0 && x.y0 >= o.y0 && x.x1 <= o.x1 && x.y1 <= o.y1;
/** 枠どうしが中途半端に重なっていないか（入れ子は可） */
export function checkFrameOverlaps(
  frames: Array<{ n: FrameNode; i: number }>,
  out: Array<Issue>,
): void {
  for (const [a, FA] of frames.entries()) {
    for (const FB of frames.slice(a + 1)) {
      const A = FA.n,
        B = FB.n;
      const ra = nodeRect(A),
        rb = nodeRect(B);
      if (!overlaps(ra, rb)) {
        continue;
      }
      if (contains(ra, rb) || contains(rb, ra)) {
        continue;
      }
      out.push(
        issue(
          "FRAMES_OVERLAP",
          `doc.nodes[${FB.i}]`,
          `枠 ${show(A.id)} と ${show(B.id)} が一部だけ重なっています。離すか、片方をもう片方の中に完全に入れてください。`,
          { nodeId: B.id },
        ),
      );
    }
  }
}

/** 枠の見出しが枠に収まり、中のノードとぶつからないか */
export function checkFrameLabels(
  placed: Array<Placed>,
  frames: Array<{ n: FrameNode; i: number }>,
  out: Array<Issue>,
): void {
  for (const { n: f, i } of frames) {
    const lr = frameLabelRect(f);
    if (!lr) {
      continue;
    }
    if (lr.x1 + TEXT_MARGIN > f.x + f.w) {
      const needW = ceilGrid(lr.x1 + TEXT_MARGIN - f.x);
      out.push(
        issue(
          "FRAME_LABEL_TOO_WIDE",
          `doc.nodes[${i}].label`,
          `枠 ${show(f.id)} の見出し ${show(f.label)} が枠の幅に収まりません。w を ${needW} 以上にするか、見出しを短くしてください。`,
          { nodeId: f.id },
        ),
      );
    }
    const area = inflate(lr, TEXT_MARGIN);
    for (const p of placed) {
      if (overlaps(area, p.r)) {
        out.push(
          issue(
            "FRAME_LABEL_BLOCKED",
            `doc.nodes[${p.i}]`,
            `ノード ${show(p.n.id)} が枠 ${show(f.id)} の見出し（左上）と重なっているか、${TEXT_MARGIN}px 未満です。ノードを下か右へ動かしてください（見出しは y=${f.y}〜${fmt(lr.y1)} を使う。ノードの上端が y=${fmt(lr.y1 + TEXT_MARGIN)} 以上になるように）。`,
            { nodeId: p.n.id },
          ),
        );
      }
    }
  }
}

/** エッジのラベル板がノードや他のラベルと重ならないか（板には文字の周りの余白が含まれる） */
export function checkEdgeLabels(
  nodes: Array<DiagramNode>,
  placed: Array<Placed>,
  edges: Array<{ e: DiagramEdge; i: number }>,
  out: Array<Issue>,
): void {
  const nodeOf = nodeLookup({ nodes, edges: [] });
  const labels: Array<{ e: DiagramEdge; i: number; r: Rect }> = [];
  for (const { e, i } of edges) {
    const r = edgeLabelRect(e, nodeOf);
    if (r) {
      labels.push({ e, i, r });
    }
  }
  for (const L of labels) {
    // 板には文字の周りの余白（左右5px）が含まれる。端の接触（文字幅の概算の誤差）は許す
    const plate = inflate(L.r, -EDGE_LABEL_TOUCH_TOLERANCE);
    for (const p of placed) {
      if (!overlaps(plate, p.r)) {
        continue;
      }
      out.push(
        issue(
          "EDGE_LABEL_OVERLAP",
          `doc.edges[${L.i}].label`,
          `エッジ ${show(L.e.id)} のラベル ${show(L.e.label)} がノード ${show(p.n.id)} に重なっています。ラベルは線の中点に出るので、繋いだ2つのノードの間隔を広げるか、ラベルを短くしてください。`,
          { edgeId: L.e.id },
        ),
      );
    }
  }
  for (const [a, La] of labels.entries()) {
    for (const Lb of labels.slice(a + 1)) {
      if (overlaps(La.r, Lb.r)) {
        out.push(
          issue(
            "EDGE_LABEL_OVERLAP",
            `doc.edges[${Lb.i}].label`,
            `エッジ ${show(La.e.id)} と ${show(Lb.e.id)} のラベルが重なっています。どちらかの線の端のノードを動かして中点をずらすか、ラベルを短くしてください。`,
            { edgeId: Lb.e.id },
          ),
        );
      }
    }
  }
}

export const placedOf = (
  nodes: Array<{ n: DiagramNode; i: number }>,
): Array<Placed> =>
  nodes.flatMap(({ n, i }) =>
    n.type === "frame" ? [] : [{ n, i, r: nodeRect(n) }],
  );
