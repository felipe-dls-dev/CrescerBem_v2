// Qual fase da caderneta descreve o bebê na semana da gestação em que a gestante está.

import { PREGNANCY_STAGES, type PregnancyStage } from '../content/pregnancyStages';
import { Gestation } from './gestation';
import type { LocalDate } from './types';

/** Semanas completas de gestação (0 a 42), ou null se a gestação ainda não começou pela data provável do parto. */
export function completedWeeks(due: LocalDate, today: LocalDate): number | null {
  const days = Gestation.ageDays(due, today);
  if (days < 0) return null;
  return Math.min(42, Math.floor(days / 7));
}

/**
 * A fase da caderneta para a semana: a última cuja primeira semana já passou. Algumas semanas (como a 19) ficam entre duas
 * fases descritas; nelas vale o texto da fase anterior, que o cartão mostra com o nome da própria fase.
 */
export function stageForWeek(week: number): PregnancyStage {
  let found = PREGNANCY_STAGES[0];
  for (const stage of PREGNANCY_STAGES) if (week >= stage.fromWeek) found = stage;
  return found;
}
