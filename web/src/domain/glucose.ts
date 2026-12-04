// Glicemia em casa (recurso opcional, só para a gestante que a equipe pediu para acompanhar): valores em mg/dL com o
// momento, e as metas que a EQUIPE passou, digitadas pela mãe. O app não traz meta padrão, não diagnostica e só compara o
// valor com a meta que ela anotou ("acima da meta que você anotou").

import { dateOf } from './dates';
import { GLUCOSE_MOMENTS, type GlucoseMoment, type GlucoseReading, type GlucoseTarget, type LocalDate } from './types';

export const glucoseMomentLabel: Record<GlucoseMoment, string> = {
  FASTING: 'Em jejum',
  BEFORE_MEAL: 'Antes da refeição',
  AFTER_1H: '1 hora depois da refeição',
  AFTER_2H: '2 horas depois da refeição',
  OTHER: 'Outro momento',
};

/** Valores possíveis para digitar (fora disso é erro de digitação, não uma medida). */
export const GLUCOSE_RANGE = { min: 20, max: 600 } as const;
export const TARGET_RANGE = { min: 40, max: 300 } as const;
export const GLUCOSE_NOTE_MAX = 200;

/** Lê o valor digitado ("95", "95 mg/dL"); devolve o número inteiro ou o motivo de não servir. */
export function parseGlucose(text: string): { value: number } | { error: string } {
  const digits = text.trim().replace(/\s*mg\/dl$/i, '');
  if (digits === '') return { error: 'Digite o valor da glicemia em mg/dL.' };
  if (!/^\d{1,3}$/.test(digits)) return { error: 'Use só números inteiros, em mg/dL (por exemplo, 95).' };
  const value = Number(digits);
  if (value < GLUCOSE_RANGE.min || value > GLUCOSE_RANGE.max) return { error: `Confira o valor: a glicemia em mg/dL costuma ser entre ${GLUCOSE_RANGE.min} e ${GLUCOSE_RANGE.max}.` };
  return { value };
}

/** Meta digitada pela mãe (valor máximo em mg/dL); texto vazio = sem meta para o momento. */
export function parseTarget(text: string): { value: number | null } | { error: string } {
  const digits = text.trim();
  if (digits === '') return { value: null };
  if (!/^\d{2,3}$/.test(digits)) return { error: 'Use só números inteiros, em mg/dL (por exemplo, 95).' };
  const value = Number(digits);
  if (value < TARGET_RANGE.min || value > TARGET_RANGE.max) return { error: `Confira a meta: use um valor entre ${TARGET_RANGE.min} e ${TARGET_RANGE.max} mg/dL.` };
  return { value };
}

/** A meta máxima anotada para o momento, ou null. */
export const targetFor = (targets: GlucoseTarget[] | null | undefined, moment: GlucoseMoment): number | null => targets?.find((t) => t.moment === moment)?.maxMgdl ?? null;

/** O valor passou da meta máxima que ela anotou para aquele momento? Sem meta, não se compara. */
export function isAboveTarget(reading: Pick<GlucoseReading, 'mgdl' | 'moment'>, targets: GlucoseTarget[] | null | undefined): boolean {
  const max = targetFor(targets, reading.moment);
  return max !== null && reading.mgdl > max;
}

/** Metas válidas de uma lista que veio do armazenamento (um por momento). */
export function cleanTargets(raw: unknown): GlucoseTarget[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: GlucoseTarget[] = [];
  for (const t of raw) {
    const item = t as Partial<GlucoseTarget> | null;
    if (!item || typeof item !== 'object') continue;
    const moment = item.moment;
    const max = item.maxMgdl;
    if (!GLUCOSE_MOMENTS.includes(moment as GlucoseMoment) || seen.has(moment as string)) continue;
    if (typeof max !== 'number' || !Number.isInteger(max) || max < TARGET_RANGE.min || max > TARGET_RANGE.max) continue;
    seen.add(moment as string);
    out.push({ moment: moment as GlucoseMoment, maxMgdl: max });
  }
  return out;
}

export interface MomentSummary {
  moment: GlucoseMoment;
  count: number;
  min: number;
  max: number;
  average: number;
  /** Quantas passaram da meta anotada (null se não há meta para o momento). */
  above: number | null;
}

/** Resumo por momento das medidas de [start] a [end] (inclusive); só os momentos com medida. */
export function summaryByMoment(readings: GlucoseReading[], targets: GlucoseTarget[] | null | undefined, start: LocalDate, end: LocalDate): MomentSummary[] {
  const result: MomentSummary[] = [];
  for (const moment of GLUCOSE_MOMENTS) {
    const of = readings.filter((r) => r.moment === moment && dateOf(r.dateTime) >= start && dateOf(r.dateTime) <= end);
    if (of.length === 0) continue;
    const values = of.map((r) => r.mgdl);
    const hasTarget = targetFor(targets, moment) !== null;
    result.push({
      moment,
      count: of.length,
      min: Math.min(...values),
      max: Math.max(...values),
      average: Math.round(values.reduce((a, b) => a + b, 0) / values.length),
      above: hasTarget ? of.filter((r) => isAboveTarget(r, targets)).length : null,
    });
  }
  return result;
}

/** As medidas de um dia, da mais antiga para a mais nova. */
export const readingsOfDay = (readings: GlucoseReading[], day: LocalDate): GlucoseReading[] =>
  readings.filter((r) => dateOf(r.dateTime) === day).sort((a, b) => (a.dateTime < b.dateTime ? -1 : a.dateTime > b.dateTime ? 1 : (a.id ?? 0) - (b.id ?? 0)));

export const describeReading = (r: Pick<GlucoseReading, 'mgdl' | 'moment'>): string => `${r.mgdl} mg/dL · ${glucoseMomentLabel[r.moment].toLowerCase()}`;
