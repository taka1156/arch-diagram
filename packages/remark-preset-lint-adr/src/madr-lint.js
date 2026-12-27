// madr-lint の共通設定。ステータス・日付・番号・ファイル名・参照を検査する（見出しと決定の書き方は remark 側で見る）
export const madrLintConfig = {
  madrVersion: "v4",
  adrDir: "docs/adr",
  cache: false,
  rules: {
    "madr/metadata-format": "error",
    "madr/status-enum": [
      "error",
      {
        values: ["提案中", "採用", "却下", "廃止", "置き換え済み"],
        prefixValues: [],
      },
    ],
    "madr/date-iso8601": "error",
    "madr/filename-format": [
      "error",
      { pattern: String.raw`^[0-9]{4}-[a-z0-9-]+\.md$` },
    ],
    "madr/no-duplicate-numbering": "error",
    "madr/no-numbering-gap": "error",
    "madr/no-broken-links": "error",
    "madr/supersedes-bidirectional": "error",
  },
};

export default madrLintConfig;
