// JSON の値の型と、JSON.parse の結果（型は any）をその型として確かめる読み込み
export type JsonValue =
  | null
  | boolean
  | number
  | string
  | Array<JsonValue>
  | JsonObject;
export type JsonObject = { [key: string]: JsonValue };

const isJsonValue = (v: unknown): v is JsonValue =>
  v === null ||
  typeof v === "boolean" ||
  typeof v === "number" ||
  typeof v === "string" ||
  (Array.isArray(v)
    ? v.every(isJsonValue)
    : typeof v === "object" && Object.values(v).every(isJsonValue));

/** JSON の文字列を読む。読めなければ JSON.parse と同じく SyntaxError を投げる */
export function parseJson(text: string): JsonValue {
  const v: unknown = JSON.parse(text);
  if (!isJsonValue(v)) {
    throw new TypeError("JSON の値ではありません");
  }
  return v;
}
