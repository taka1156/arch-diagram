// 編集URLのハッシュに入れる文字列を作る（オリジン・URL の組み立ては呼び出し側）
import { compressToEncodedURIComponent } from "lz-string";
import type { DiagramFile } from "../diagram/schema";

/** ハッシュのキー。既存の #about と衝突しないように `d=` を付ける */
export const EDIT_HASH_KEY = "d";
/** 編集URL全体の長さの上限（暫定値。実測で見直す） */
export const MAX_EDIT_URL_LENGTH = 8000;
/** オリジンとパス（https://example.com/#d=）に見込む長さ */
export const EDIT_URL_PREFIX_ALLOWANCE = 100;

/** 図ファイル → ハッシュの値（lz-string で圧縮し、URL にそのまま入る文字だけにする） */
export function encodeDiagram(file: DiagramFile): string {
  return compressToEncodedURIComponent(
    JSON.stringify({ v: file.v, doc: file.doc }),
  );
}

/** 図ファイル → `#d=...`（先頭の # を含む） */
export const editHash = (file: DiagramFile): string =>
  `#${EDIT_HASH_KEY}=${encodeDiagram(file)}`;
