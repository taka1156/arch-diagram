// イベントの対象などを要素として扱うための判定（instanceof を使わずに確かめる）

/** 要素か（テキストノード・document・window ではない） */
export const isElement = (t: EventTarget | null): t is Element =>
  t !== null && "nodeType" in t && t.nodeType === Node.ELEMENT_NODE;

/** input 要素か */
export const isInput = (t: EventTarget | null): t is HTMLInputElement =>
  isElement(t) && t.tagName === "INPUT";

/** 文字を入れる欄（input / textarea）か */
export const isTextField = (
  t: EventTarget | null,
): t is HTMLInputElement | HTMLTextAreaElement =>
  isElement(t) && (t.tagName === "INPUT" || t.tagName === "TEXTAREA");

/** フォーカスを外せる要素（HTML / SVG）か */
export const canBlur = (t: Element): t is HTMLElement | SVGElement =>
  "blur" in t && typeof t.blur === "function";
