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
  fieldsOf,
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
  const root = fieldsOf(input);
  if (!root) {
    return fail(
      issue(
        "ROOT_INVALID",
        "$",
        `図がオブジェクトではありません（値: ${show(input)}）。${SHAPE_HINT}`,
      ),
    );
  }
  if (!root.has("doc")) {
    const bare =
      Array.isArray(root.get("nodes")) || Array.isArray(root.get("edges"));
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
  if (root.get("v") !== SCHEMA_VERSION) {
    return fail(
      issue(
        "VERSION_UNSUPPORTED",
        "$.v",
        `スキーマ版 v が ${show(root.get("v"))} です。対応しているのは v: ${SCHEMA_VERSION} だけです。"v": ${SCHEMA_VERSION} にしてください。`,
      ),
    );
  }
  const app = root.get("app");
  if (app !== undefined && app !== APP_ID) {
    issues.push(
      issue(
        "FIELD_INVALID",
        "$.app",
        `app は "${APP_ID}" にするか、省略してください（値: ${show(app)}）。`,
      ),
    );
  }
  const settingsIn = root.get("settings");
  const settings = fieldsOf(settingsIn);
  if (settingsIn !== undefined && !settings) {
    issues.push(
      issue(
        "FIELD_INVALID",
        "$.settings",
        `settings はオブジェクトにするか、省略してください。`,
      ),
    );
  }
  for (const k of root.keys()) {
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

  const doc = fieldsOf(root.get("doc"));
  if (!doc) {
    return fail(
      issue(
        "ROOT_INVALID",
        "$.doc",
        `doc がオブジェクトではありません。${SHAPE_HINT}`,
      ),
    );
  }
  const nodesIn: unknown = doc.get("nodes");
  if (!Array.isArray(nodesIn)) {
    return fail(
      issue(
        nodesIn === undefined ? "FIELD_MISSING" : "FIELD_INVALID",
        "doc.nodes",
        `doc.nodes はノードの配列にしてください。${SHAPE_HINT}`,
      ),
    );
  }
  const edgesIn: unknown = doc.get("edges");
  if (!Array.isArray(edgesIn)) {
    return fail(
      issue(
        edgesIn === undefined ? "FIELD_MISSING" : "FIELD_INVALID",
        "doc.edges",
        `doc.edges はエッジの配列にしてください（線が無ければ []）。${SHAPE_HINT}`,
      ),
    );
  }
  for (const k of doc.keys()) {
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
  const rawNodes: ReadonlyArray<unknown> = nodesIn;
  const rawEdges: ReadonlyArray<unknown> = edgesIn;
  rawNodes.forEach((raw, i) => {
    const n = checkNode(raw, i, issues);
    if (n) {
      nodes0.push({ n, i });
    }
  });
  const edges0: Array<{ e: DiagramEdge; i: number }> = [];
  rawEdges.forEach((raw, i) => {
    const e = checkEdge(raw, i, issues);
    if (e) {
      edges0.push({ e, i });
    }
  });
  const ided = checkIds(nodes0, edges0, issues);
  const nodes = ided.nodes;
  const kept = new Set(nodes.map((x) => x.n.id));
  const brokenIds = new Set(
    rawNodes.flatMap((raw) => {
      const id = fieldsOf(raw)?.get("id");
      return typeof id === "string" && id && !kept.has(id) ? [id] : [];
    }),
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
  if (app === APP_ID) {
    usable.app = APP_ID;
  }
  if (settings) {
    usable.settings = checkSettings(settings, issues);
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
