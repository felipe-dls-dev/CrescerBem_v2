// Lê as cadernetas fictícias com tesseract.js (no próprio aparelho, em português) e compara com o gabarito.
import { createWorker, PSM } from 'tesseract.js';
import { readFileSync, writeFileSync } from 'node:fs';

const truth = JSON.parse(readFileSync('cards/truth.json', 'utf-8'));
const worker = await createWorker('por');
await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT_OSD ?? '12', preserve_interword_spaces: '1' });

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
const stats = { A: { rows: 0, nome: 0, data: 0, lote: 0, tudo: 0, ms: 0, n: 0 }, B: { rows: 0, nome: 0, data: 0, lote: 0, tudo: 0, ms: 0, n: 0 }, C: { rows: 0, nome: 0, data: 0, lote: 0, tudo: 0, ms: 0, n: 0 } };
const samples = {};

for (const card of truth) {
  const started = Date.now();
  const { data } = await worker.recognize(`cards/${card.file}`);
  const ms = Date.now() - started;
  const text = norm(data.text);
  const compact = text.replace(/\s/g, '');
  const s = stats[card.kind];
  s.n += 1;
  s.ms += ms;
  for (const row of card.rows) {
    s.rows += 1;
    const nome = text.includes(norm(row.vacina));
    const date = compact.includes(row.data.replace(/\s/g, ''));
    const lote = compact.includes(row.lote.toLowerCase());
    if (nome) s.nome += 1;
    if (date) s.data += 1;
    if (lote) s.lote += 1;
    if (nome && date && lote) s.tudo += 1;
  }
  if (!samples[card.kind]) samples[card.kind] = data.text.split('\n').filter((l) => l.trim()).slice(0, 10);
}
await worker.terminate();

const pct = (a, b) => `${((100 * a) / b).toFixed(0)}%`;
const lines = [];
for (const [kind, s] of Object.entries(stats)) {
  lines.push(`${kind}: ${s.n} imagens, ${s.rows} linhas | nome ${pct(s.nome, s.rows)} | data ${pct(s.data, s.rows)} | lote ${pct(s.lote, s.rows)} | linha toda certa ${pct(s.tudo, s.rows)} | ${(s.ms / s.n / 1000).toFixed(1)} s por imagem`);
}
console.log(lines.join('\n'));
writeFileSync('result.json', JSON.stringify({ stats, samples }, null, 1));
for (const [kind, sample] of Object.entries(samples)) console.log(`--- exemplo de leitura (${kind}):\n${sample.join('\n')}`);
