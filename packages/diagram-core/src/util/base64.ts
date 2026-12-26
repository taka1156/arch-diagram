// UTF-8 文字列 → base64（btoa / TextEncoder / Buffer を使わない。どの環境でも同じ結果）
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function utf8Bytes(s: string): Array<number> {
  const out: Array<number> = [];
  for (const ch of s) {
    const c = ch.codePointAt(0) ?? 0;
    if (c < 0x80) {
      out.push(c);
    } else if (c < 0x8_00) {
      out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    } else if (c < 0x1_00_00) {
      out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    } else {
      out.push(
        0xf0 | (c >> 18),
        0x80 | ((c >> 12) & 63),
        0x80 | ((c >> 6) & 63),
        0x80 | (c & 63),
      );
    }
  }
  return out;
}

export function base64Utf8(s: string): string {
  const b = utf8Bytes(s);
  let out = "";
  for (let i = 0; i < b.length; i += 3) {
    const n = ((b[i] ?? 0) << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    out += ABC.charAt((n >> 18) & 63) + ABC.charAt((n >> 12) & 63);
    out += i + 1 < b.length ? ABC.charAt((n >> 6) & 63) : "=";
    out += i + 2 < b.length ? ABC.charAt(n & 63) : "=";
  }
  return out;
}

export const svgDataUri = (svg: string): string =>
  "data:image/svg+xml;base64," + base64Utf8(svg);
