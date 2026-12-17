import { defineConfig } from 'vite-plus';

// エディター（素のJS）が <script> で読み込む IIFE を作る。window.DiagramCore に公開される
export default defineConfig({
  pack: {
    entry: { 'diagram-core': 'src/index.ts' },
    format: ['iife'],
    globalName: 'DiagramCore',
    platform: 'browser',
    outDir: 'dist/browser',
    dts: false,
    // lz-string もまとめて1ファイルにする
    deps: { alwaysBundle: ['lz-string'], onlyBundle: ['lz-string'] },
  },
});
