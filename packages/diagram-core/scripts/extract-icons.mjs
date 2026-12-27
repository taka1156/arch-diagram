// Generates src/catalog/icons.json from the original editor (taka1156/tool docs/feat/cf_diagram.html).
// Usage: node scripts/extract-icons.mjs <path-to-cf_diagram.html>
// The data literals (CATALOG / GITHUB / BRAND_GROUPS / OCTICONS / LOGOS / OCT_CAT / GENERIC) are
// cut out of the HTML and evaluated; nothing else from the page runs.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const src = process.argv[2];
if (!src) {
  process.stderr.write(
    "usage: node scripts/extract-icons.mjs <cf_diagram.html>\n",
  );
  process.exit(1);
}
const html = readFileSync(src, "utf8");
const start = html.indexOf("const CATALOG = [");
const end = html.indexOf("const genSvg");
if (start < 0 || end < 0) {
  throw new Error("icon definitions not found");
}
// oxlint-disable-next-line typescript/no-implied-eval -- 手元の自作 HTML から切り出した定義だけを評価する
const data = new Function(
  `${html.slice(start, end)}; return { CATALOG, GITHUB, BRAND_GROUPS, OCTICONS, LOGOS, OCT_CAT, GENERIC };`,
)();

const CF_DIR = "cloudflare-icons/2026-12-03-63684d3/";
const OCTI_DIR = "octicons/19.43.0/";
const SI_DIR = "simple-icons/16.39.0/";

const icons = [];
for (const [id, label, body] of data.GENERIC) {
  icons.push({ id, label, category: "汎用", family: "generic", svg: body });
}
for (const [id, label, file, logo] of data.GITHUB) {
  icons.push({
    id,
    label,
    category: "GitHub",
    family: "octicons",
    file: OCTI_DIR + file,
    ...(logo ? { logo: true } : null),
  });
}
for (const [cat, list] of data.BRAND_GROUPS) {
  for (const [slug, label, hex] of list) {
    icons.push({
      id: "si-" + slug,
      label,
      category: cat,
      family: "simple-icons",
      file: SI_DIR + slug + ".svg",
      logo: true,
      hex: "#" + hex,
    });
  }
}
for (const [cat, list] of data.CATALOG) {
  for (const [id, label] of list) {
    icons.push({
      id,
      label,
      category: cat,
      family: "cloudflare",
      file: CF_DIR + id + ".svg",
    });
  }
}
for (const row of data.OCTICONS.split("|")) {
  const [name, size, kw] = row.split(":");
  icons.push({
    id: "oct-" + name,
    label: name,
    category: data.OCT_CAT,
    family: "octicons",
    file: `${OCTI_DIR}${name}-${size}.svg`,
    ...(data.LOGOS.has(name) ? { logo: true } : null),
    ...(kw && kw.trim() ? { keywords: kw.trim() } : null),
  });
}

const ids = new Set();
for (const ic of icons) {
  if (ids.has(ic.id)) {
    throw new Error("duplicate icon id: " + ic.id);
  }
  ids.add(ic.id);
}
const out = join(import.meta.dirname, "../src/catalog/icons.json");
writeFileSync(out, JSON.stringify(icons, null, 1) + "\n");
process.stdout.write(`wrote ${icons.length} icons to ${out}\n`);
