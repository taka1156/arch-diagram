import { FRAME_COLORS, GH_AUTO_EXPORT } from "@arch-diagram/diagram-core";
import type {
  DiagramEdge,
  DiagramNode,
  DiagramSettings,
  FrameNode,
} from "@arch-diagram/diagram-core";
import {
  MkButton,
  MkCheckbox,
  MkField,
  MkInput,
  MkRadio,
  MkRadioGroup,
  MkTextarea,
} from "mono-kit/hono";
import {
  ICON_SIZE_OPTS,
  applyIconSizeToAll,
  applySettings,
  connectFrom,
  deleteSelection,
  duplicateSelection,
  nodeById,
  renderInspector,
  save,
  selectedEdge,
  selectedNode,
  setInspectorClosed,
  snapshot,
} from "../actions";
import { renderScene } from "../canvas";
import { isInput, isTextField } from "../dom";
import { iconOf } from "../icons";
import { S, useVersion } from "../state";

function Seg<T extends string>(props: {
  name: string;
  cur: string;
  opts: ReadonlyArray<readonly [T, string]>;
  onPick: (v: T) => void;
}) {
  return (
    <MkRadioGroup direction="row" data-seg={props.name}>
      {props.opts.map(([v, l]) => {
        const id = `seg-${props.name}-${v}`;
        return (
          <MkRadio key={v}>
            <input
              type="radio"
              id={id}
              name={`seg-${props.name}`}
              value={v}
              data-v={v}
              checked={props.cur === v}
              onInput={() => props.onPick(v)}
            />
            <label for={id}>{l}</label>
          </MkRadio>
        );
      })}
    </MkRadioGroup>
  );
}

const valueOf = (ev: Event): string => {
  const t = ev.currentTarget;
  return isTextField(t) ? t.value : "";
};
const checkedOf = (ev: Event): boolean =>
  isInput(ev.currentTarget) && ev.currentTarget.checked;

/* ---------- 選んだものを変える（いま選んでいるものを、押した時点で引き直す） ---------- */
const labelTarget = (): DiagramNode | DiagramEdge | undefined =>
  selectedNode() ?? selectedEdge();
const onLabelInput = (ev: Event) => {
  const t = labelTarget();
  if (!t) {
    return;
  }
  t.label = valueOf(ev);
  renderScene();
  save();
};
const DelButton = () => (
  <MkButton variant="secondary" size="sm" id="bDel" onClick={deleteSelection}>
    削除
  </MkButton>
);
function editNode(fn: (n: DiagramNode) => void, inspector = true): void {
  const n = selectedNode();
  if (!n) {
    return;
  }
  snapshot();
  fn(n);
  renderScene();
  if (inspector) {
    renderInspector();
  }
  save();
}
function editEdge(fn: (e: DiagramEdge) => void): void {
  const e = selectedEdge();
  if (!e) {
    return;
  }
  snapshot();
  fn(e);
  renderScene();
  renderInspector();
  save();
}

function FrameForm({ n }: { n: FrameNode }) {
  return (
    <>
      <div class="field">
        <MkField>
          <label for="fLabel">見出し</label>
          <MkInput>
            <input
              type="text"
              id="fLabel"
              value={n.label || ""}
              onFocus={snapshot}
              onInput={onLabelInput}
            />
          </MkInput>
        </MkField>
      </div>
      <div class="field">
        <span class="lbl">色</span>
        <div class="swatches">
          {FRAME_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              class={"swatch" + (n.color === c ? " on" : "")}
              data-color={c}
              style={`background:${c}`}
              title={c}
              aria-label={`色 ${c}`}
              onClick={() =>
                editNode((m) => {
                  if (m.type === "frame") {
                    m.color = c;
                  }
                })
              }
            ></button>
          ))}
        </div>
      </div>
      <div class="check">
        <MkCheckbox>
          <input
            type="checkbox"
            id="fFill"
            checked={!!n.fill}
            onInput={(ev: Event) => {
              const on = checkedOf(ev);
              editNode((m) => {
                if (m.type === "frame") {
                  m.fill = on;
                }
              }, false);
            }}
          />
          <label for="fFill">薄く塗る</label>
        </MkCheckbox>
      </div>
      <p class="hint">
        枠を動かすと、中にあるアイコンも一緒に動きます。右下の角をドラッグで大きさを変えられます。
      </p>
      <div class="row">
        <DelButton />
      </div>
    </>
  );
}

