// 検証の入口。MCP の validate_diagram / create_edit_url とエディターの読み込みが同じ判定を使う
import { APP_ID, SCHEMA_VERSION } from "../diagram/schema";
import type {
  DiagramEdge,
  DiagramFile,
  DiagramNode,
  FrameNode,
} from "../diagram/schema";
import {
  EDIT_URL_PREFIX_ALLOWANCE,
  MAX_EDIT_URL_LENGTH,
  encodeDiagram,
} from "../edit-url/encode";
import { issue, show } from "./messages";
import type { Issue } from "./messages";
import {
  checkEdge,
  checkEdgeLabels,
  checkEndpoints,
  checkFrameBorders,
  checkFrameLabels,
  checkFrameOverlaps,
  checkFrameSize,
  checkGrid,
  checkIds,
  checkNode,
  checkSettings,
  checkSpacing,
  placedOf,
} from "./rules";

export interface ValidateOptions {
  /** レイアウトのルール（グリッド・間隔・余白・URL長）も見る（既定 true） */
  layout?: boolean;
  /** 編集URL全体の長さの上限 */
  maxEditUrlLength?: number;
}

export interface ValidationResult {
  /** 問題が1件も無い */
  ok: boolean;
  issues: Array<Issue>;
  /**
   * 構造が正しい要素だけを残した図。ルートが壊れていて何も取り出せないときは null。
   * エディターはこれを読み込み、issues を「何が悪いか」として表示する
   */
  usable: DiagramFile | null;
}

const ROOT_KEYS = new Set(["app", "v", "doc", "settings", "view"]);
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const SHAPE_HINT =
  '{ "v": 1, "doc": { "nodes": [...], "edges": [...] } } の形にしてください（get_examples の作例を参照）。';

