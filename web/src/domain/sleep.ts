// Sono do bebê (e da mãe): duração, "soneca" ou "noite", resumo por dia e o texto do registro.
// Só descreve o que foi registrado. Não há meta de horas nem comparação com "o normal".

import { dateOf, minutesBetween, plusDays, timeOf } from './dates';
import { Formats } from './formats';
import type { TimelineItem } from './timeline';
import { MINUTE, formatSpan } from './trackers';
import type { LocalDate, LocalDateTime, Sleep } from './types';

/** Minutos dormidos. */
export const sleepMinutes = (s: Sleep): number => Math.max(0, minutesBetween(s.start, s.end));

/** Começou entre 19h e 5h59: conta como sono da noite; o resto, como soneca. Só um rótulo, sem regra clínica. */
export function isNightSleep(start: LocalDateTime): boolean {
  const hour = Number(timeOf(start).slice(0, 2));
  return hour >= 19 || hour < 6;
}

export const sleepKind = (s: Sleep): 'noite' | 'soneca' => (isNightSleep(s.start) ? 'noite' : 'soneca');

/** "1 h 30 min", "45 min". */
export const formatSleepDuration = (minutes: number): string => formatSpan(minutes * MINUTE);

/** "1 h 30 min · das 14:00 às 15:30 · soneca" (com a data do fim se o sono passou da meia-noite). */
export function describeSleep(s: Sleep): string {
  const endText = dateOf(s.end) === dateOf(s.start) ? Formats.time(timeOf(s.end)) : `${Formats.time(timeOf(s.end))} de ${Formats.shortDate(dateOf(s.end))}`;
  return `${formatSleepDuration(sleepMinutes(s))} · das ${Formats.time(timeOf(s.start))} às ${endText} · ${sleepKind(s)}`;
}

export function sleepToTimelineItem(s: Sleep): TimelineItem {
  return {
    type: 'SLEEP',
    id: s.id!,
    date: dateOf(s.start),
    time: timeOf(s.start),
    title: 'Sono',
    detail: describeSleep(s),
  };
}

/** Erros do formulário, em linguagem simples. Lista vazia = pode salvar. */
export function sleepErrors(start: LocalDateTime | null, end: LocalDateTime | null): string[] {
  if (!start) return ['Informe quando dormiu.'];
  if (!end) return ['Informe quando acordou.'];
  if (end <= start) return ['O fim do sono precisa ser depois do começo.'];
  if (minutesBetween(start, end) > 24 * 60) return ['Confira as datas: esse sono tem mais de 24 horas.'];
  return [];
}

export interface SleepDay {
  date: LocalDate;
  minutes: number;
  count: number;
}

/**
 * Sono dos [days] dias que terminam em [end] (do mais antigo ao mais novo). Cada sono conta no dia em que
 * começou: a noite que começa às 21h de segunda entra em segunda.
 */
export function sleepByDay(sleeps: Sleep[], end: LocalDate, days: number): SleepDay[] {
  const result: SleepDay[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = plusDays(end, -i);
    const of = sleeps.filter((s) => dateOf(s.start) === date);
    result.push({ date, minutes: of.reduce((sum, s) => sum + sleepMinutes(s), 0), count: of.length });
  }
  return result;
}

/** Média de minutos por dia, só entre os dias com algum registro (dia sem registro não é "dia sem sono"). Null se nenhum. */
export function averageSleepMinutes(days: SleepDay[]): number | null {
  const withData = days.filter((d) => d.count > 0);
  if (withData.length === 0) return null;
  return Math.round(withData.reduce((sum, d) => sum + d.minutes, 0) / withData.length);
}
