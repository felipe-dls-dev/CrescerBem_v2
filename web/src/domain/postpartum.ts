// Pós-parto: o dia do pós-parto, as consultas sugeridas depois do parto e o que mostrar. O texto vem da caderneta
// (content/postpartum.ts). O app não diagnostica: só mostra o que a caderneta diz e manda procurar o serviço de saúde.

import { POSTPARTUM_VISITS_NOTE } from '../content/postpartum';
import { daysBetween, plusDays } from './dates';
import type { Appointment, LocalDate, Pregnancy } from './types';

export { POSTPARTUM_VISITS_NOTE };

/** Até quantos dias depois do parto o app trata como "pós-parto recente" (a caderneta fala em cerca de 42 dias de sangramento). */
export const POSTPARTUM_WINDOW_DAYS = 60;

/** Dia do pós-parto: 1 no dia do parto, 2 no dia seguinte... Null se ainda não nasceu ou a data é futura. */
export function postpartumDay(birthDate: LocalDate | null | undefined, today: LocalDate): number | null {
  if (!birthDate) return null;
  const days = daysBetween(birthDate, today);
  return days < 0 ? null : days + 1;
}

/** A data do parto de uma gestação que já terminou em nascimento, ou null. */
export const birthDateOf = (p: Pick<Pregnancy, 'status' | 'endedAt'> | null | undefined): LocalDate | null => (p && p.status === 'BORN' && p.endedAt ? p.endedAt : null);

/** Está no pós-parto recente (até 60 dias depois do parto)? */
export function isRecentPostpartum(birthDate: LocalDate | null | undefined, today: LocalDate): boolean {
  const day = postpartumDay(birthDate, today);
  return day !== null && day <= POSTPARTUM_WINDOW_DAYS;
}

export const POSTPARTUM_VISIT_TIME = '09:00';

export type PostpartumVisit = Pick<Appointment, 'title' | 'dateTime' | 'status' | 'reason'>;

/**
 * As duas consultas de pós-parto que a caderneta recomenda: uma na primeira semana depois da saída da maternidade (a data
 * sugerida é 7 dias depois do parto) e outra em torno de 30 dias depois do parto. São sugestões para ajustar.
 */
export function postpartumVisits(birthDate: LocalDate): PostpartumVisit[] {
  const reason = 'Boa hora para tirar dúvidas sobre o corpo, as emoções, a amamentação e o planejamento reprodutivo.';
  return [
    { title: 'Consulta do pós-parto (primeira semana)', dateTime: `${plusDays(birthDate, 7)}T${POSTPARTUM_VISIT_TIME}`, status: 'SCHEDULED', reason },
    { title: 'Consulta do pós-parto (cerca de 30 dias)', dateTime: `${plusDays(birthDate, 30)}T${POSTPARTUM_VISIT_TIME}`, status: 'SCHEDULED', reason },
  ];
}
