import {
  addFrame,
  addText,
  deleteSelection,
  redo,
  setConnectMode,
  setExportMenu,
  setInspectorClosed,
  undo,
} from "../actions";
import { isInput } from "../dom";
import { openJSON, runExportAction } from "../io";
import type { ExportAction } from "../io";
import { S, useVersion } from "../state";
import { toast } from "../util";

const MENU: Array<readonly [ExportAction, string] | "hr"> = [
  ["svg", "SVG で保存"],
  ["png", "PNG で保存（2 倍）"],
  ["drawio", "draw.io ファイル（.drawio）で保存"],
  ["mermaid", "Mermaid をコピー"],
  "hr",
  ["json", "JSON で保存（あとで編集用）"],
  ["open", "JSON を開く…"],
  "hr",
  ["library", "draw.io 用アイコンライブラリ（.xml）"],
  ["iconlist", "アイコンの URL 一覧をコピー（Markdown）"],
  "hr",
  ["clear", "すべて消す"],
];

let fileInput: HTMLInputElement | null = null;
const openFile = () => fileInput?.click();

export function Toolbar() {
  useVersion("history", "mode");
  return (
    <div id="tools" role="toolbar" aria-label="操作">
      <button
        id="btnConnect"
        type="button"
        title="ノードを順にタップして線で繋ぐ（C）"
        class={S.connectMode ? "on" : undefined}
        onClick={() => setConnectMode(!S.connectMode)}
      >
        🔗<span class="tl"> 接続</span>
      </button>
      <button
        id="btnFrame"
        type="button"
        title="グループの枠を追加"
        onClick={addFrame}
      >
        ▭<span class="tl"> 枠</span>
      </button>
      <button
        id="btnText"
        type="button"
        title="テキストを追加"
        onClick={addText}
      >
        T<span class="tl"> テキスト</span>
      </button>
      <span class="sep"></span>
      <button
        id="btnUndo"
        type="button"
        title="元に戻す（Ctrl+Z）"
        disabled={!S.undoStack.length}
        onClick={undo}
      >
        ↶
      </button>
      <button
        id="btnRedo"
        type="button"
        title="やり直す（Ctrl+Shift+Z）"
        disabled={!S.redoStack.length}
        onClick={redo}
      >
        ↷
      </button>
      <button
        id="btnDelete"
        type="button"
        title="選択中のものを削除（Delete）"
        onClick={() =>
          S.sel ? deleteSelection() : toast("消したいものを選んでください")
        }
      >
        🗑
      </button>
      <button
        id="btnSettings"
        class="only-narrow"
        type="button"
        title="プロパティ・設定（選んでいなければ全体設定）"
        onClick={() => setInspectorClosed(!S.inspectorClosed)}
      >
        ⚙
      </button>
      <div class="spacer"></div>
      <details class="menu" id="exportMenu" ref={setExportMenu}>
        {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- details の開閉には summary が必要 */}
        <summary class="btn" role="button">
          ⬇<span class="tl"> 書き出し</span>
        </summary>
        <div class="menu-body">
          {MENU.map((m, i) =>
            m === "hr" ? (
              <hr key={`hr-${i}`} />
            ) : (
              <button
                key={m[0]}
                type="button"
                data-act={m[0]}
                onClick={() => void runExportAction(m[0], openFile)}
              >
                {m[1]}
              </button>
            ),
          )}
        </div>
      </details>
      <input
        type="file"
        id="fileOpen"
        accept=".json,application/json"
        hidden
        ref={(el: HTMLInputElement | null) => {
          fileInput = el;
        }}
        onChange={(ev: Event) => {
          const input = ev.currentTarget;
          if (!isInput(input)) {
            return;
          }
          const f = input.files?.[0];
          if (f) {
            void openJSON(f);
          }
          input.value = "";
        }}
      />
    </div>
  );
}
