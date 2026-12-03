// Rotina diária: hábitos que a mãe escolhe (banho, passeio, leitura...) e marca dia a dia.
// Texto livre e sem conteúdo clínico: um remédio ou vitamina diária continua nos medicamentos, com horário e histórico.

import { plusDays } from './dates';
import type { LocalDate, RoutineCheck, RoutineItem } from './types';

export const ROUTINE_TEXT_MAX = 60;
export const ROUTINE_ITEMS_MAX = 20;

/** Ideias para começar, só texto. Nenhuma é recomendação de saúde. */
export const ROUTINE_SUGGESTIONS = {
  baby: ['Banho', 'Passeio ao ar livre', 'Contar uma história', 'Cantar uma música'],
  mother: ['Caminhada', 'Descansar um pouco', 'Tempo para mim', 'Leitura'],
} as const;

/** Texto limpo (sem espaços sobrando, no máximo 60 letras) ou null se ficou vazio. */
export function cleanRoutineText(text: string): string | null {
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, ROUTINE_TEXT_MAX).trim();
  return clean === '' ? null : clean;
}

const same = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }) === 0;

/** Já existe um item com este texto (sem diferença de maiúsculas ou acentos)? */
export const hasRoutineItem = (items: RoutineItem[], text: string, ignoreId?: number): boolean =>
  items.some((i) => i.id !== ignoreId && same(i.text, text));

/** Itens na ordem da lista. */
export const sortedItems = (items: RoutineItem[]): RoutineItem[] => [...items].sort((a, b) => a.order - b.order || (a.id ?? 0) - (b.id ?? 0));

const doneSet = (checks: RoutineCheck[], day: LocalDate): Set<number> => new Set(checks.filter((c) => c.date === day).map((c) => c.itemId));

export interface RoutineProgress {
  total: number;
  done: number;
}

/** Quantos dos itens ativos já foram feitos neste dia. Item escondido não conta. */
export function routineProgress(items: RoutineItem[], checks: RoutineCheck[], day: LocalDate): RoutineProgress {
  const done = doneSet(checks, day);
  const active = items.filter((i) => i.active);
  return { total: active.length, done: active.filter((i) => done.has(i.id!)).length };
}

export interface RoutineWeekRow {
  item: RoutineItem;
  /** Do dia mais antigo ao mais novo. */
  days: { date: LocalDate; done: boolean }[];
}

/** Os [days] dias que terminam em [end], um item por linha (inclui os escondidos, que guardam o histórico). */
export function routineWeek(items: RoutineItem[], checks: RoutineCheck[], end: LocalDate, days: number): RoutineWeekRow[] {
  const dates: LocalDate[] = [];
  for (let i = days - 1; i >= 0; i--) dates.push(plusDays(end, -i));
  return sortedItems(items).map((item) => ({
    item,
    days: dates.map((date) => ({ date, done: checks.some((c) => c.itemId === item.id && c.date === date) })),
  }));
}
