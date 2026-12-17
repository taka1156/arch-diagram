import { defineConfig } from 'vite-plus';
import { iconAssets } from './apps/web/build/icon-assets';

export default defineConfig({
  // テストがエディターの部品を読み込むとき virtual:icon-assets を解決する
  plugins: [iconAssets()],
  fmt: {
    singleQuote: true,
    semi: true,
    printWidth: 110,
    ignorePatterns: [
      '**/dist/**',
      'apps/web/public/**',
      'pnpm-lock.yaml',
      '**/icons.json',
      // 作例は1ノード1行で読めるように手で整える
      'packages/diagram-core/src/examples/*.json',
      // リポジトリ既存の文書・設定は対象外
      '**/*.md',
      '.claude/**',
      '.devcontainer/**',
    ],
  },
  lint: {
    ignorePatterns: ['**/dist/**', 'apps/web/public/**', '**/*.md'],
  },
  test: {
    include: ['packages/*/test/**/*.test.ts', 'apps/*/test/**/*.test.ts'],
  },
});
