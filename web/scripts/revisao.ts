// Gera docs/revisao-saude.md: tudo o que está com revisão de saúde pendente, com a fonte, pronto para a profissional.
// Uso: `npm run revisao` (roda pelo vite-node, que entende o `import.meta.glob`). Não faz parte do app.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CLINICAL_DOMAIN_FILES, collect, pendingSections, render } from '../src/content/review';

const content = import.meta.glob('../src/content/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const domain = import.meta.glob('../src/domain/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const files: Record<string, string> = {};
for (const [path, text] of Object.entries(content)) {
  const name = path.replace('../src/', '');
  if (!name.endsWith('.test.ts') && name !== 'content/review.ts') files[name] = text;
}
for (const [path, text] of Object.entries(domain)) {
  const name = path.replace('../src/', '');
  if (CLINICAL_DOMAIN_FILES.includes(name)) files[name] = text;
}

const privacy = readFileSync(join(process.cwd(), '..', 'docs', 'privacidade.md'), 'utf-8');
const date = new Date().toISOString().slice(0, 10);
const entries = collect(files);
const out = join(process.cwd(), '..', 'docs', 'revisao-saude.md');
writeFileSync(out, render(entries, pendingSections(privacy), date), 'utf-8');
const pending = entries.filter((e) => e.status === 'PENDING').length;
console.log(`revisao: ${pending} arquivo(s) pendente(s) e ${entries.length - pending} revisado(s). Documento: ${out}`);
