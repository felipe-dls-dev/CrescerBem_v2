// Marcos do desenvolvimento: faixa atual, progresso e o trecho do relatório em PDF.
// Só organiza o que a família marcou. Quem avalia o desenvolvimento é o pediatra.

import { ALL_MILESTONES, MILESTONE_BANDS, MILESTONES_SOURCE, type MilestoneBand } from '../content/milestones';
import { Formats } from './formats';
import { curveAgeMonths } from './growthCurves';
import type { Baby, LocalDate, MilestoneRecord } from './types';

/** Idade em meses para escolher a faixa: corrigida se o bebê nasceu com menos de 37 semanas. */
export function developmentAgeMonths(baby: Pick<Baby, 'birthDate' | 'gestationalWeeksAtBirth'>, on: LocalDate): { months: number; corrected: boolean } {
  return curveAgeMonths(baby, on);
}

/** A faixa em que a idade está (de [from] inclusive até [to] exclusive); depois de 18 meses, a última. */
export function currentBand(months: number): MilestoneBand {
  return MILESTONE_BANDS.find((b) => months >= b.from && months < b.to) ?? MILESTONE_BANDS[MILESTONE_BANDS.length - 1];
}

export interface BandProgress {
  done: number;
  total: number;
  /** A faixa já terminou para a idade do bebê. */
  passed: boolean;
  /** Marcos da faixa ainda sem registro. */
  missing: string[];
}

export function bandProgress(band: MilestoneBand, achievedKeys: ReadonlySet<string>, months: number): BandProgress {
  const missing = band.items.filter((i) => !achievedKeys.has(i.key)).map((i) => i.text);
  return { done: band.items.length - missing.length, total: band.items.length, passed: months >= band.to, missing };
}

export const achievedKeys = (records: MilestoneRecord[]): Set<string> => new Set(records.map((r) => r.key));

/** Marcos registrados com a definição do catálogo, na ordem da caderneta (ignora chaves desconhecidas). */
export function achievedInOrder(records: MilestoneRecord[]) {
  const byKey = new Map(records.map((r) => [r.key, r]));
  return ALL_MILESTONES.flatMap((m) => {
    const record = byKey.get(m.key);
    return record ? [{ ...m, achievedDate: record.achievedDate }] : [];
  });
}

type Block = { kind: 'paragraph'; text: string } | { kind: 'table'; headers: string[]; rows: string[][]; weights: number[] };

/** Trecho do PDF: marcos registrados e, das faixas já concluídas, os que ainda não têm registro. */
export function developmentReportBlocks(baby: Baby, records: MilestoneRecord[], on: LocalDate): Block[] {
  const done = achievedInOrder(records);
  if (done.length === 0) return [];
  const age = developmentAgeMonths(baby, on);
  const keys = achievedKeys(records);
  const blocks: Block[] = [
    {
      kind: 'table',
      headers: ['Faixa de idade', 'Marco', 'Quando aconteceu'],
      rows: done.map((m) => [m.band.title, m.text, Formats.date(m.achievedDate)]),
      weights: [2, 3.5, 1.5],
    },
  ];
  const lacking = MILESTONE_BANDS.filter((b) => b.to <= age.months)
    .map((b) => ({ band: b, missing: bandProgress(b, keys, age.months).missing }))
    .filter((x) => x.missing.length > 0);
  if (lacking.length > 0) {
    blocks.push({
      kind: 'paragraph',
      text: `Sem registro no app, em faixas de idade já concluídas: ${lacking.map((x) => `${x.band.title.toLowerCase()} (${x.missing.join('; ')})`).join('. ')}. Pode ser que já tenham acontecido e não foram marcados.`,
    });
  }
  blocks.push({
    kind: 'paragraph',
    text: `Marcos marcados pela família. Fonte da lista: ${MILESTONES_SOURCE} A avaliação do desenvolvimento é feita pelo profissional de saúde${age.corrected ? '; como o bebê nasceu com menos de 37 semanas, a idade foi corrigida' : ''}.`,
  });
  return blocks;
}
