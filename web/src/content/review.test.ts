// Revisão de saúde dos textos: leitura do cabeçalho, geração do documento e a regra de que todo arquivo que cita fonte de saúde diz
// em que pé está a revisão. Os arquivos são lidos como texto pelo próprio Vite (nada disso entra no app).

import { describe, expect, it } from 'vitest';
import { CLINICAL_DOMAIN_FILES, collect, headerOf, missingMarkers, parseReview, pendingSections, render, withoutMarker } from './review';

const content = import.meta.glob('./*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const domain = import.meta.glob('../domain/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** Só os arquivos de verdade (sem os de teste), com o caminho curto. */
function sources(): Record<string, string> {
  const files: Record<string, string> = {};
  for (const [path, text] of Object.entries(content)) if (!path.endsWith('.test.ts') && path !== './review.ts') files[`content/${path.slice(2)}`] = text; // review.ts explica a convenção e citaria o marcador de exemplo
  for (const [path, text] of Object.entries(domain)) if (!path.endsWith('.test.ts')) files[`domain/${path.slice(10)}`] = text;
  return files;
}

describe('leitura do cabeçalho', () => {
  it('pega só as linhas de comentário do começo do arquivo', () => {
    expect(headerOf('// um\n//\n// dois\nconst x = 1;\n// fora')).toEqual(['um', '', 'dois']);
    expect(headerOf('const x = 1;\n// fora')).toEqual([]);
  });

  it('reconhece pendente, revisado (com data e nome) e a frase antiga', () => {
    expect(parseReview('a.ts', '// Fonte: Guia.\n// REVISÃO DE SAÚDE: pendente\nconst a = 1;')).toMatchObject({ status: 'PENDING' });
    expect(parseReview('a.ts', '// REVISÃO DE SAÚDE: revisado em 2026-12-20 por Fulana de Tal.\nconst a = 1;')).toMatchObject({ status: 'REVIEWED', reviewedOn: '2026-12-20', reviewer: 'Fulana de Tal' });
    expect(parseReview('a.ts', '// REVISÃO DE SAÚDE: revisado em 2026-12-20\nconst a = 1;')).toMatchObject({ status: 'REVIEWED', reviewer: undefined });
    expect(parseReview('a.ts', '// Aguarda revisão do profissional de saúde.\nconst a = 1;')).toMatchObject({ status: 'PENDING' });
    expect(parseReview('a.ts', '// nada a ver\nconst a = 1;')).toBeNull();
  });

  it('o marcador só vale no cabeçalho, não no meio do arquivo', () => {
    expect(parseReview('a.ts', 'const a = 1;\n// REVISÃO DE SAÚDE: pendente')).toBeNull();
  });
});

describe('o documento para a profissional', () => {
  const entries = collect({
    'content/b.ts': '// Fonte: Caderneta X.\n// REVISÃO DE SAÚDE: pendente\nexport const b = 1;',
    'content/a.ts': '// REVISÃO DE SAÚDE: revisado em 2026-12-20 por Fulana\nexport const a = 1;',
    'content/c.ts': '// sem marcador\nexport const c = 1;',
  });

  it('separa pendentes e revisados e deixa em ordem', () => {
    expect(entries.map((e) => [e.file, e.status])).toEqual([['content/a.ts', 'REVIEWED'], ['content/b.ts', 'PENDING']]);
    const doc = render(entries, ['34. Resumo'], '2026-12-04');
    expect(doc).toContain('1 arquivo(s) com revisão pendente, 1 revisado(s)');
    expect(doc).toContain('### `content/b.ts`');
    expect(doc).toContain('> Fonte: Caderneta X.');
    expect(doc).toContain('- `content/a.ts`: revisado em 2026-12-20 por Fulana.');
    expect(doc).toContain('- 34. Resumo');
  });

  it('as seções da privacidade com revisão pendente entram na lista', () => {
    const md = ['## 46. Ordenha', '- **O que faz:** x', '- Revisão de saúde dos textos: pendente (são os do guia).', '', '## 47. Volta', '- Revisão de privacidade pelo QA: não se aplica', '## 48. Pelve', '- Revisão de saúde dos textos: **pendente** (curtos).'].join('\n');
    expect(pendingSections(md)).toEqual(['46. Ordenha', '48. Pelve']);
  });
});

describe('os arquivos do app', () => {
  const all = sources();
  const clinicalDomain = Object.fromEntries(Object.entries(all).filter(([file]) => CLINICAL_DOMAIN_FILES.includes(file)));

  it('todo arquivo de conteúdo que cita fonte de saúde diz em que pé está a revisão', () => {
    const onlyContent = Object.fromEntries(Object.entries(all).filter(([file]) => file.startsWith('content/')));
    expect(missingMarkers(onlyContent)).toEqual([]);
  });

  it('todo arquivo de domínio com texto ou regra clínica própria tem o marcador de revisão', () => {
    expect(Object.keys(clinicalDomain).sort()).toEqual([...CLINICAL_DOMAIN_FILES].sort()); // a lista não aponta para arquivo que não existe
    expect(withoutMarker(clinicalDomain)).toEqual([]);
  });

  it('há textos clínicos com revisão pendente registrada (a lista que vai para a profissional não pode estar vazia por engano)', () => {
    const pending = collect(all).filter((e) => e.status === 'PENDING');
    expect(pending.length).toBeGreaterThanOrEqual(10);
    expect(pending.map((e) => e.file)).toEqual(expect.arrayContaining(['content/exams.ts', 'content/stimulation.ts', 'domain/teeth.ts', 'domain/milk.ts']));
  });
});