function NodeForm({ n }: { n: Exclude<DiagramNode, FrameNode> }) {
  const isText = n.type === "text";
  return (
    <>
      <div class="field">
        <MkField>
          <label for="fLabel">
            {isText ? "テキスト" : "ラベル"}（改行できます）
          </label>
          <MkTextarea>
            <textarea
              id="fLabel"
              rows={2}
              value={n.label || ""}
              onFocus={snapshot}
              onInput={onLabelInput}
            ></textarea>
          </MkTextarea>
        </MkField>
      </div>
      <div class="field">
        <span class="lbl">{isText ? "文字の大きさ" : "アイコンの大きさ"}</span>
        {isText ? (
          <Seg
            name="size"
            cur={n.size || "m"}
            opts={[
              ["s", "小"],
              ["m", "中"],
              ["l", "大"],
            ]}
            onPick={(v) =>
              editNode((m) => {
                if (m.type === "text") {
                  m.size = v;
                }
              })
            }
          />
        ) : (
          <Seg
            name="size"
            cur={n.size || "m"}
            opts={ICON_SIZE_OPTS}
            onPick={(v) =>
              editNode((m) => {
                if (m.type === "icon") {
                  m.size = v;
                }
              })
            }
          />
        )}
      </div>
      <div class="row">
        <MkButton
          variant="secondary"
          size="sm"
          id="bConnFrom"
          onClick={() => connectFrom(n.id)}
        >
          🔗 ここから繋ぐ
        </MkButton>
        <MkButton
          variant="secondary"
          size="sm"
          id="bDup"
          onClick={duplicateSelection}
        >
          複製
        </MkButton>
        <DelButton />
      </div>
      <p class="hint">
        右側の ＋ をドラッグして別のアイコンに重ねても繋げられます。
      </p>
    </>
  );
}

const nm = (x: DiagramNode | undefined) =>
  x
    ? (
        x.label ||
        (x.type === "icon" ? iconOf(x.icon)?.label : "") ||
        "?"
      ).split("\n")[0]
    : "?";
function EdgeForm({ e }: { e: DiagramEdge }) {
  return (
    <>
      <p class="hint" style="margin:0 0 8px">
        {nm(nodeById(e.from))} → {nm(nodeById(e.to))}
      </p>
      <div class="field">
        <MkField>
          <label for="fLabel">ラベル</label>
          <MkInput>
            <input
              type="text"
              id="fLabel"
              value={e.label || ""}
              placeholder="例: HTTPS / Binding"
              onFocus={snapshot}
              onInput={onLabelInput}
            />
          </MkInput>
        </MkField>
      </div>
      <div class="field">
        <span class="lbl">線</span>
        <Seg
          name="style"
          cur={e.style ?? "solid"}
          opts={[
            ["solid", "実線"],
            ["dashed", "破線"],
          ]}
          onPick={(v) => editEdge((x) => (x.style = v))}
        />
      </div>
      <div class="field">
        <span class="lbl">矢印</span>
        <Seg
          name="arrow"
          cur={e.arrow ?? "end"}
          opts={[
            ["end", "→"],
            ["both", "↔"],
            ["none", "なし"],
          ]}
          onPick={(v) => editEdge((x) => (x.arrow = v))}
        />
      </div>
      <div class="field">
        <span class="lbl">経路</span>
        <Seg
          name="route"
          cur={e.route || "straight"}
          opts={[
            ["straight", "直線"],
            ["elbow", "カギ線"],
          ]}
          onPick={(v) => editEdge((x) => (x.route = v))}
        />
      </div>
      <div class="row">
        <MkButton
          variant="secondary"
          size="sm"
          id="bFlip"
          onClick={() => editEdge((x) => ([x.from, x.to] = [x.to, x.from]))}
        >
          向きを反転
        </MkButton>
        <DelButton />
      </div>
    </>
  );
}

type ColorKey = "iconColor" | "genericColor" | "ghColor";
function setColor(k: ColorKey, v: string): void {
  S.settings[k] = v;
  applySettings();
  renderInspector();
}
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
function Swatches({
  k,
  colors,
  input,
}: {
  k: ColorKey;
  colors: Array<string>;
  input: { id: string; value: string };
}) {
  const cur = S.settings[k];
  return (
    <>
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          class={"swatch" + (same(cur, c) ? " on" : "")}
          style={`background:${c}`}
          title={c}
          aria-label={`色 ${c}`}
          onClick={() => setColor(k, c)}
        ></button>
      ))}
      <input
        type="color"
        id={input.id}
        value={input.value}
        title="ほかの色"
        onInput={(ev: Event) => setColor(k, valueOf(ev))}
      />
    </>
  );
}
function setFlag(
  k: keyof Pick<DiagramSettings, "snap" | "credit">,
  v: boolean,
): void {
  S.settings[k] = v;
  save();
}

