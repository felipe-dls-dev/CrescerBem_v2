// Confere o tamanho do pacote inicial depois do build: a primeira abertura do app não pode voltar a engordar sem ninguém notar.
// O pacote inicial é o arquivo `index-*.js` de dist/assets (as telas e os formulários são pedaços separados, carregados sob demanda).
// Se o limite estourar, o build falha: ou o pedaço novo deve ser carregado sob demanda (React.lazy) ou o limite sobe, de propósito.

import { readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Limites do pacote inicial, em bytes (hoje ~490 kB sem compactar e ~165 kB compactado; folga de uns 20%). */
const LIMITS = { raw: 600 * 1024, gzip: 200 * 1024 };

const dir = join(process.cwd(), 'dist', 'assets');
const files = readdirSync(dir).filter((f) => /^index-.*\.js$/.test(f));
if (files.length !== 1) {
  console.error(`check-bundle: esperava 1 arquivo index-*.js em dist/assets e achei ${files.length}.`);
  process.exit(1);
}
const file = join(dir, files[0]);
const raw = statSync(file).size;
const gzip = gzipSync(readFileSync(file)).length;
const kb = (n) => `${(n / 1024).toFixed(1)} kB`;
console.log(`check-bundle: pacote inicial ${files[0]}: ${kb(raw)} (limite ${kb(LIMITS.raw)}), compactado ${kb(gzip)} (limite ${kb(LIMITS.gzip)}).`);
if (raw > LIMITS.raw || gzip > LIMITS.gzip) {
  console.error('check-bundle: o pacote inicial passou do limite. Carregue o que for novo sob demanda (React.lazy) ou suba o limite de propósito em scripts/check-bundle.mjs.');
  process.exit(1);
}
