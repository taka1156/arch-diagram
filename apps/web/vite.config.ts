import { defineConfig } from 'vite-plus';
import { iconAssets } from './build/icon-assets';

// エディター（index.html → src/client/）を dist/client にビルドする。Worker（src/index.ts）は wrangler がまとめる

export default defineConfig({
  plugins: [iconAssets()],
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
    // 小さい SVG も data: URI にせず、別ファイルとして出す（JS を太らせない。使うときだけ取得する）
    assetsInlineLimit: 0,
    rolldownOptions: {
      output: {
        // 拡張子の無いファイル（Octicons の LICENSE）は .txt にして、ブラウザで文字として開けるようにする
        assetFileNames: (asset) =>
          /\.[^./]+$/.test(asset.names[0] ?? '')
            ? 'assets/[name]-[hash][extname]'
            : 'assets/[name]-[hash].txt',
      },
    },
  },
});
