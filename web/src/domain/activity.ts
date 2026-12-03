// Atividades cronometradas que viram registro: barriga para baixo (bebê) e exercício do assoalho pélvico (mãe).
// Só descrevem e somam o que foi registrado. Não há meta de tempo nem número de séries "certo".
//
// Fonte dos textos da barriga para baixo: Caderneta de Saúde da Criança, Ministério da Saúde, 12ª edição (2018):
//  - "O bebê nunca deve dormir de barriga para baixo (de bruços). Recomenda-se que ele durma de barriga para cima."
//  - "Para fortalecer os músculos do pescoço do bebê, deite-o com a barriga para baixo e chame sua atenção com
//    brinquedos ou chamando por ele, estimulando-o a levantar a cabeça. Isto o ajudará a sustentá-la."
// A Caderneta não traz duração recomendada, então o app não sugere nenhuma. Aguardam revisão do profissional de saúde.

import { dateOf, minutesBetween, plusDays, timeOf } from './dates';
import { Formats } from './formats';
import type { TimelineItem } from './timeline';
import { MINUTE, formatSpan } from './trackers';
import type { Activity, ActivityKind, LocalDate, LocalDateTime } from './types';

export const activityLabel: Record<ActivityKind, string> = {
  TUMMY_TIME: 'Barriga para baixo',
  PELVIC_FLOOR: 'Exercício do assoalho pélvico',
};

export const TUMMY_TIME_TIP =
  'Para fortalecer os músculos do pescoço, deite o bebê de barriga para baixo e chame a atenção dele com brinquedos ou chamando por ele, estimulando-o a levantar a cabeça (Caderneta de Saúde da Criança).';

export const TUMMY_SLEEP_WARNING =
  'Para dormir, o bebê nunca deve ficar de barriga para baixo (de bruços): a recomendação é de barriga para cima (Caderneta de Saúde da Criança).';

export const activityMinutes = (a: Pick<Activity, 'start' | 'end'>): number => Math.max(0, minutesBetween(a.start, a.end));

/** "3 min", "1 h 05 min". Uma sessão de menos de 1 minuto aparece como "menos de 1 min". */
export function formatActivityDuration(minutes: number): string {
  return minutes < 1 ? 'menos de 1 min' : formatSpan(minutes * MINUTE);
}

export function describeActivity(a: Activity): string {
  return `${formatActivityDuration(activityMinutes(a))} · das ${Formats.time(timeOf(a.start))} às ${Formats.time(timeOf(a.end))}`;
}

export function activityToTimelineItem(a: Activity): TimelineItem {
  return {
    type: 'ACTIVITY',
    id: a.id!,
    date: dateOf(a.start),
    time: timeOf(a.start),
    title: activityLabel[a.kind],
    detail: describeActivity(a),
  };
}

/** Erros do formulário. Lista vazia = pode salvar. */
export function activityErrors(start: LocalDateTime | null, end: LocalDateTime | null): string[] {
  if (!start) return ['Informe quando começou.'];
  if (!end) return ['Informe quando terminou.'];
  if (end <= start) return ['O fim precisa ser depois do começo.'];
  if (minutesBetween(start, end) > 6 * 60) return ['Confira as horas: essa atividade tem mais de 6 horas.'];
  return [];
}

export interface ActivityDay {
  date: LocalDate;
  minutes: number;
  count: number;
}

/** Total do dia (cada sessão conta no dia em que começou). */
export function activityTotalOn(activities: Activity[], day: LocalDate): ActivityDay {
  const of = activities.filter((a) => dateOf(a.start) === day);
  return { date: day, minutes: of.reduce((sum, a) => sum + activityMinutes(a), 0), count: of.length };
}

/** [days] dias terminando em [end], do mais antigo ao mais novo. */
export function activityByDay(activities: Activity[], end: LocalDate, days: number): ActivityDay[] {
  const result: ActivityDay[] = [];
  for (let i = days - 1; i >= 0; i--) result.push(activityTotalOn(activities, plusDays(end, -i)));
  return result;
}
