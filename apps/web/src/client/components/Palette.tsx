import { memo } from "hono/jsx";
import { MkInput } from "mono-kit/hono";
import { addIconNode } from "../actions";
import { isElement, isInput } from "../dom";
import {
  ICONS,
  OCT_CAT,
  OCT_IDS,
  PAL_GROUPS,
  brandScreen,
  iconUrl,
} from "../icons";
import { onPalettePointerDown } from "../palette-drag";
import { showTab } from "../shell";
import { S, notify, useVersion } from "../state";

type Item = { id: string; label: string; q: string };
const toItem = (id: string, label: string, cat: string): Item => ({
  id,
  label,
  q: (label + " " + id + " " + cat + " " + (ICONS[id]?.kw || "")).toLowerCase(),
});
const GROUPS = PAL_GROUPS.map(([cat, items]) => ({
  cat,
  items: items.map(([id, label]) => toItem(id, label, cat)),
}));
const OCT_ITEMS = OCT_IDS.map((id) =>
  toItem(id, ICONS[id]?.label ?? id, "octicons"),
);

function PalItem({ item, hidden }: { item: Item; hidden: boolean }) {
  const ic = ICONS[item.id];
  if (!ic) {
    return null;
  }
  const cls =
    ic.group === "cf"
      ? ""
      : ic.group === "brand"
        ? " brand"
        : ic.logo
          ? " logo"
          : " " + ic.group;
  const bg = ic.group === "brand" ? `;background-color:${brandScreen(ic)}` : "";
  return (
    <button
      type="button"
      class="pal-item"
      data-icon={item.id}
      title={item.label}
      hidden={hidden}
    >
      <span
        class={"pi" + cls}
        style={`--src:url('${iconUrl(item.id)}')${bg}`}
      ></span>
      <span>{item.label}</span>
    </button>
  );
}

// キーボードで押したとき（ポインター操作は palette-drag.ts が受ける）
const onKeyboardClick = (ev: MouseEvent) => {
  if (ev.detail !== 0) {
    return;
  }
  const it = isElement(ev.target)
    ? ev.target.closest<HTMLElement>(".pal-item")
    : null;
  if (it?.dataset.icon) {
    addIconNode(it.dataset.icon);
  }
};
const onContextMenu = (ev: MouseEvent) => {
  if (isElement(ev.target) && ev.target.closest(".pal-item")) {
    ev.preventDefault();
  }
};

/** ① アイコン。Octicons のすべては数が多いので、開いたときか検索したときだけ出す（画像も表示されるまで読み込まない） */
export const Palette = memo(() => {
  useVersion("palette");
  const q = S.palette.query.trim().toLowerCase();
  const hit = (it: Item) => !q || it.q.includes(q);
  const octAny = OCT_ITEMS.some(hit);
  const octOpen = q ? octAny : S.palette.moreOpen;
  return (
    <aside id="palette" aria-label="アイコン">
      <div class="pal-head">
        <h2>① アイコン</h2>
        <MkInput>
          <input
            type="search"
            id="palSearch"
            placeholder="サービス名・アイコン名で絞り込み"
            aria-label="サービス名・アイコン名で絞り込み"
            onInput={(ev: Event) => {
              if (isInput(ev.currentTarget)) {
                S.palette.query = ev.currentTarget.value;
                notify("palette");
              }
            }}
          />
        </MkInput>
      </div>
      {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- 操作するのは中の button。ここはイベントをまとめて受けるだけ */}
      <div
        class="pal-list"
        id="palList"
        onPointerDown={onPalettePointerDown}
        onClick={onKeyboardClick}
        onContextMenu={onContextMenu}
      >
        {GROUPS.map(({ cat, items }) => {
          const any = items.some(hit);
          return (
            <>
              <div class="pal-cat" hidden={!any}>
                {cat}
              </div>
              <div class="pal-grid" hidden={!any}>
                {items.map((it) => (
                  <PalItem key={it.id} item={it} hidden={!hit(it)} />
                ))}
              </div>
            </>
          );
        })}
        <button
          type="button"
          class="pal-cat pal-more-toggle"
          id="palMore"
          aria-expanded={String(octOpen)}
          hidden={!!q && !octAny}
          onClick={() => {
            S.palette.moreOpen = !S.palette.moreOpen;
            notify("palette");
          }}
        >
          {`${OCT_CAT} ${OCT_IDS.length} ${octOpen ? "▾" : "▸"}`}
        </button>
        <div class="pal-grid pal-more" hidden={!octOpen}>
          {OCT_ITEMS.map((it) => (
            <PalItem key={it.id} item={it} hidden={!hit(it)} />
          ))}
        </div>
      </div>
      <p class="credit">
        アイコンには他社の素材（Cloudflare・GitHub・Simple
        Icons）を使っています。出典・ライセンス・商標は{" "}
        <a
          href="#about"
          onClick={(ev: MouseEvent) => {
            ev.preventDefault();
            showTab("about");
          }}
        >
          ℹ️ アイコンのライセンス
        </a>{" "}
        へ。
      </p>
    </aside>
  );
});