export function validate(
  input: unknown,
  opts: ValidateOptions = {},
): ValidationResult {
  const issues: Array<Issue> = [];
  const fail = (it: Issue): ValidationResult => ({
    ok: false,
    issues: [...issues, it],
    usable: null,
  });

  if (typeof input === "string") {
    try {
      input = JSON.parse(input);
    } catch (error) {
      return fail(
        issue(
          "JSON_PARSE_ERROR",
          "$",
          `JSON として読めません（${error instanceof Error ? error.message : String(error)}）。${SHAPE_HINT}`,
        ),
      );
    }
  }
  if (!isObj(input)) {
    return fail(
      issue(
        "ROOT_INVALID",
        "$",
        `図がオブジェクトではありません（値: ${show(input)}）。${SHAPE_HINT}`,
      ),
    );
  }
  if (!("doc" in input)) {
    const bare = Array.isArray(input.nodes) || Array.isArray(input.edges);
    return fail(
      issue(
        "ROOT_INVALID",
        "$.doc",
        bare
          ? `nodes / edges を doc の中に入れてください。${SHAPE_HINT}`
          : `doc がありません。${SHAPE_HINT}`,
      ),
    );
  }
  if (input.v !== SCHEMA_VERSION) {
    return fail(
      issue(
        "VERSION_UNSUPPORTED",
        "$.v",
        `スキーマ版 v が ${show(input.v)} です。対応しているのは v: ${SCHEMA_VERSION} だけです。"v": ${SCHEMA_VERSION} にしてください。`,
      ),
    );
  }
  if (input.app !== undefined && input.app !== APP_ID) {
    issues.push(
      issue(
        "FIELD_INVALID",
        "$.app",
        `app は "${APP_ID}" にするか、省略してください（値: ${show(input.app)}）。`,
      ),
    );
  }
  if (input.settings !== undefined && !isObj(input.settings)) {
    issues.push(
      issue(
        "FIELD_INVALID",
        "$.settings",
        `settings はオブジェクトにするか、省略してください。`,
      ),
    );
  }
  for (const k of Object.keys(input)) {
    if (!ROOT_KEYS.has(k)) {
      issues.push(
        issue(
          "FIELD_UNKNOWN",
          `$.${k}`,
          `図のいちばん外側に使えない項目 ${show(k)} があります。使えるのは v, doc（と app, settings）です。消してください。`,
        ),
      );
    }
  }

  const doc = input.doc;
  if (!isObj(doc)) {
    return fail(
      issue(
        "ROOT_INVALID",
        "$.doc",
        `doc がオブジェクトではありません。${SHAPE_HINT}`,
      ),
    );
  }
  if (!Array.isArray(doc.nodes)) {
    return fail(
      issue(
        doc.nodes === undefined ? "FIELD_MISSING" : "FIELD_INVALID",
        "doc.nodes",
        `doc.nodes はノードの配列にしてください。${SHAPE_HINT}`,
      ),
    );
  }
  if (!Array.isArray(doc.edges)) {
    return fail(
      issue(
        doc.edges === undefined ? "FIELD_MISSING" : "FIELD_INVALID",
        "doc.edges",
        `doc.edges はエッジの配列にしてください（線が無ければ []）。${SHAPE_HINT}`,
      ),
    );
  }
  for (const k of Object.keys(doc)) {
    if (k !== "nodes" && k !== "edges") {
      issues.push(
        issue(
          "FIELD_UNKNOWN",
          `doc.${k}`,
          `doc に使えない項目 ${show(k)} があります。doc には nodes と edges だけを入れてください。`,
        ),
      );
    }
  }

  // --- 構造：1件ずつ → ID → 接続先
  const nodes0: Array<{ n: DiagramNode; i: number }> = [];
  (doc.nodes as Array<unknown>).forEach((raw, i) => {
    const n = checkNode(raw, i, issues);
    if (n) {
      nodes0.push({ n, i });
    }
  });
  const edges0: Array<{ e: DiagramEdge; i: number }> = [];
  (doc.edges as Array<unknown>).forEach((raw, i) => {
    const e = checkEdge(raw, i, issues);
    if (e) {
      edges0.push({ e, i });
    }
  });
  const ided = checkIds(nodes0, edges0, issues);
  const nodes = ided.nodes;
  const kept = new Set(nodes.map((x) => x.n.id));
  const brokenIds = new Set(
    (doc.nodes as Array<unknown>)
      .map((raw) => (isObj(raw) && typeof raw.id === "string" ? raw.id : ""))
      .filter((id) => id && !kept.has(id)),
  );
  const edges = checkEndpoints(
    nodes.map((x) => x.n),
    ided.edges,
    issues,
    brokenIds,
  );
  const usable: DiagramFile = {
    v: SCHEMA_VERSION,
    doc: { nodes: nodes.map((x) => x.n), edges: edges.map((x) => x.e) },
  };
  if (input.app === APP_ID) {
    usable.app = APP_ID;
  }
  if (isObj(input.settings)) {
    usable.settings = checkSettings(input.settings, issues);
  }

  // --- レイアウト（構造が正しい要素だけ）
  if (opts.layout !== false) {
    const frames = nodes.filter(
      (x): x is { n: FrameNode; i: number } => x.n.type === "frame",
    );
    const placed = placedOf(nodes);
    checkGrid(nodes, issues);
    checkFrameSize(nodes, issues);
    checkSpacing(placed, issues);
    checkFrameBorders(placed, frames, issues);
    checkFrameOverlaps(frames, issues);
    checkFrameLabels(placed, frames, issues);
    checkEdgeLabels(usable.doc.nodes, placed, edges, issues);
    if (!issues.some((x) => x.kind === "structure")) {
      const max = opts.maxEditUrlLength ?? MAX_EDIT_URL_LENGTH;
      const len = EDIT_URL_PREFIX_ALLOWANCE + 3 + encodeDiagram(usable).length;
      if (len > max) {
        issues.push(
          issue(
            "EDIT_URL_TOO_LONG",
            "$",
            `図が大きすぎて編集URLに入りません（約 ${len} 文字、上限 ${max} 文字）。ノード・エッジ・ラベルを減らすか、図を分けてください。`,
          ),
        );
      }
    }
  }
  return { ok: issues.length === 0, issues, usable };
}

/** 構造の問題があるか（エディターが「読み込めない要素がある」と伝えるのに使う） */
export const hasStructureIssues = (r: ValidationResult): boolean =>
  r.issues.some((x) => x.kind === "structure");
