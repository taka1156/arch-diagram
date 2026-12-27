// AI が次に何を直せばよいか分かる形のエラー文言。コードは安定させる（変えるときは互換性に注意）

/** 構造の問題（読めない・壊れている）か、レイアウトの問題（読めるが見た目が悪い）か */
export type IssueKind = "structure" | "layout";

export const ISSUE_CODES = {
  // --- structure ---
  JSON_PARSE_ERROR: "structure",
  ROOT_INVALID: "structure",
  VERSION_UNSUPPORTED: "structure",
  FIELD_MISSING: "structure",
  FIELD_INVALID: "structure",
  FIELD_UNKNOWN: "structure",
  NODE_TYPE_INVALID: "structure",
  ICON_UNKNOWN: "structure",
  NODE_ID_DUPLICATE: "structure",
  EDGE_ID_DUPLICATE: "structure",
  ID_CONFLICT: "structure",
  EDGE_ENDPOINT_MISSING: "structure",
  EDGE_ENDPOINT_INVALID: "structure",
  EDGE_ENDPOINT_FRAME: "structure",
  EDGE_SELF_LOOP: "structure",
  EDGE_DUPLICATE: "structure",
  // --- layout ---
  OFF_GRID: "layout",
  FRAME_TOO_SMALL: "layout",
  NODES_TOO_CLOSE: "layout",
  NODE_ON_FRAME_BORDER: "layout",
  FRAMES_OVERLAP: "layout",
  FRAME_LABEL_TOO_WIDE: "layout",
  FRAME_LABEL_BLOCKED: "layout",
  EDGE_LABEL_OVERLAP: "layout",
  EDIT_URL_TOO_LONG: "layout",
} as const satisfies Record<string, IssueKind>;

export type IssueCode = keyof typeof ISSUE_CODES;

export interface Issue {
  /** 安定したエラーコード */
  code: IssueCode;
  kind: IssueKind;
  /** 問題の場所（例: doc.nodes[2].x） */
  path: string;
  nodeId?: string;
  edgeId?: string;
  /** 何が悪いか・どう直すか */
  message: string;
}

export function issue(
  code: IssueCode,
  path: string,
  message: string,
  target: { nodeId?: string | undefined; edgeId?: string | undefined } = {},
): Issue {
  const it: Issue = { code, kind: ISSUE_CODES[code], path, message };
  if (target.nodeId !== undefined) {
    it.nodeId = target.nodeId;
  }
  if (target.edgeId !== undefined) {
    it.edgeId = target.edgeId;
  }
  return it;
}

/** 値の短い表示（メッセージ用） */
export const show = (v: unknown): string => {
  if (typeof v === "string") {
    return JSON.stringify(v.length > 40 ? v.slice(0, 40) + "…" : v);
  }
  if (v === undefined) {
    return "undefined";
  }
  try {
    const s = JSON.stringify(v);
    return s.length > 40 ? s.slice(0, 40) + "…" : s;
  } catch {
    // oxlint-disable-next-line typescript/no-base-to-string -- JSON にできない値（循環参照など）の最後の手段
    return String(v);
  }
};

export const oneOf = (xs: ReadonlyArray<string>): string =>
  xs.map((x) => `"${x}"`).join(" / ");
