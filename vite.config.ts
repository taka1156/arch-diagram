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
    extends: [cloudflare],
    env: cloudflare.env,
    ignorePatterns: [
      ...cloudflare.ignorePatterns,
      "**/dist/**",
      "apps/web/public/**",
      "**/*.md",
    ],

    categories: { correctness: "error" },

    plugins: ["jsx-a11y", "vitest"],

    options: { typeAware: true, typeCheck: true, denyWarnings: true },
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: {
      // モックの型は typeCheck で確かめている
      "vitest/require-mock-type-parameters": "off",
      "vitest/valid-expect": ["error", { maxArgs: 2 }],

      "vite-plus/prefer-vite-plus-imports": "error",
      "vite-plus/vitest-matcher-types": "error",
    },
    // hono/jsx は HTML の属性名を使う
    settings: { "jsx-a11y": { attributes: { for: ["for"] } } },

    overrides: [
      {
        files: ["**/*.tsx"],
        rules: {
          // hono/jsx は HTML の属性名 class・for を使うので、この2つだけ許す
          "react/no-unknown-property": ["error", { ignore: ["class", "for"] }],
          // hono/jsx には制御コンポーネントがなく、onChange なしの checked でよい
          "react/checked-requires-onchange-or-readonly": "off",
          // React DevTools 向けの名前
          "react/display-name": "off",
          // ReactDOM の API（findDOMNode・render の戻り値）
          "react/no-find-dom-node": "off",
          "react/no-render-return-value": "off",
          // class コンポーネント向け（hono/jsx は関数コンポーネントだけ）
          "react/no-direct-mutation-state": "off",
          "react/no-did-mount-set-state": "off",
          "react/no-did-update-set-state": "off",
          "react/no-will-update-set-state": "off",
          "react/no-is-mounted": "off",
          "react/no-string-refs": "off",
          "react/no-this-in-sfc": "off",
          "react/no-unsafe": "off",
          "react/require-render-return": "off",
          // React Compiler 向け（hono/jsx にはコンパイラーがない）
          "react/incompatible-library": "off",
          "react/preserve-manual-memoization": "off",
          "react/unsupported-syntax": "off",
        },
      },
    ],
  },
  test: {
    include: ["packages/*/test/**/*.test.ts", "apps/*/test/**/*.test.ts"],
  },
});
