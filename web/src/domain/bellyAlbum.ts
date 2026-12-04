// Álbum da barriga: uma foto por semana de gestação. As fotos usam a tabela de fotos que já existe, com o dono "BELLY": o `ownerId`
// junta a gestação e a semana (gestação * 100 + semana), assim duas gestações não se misturam e cada semana tem as suas fotos.

import { Gestation } from './gestation';
import type { LocalDate } from './types';

/** O álbum vai da 4ª à 42ª semana (a datação por ultrassom do app também aceita de 4 a 42). */
export const BELLY_MIN_WEEK = 4;
export const BELLY_MAX_WEEK = 42;
export const BELLY_WEEKS: number[] = Array.from({ length: BELLY_MAX_WEEK - BELLY_MIN_WEEK + 1 }, (_, i) => BELLY_MIN_WEEK + i);

export const isBellyWeek = (week: number): boolean => Number.isInteger(week) && week >= BELLY_MIN_WEEK && week <= BELLY_MAX_WEEK;

export const bellyOwnerId = (pregnancyId: number, week: number): number => pregnancyId * 100 + week;
export const bellyWeekOf = (ownerId: number): number => ownerId % 100;
export const bellyPregnancyOf = (ownerId: number): number => Math.floor(ownerId / 100);

/** A semana (completa) de gestação em [on], dentro dos limites do álbum; null se a gestação ainda não chegou à 4ª semana. */
export function currentBellyWeek(dueDate: LocalDate, on: LocalDate): number | null {
  const week = Math.floor(Gestation.ageDays(dueDate, on) / 7);
  if (week < BELLY_MIN_WEEK) return null;
  return Math.min(week, BELLY_MAX_WEEK);
}

export const weekLabel = (week: number): string => `${week}ª semana`;

/** Quantas semanas já têm foto, para o texto do topo. */
export function albumCount(weeksWithPhoto: Iterable<number>): number {
  return new Set([...weeksWithPhoto].filter(isBellyWeek)).size;
}

export const albumCountText = (count: number): string => (count === 0 ? 'Nenhuma foto ainda.' : count === 1 ? '1 semana com foto.' : `${count} semanas com foto.`);

/** Duas semanas escolhidas para comparar, da mais cedo para a mais tarde; null se faltar uma ou forem iguais. */
export function comparePair(a: number | null, b: number | null): [number, number] | null {
  if (a === null || b === null || a === b || !isBellyWeek(a) || !isBellyWeek(b)) return null;
  return a < b ? [a, b] : [b, a];
}
