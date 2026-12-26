import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite-plus";

// apps/web のディレクトリ（このファイルは apps/web/build/ にある）
const appDir = join(import.meta.dirname, "..");
const catalogPath = join(
  appDir,
  "../../packages/diagram-core/src/catalog/icons.json",
);

const VIRTUAL_ID = "virtual:icon-assets";
const RESOLVED_ID = "\0" + VIRTUAL_ID;

/** node_modules にあるパッケージの実体のディレクトリ。版が used と違えば止める */
function packageDir(name: string, used: string): string {
  const dir = realpathSync(join(appDir, "node_modules", name));
  const pkg: unknown = JSON.parse(
    readFileSync(join(dir, "package.json"), "utf8"),
  );
  const version =
    typeof pkg === "object" && pkg !== null && "version" in pkg
      ? pkg.version
      : undefined;
  if (version !== used) {
    throw new Error(
      `${name} の版が合わない: 入っているのは ${String(version)}、カタログが使うのは ${used}`,
    );
  }
  return dir;
}

/**
 * virtual:icon-assets — カタログ（icons.json）の file → 配信 URL。
 * - Octicons / Simple Icons: npm パッケージの SVG を ?url で import する（Vite が出力に複製する）
 * - Cloudflare: npm に無いので public/icons/ に置いたファイルをそのまま使う
 * カタログにあるものだけを import するので、使わない SVG は出力に入らない。
 */
export function iconAssets(): Plugin {
  return {
    name: "icon-assets",
    resolveId: (id) => (id === VIRTUAL_ID ? RESOLVED_ID : undefined),
    load(id) {
      if (id !== RESOLVED_ID) {
        return undefined;
      }
      this.addWatchFile(catalogPath);
      const catalog: unknown = JSON.parse(readFileSync(catalogPath, "utf8"));
      if (!Array.isArray(catalog)) {
        throw new Error(`カタログが配列ではない: ${catalogPath}`);
      }
      const files = [
        ...new Set(
          catalog.flatMap((icon: unknown) =>
            typeof icon === "object" &&
            icon !== null &&
            "file" in icon &&
            typeof icon.file === "string" &&
            icon.file
              ? [icon.file]
              : [],
          ),
        ),
      ];

      const imports: Array<string> = [];
      const importUrl = (path: string): string => {
        if (!existsSync(path)) {
          throw new Error(`アイコンのファイルが無い: ${path}`);
        }
        const name = `u${imports.length}`;
        imports.push(`import ${name} from ${JSON.stringify(path + "?url")};`);
        return name;
      };
      const dirs = new Map<string, string>();
      const dirOf = (family: string, pkg: string, version: string): string => {
        const key = `${family}/${version}`;
        let dir = dirs.get(key);
        if (dir === undefined) {
          dir = packageDir(pkg, version);
          dirs.set(key, dir);
        }
        return dir;
      };

      const entries = files.map((file) => {
        const [family, version, name] = file.split("/");
        if (!family || !version || !name) {
          throw new Error(`カタログの file の形が違う: ${file}`);
        }
        if (family === "octicons") {
          return [
            file,
            importUrl(
              join(
                dirOf(family, "@primer/octicons", version),
                "build/svg",
                name,
              ),
            ),
          ];
        }
        if (family === "simple-icons") {
          return [
            file,
            importUrl(
              join(dirOf(family, "simple-icons", version), "icons", name),
            ),
          ];
        }
        if (family === "cloudflare-icons") {
          if (!existsSync(join(appDir, "public/icons", file))) {
            throw new Error(`アイコンのファイルが無い: public/icons/${file}`);
          }
          return [file, JSON.stringify("/icons/" + file)];
        }
        throw new Error(`カタログの file の出どころが分からない: ${file}`);
      });

      const octDir = [...dirs].find(([k]) => k.startsWith("octicons/"))?.[1];
      const siDir = [...dirs].find(([k]) => k.startsWith("simple-icons/"))?.[1];
      if (!octDir || !siDir) {
        throw new Error("カタログに Octicons または Simple Icons が無い");
      }
      const licenses = [
        ["octicons-license", importUrl(join(octDir, "LICENSE"))],
        ["simple-icons-license", importUrl(join(siDir, "LICENSE.md"))],
        ["simple-icons-disclaimer", importUrl(join(siDir, "DISCLAIMER.md"))],
      ];

      const obj = (pairs: Array<Array<string>>) =>
        `{\n${pairs.map(([k, v]) => `  ${JSON.stringify(k)}: ${v},`).join("\n")}\n}`;
      return `${imports.join("\n")}\nexport const ICON_URLS = ${obj(entries)};\nexport const LICENSE_URLS = ${obj(licenses)};\n`;
    },
  };
}
