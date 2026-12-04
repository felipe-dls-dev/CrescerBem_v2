// Visitas e presentes: quem visitou, quando, o presente e se já agradeceu, com a lista do que falta agradecer. São nomes de
// pessoas de fora: ficam só no aparelho e não vão para o PDF, para os links nem para a busca. O app só guarda o que a mãe anotar.

import type { LocalDate, Visit } from './types';

export const VISIT_LIMITS = { who: 80, gift: 120, notes: 300 } as const;

const clean = (text: string | null | undefined, max: number): string | null => {
  const value = (text ?? '').replace(/\s+/g, ' ').trim().slice(0, max).trim();
  return value === '' ? null : value;
};
export const cleanWho = (text: string | null | undefined): string | null => clean(text, VISIT_LIMITS.who);
export const cleanGift = (text: string | null | undefined): string | null => clean(text, VISIT_LIMITS.gift);
export const cleanVisitNotes = (text: string | null | undefined): string | null => clean(text, VISIT_LIMITS.notes);

export function visitErrors(input: { who: string; date: string }, today: LocalDate): string[] {
  const errors: string[] = [];
  if (!cleanWho(input.who)) errors.push('Informe quem visitou.');
  if (!input.date) errors.push('Informe a data.');
  else if (input.date > today) errors.push('A data não pode estar no futuro.');
  return errors;
}

/** Quem ainda falta agradecer, da visita mais antiga para a mais nova (a mais antiga é a que está esperando há mais tempo). */
export const toThank = (list: Visit[]): Visit[] =>
  list.filter((v) => !v.thanked).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.id ?? 0) - (b.id ?? 0)));

/** As visitas já agradecidas, da mais recente para a mais antiga. */
export const thanked = (list: Visit[]): Visit[] =>
  list.filter((v) => v.thanked).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.id ?? 0) - (a.id ?? 0)));

export const thanksText = (count: number): string => (count === 0 ? 'Todas as visitas já foram agradecidas.' : count === 1 ? 'Falta agradecer 1 visita.' : `Faltam agradecer ${count} visitas.`);
