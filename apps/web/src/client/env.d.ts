// vite.config.ts の icon-assets プラグインが作るモジュール
declare module 'virtual:icon-assets' {
  /** カタログの file（例: octicons/19.43.0/x-24.svg）→ 配信 URL */
  export const ICON_URLS: Record<string, string>;
  /** ライセンス文のキー（octicons-license など）→ 配信 URL */
  export const LICENSE_URLS: Record<string, string>;
}
