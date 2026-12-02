// Curvas de crescimento da OMS: faixas de referência e posição de uma medida.
//
// Método LMS da OMS: dado o mês, os parâmetros L, M e S descrevem a distribuição.
//   valor para um escore z:  M * (1 + L*S*z)^(1/L)
//   escore z de uma medida:  ((x / M)^L - 1) / (L*S)
// As faixas mostradas são os percentis 3, 15, 50, 85 e 97. Referência educativa: nunca é diagnóstico.

import { daysBetween } from './dates';
import { WHO_LMS, type LmsRow } from './whoStandards';
import type { Baby, BodyMeasurementType, GrowthMeasurement, LocalDate, Sex } from './types';

export const DAYS_PER_MONTH = 30.4375;
export const MAX_CURVE_MONTHS = 24;
/** Prematuros usam a idade corrigida na curva até esta idade (meses corrigidos). */
export const PRETERM_BELOW_WEEKS = 37;
const FULL_TERM_WEEKS = 40;

/** z dos percentis desenhados (distribuição normal padrão). */
export const Z = { p3: -1.8808, p15: -1.0364, p50: 0, p85: 1.0364, p97: 1.8808 } as const;

export type CurveBand = { x: number; p3: number; p15: number; p50: number; p85: number; p97: number };

const SERIES: Record<BodyMeasurementType, 'wfa' | 'lhfa' | 'hcfa'> = { WEIGHT: 'wfa', HEIGHT: 'lhfa', HEAD_CIRCUMFERENCE: 'hcfa' };

export const curveRows = (type: BodyMeasurementType, sex: Sex): readonly LmsRow[] =>
  WHO_LMS[`${SERIES[type]}_${sex === 'FEMALE' ? 'girls' : 'boys'}` as keyof typeof WHO_LMS];

/** Parâmetros no mês (fracionário), por interpolação linear entre os meses vizinhos. */
export function lmsAt(rows: readonly LmsRow[], month: number): { L: number; M: number; S: number } {
  const m = Math.min(Math.max(month, 0), rows.length - 1);
  const i = Math.min(Math.floor(m), rows.length - 2);
  const t = m - i;
  const a = rows[i];
  const b = rows[i + 1];
  return { L: a[1] + (b[1] - a[1]) * t, M: a[2] + (b[2] - a[2]) * t, S: a[3] + (b[3] - a[3]) * t };
}

export function valueAtZ({ L, M, S }: { L: number; M: number; S: number }, z: number): number {
  return L === 0 ? M * Math.exp(S * z) : M * Math.pow(1 + L * S * z, 1 / L);
}

export function zScore({ L, M, S }: { L: number; M: number; S: number }, value: number): number {
  return L === 0 ? Math.log(value / M) / S : (Math.pow(value / M, L) - 1) / (L * S);
}

/** Distribuição normal acumulada (Abramowitz e Stegun 7.1.26, erro menor que 1,5e-7). */
export function normalCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-x * x);
  return z >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
}

/** Percentil (0 a 100) de uma medida no mês indicado. */
export function percentileOf(type: BodyMeasurementType, sex: Sex, month: number, value: number): number {
  return normalCdf(zScore(lmsAt(curveRows(type, sex), month), value)) * 100;
}

/** Faixas de referência do mês 0 ao 24, de mês em mês. */
export function bandsFor(type: BodyMeasurementType, sex: Sex): CurveBand[] {
  const rows = curveRows(type, sex);
  return rows.map((r) => {
    const p = { L: r[1], M: r[2], S: r[3] };
    return { x: r[0], p3: valueAtZ(p, Z.p3), p15: valueAtZ(p, Z.p15), p50: valueAtZ(p, Z.p50), p85: valueAtZ(p, Z.p85), p97: valueAtZ(p, Z.p97) };
  });
}

/** Idade em meses na data da medida; para prematuros (menos de 37 semanas), a idade corrigida. */
export function curveAgeMonths(baby: Pick<Baby, 'birthDate' | 'gestationalWeeksAtBirth'>, on: LocalDate): { months: number; corrected: boolean } {
  const days = Math.max(0, daysBetween(baby.birthDate, on));
  const weeks = baby.gestationalWeeksAtBirth;
  if (weeks != null && weeks < PRETERM_BELOW_WEEKS) {
    return { months: Math.max(0, days - (FULL_TERM_WEEKS - weeks) * 7) / DAYS_PER_MONTH, corrected: true };
  }
  return { months: days / DAYS_PER_MONTH, corrected: false };
}

export interface GrowthPoint {
  x: number;
  y: number;
  date: LocalDate;
  /** Percentil (0 a 100) na referência da OMS; null se fora dos 24 meses. */
  percentile: number | null;
}

export type PositionBand = 'BELOW' | 'LOW' | 'MIDDLE' | 'HIGH' | 'ABOVE';

/** Em que parte da faixa de referência a medida cai. Só descreve; nunca é diagnóstico. */
export function positionBand(percentile: number): PositionBand {
  if (percentile < 3) return 'BELOW';
  if (percentile < 15) return 'LOW';
  if (percentile <= 85) return 'MIDDLE';
  if (percentile <= 97) return 'HIGH';
  return 'ABOVE';
}

/** Texto neutro sobre a posição da medida na referência. Orienta conversar com o pediatra; não diagnostica. */
export const POSITION_TEXT: Record<PositionBand, string> = {
  BELOW: 'Fica abaixo da faixa mais comum (menor que o percentil 3). Vale conversar com o pediatra.',
  LOW: 'Fica na parte de baixo da faixa de referência.',
  MIDDLE: 'Fica na parte central da faixa de referência.',
  HIGH: 'Fica na parte de cima da faixa de referência.',
  ABOVE: 'Fica acima da faixa mais comum (maior que o percentil 97). Vale conversar com o pediatra.',
};

/** Eixo da idade (meses): vai até 2 meses depois da última medida (mínimo 6, máximo 24). */
export function ageAxis(maxMonths: number): { max: number; ticks: number[] } {
  const max = Math.min(MAX_CURVE_MONTHS, Math.max(6, Math.ceil(maxMonths) + 2));
  const step = max <= 6 ? 1 : max <= 12 ? 2 : 4;
  return { max, ticks: Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step) };
}

export interface GrowthChart {
  bands: CurveBand[];
  points: GrowthPoint[];
  corrected: boolean;
}

/** Pontos do bebê sobre a curva. Medidas após os 24 meses ficam de fora (a tabela acaba aí). */
export function growthChart(baby: Baby, sex: Sex, type: BodyMeasurementType, measurements: GrowthMeasurement[]): GrowthChart {
  const rows = curveRows(type, sex);
  let corrected = false;
  const points: GrowthPoint[] = [];
  for (const m of measurements.filter((g) => g.type === type).sort((a, b) => (a.date < b.date ? -1 : 1))) {
    const age = curveAgeMonths(baby, m.date);
    if (age.months > MAX_CURVE_MONTHS) continue;
    corrected ||= age.corrected;
    points.push({ x: age.months, y: m.value, date: m.date, percentile: normalCdf(zScore(lmsAt(rows, age.months), m.value)) * 100 });
  }
  return { bands: bandsFor(type, sex), points, corrected };
}
