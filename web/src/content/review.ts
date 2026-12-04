// Revisão de saúde dos textos clínicos (F0.5 do plano): lê o cabeçalho de cada arquivo de conteúdo e de domínio e junta o que está
// pendente, com a fonte, num documento para a profissional de saúde (`npm run revisao`). Aqui só há a leitura e a montagem do texto;
// quem lê os arquivos é o script (scripts/revisao.ts) e o teste.
//
// Convenção: o cabeçalho do arquivo (as primeiras linhas de comentário) traz a fonte e uma destas linhas:
//   // REVISÃO DE SAÚDE: pendente
//   // REVISÃO DE SAÚDE: revisado em 2026-12-20 por Fulana de Tal
// As frases antigas "Aguarda revisão do profissional de saúde." e "aguardam revisão do profissional" também valem como pendente.

export type ReviewStatus = 'PENDING' | 'REVIEWED';

export interface ReviewEntry {
  /** Caminho curto, como "content/exams.ts". */
  file: string;
  status: ReviewStatus;
  /** Quando foi revisado e por quem (só se REVIEWED). */
  reviewedOn?: string;
  reviewer?: string;
  /** O cabeçalho do arquivo (contexto e fontes), sem as barras. */
  header: string[];
}

const MARKER = /REVISÃO DE SAÚDE:\s*(pendente|revisado em (\d{4}-\d{2}-\d{2})(?: por ([^\n.]+))?)/i;
const LEGACY_PENDING = /Aguardam? revisão do profissional/i;
const MAX_HEADER_LINES = 40;

/** As linhas de comentário do começo do arquivo, sem as barras. */
export function headerOf(text: string): string[] {
  const lines: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line.startsWith('//')) break;
    lines.push(line.replace(/^\/\/ ?/, ''));
    if (lines.length >= MAX_HEADER_LINES) break;
  }
  return lines;
}

/** O status de revisão do arquivo, ou null se o cabeçalho não fala de revisão de saúde. */
export function parseReview(file: string, text: string): ReviewEntry | null {
  const header = headerOf(text);
  const joined = header.join('\n');
  const marker = MARKER.exec(joined);
  if (marker) {
    if (marker[1].toLowerCase() === 'pendente') return { file, status: 'PENDING', header };
    return { file, status: 'REVIEWED', reviewedOn: marker[2], reviewer: marker[3]?.trim(), header };
  }
  if (LEGACY_PENDING.test(joined)) return { file, status: 'PENDING', header };
  return null;
}

/** O cabeçalho cita uma fonte de saúde? Então ele precisa dizer em que pé está a revisão. */
export const CITES_HEALTH_SOURCE = /Ministério da Saúde|Caderneta|Linhas de Cuidado|Guia Alimentar/i;

/** Arquivos cujo cabeçalho cita uma fonte de saúde mas não diz nada sobre a revisão. */
export function missingMarkers(files: Record<string, string>): string[] {
  return Object.entries(files)
    .filter(([file, text]) => CITES_HEALTH_SOURCE.test(headerOf(text).join('\n')) && parseReview(file, text) === null)
    .map(([file]) => file)
    .sort();
}

/** Arquivos que precisam do marcador de revisão, sem exceção (os textos clínicos do app moram neles). */
export function withoutMarker(files: Record<string, string>): string[] {
  return Object.entries(files)
    .filter(([file, text]) => parseReview(file, text) === null)
    .map(([file]) => file)
    .sort();
}

/**
 * Os arquivos de domínio que trazem texto ou regra clínica própria. Os demais arquivos de domínio só calculam em cima de
 * conteúdo que mora em content/ (e tem o marcador lá).
 */
export const CLINICAL_DOMAIN_FILES = ['activity', 'attentionSigns', 'birthStory', 'diaper', 'milk', 'mood', 'prenatal', 'teeth', 'trackers', 'weightGain'].map((f) => `domain/${f}.ts`);

export function collect(files: Record<string, string>): ReviewEntry[] {
  return Object.entries(files)
    .map(([file, text]) => parseReview(file, text))
    .filter((e): e is ReviewEntry => e !== null)
    .sort((a, b) => (a.file < b.file ? -1 : 1));
}

/** Seções de privacidade.md cuja linha diz "Revisão de saúde dos textos: pendente" ou algo equivalente. */
export function pendingSections(privacy: string): string[] {
  const out: string[] = [];
  let title = '';
  for (const line of privacy.split(/\r?\n/)) {
    if (line.startsWith('## ')) title = line.slice(3).trim();
    else if (/^- Revisão de saúde dos textos:\s*(\*\*)?pendente/i.test(line.trim()) && title) out.push(title);
  }
  return out;
}

export function render(entries: ReviewEntry[], sections: string[], date: string): string {
  const pending = entries.filter((e) => e.status === 'PENDING');
  const done = entries.filter((e) => e.status === 'REVIEWED');
  const out: string[] = [];
  out.push('# Revisão de saúde dos textos do Crescer Bem', '');
  out.push(`Gerado por \`npm run revisao\` em ${date}. Não edite à mão: mude o cabeçalho do arquivo indicado e gere de novo.`, '');
  out.push('O Crescer Bem não diagnostica nem recomenda tratamento. Os textos abaixo citam fontes oficiais; a profissional de saúde confere se a redação continua fiel à fonte e adequada para quem usa o app.', '');
  out.push(`**Resumo:** ${pending.length} arquivo(s) com revisão pendente, ${done.length} revisado(s).`, '');
  out.push('## Pendentes', '');
  if (pending.length === 0) out.push('Nenhum.', '');
  for (const e of pending) {
    out.push(`### \`${e.file}\``, '');
    out.push(...e.header.map((l) => (l.trim() === '' ? '>' : `> ${l}`)), '');
  }
  out.push('## Revisados', '');
  if (done.length === 0) out.push('Nenhum ainda.', '');
  for (const e of done) out.push(`- \`${e.file}\`: revisado em ${e.reviewedOn}${e.reviewer ? ` por ${e.reviewer}` : ''}.`);
  if (done.length > 0) out.push('');
  out.push('## Seções de `docs/privacidade.md` com revisão de saúde pendente', '');
  if (sections.length === 0) out.push('Nenhuma.', '');
  for (const s of sections) out.push(`- ${s}`);
  if (sections.length > 0) out.push('');
  return out.join('\n');
}
