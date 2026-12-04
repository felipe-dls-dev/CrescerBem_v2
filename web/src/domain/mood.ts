// Humor e bem-estar da mãe: um registro diário curto (como está o humor, como está a energia e se precisou de ajuda), só para
// ela. O app NÃO diagnostica, não pontua e não tem questionário de depressão: só junta o que ela anota e, se ela disser que
// precisou de ajuda, mostra onde buscar (UBS, CVV 188, SAMU 192), como a Caderneta Brasileira da Gestante orienta.
// REVISÃO DE SAÚDE: pendente (texto de apoio quando a mãe diz que precisou de ajuda: UBS, CVV 188 e SAMU 192).

import { minusDays } from './dates';
import type { LocalDate, MoodEntry } from './types';

export const MOOD_NOTE_MAX = 300;

/** Cinco opções com texto (não só rostos), da melhor para a pior. */
export const MOOD_LABEL: Record<number, string> = { 5: 'Muito bem', 4: 'Bem', 3: 'Mais ou menos', 2: 'Mal', 1: 'Muito mal' };
export const MOODS = [5, 4, 3, 2, 1] as const;

export const ENERGY_LABEL: Record<number, string> = { 3: 'Com energia', 2: 'Cansada', 1: 'Muito cansada' };
export const ENERGIES = [3, 2, 1] as const;

export const isMood = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 5;
export const isEnergy = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 3;

export const cleanMoodNote = (text: string | null | undefined): string | null => {
  const value = (text ?? '').replace(/\s+/g, ' ').trim().slice(0, MOOD_NOTE_MAX).trim();
  return value === '' ? null : value;
};

/** O registro de um dia, ou undefined. */
export const entryOf = (entries: MoodEntry[], day: LocalDate): MoodEntry | undefined => entries.find((e) => e.date === day);

export interface MoodDay {
  date: LocalDate;
  entry: MoodEntry | null;
}

/** Os [days] dias que terminam em [end], do mais antigo ao mais novo, cada um com o registro (ou null). */
export function lastDays(entries: MoodEntry[], end: LocalDate, days: number): MoodDay[] {
  const result: MoodDay[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = minusDays(end, i);
    result.push({ date, entry: entryOf(entries, date) ?? null });
  }
  return result;
}

/** Quantos dias da semana ela disse que precisou de ajuda. */
export const daysNeedingHelp = (days: MoodDay[]): number => days.filter((d) => d.entry?.needsHelp).length;

/** Texto de um dia para a lista ("Mal · Cansada · precisei de ajuda"). */
export function describeMood(e: MoodEntry): string {
  return [MOOD_LABEL[e.mood], e.energy ? ENERGY_LABEL[e.energy] : null, e.needsHelp ? 'precisei de ajuda' : null].filter(Boolean).join(' · ');
}
