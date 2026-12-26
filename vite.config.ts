import { defineConfig } from "vite-plus";
import { iconAssets } from "./apps/web/build/icon-assets";

export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  // テストがエディターの部品を読み込むとき virtual:icon-assets を解決する
  plugins: [iconAssets()],
  fmt: {
    semi: true,
    printWidth: 80,
    sortImports: { newlinesBetween: false },
    ignorePatterns: [
      "**/dist/**",
      "apps/web/public/**",
      "**/icons.json",
      // 作例は1ノード1行で読めるように手で整える
      "packages/diagram-core/src/examples/*.json",
      // リポジトリ既存の文書・設定は対象外
      "**/*.md",
    ],
  },
  lint: {
    ignorePatterns: ["**/dist/**", "apps/web/public/**", "**/*.md"],
    plugins: ["eslint", "typescript", "unicorn", "oxc", "jsx-a11y", "vitest"],
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",
      "vite-plus/vitest-matcher-types": "error",
      // The mocks are already checked by typeCheck.
      "vitest/require-mock-type-parameters": "off",
      // Vitest takes a message as the second argument.
      "vitest/valid-expect": ["warn", { maxArgs: 2 }],
    },
    // hono/jsx uses the HTML attribute name.
    settings: { "jsx-a11y": { attributes: { for: ["for"] } } },
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    options: { typeAware: true, typeCheck: true, denyWarnings: true },
  },
  test: {
    include: ["packages/*/test/**/*.test.ts", "apps/*/test/**/*.test.ts"],
  },
});
