// 作例（座標あり）。全作例が validate を通ることはテストで保証する
import type { DiagramFile } from "../diagram/schema";
import { validate } from "../validate/validate";
import ciDeployWorkers from "./ci-deploy-workers.json" with { type: "json" };
import cloudflareBasic from "./cloudflare-basic.json" with { type: "json" };

export interface Example {
  id: string;
  title: string;
  description: string;
  diagram: DiagramFile;
}

/** 作例の JSON を検査して、図として使える形で返す */
const checked = (id: string, json: unknown): DiagramFile => {
  const r = validate(json);
  if (!r.ok || !r.usable) {
    throw new Error(`作例 ${id} が検査を通らない`);
  }
  return r.usable;
};

export const EXAMPLES: ReadonlyArray<Example> = [
  {
    id: "cloudflare-basic",
    title: "Access で守った Workers と R2 / D1",
    description:
      "既存エディターの初期図。ユーザー → Access → Workers、Workers から R2・D1 へ Binding（破線）。Cloudflare の枠でまとめる。",
    diagram: checked("cloudflare-basic", cloudflareBasic),
  },
  {
    id: "ci-deploy-workers",
    title: "GitHub Actions で Workers にデプロイ",
    description:
      '開発者 → GitHub Actions → Workers（デプロイは破線）、ブラウザ → Workers、Workers から Queues・KV・D1・R2。カギ線（route: "elbow"）の例を含む。',
    diagram: checked("ci-deploy-workers", ciDeployWorkers),
  },
];

export const getExample = (id: string): Example | undefined =>
  EXAMPLES.find((x) => x.id === id);
