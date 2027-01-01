import { MkButton, MkTable } from "mono-kit/hono";
import { LICENSE_URLS } from "virtual:icon-assets";
import { showTab } from "../shell";
import { S, useVersion } from "../state";

const Ext = ({ href, children }: { href: string; children: unknown }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
);
const CF_DIR = "icons/cloudflare-icons/2026-12-03-63684d3";
const SIMPLE_ICONS = "https://simpleicons.org";
const CC_BY = "https://creativecommons.org/licenses/by/4.0/";
const CC_BY_NC_SA = "https://creativecommons.org/licenses/by-nc-sa/4.0/";
const YARN_ASSETS =
  "https://github.com/yarnpkg/assets/tree/76d30ca2aebed5b73ea8131d972218fb860bd32d";

/** ℹ️ アイコンのライセンス */
export function About() {
  useVersion("tab");
  return (
    <section
      id="about"
      class="about"
      role="tabpanel"
      aria-labelledby="tabAbout"
      hidden={S.tab !== "about"}
    >
      <article>
        <h2>アイコンのライセンス</h2>
        <p>
          このエディターのアイコンの多くは、他の企業・プロジェクトが公開している素材です。それぞれのライセンスに従って、配布元のファイルを
          <strong>無加工のまま</strong>
          このサイトに置き、同じサイトから読み込んでいます（外部のサーバーには通信しません）。
        </p>

        <h3>使っている素材</h3>
        <div class="tbl">
          <MkTable>
            <table>
              <thead>
                <tr>
                  <th>素材</th>
                  <th>配布元</th>
                  <th>ライセンス</th>
                  <th>このツールでの扱い</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Cloudflare の製品アイコン（60 個）</td>
                  <td>
                    <Ext href="https://github.com/cloudflare/cloudflare-docs/tree/63684d34f7e1c5d0b464535441cbd6bc2d7d11a2/src/icons">
                      cloudflare/cloudflare-docs
                    </Ext>{" "}
                    の <code>src/icons</code>（コミット 63684d3、2026-12-03
                    取得）
                  </td>
                  <td>
                    <Ext href={CC_BY}>CC BY 4.0</Ext>
                    <br />
                    著作者: Cloudflare, Inc. and contributors
                  </td>
                  <td>
                    表示するときに色を付けています（ファイルは書き換えていません）。書き出した図のアイコンは、色を変えた改変物です。
                  </td>
                </tr>
                <tr>
                  <td>GitHub のアイコン（Octicons 408 個）</td>
                  <td>
                    <Ext href="https://github.com/primer/octicons">
                      primer/octicons
                    </Ext>
                    （@primer/octicons 19.43.0）
                  </td>
                  <td>
                    MIT
                    <br />
                    Copyright (c) GitHub Inc.
                  </td>
                  <td>
                    GitHub のロゴ（mark-github / logo-github /
                    logo-gist）は色を変えずに表示します（黒。ダーク表示では白）。それ以外は色を指定できます。
                  </td>
                </tr>
                <tr>
                  <td>
                    フレームワーク・言語・AI・ツールのロゴ（32 個）
                    <br />
                    <span class="muted">
                      Next.js / Nuxt / Astro / React / Svelte / Solid / Lit /
                      Web Components（webcomponents.org）/ Vite / Vitest /
                      Storybook / Hono / Claude / Claude Code / Anthropic /
                      Model Context Protocol / Gemini / TypeScript / JavaScript
                      / Node.js / Deno / Bun / npm / pnpm / Renovate / Markdown
                      / Mermaid / draw.io（diagrams.net）/ HTML5 / CSS / PWA /
                      WebAssembly
                    </span>
                  </td>
                  <td>
                    <Ext href={SIMPLE_ICONS}>Simple Icons</Ext>（simple-icons
                    16.39.0）
                  </td>
                  <td>
                    CC0 1.0
                    <br />
                    （Storybook・JavaScript・Deno のアイコンは MIT）
                  </td>
                  <td>
                    各ブランドの色のまま表示し、色は変えません（黒のロゴだけダーク表示で白）。
                  </td>
                </tr>
                <tr>
                  <td>Yarn のロゴ</td>
                  <td>
                    <Ext href={YARN_ASSETS}>yarnpkg/assets</Ext> のロゴを{" "}
                    <Ext href={SIMPLE_ICONS}>Simple Icons</Ext>{" "}
                    が単色にしたもの（simple-icons 16.39.0）
                  </td>
                  <td>
                    <Ext href={CC_BY}>
                      <strong>CC BY 4.0</strong>
                    </Ext>
                    <br />
                    （表示）
                  </td>
                  <td>
                    ブランドの色のまま表示し、色は変えません。Yarn
                    のロゴを含む図には出典の表示が必要です。
                  </td>
                </tr>
                <tr>
                  <td>Vue.js のロゴ</td>
                  <td>
                    <Ext href="https://github.com/vuejs/art">vuejs/art</Ext>{" "}
                    のロゴを <Ext href={SIMPLE_ICONS}>Simple Icons</Ext>{" "}
                    が単色にしたもの（simple-icons 16.39.0）
                  </td>
                  <td>
                    <Ext href={CC_BY_NC_SA}>
                      <strong>CC BY-NC-SA 4.0</strong>
                    </Ext>
                    <br />
                    （表示・非営利・継承）
                  </td>
                  <td>
                    ブランドの色のまま表示し、色は変えません。
                    <strong>
                      Vue.js
                      のロゴを含む図は、営利目的では使えず、配布するときは同じ
                      CC BY-NC-SA 4.0 になります。
                    </strong>
                  </td>
                </tr>
                <tr>
                  <td>
                    汎用アイコン（8 個）
                    <br />
                    <span class="muted">ユーザー・ブラウザ・サーバーなど</span>
                  </td>
                  <td>このツールで作成</td>
                  <td>—</td>
                  <td>色を指定できます。</td>
                </tr>
              </tbody>
            </table>
          </MkTable>
        </div>

        <h3>商標について</h3>
        <p>
          Cloudflare、GitHub、Next.js、Nuxt、Astro、React、Vue.js、Svelte、Solid、Lit、webcomponents.org、Vite、Vitest、Storybook、Hono、Claude、Claude
          Code、Anthropic、Model Context
          Protocol、Gemini、TypeScript、JavaScript、Node.js、Deno、Bun、npm、pnpm、Yarn、Renovate、Markdown、Mermaid、draw.io、HTML5、CSS、PWA、WebAssembly
          の名称とロゴは、それぞれの所有者の商標または登録商標です。上のライセンスは、名称・ロゴ・商標を使う権利までは与えません。
        </p>
        <p>
          このツールでは、構成図の中でその製品・サービスを
          <strong>指し示すためだけに</strong>
          アイコンを使っています。このツールは、これらの企業・プロジェクトとは関係がなく、承認・後援を受けたものではありません。
        </p>
        <ul>
          <li>
            <Ext href="https://www.cloudflare.com/trademark/">
              Cloudflare の商標ガイドライン
            </Ext>
          </li>
          <li>
            <Ext href="https://github.com/logos">GitHub Logos and Usage</Ext>
            （ロゴは色の変更を含めて改変しない）
          </li>
          <li>
            <Ext href="https://vercel.com/design/brands#next-js">
              Next.js（Vercel）のブランドガイドライン
            </Ext>{" "}
            / <Ext href="https://nuxt.com/design-kit">Nuxt の Design Kit</Ext> /{" "}
            <Ext href="https://astro.build/press">Astro の Press Kit</Ext> /{" "}
            <Ext href="https://github.com/vuejs/art/blob/a1c78b74569b70a25300925b4eacfefcc143b8f6/README.md">
              Vue.js のロゴ（vuejs/art）
            </Ext>
          </li>
          <li>
            <Ext href="https://www.typescriptlang.org/branding">TypeScript</Ext>{" "}
            / <Ext href="https://nodejs.org/en/about/branding">Node.js</Ext> /{" "}
            <Ext href="https://deno.com/brand">Deno</Ext> /{" "}
            <Ext href="https://docs.npmjs.com/policies/logos-and-usage">
              npm
            </Ext>{" "}
            /{" "}
            <Ext href="https://docs.renovatebot.com/logo-brand-guidelines">
              Renovate
            </Ext>{" "}
            / <Ext href={YARN_ASSETS}>Yarn</Ext> /{" "}
            <Ext href="https://github.com/webmaxru/progressive-web-apps-logo#readme">
              PWA
            </Ext>{" "}
            のブランドガイドライン
          </li>
          <li>
            <a href={LICENSE_URLS["simple-icons-disclaimer"]}>
              Simple Icons の注意書き（DISCLAIMER）
            </a>
            （ロゴを使うときは各ブランドのガイドラインを確認する）
          </li>
        </ul>

        <h3>書き出した図を使うとき</h3>
        <ul>
          <li>
            設定の「書き出す図にアイコンの出典を入れる」がオン（既定）なら、使ったアイコンの出典が図の右下に入ります（SVG
            は説明文 <code>&lt;desc&gt;</code> にも、draw.io
            はテキストとして入ります）。Cloudflare のアイコン（CC BY 4.0）、Yarn
            のロゴ（CC BY 4.0）、Vue.js のロゴ（CC BY-NC-SA
            4.0）は出典の表示が必要なので、図を公開するときはオンのままにしてください。
          </li>
          <li>
            Vue.js のロゴを使った図は、CC BY-NC-SA 4.0
            の条件（営利目的で使わない・配布するときは同じライセンスにする）に従ってください。業務の資料などで使うときは、Vue.js
            のロゴを外すか汎用アイコンに置き換えてください。
          </li>
          <li>
            ロゴの色や形を変えたり、自分のサービスのロゴのように使ったりしないでください。
          </li>
          <li>Mermaid の書き出しにはアイコンは入りません（名前と線だけ）。</li>
        </ul>

        <h3>ライセンス文</h3>
        <ul>
          <li>
            <a href={`${CF_DIR}/LICENSE`}>
              Cloudflare アイコン: CC BY 4.0 の全文
            </a>{" "}
            / <a href={`${CF_DIR}/NOTICE.md`}>出典と注意書き（NOTICE.md）</a>
          </li>
          <li>
            <a href={LICENSE_URLS["octicons-license"]}>Octicons: MIT License</a>
          </li>
          <li>
            <a href={LICENSE_URLS["simple-icons-license"]}>
              Simple Icons: CC0 1.0
            </a>{" "}
            /{" "}
            <a href="icons/simple-icons/16.39.0/NOTICE.md">
              アイコンごとのライセンス（Vue.js: CC BY-NC-SA 4.0、Yarn: CC BY
              4.0、Storybook・JavaScript・Deno: MIT）
            </a>
          </li>
          <li>
            <Ext href={CC_BY_NC_SA}>Vue.js のロゴ: CC BY-NC-SA 4.0</Ext>
          </li>
        </ul>
        <p>
          <MkButton
            variant="secondary"
            size="sm"
            id="btnBackEditor"
            onClick={() => showTab("editor")}
          >
            ← エディターに戻る
          </MkButton>
        </p>
      </article>
    </section>
  );
}
