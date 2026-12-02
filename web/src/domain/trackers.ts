// Contador de contrações e de movimentos do bebê: só medem e mostram. Quem avalia é a equipe de saúde.
//
// Regras e textos vêm do Ministério da Saúde, lidos nos documentos oficiais (aguardam revisão do profissional):
//  - Caderneta da Gestante, 6ª ed. rev., 2022, p. 30: procurar a maternidade "se a sua barriga endurecer a cada
//    5 minutos, por 30 segundos ou mais, permanecendo assim por mais de 1 hora"; e se houver perda de líquido pela
//    vagina, mesmo sem contrações.
//  - Caderneta Brasileira da Gestante, 2026 (CB26), p. 28: sinais de alerta, entre eles sangramento vaginal, dor
//    abdominal forte ou persistente e "diminuição ou ausência dos movimentos do bebê, especialmente se ficar mais
//    de 4 horas sem se mexer após as 20 semanas de gestação"; p. 50: as contrações de treinamento são irregulares
//    e curtas (cerca de 20 segundos).
//  - Manual de Gestação de Alto Risco, 2022, cap. 67.3: descreve a contagem de dez movimentos em uma hora, repetida
//    por mais uma hora, e diz que não há padronização. Cadernos de Atenção Básica nº 32, 2012, seção 5.9.3: a rotina
//    de avaliar a movimentação fetal não é recomendada. Por isso o app não impõe uma meta de contagem.

import type { TrackerItem, TrackerSession } from './types';

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;

/** Contrações a cada 5 minutos (com 30 s de folga para o toque no botão), de 30 s ou mais, por mais de 1 hora. */
export const CONTRACTION_PATTERN = { minDurationSec: 30, maxIntervalSec: 300, toleranceSec: 30, minSpanMin: 60 } as const;
/** Mais de 4 horas sem o bebê se mexer, depois das 20 semanas, pede atendimento imediato (CB26). */
export const MOVEMENT_ALERT_HOURS = 4;
/** Só informativo: alguns serviços usam a contagem de 10 movimentos. */
export const MOVEMENT_COUNT_REFERENCE = 10;

const byStart = (a: TrackerItem, b: TrackerItem) => a.start - b.start;
const durationSec = (i: TrackerItem): number | null => (i.end == null ? null : Math.max(0, Math.round((i.end - i.start) / SECOND)));

/** m:ss, ex.: 0:45 e 12:05. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** "35 min", "1 h 05 min" (para períodos longos). */
export function formatSpan(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / MINUTE));
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

// --- Contrações ---

export interface ContractionStats {
  count: number;
  inProgress: boolean;
  /** Duração e intervalo (do começo de uma ao começo da outra) da última contração terminada. */
  lastDurationSec: number | null;
  lastIntervalSec: number | null;
  /** Médias das últimas contrações terminadas. */
  avgDurationSec: number | null;
  avgIntervalSec: number | null;
}

const RECENT = 5;
const average = (values: number[]): number | null => (values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length);

/** Intervalos (s) entre o começo de cada contração e o da seguinte, na ordem. */
export function intervalsSec(items: TrackerItem[]): number[] {
  const sorted = [...items].sort(byStart);
  return sorted.slice(1).map((item, i) => Math.round((item.start - sorted[i].start) / SECOND));
}

export function contractionStats(items: TrackerItem[]): ContractionStats {
  const sorted = [...items].sort(byStart);
  const done = sorted.filter((i) => i.end != null);
  const lastDone = done[done.length - 1];
  const intervals = intervalsSec(sorted);
  const lastIndex = lastDone ? sorted.indexOf(lastDone) : -1;
  return {
    count: sorted.length,
    inProgress: sorted.length > 0 && sorted[sorted.length - 1].end == null,
    lastDurationSec: lastDone ? durationSec(lastDone) : null,
    lastIntervalSec: lastIndex > 0 ? Math.round((lastDone.start - sorted[lastIndex - 1].start) / SECOND) : null,
    avgDurationSec: average(done.slice(-RECENT).map((i) => durationSec(i)!)),
    avgIntervalSec: average(intervals.slice(-RECENT)),
  };
}

export interface PatternProgress {
  /** Quantas contrações seguidas já cumprem o padrão (terminando na última). */
  runCount: number;
  /** Há quantos minutos o padrão se mantém (do começo da primeira ao fim da última da sequência). */
  spanMin: number;
  /** Mais de 1 hora seguida: a Caderneta da Gestante orienta avaliação na maternidade. */
  reached: boolean;
}

