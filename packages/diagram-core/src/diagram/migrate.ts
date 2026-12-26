// スキーマ版の移行（今は v1 のみ）。エディターが古い・ゆるい形を読み込むときに使う
import { SCHEMA_VERSION } from "./schema";

/** nodes / edges だけのものを包んだ形 */
export type WrappedDoc = {
  v: typeof SCHEMA_VERSION;
  doc: { nodes: Array<unknown>; edges: Array<unknown> };
};

/**
 * 読み込んだ JSON を v1 の図ファイルの形 `{ v: 1, doc, ... }` に寄せる。
 * - `{ nodes, edges }` だけのもの（旧エディターの validDoc が受け付けていた形）は `{ v: 1, doc }` に包む
 * - `{ doc }` で v が無いものは v: 1 とみなす（v1 しか存在しないため）
 * それ以外は手を付けずに返す（判定は validate に任せる）
 */
export function migrate<T>(
  input: T,
): T | WrappedDoc | (T & { v: typeof SCHEMA_VERSION }) {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return input;
  }
  if (
    !("doc" in input) &&
    "nodes" in input &&
    "edges" in input &&
    Array.isArray(input.nodes) &&
    Array.isArray(input.edges)
  ) {
    return {
      v: SCHEMA_VERSION,
      doc: { nodes: input.nodes, edges: input.edges },
    };
  }
  if ("doc" in input && (!("v" in input) || input.v === undefined)) {
    return { ...input, v: SCHEMA_VERSION };
  }
  return input;
}
