// Mesversário: o dia em que o bebê completa N meses (de 1 a 12). Hoje sugere a foto do mês no dia e nos dias seguintes, até a mãe
// guardar a foto ou o prazo acabar. Nascido num dia que não existe no mês (31, por exemplo), o mesversário cai no último dia do mês.

import { daysBetween, plusMonths } from './dates';
import type { LocalDate, Moment } from './types';

export const MONTHIVERSARY_MIN = 1;
export const MONTHIVERSARY_MAX = 12;
/** Quantos dias depois do mesversário a sugestão continua em Hoje. */
export const MONTHIVERSARY_GRACE_DAYS = 7;

export interface Monthiversary {
  months: number;
  date: LocalDate;
}

export const monthTitle = (months: number): string => `${months} ${months === 1 ? 'mês' : 'meses'}`;

/** O mesversário de [months] meses: a data em que o bebê completa esses meses. */
export const monthiversaryDate = (birthDate: LocalDate, months: number): LocalDate => plusMonths(birthDate, months);

/**
 * O mesversário que Hoje deve sugerir em [on]: o mais recente que já chegou e que ainda está dentro do prazo, e que ainda não tem
 * foto guardada (os meses de [done]). Nada se o bebê ainda não fez 1 mês ou se já passou do 12º.
 */
export function monthiversaryToCelebrate(birthDate: LocalDate, on: LocalDate, done: ReadonlySet<number> = new Set()): Monthiversary | null {
  let found: Monthiversary | null = null;
  for (let months = MONTHIVERSARY_MIN; months <= MONTHIVERSARY_MAX; months++) {
    const date = monthiversaryDate(birthDate, months);
    const since = daysBetween(date, on);
    if (since >= 0 && since <= MONTHIVERSARY_GRACE_DAYS) found = { months, date };
  }
  return found && !done.has(found.months) ? found : null;
}

/** Os meses que já têm a foto do mês guardada (momentos do tipo MONTHLY). */
export const monthsDone = (moments: Moment[]): Set<number> =>
  new Set(moments.filter((m) => m.kind === 'MONTHLY' && Number.isInteger(m.month)).map((m) => m.month as number));

/** Mês pedido por um endereço (`?mes=3`): só de 1 a 12, senão null. */
export function parseMonth(value: string | null | undefined): number | null {
  if (!value || !/^\d{1,2}$/.test(value)) return null;
  const months = Number(value);
  return months >= MONTHIVERSARY_MIN && months <= MONTHIVERSARY_MAX ? months : null;
}