/** Sequência mais recente de contrações de 30 s ou mais, a cada 5 minutos ou menos. */
export function contractionPattern(items: TrackerItem[]): PatternProgress {
  const done = [...items].sort(byStart).filter((i) => i.end != null);
  const { minDurationSec, maxIntervalSec, toleranceSec, minSpanMin } = CONTRACTION_PATTERN;
  const ok = (i: TrackerItem) => (durationSec(i) ?? 0) >= minDurationSec;
  const last = done[done.length - 1];
  if (!last || !ok(last)) return { runCount: 0, spanMin: 0, reached: false };
  let first = last;
  let runCount = 1;
  for (let i = done.length - 2; i >= 0; i--) {
    const gap = (first.start - done[i].start) / SECOND;
    if (!ok(done[i]) || gap > maxIntervalSec + toleranceSec) break;
    first = done[i];
    runCount++;
  }
  const spanMin = ((last.end as number) - first.start) / MINUTE;
  return { runCount, spanMin, reached: spanMin > minSpanMin };
}

// --- Movimentos do bebê ---

export interface MovementStats {
  count: number;
  elapsedMs: number;
  /** Tempo desde o último movimento (ou desde o começo, se nenhum ainda). */
  sinceLastMs: number;
  /** Quanto tempo levou para chegar a 10 movimentos, se chegou. */
  tenAfterMs: number | null;
}

export function movementStats(session: TrackerSession, nowMs: number): MovementStats {
  const end = session.endedAt ?? nowMs;
  const items = [...session.items].sort(byStart);
  const last = items.length > 0 ? items[items.length - 1].start : session.startedAt;
  return {
    count: items.length,
    elapsedMs: Math.max(0, end - session.startedAt),
    sinceLastMs: Math.max(0, end - last),
    tenAfterMs: items.length >= MOVEMENT_COUNT_REFERENCE ? items[MOVEMENT_COUNT_REFERENCE - 1].start - session.startedAt : null,
  };
}

/** Passaram mais de 4 horas sem movimento numa contagem em andamento. */
export const movementAlert = (stats: MovementStats, session: TrackerSession): boolean =>
  session.endedAt == null && stats.sinceLastMs > MOVEMENT_ALERT_HOURS * HOUR;

// --- Textos ---

export const CONTRACTION_PATTERN_REACHED =
  'A Caderneta da Gestante (Ministério da Saúde) orienta procurar a maternidade de referência para avaliação quando a barriga endurece a cada 5 minutos, por 30 segundos ou mais, por mais de 1 hora. É o que está acontecendo agora.';

export const WHEN_TO_SEEK_CARE: string[] = [
  'A barriga endurece a cada 5 minutos, por 30 segundos ou mais, e continua assim por mais de 1 hora.',
  'Perda de líquido pela vagina, mesmo sem contrações: pode ser a bolsa das águas. Na dúvida, procure um serviço de saúde.',
  'Sangramento vaginal, dor abdominal forte ou persistente.',
  'Diminuição ou ausência dos movimentos do bebê, especialmente se ficar mais de 4 horas sem se mexer após as 20 semanas de gestação.',
  'Contrações regulares ou dor forte antes de 37 semanas: não espere, procure a maternidade.',
];

export const TRAINING_CONTRACTIONS_NOTE =
  'É comum a barriga endurecer várias vezes ao dia: são contrações de treinamento, em geral irregulares e curtas (cerca de 20 segundos). Antes de sair, tome um banho, repouse e veja se as contrações continuam fortes, com mais de 30 segundos e regulares.';

export const SEEK_CARE_SOURCE =
  'Fontes: Caderneta da Gestante (Ministério da Saúde, 2022) e Caderneta Brasileira da Gestante (Ministério da Saúde, 2026). Em emergência, ligue 192 (SAMU).';

export const MOVEMENT_NO_TARGET_NOTE =
  'Não existe uma meta única de movimentos: os materiais do Ministério da Saúde variam e a contagem de rotina não é recomendada para gestações de baixo risco (Cadernos de Atenção Básica nº 32). Use o contador se a sua equipe orientou. Procure atendimento sempre que notar diminuição ou ausência dos movimentos.';

export const MOVEMENT_ALERT_TEXT =
  'Já faz mais de 4 horas sem movimentos. Depois das 20 semanas de gestação, a Caderneta Brasileira da Gestante (Ministério da Saúde, 2026) orienta procurar atendimento imediatamente se o bebê ficar mais de 4 horas sem se mexer. Em emergência, ligue 192 (SAMU).';
