import cloudflare from "@cloudflare/oxlint-config/vite-plus";
import { defineConfig } from "vite-plus";
import { iconAssets } from "./apps/web/build/icon-assets";

export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  // テストがエディターの部品を読み込むとき virtual:icon-assets を解決する
  plugins: [iconAssets()],
  fmt: {
    printWidth: 80,
    sortImports: { newlinesBetween: false },
    ignorePatterns: [
      "**/dist/**",
      "apps/web/public/**",
      "**/icons.json",
      // 作例は1ノード1行で読めるように手で整える
      "packages/diagram-core/src/examples/*.json",
      // 文書は手で整える
      "**/*.md",
    ],
  },
  lint: {
    // 1. Cloudflare プリセット
    extends: [cloudflare],
    env: cloudflare.env,
    ignorePatterns: [
      ...cloudflare.ignorePatterns,
      "**/dist/**",
      "apps/web/public/**",
      "**/*.md",
    ],

    // 2. correctness カテゴリ
    categories: { correctness: "error" },

    // 3. jsx-a11y / 4. vitest
    plugins: ["jsx-a11y", "vitest"],

    options: { typeAware: true, typeCheck: true, denyWarnings: true },
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: {
      // 4. vitest の調整
      // モックの型は typeCheck で確かめている
      "vitest/require-mock-type-parameters": "off",
      // expect の第2引数にメッセージを書ける
      "vitest/valid-expect": ["error", { maxArgs: 2 }],

      // 5. Vite+ 固有ルール
      "vite-plus/prefer-vite-plus-imports": "error",
      "vite-plus/vitest-matcher-types": "error",
    },
    // hono/jsx は HTML の属性名を使う
    settings: { "jsx-a11y": { attributes: { for: ["for"] } } },

    // 6. プロジェクト固有の例外
    overrides: [],
  },
  test: {
    include: ["packages/*/test/**/*.test.ts", "apps/*/test/**/*.test.ts"],
  },
});
