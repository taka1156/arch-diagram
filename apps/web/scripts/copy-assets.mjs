// npm パッケージから、エディターが使う素材を public/ へ複製する。
// - Octicons と Simple Icons は、カタログ（icons.json）が参照する SVG とライセンスだけを複製する。
// - driver.js は、エディターが読み込むファイルとライセンスを複製する。
// 複製先のパスには版番号が入っている。入っているパッケージの版と合わなければ、エラーで止める。
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = join(appDir, 'public');
const catalog = JSON.parse(
  readFileSync(join(appDir, '../../packages/diagram-core/src/catalog/icons.json'), 'utf8'),
);

/** カタログの file のうち、prefix（例: octicons/19.43.0）で始まるもののファイル名（重複なし） */
const catalogFiles = (prefix) => [
  ...new Set(
    catalog
      .map((icon) => icon.file)
      .filter((file) => typeof file === 'string' && file.startsWith(`${prefix}/`))
      .map((file) => file.slice(prefix.length + 1)),
  ),
];

/** カタログが参照している版（例: octicons/19.43.0/x.svg → 19.43.0） */
const catalogVersion = (dir) => {
  const versions = new Set(
    catalog
      .map((icon) => icon.file)
      .filter((file) => typeof file === 'string' && file.startsWith(`${dir}/`))
      .map((file) => file.split('/')[1]),
  );
  if (versions.size !== 1) throw new Error(`icons.json の ${dir} の版が1つに決まらない: ${[...versions]}`);
  return [...versions][0];
};

const octVersion = catalogVersion('octicons');
const siVersion = catalogVersion('simple-icons');

const ASSETS = [
  {
    pkg: '@primer/octicons',
    version: octVersion,
    dest: `icons/octicons/${octVersion}`,
    files: [
      ...catalogFiles(`octicons/${octVersion}`).map((f) => [`build/svg/${f}`, f]),
      ['LICENSE', 'LICENSE'],
    ],
  },
  {
    pkg: 'simple-icons',
    version: siVersion,
    dest: `icons/simple-icons/${siVersion}`,
    files: [
      ...catalogFiles(`simple-icons/${siVersion}`).map((f) => [`icons/${f}`, f]),
      ['LICENSE.md', 'LICENSE.md'],
      ['DISCLAIMER.md', 'DISCLAIMER.md'],
    ],
  },
  {
    // index.html の DRIVER_JS と <link> がこの版を指している
    pkg: 'driver.js',
    version: '1.3.5',
    dest: 'vendor/driver.js/1.3.5',
    files: [
      ['dist/driver.js.iife.js', 'driver.js.iife.js'],
      ['dist/driver.css', 'driver.css'],
      ['license', 'license'],
    ],
  },
];

let copied = 0;
for (const asset of ASSETS) {
  // exports で package.json を公開していないパッケージがあるので、node_modules を直接見る
  const pkgDir = join(appDir, 'node_modules', asset.pkg);
  const installed = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8')).version;
  if (installed !== asset.version) {
    throw new Error(
      `${asset.pkg} の版が合わない: 入っているのは ${installed}、使うのは ${asset.version}。package.json か複製先の版をそろえる`,
    );
  }
  const destDir = join(publicDir, asset.dest);
  mkdirSync(destDir, { recursive: true });
  for (const [from, to] of asset.files) {
    copyFileSync(join(pkgDir, from), join(destDir, to));
    copied++;
  }
}
console.log(`copy-assets: ${copied} files`);
