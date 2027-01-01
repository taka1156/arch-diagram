// DOM まわりの小さな道具（保存・トースト・コピー・ダウンロード）
import { S, notify } from "./state";

/** 既定値に文字列を渡したときは、必ず文字列が返る */
export function lsGet(k: string, d: string): string;
export function lsGet(k: string, d?: string | null): string | null;
export function lsGet(k: string, d: string | null = null): string | null {
  try {
    const v = localStorage.getItem(k);
    return v === null ? d : v;
  } catch {
    return d;
  }
}
export const lsSet = (k: string, v: string): void => {
  try {
    localStorage.setItem(k, v);
  } catch {
    // 容量超過・プライベートモードなどでは保存しない
  }
};
export const debounce = <A extends Array<unknown>>(
  fn: (...a: A) => void,
  ms = 150,
): ((...a: A) => void) => {
  let t: ReturnType<typeof setTimeout> | undefined;
  return (...a: A) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
};

export const isNarrow = (): boolean => matchMedia("(max-width: 860px)").matches;

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function hideToast(): void {
  clearTimeout(toastTimer);
  S.toast = { ...S.toast, show: false };
  notify("toast");
}
export function toast(msg: string): void {
  S.toast = { msg, show: true };
  notify("toast");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 2400);
}

export async function copyText(
  text: string,
  msg = "コピーしました",
): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.append(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch {
      // コピーできない環境では何もしない
    }
    ta.remove();
  }
  toast(msg);
}

export function download(blob: Blob, name: string): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

const z = (v: number) => String(v).padStart(2, "0");
export const stamp = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
};

export const replaceUrl = (url: string): void => {
  try {
    history.replaceState(null, "", url);
  } catch {
    // file: などで書き換えられないときはそのまま
  }
};
