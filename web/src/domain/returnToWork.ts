// Volta ao trabalho: a data que a mãe combinou, a contagem de dias e a conta do estoque de leite até lá. O app só faz
// conta com o que ela digitou (a data e a meta de ml): ele NÃO sabe quanto leite o bebê precisa e não sugere meta.

import { daysBetween } from './dates';
import { plural } from './formats';
import type { LocalDate } from './types';

export const GOAL_RANGE = { min: 50, max: 60_000 } as const;

/** Dias que faltam para a volta (0 = é hoje; negativo = já passou). Null sem data. */
export const daysUntilReturn = (date: LocalDate | null | undefined, today: LocalDate): number | null => (date ? daysBetween(today, date) : null);

/** "Faltam 12 dias para a volta ao trabalho", "A volta ao trabalho é amanhã", "A volta ao trabalho é hoje". */
export function countdownText(days: number | null): string | null {
  if (days === null || days < 0) return null;
  if (days === 0) return 'A volta ao trabalho é hoje.';
  if (days === 1) return 'A volta ao trabalho é amanhã.';
  return `Faltam ${plural(days, 'dia', 'dias')} para a volta ao trabalho.`;
}

/** A contagem aparece em Hoje nos 60 dias antes da volta. */
export const COUNTDOWN_WINDOW_DAYS = 60;
export const showCountdown = (days: number | null): boolean => days !== null && days >= 0 && days <= COUNTDOWN_WINDOW_DAYS;

export const goalError = (ml: number | null): string | null => (ml === null || !Number.isInteger(ml) || ml < GOAL_RANGE.min || ml > GOAL_RANGE.max ? `Informe a meta em ml, de ${GOAL_RANGE.min} a ${GOAL_RANGE.max}.` : null);

export interface GoalSummary {
  goalMl: number;
  stockMl: number;
  /** Quanto falta para a meta (0 se já chegou). */
  missingMl: number;
  /** Dias até a volta (null sem data ou depois da volta). */
  days: number | null;
  /** Quantos ml por dia, em média, para chegar na meta até a volta (arredondado para cima); null se não há dias ou já chegou. */
  perDayMl: number | null;
  reached: boolean;
}

export function goalSummary(goalMl: number, stockMl: number, days: number | null): GoalSummary {
  const missing = Math.max(0, goalMl - stockMl);
  const usable = days !== null && days > 0 ? days : null;
  return { goalMl, stockMl, missingMl: missing, days: days !== null && days >= 0 ? days : null, perDayMl: missing > 0 && usable ? Math.ceil(missing / usable) : null, reached: missing === 0 };
}

/** "Faltam 450 ml em 12 dias (cerca de 38 ml por dia)", "Meta alcançada: 800 ml no estoque". */
export function goalText(s: GoalSummary): string {
  if (s.reached) return `Meta alcançada: ${s.stockMl} ml no estoque.`;
  if (s.days === null) return `Faltam ${s.missingMl} ml para a meta de ${s.goalMl} ml.`;
  if (s.days === 0) return `Faltam ${s.missingMl} ml para a meta de ${s.goalMl} ml, e a volta é hoje.`;
  return `Faltam ${s.missingMl} ml em ${plural(s.days, 'dia', 'dias')}${s.perDayMl ? ` (cerca de ${s.perDayMl} ml por dia)` : ''}.`;
}
