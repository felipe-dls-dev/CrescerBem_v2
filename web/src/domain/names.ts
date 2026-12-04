// Lista de nomes: a mãe anota os nomes que está pensando, com o significado e a origem que ela mesma digitar (o app não
// traz base de nomes nem diz o que um nome "significa"), marca favoritos e pode mandar a lista por link para o parceiro
// dar notas de 1 a 5. Texto livre dela; o app não sugere nem avalia nome nenhum.

import type { BabyName } from './types';

export const NAME_LIMITS = { name: 40, meaning: 200, origin: 60, note: 200, names: 100 } as const;
export const SCORES = [1, 2, 3, 4, 5] as const;

const clean = (text: string | null | undefined, max: number): string | null => {
  const value = (text ?? '').replace(/\s+/g, ' ').trim().slice(0, max).trim();
  return value === '' ? null : value;
};

export const cleanNameText = (text: string | null | undefined): string | null => clean(text, NAME_LIMITS.name);
export const cleanMeaning = (text: string | null | undefined): string | null => clean(text, NAME_LIMITS.meaning);
export const cleanOrigin = (text: string | null | undefined): string | null => clean(text, NAME_LIMITS.origin);
export const cleanNote = (text: string | null | undefined): string | null => clean(text, NAME_LIMITS.note);

/** Texto para comparar nomes: sem acento, sem maiúsculas e com um espaço só ("Maria  Clara" = "maria clara"). */
export function normalizeName(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export const sameName = (a: string, b: string): boolean => normalizeName(a) === normalizeName(b);

export const isScore = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 5;

/** Favoritos primeiro; depois a nota do parceiro (maior primeiro, sem nota por último) e, por fim, a ordem alfabética. */
export function sortedNames(list: BabyName[]): BabyName[] {
  return [...list].sort(
    (a, b) =>
      Number(b.favorite) - Number(a.favorite) ||
      (b.partnerScore ?? 0) - (a.partnerScore ?? 0) ||
      a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }),
  );
}

/** O voto de quem recebeu a lista: a nota e, se quiser, uma frase. */
export interface Vote {
  n: string;
  s: number;
  x?: string;
}

export interface MatchedVotes {
  matched: { name: BabyName; vote: Vote }[];
  /** Votos de nomes que não estão (mais) na lista. */
  unknown: Vote[];
}

/** Liga cada voto ao nome da lista pelo texto do nome (sem acento nem maiúsculas). Um nome recebe só o último voto dele. */
export function matchVotes(names: BabyName[], votes: Vote[]): MatchedVotes {
  const matched = new Map<number, { name: BabyName; vote: Vote }>();
  const unknown: Vote[] = [];
  for (const vote of votes) {
    const name = names.find((n) => sameName(n.name, vote.n));
    if (name?.id === undefined) unknown.push(vote);
    else matched.set(name.id, { name, vote });
  }
  return { matched: [...matched.values()], unknown };
}

/** "4 de 5" ou null. */
export const scoreText = (score: number | null | undefined): string | null => (score ? `${score} de 5` : null);
