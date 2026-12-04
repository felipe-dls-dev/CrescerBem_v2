// Ganho de peso na gestação: IMC de antes da gestação, a classe e o ganho total até 40 semanas que a Caderneta Brasileira
// da Gestante indica para ela, e quanto já ganhou. Só descreve: não diz se o ganho está "adequado" ("a equipe avalia").
//
// Fonte (Caderneta Brasileira da Gestante, Ministério da Saúde, 2026): seção 4.5.2 (como a equipe avalia o ganho de peso:
// IMC antes da gravidez, classes de IMC, ganho = peso medido − peso antes) e Parte VIII, "Ganho de peso gestacional" (os
// gráficos semana a semana, de Kac et al., 2021, trazem o ganho recomendado até 40 semanas para cada classe e a taxa
// semanal mínima de quem já passou do máximo). Os gráficos semana a semana são imagens: o app não os reproduz.
// Aguarda revisão do profissional de saúde.

import { FULL_TERM_DAYS } from './gestation';
import { daysBetween, minusDays } from './dates';
import type { GrowthMeasurement, LocalDate } from './types';

export const WEIGHT_GAIN_SOURCE = 'Caderneta Brasileira da Gestante (Ministério da Saúde, 2026), seção 4.5 e Parte VIII "Ganho de peso gestacional"';

export type BmiClass = 'UNDERWEIGHT' | 'NORMAL' | 'OVERWEIGHT' | 'OBESE';

export const bmiClassLabel: Record<BmiClass, string> = {
  UNDERWEIGHT: 'Baixo peso',
  NORMAL: 'Peso adequado (eutrofia)',
  OVERWEIGHT: 'Sobrepeso',
  OBESE: 'Obesidade',
};

/** Ganho total recomendado até 40 semanas, em kg, para cada classe de IMC antes da gestação (títulos dos gráficos da caderneta). */
export const GAIN_RANGE_KG: Record<BmiClass, { min: number; max: number }> = {
  UNDERWEIGHT: { min: 9.7, max: 12.2 },
  NORMAL: { min: 8, max: 12 },
  OVERWEIGHT: { min: 7, max: 9 },
  OBESE: { min: 5, max: 7.2 },
};

/** Taxa de ganho semanal mínima, em gramas, para quem já atingiu o ganho máximo (quadro da caderneta). */
export const MIN_WEEKLY_GAIN_G: Record<BmiClass, number> = { UNDERWEIGHT: 242, NORMAL: 200, OVERWEIGHT: 175, OBESE: 125 };

export const WEIGHT_PRE_RANGE = { min: 30, max: 250 } as const;
export const HEIGHT_RANGE = { min: 120, max: 220 } as const;

/** IMC com uma casa decimal, ou null se faltar peso ou altura (altura em cm). */
export function bmi(weightKg: number | null | undefined, heightCm: number | null | undefined): number | null {
  if (!weightKg || !heightCm || weightKg <= 0 || heightCm <= 0) return null;
  const meters = heightCm / 100;
  return Math.round((weightKg / (meters * meters)) * 10) / 10;
}

/** Classe do IMC: menor que 18,5; de 18,5 a menos de 25; de 25 a menos de 30; 30 ou mais. */
export function classifyBmi(value: number): BmiClass {
  if (value < 18.5) return 'UNDERWEIGHT';
  if (value < 25) return 'NORMAL';
  if (value < 30) return 'OVERWEIGHT';
  return 'OBESE';
}

/** Semana de gestação como a caderneta arredonda para os gráficos: 1 a 3 dias = semanas completas; 4 a 6 dias = a semana seguinte. */
export function chartWeek(due: LocalDate, on: LocalDate): number {
  const days = Math.max(0, FULL_TERM_DAYS - daysBetween(on, due));
  return Math.floor(days / 7) + (days % 7 >= 4 ? 1 : 0);
}

export interface WeightGainSummary {
  preWeightKg: number;
  heightCm: number;
  bmi: number;
  klass: BmiClass;
  /** Ganho total recomendado até 40 semanas (null para gêmeos: a caderneta diz que o instrumento não foi testado). */
  range: { min: number; max: number } | null;
  minWeeklyGainG: number;
  /** Último peso da mãe registrado depois do início da gestação (null se não houver). */
  last: { date: LocalDate; kg: number; gainKg: number; week: number } | null;
}

/**
 * Resume o ganho de peso. [weights] são as medidas de peso da mãe (qualquer data); só entram as de depois do primeiro dia
 * da gestação e até hoje. Retorna null se faltar o peso de antes da gestação ou a altura.
 */
export function weightGainSummary(input: { preWeightKg: number | null | undefined; heightCm: number | null | undefined; weights: GrowthMeasurement[]; due: LocalDate; today: LocalDate; babiesCount: number }): WeightGainSummary | null {
  const value = bmi(input.preWeightKg, input.heightCm);
  if (value === null) return null;
  const klass = classifyBmi(value);
  const startDay = minusDays(input.due, FULL_TERM_DAYS);
  const sorted = input.weights
    .filter((m) => m.type === 'WEIGHT' && m.date >= startDay && m.date <= input.today)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.id ?? 0) - (a.id ?? 0)));
  const latest = sorted[0];
  return {
    preWeightKg: input.preWeightKg as number,
    heightCm: input.heightCm as number,
    bmi: value,
    klass,
    range: input.babiesCount > 1 ? null : GAIN_RANGE_KG[klass],
    minWeeklyGainG: MIN_WEEKLY_GAIN_G[klass],
    last: latest ? { date: latest.date, kg: latest.value, gainKg: Math.round((latest.value - (input.preWeightKg as number)) * 10) / 10, week: chartWeek(input.due, latest.date) } : null,
  };
}
