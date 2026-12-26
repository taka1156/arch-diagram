import { THEME_LABEL, cycleTheme, runTour, showTab } from "../shell";
import { S, useVersion } from "../state";
import { About } from "./About";
import { CanvasView } from "./CanvasView";
import { Inspector } from "./Inspector";
import { Palette } from "./Palette";
import { Toolbar } from "./Toolbar";

function Header() {
  useVersion("theme");
  return (
    <header class="app-header">
      <h1>🧩 Arch Diagram</h1>
      <div class="spacer"></div>
      <button
        id="btnTheme"
        type="button"
        title="テーマ切替（自動 / ライト / ダーク）"
        onClick={cycleTheme}
      >
        {THEME_LABEL[S.theme]}
      </button>
      <button
        id="btnHelp"
        type="button"
        title="使い方ツアー"
        onClick={() => void runTour()}
      >
        ？
      </button>
    </header>
  );
}

function Tabs() {
  useVersion("tab");
  const about = S.tab === "about";
  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") {
      return;
    }
    const next = about ? "editor" : "about";
    showTab(next);
    document
      .getElementById(next === "about" ? "tabAbout" : "tabEditor")
      ?.focus();
  };
  return (
    <nav
      class="tabs"
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- nav に tablist を付けるのは仕様どおり
      role="tablist"
      aria-label="表示の切り替え"
      onKeyDown={onKeyDown}
    >
      <button
        type="button"
        role="tab"
        id="tabEditor"
        aria-controls="editorPanel"
        aria-selected={String(!about)}
        onClick={() => showTab("editor")}
      >
        🧩 エディター
      </button>
      <button
        type="button"
        role="tab"
        id="tabAbout"
        aria-controls="about"
        aria-selected={String(about)}
        onClick={() => showTab("about")}
      >
        ℹ️ アイコンのライセンス
      </button>
    </nav>
  );
}

function EditorPanel() {
  useVersion("tab");
  return (
    <main
      class="cfd-main"
      id="editorPanel"
      role="tabpanel"
      aria-labelledby="tabEditor"
      hidden={S.tab === "about"}
    >
      <Palette />
      <Toolbar />
      <CanvasView />
      <Inspector />
    </main>
  );
}

function Toast() {
  useVersion("toast");
  if (!S.toast.msg) {
    return null;
  }
  return (
    <div
      id="toast"
      class={"toast" + (S.toast.show ? " show" : "")}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- output は計算結果用。通知なので role="status" を使う
      role="status"
    >
      {S.toast.msg}
    </div>
  );
}

export function App() {
  return (
    <>
      <Header />
      <Tabs />
      <About />
      <EditorPanel />
      <Toast />
    </>
  );
}
