// 構成図エディターの入口。画面は hono/jsx/dom の部品、図の形・検証・描画・書き出しは diagram-core
import "mono-kit/tokens.css";
import "./editor.css";
import { render } from "hono/jsx/dom";
import { App } from "./components/App";
import { start } from "./shell";

/** root にエディターを描いて起動する。戻り値で document・window に付けたリスナーを外す */
export function mount(root: HTMLElement): () => void {
  render(<App />, root);
  return start();
}

const root = document.getElementById("app");
if (root) {
  mount(root);
}
