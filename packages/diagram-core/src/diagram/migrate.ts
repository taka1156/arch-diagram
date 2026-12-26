// スキーマ版の移行（今は v1 のみ）。エディターが古い・ゆるい形を読み込むときに使う
import { SCHEMA_VERSION } from "./schema";

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * 読み込んだ JSON を v1 の図ファイルの形 `{ v: 1, doc, ... }` に寄せる。
 * - `{ nodes, edges }` だけのもの（旧エディターの validDoc が受け付けていた形）は `{ v: 1, doc }` に包む
 * - `{ doc }` で v が無いものは v: 1 とみなす（v1 しか存在しないため）
 * それ以外は手を付けずに返す（判定は validate に任せる）
 */
export function migrate(input: unknown): unknown {
  if (!isObj(input)) {
    return input;
  }
  if (
    !("doc" in input) &&
    Array.isArray(input.nodes) &&
    Array.isArray(input.edges)
  ) {
    return {
      v: SCHEMA_VERSION,
      doc: { nodes: input.nodes, edges: input.edges },
    };
  }
  if ("doc" in input && input.v === undefined) {
    return { ...input, v: SCHEMA_VERSION };
  }
  return input;
}
