import { MkAppBar, MkButton, MkTab, MkTabs } from "mono-kit/hono";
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
    <MkAppBar sticky>
      <h1 slot="brand">🧩 Arch Diagram</h1>
      <MkButton
        variant="secondary"
        size="sm"
        slot="actions"
        id="btnTheme"
        title="テーマ切替（自動 / ライト / ダーク）"
        onClick={cycleTheme}
      >
        {THEME_LABEL[S.theme]}
      </MkButton>
      <MkButton
        variant="secondary"
        size="sm"
        slot="actions"
        id="btnHelp"
        title="使い方ツアー"
        onClick={() => void runTour()}
      >
        ？
      </MkButton>
    </MkAppBar>
  );
}

function Tabs() {
  useVersion("tab");
  const about = S.tab === "about";
  return (
    <div class="tabs">
      <MkTabs
        label="表示の切り替え"
        onChange={(ev) => showTab(ev.detail.index === 1 ? "about" : "editor")}
      >
        <MkTab id="tabEditor" selected={!about}>
          🧩 エディター
        </MkTab>
        <MkTab id="tabAbout" selected={about}>
          ℹ️ アイコンのライセンス
        </MkTab>
      </MkTabs>
    </div>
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
