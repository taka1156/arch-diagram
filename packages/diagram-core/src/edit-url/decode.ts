// 編集URLのハッシュから図を取り出す（検証はしない。取り出したあと validate / loadDiagram に渡す）
import { decompressFromEncodedURIComponent } from "lz-string";
import { parseJson } from "../util/json";
import type { JsonValue } from "../util/json";
import { EDIT_HASH_KEY } from "./encode";

/** `#d=...` か `d=...` からハッシュの値を取り出す。編集URLのハッシュでなければ null */
export function editPayloadFromHash(hash: string): string | null {
  const h = hash.startsWith("#") ? hash.slice(1) : hash;
  const prefix = EDIT_HASH_KEY + "=";
  return h.startsWith(prefix) ? h.slice(prefix.length) : null;
}

/** ハッシュの値 → JSON の値。壊れていれば Error を投げる */
export function decodeDiagram(payload: string): JsonValue {
  const json = decompressFromEncodedURIComponent(payload);
  if (!json) {
    throw new Error(
      "編集URLの図を展開できませんでした（URL が途中で切れている可能性があります）",
    );
  }
  try {
    return parseJson(json);
  } catch {
    throw new Error("編集URLの図が JSON として読めませんでした");
  }
}