function SettingsForm() {
  const st = S.settings;
  return (
    <>
      <div class="field">
        <span class="lbl">Cloudflare アイコンの色</span>
        <div class="swatches">
          <Swatches
            k="iconColor"
            colors={["#F38020", "#1f2328", "#2563eb", "#8c959f"]}
            input={{ id: "fIconColor", value: st.iconColor }}
          />
        </div>
      </div>
      <div class="field">
        <span class="lbl">汎用アイコンの色</span>
        <div class="swatches">
          <Swatches
            k="genericColor"
            colors={["#57606a", "#1f2328", "#2563eb", "#F38020"]}
            input={{ id: "fGenColor", value: st.genericColor }}
          />
        </div>
      </div>
      <div class="field">
        <span class="lbl">GitHub アイコン（Actions / Pages）の色</span>
        <div class="swatches">
          <button
            type="button"
            class={"swatch" + (st.ghColor === "auto" ? " on" : "")}
            style="background:linear-gradient(135deg,#1f2328 50%,#e6edf3 50%)"
            title="自動（文字色）"
            aria-label="自動（文字色）"
            onClick={() => setColor("ghColor", "auto")}
          ></button>
          <Swatches
            k="ghColor"
            colors={["#57606a", "#2563eb", "#8250df"]}
            input={{
              id: "fGhColor",
              value: st.ghColor === "auto" ? GH_AUTO_EXPORT : st.ghColor,
            }}
          />
        </div>
        <span class="hint">
          GitHub のロゴとフレームワーク・言語・AI
          などのロゴは色を変えません（黒のロゴはダーク表示では白）。
        </span>
      </div>
      <div class="field">
        <span class="lbl">新しく置くアイコンの大きさ</span>
        <div class="row">
          <Seg
            name="gsize"
            cur={st.iconSize || "m"}
            opts={ICON_SIZE_OPTS}
            onPick={(v) => {
              snapshot();
              S.settings.iconSize = v;
              save();
              renderInspector();
            }}
          />
          <MkButton
            variant="secondary"
            size="sm"
            id="bSizeAll"
            title="今あるアイコンをすべてこの大きさにする"
            onClick={applyIconSizeToAll}
          >
            すべてに適用
          </MkButton>
        </div>
      </div>
      <div class="check">
        <MkCheckbox>
          <input
            type="checkbox"
            id="fSnap"
            checked={st.snap}
            onInput={(ev: Event) => setFlag("snap", checkedOf(ev))}
          />
          <label for="fSnap">グリッドに吸着</label>
        </MkCheckbox>
      </div>
      <div class="check">
        <MkCheckbox>
          <input
            type="checkbox"
            id="fCredit"
            checked={st.credit}
            onInput={(ev: Event) => setFlag("credit", checkedOf(ev))}
          />
          <label for="fCredit">書き出す図にアイコンの出典を入れる</label>
        </MkCheckbox>
      </div>
      <div class="field" style="margin-top:12px">
        <span class="lbl">操作</span>
        <ul class="ops">
          <li>
            アイコンは左（スマホは下）からドラッグで置く。タップや上へのフリックで中央に追加
          </li>
          <li>
            選んだアイコンの ＋
            をドラッグして別のアイコンに重ねると線で繋がる。「🔗 接続」なら 2
            つを順にタップ
          </li>
          <li>
            何もないところをドラッグで移動、2 本指・Ctrl+ホイールで拡大縮小
          </li>
          <li>
            選んだものをもう一度タップ（PC
            はダブルクリック）で名前などを編集。Delete で削除、Ctrl+Z
            で元に戻す、Ctrl+D で複製、矢印キーで少しずつ移動
          </li>
        </ul>
      </div>
    </>
  );
}

/** ② プロパティ。選んだもの（枠・アイコン・テキスト・線）か、何も選んでいなければ全体設定 */
export function Inspector() {
  useVersion("inspector", "panel");
  const n = selectedNode();
  const e = selectedEdge();
  let title: string;
  let body;
  if (n && n.type === "frame") {
    title = "② 枠";
    body = <FrameForm n={n} />;
  } else if (n) {
    title =
      n.type === "text"
        ? "② テキスト"
        : "② " + (iconOf(n.icon)?.label ?? "アイコン");
    body = <NodeForm n={n} />;
  } else if (e) {
    title = "② 線";
    body = <EdgeForm e={e} />;
  } else {
    title = "② 設定";
    body = <SettingsForm />;
  }
  return (
    <aside
      id="inspector"
      aria-label="プロパティ"
      class={S.inspectorClosed ? "closed" : undefined}
    >
      <div class="insp-head">
        <h2 id="inspTitle">{title}</h2>
        <MkButton
          variant="secondary"
          size="sm"
          id="btnInspClose"
          title="閉じる"
          onClick={() => setInspectorClosed(true)}
        >
          ✕
        </MkButton>
      </div>
      {/* 選ぶものが変わったら入力欄を作り直す（打ちかけの値を持ち越さない） */}
      <div id="inspBody" key={S.sel ? S.sel.kind + ":" + S.sel.id : "settings"}>
        {body}
      </div>
    </aside>
  );
}
