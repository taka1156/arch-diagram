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
    jsPlugins: [
      { name: "vite-plus", specifier: "vite-plus/oxlint-plugin" },
      { name: "mono-kit", specifier: "mono-kit/oxlint" },
    ],
    rules: {
      "vitest/require-mock-type-parameters": "off",
      "vitest/valid-expect": ["error", { maxArgs: 2 }],
      "vite-plus/prefer-vite-plus-imports": "error",
      "vite-plus/vitest-matcher-types": "error",
      "mono-kit/valid-usage": "error",
    },
    settings: { "jsx-a11y": { attributes: { for: ["for"] } } },
    overrides: [
      {
        files: ["**/*.tsx"],
        rules: {
          "react/no-unknown-property": ["error", { ignore: ["class", "for"] }],
          "react/checked-requires-onchange-or-readonly": "off",
          "react/display-name": "off",
          "react/no-find-dom-node": "off",
          "react/no-render-return-value": "off",
          "react/no-direct-mutation-state": "off",
          "react/no-did-mount-set-state": "off",
          "react/no-did-update-set-state": "off",
          "react/no-will-update-set-state": "off",
          "react/no-is-mounted": "off",
          "react/no-string-refs": "off",
          "react/no-this-in-sfc": "off",
          "react/no-unsafe": "off",
          "react/require-render-return": "off",
          "react/incompatible-library": "off",
          "react/preserve-manual-memoization": "off",
          "react/unsupported-syntax": "off",
        },
      },
    ],
  },
  test: {
    projects: [
      {
        test: {
          name: "node",
          include: ["packages/*/test/**/*.test.ts", "apps/*/test/**/*.test.ts"],
          exclude: ["**/node_modules/**", "apps/web/test/client/**"],
        },
      },
      {
        test: {
          name: "client",
          include: ["apps/web/test/client/**/*.test.ts"],
        },
        resolve: { conditions: ["browser"] },
      },
    ],
  },
});
