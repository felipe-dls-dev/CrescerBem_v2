// Votação da lista de nomes por link: a mãe manda os nomes (ida) e o parceiro devolve as notas (volta). Mesmo envelope
// do modo babá (pack.ts): nada passa por servidor e tudo que vem de um link é conferido campo a campo.
// O que vai: nome, significado e origem. O que NÃO vai: a nota e as observações dela, nem se o nome é favorito.

import { isDateTime, isInt, isObject, isPackId, isText } from './packFields';
import { NAME_LIMITS, cleanMeaning, cleanNameText, cleanOrigin, sortedNames, type Vote } from './names';
import type { BabyName, LocalDateTime } from './types';

export const NP = { mother: 40, who: 40, send: 30, vote: 30, voteNote: 200 } as const;

export interface PackName {
  n: string;
  m?: string;
  o?: string;
}

export interface NamesPack {
  id: string;
  /** Como a mãe se chama no link (opcional). */
  mother?: string;
  at: LocalDateTime;
  names: PackName[];
}

export interface NamesVote {
  id: string;
  who?: string;
  at: LocalDateTime;
  votes: Vote[];
}

/** Monta a lista que vai no link (até 30 nomes; só os favoritos, se a mãe quiser). */
export function buildNamesPack(names: BabyName[], onlyFavorites: boolean, mother: string, id: string, now: LocalDateTime): NamesPack {
  const chosen = sortedNames(names)
    .filter((n) => !onlyFavorites || n.favorite)
    .slice(0, NP.send)
    .flatMap((n): PackName[] => {
      const name = cleanNameText(n.name);
      if (!name) return [];
      const meaning = cleanMeaning(n.meaning);
      const origin = cleanOrigin(n.origin);
      return [{ n: name, ...(meaning ? { m: meaning } : {}), ...(origin ? { o: origin } : {}) }];
    });
  const from = cleanNameText(mother)?.slice(0, NP.mother);
  return { id, ...(from ? { mother: from } : {}), at: now, names: chosen };
}

export function validateNamesPack(raw: unknown): NamesPack | null {
  if (!isObject(raw) || !isPackId(raw.id) || !isDateTime(raw.at)) return null;
  if (raw.mother !== undefined && !isText(raw.mother, NP.mother)) return null;
  if (!Array.isArray(raw.names) || raw.names.length === 0 || raw.names.length > NP.send) return null;
  const names: PackName[] = [];
  for (const item of raw.names as unknown[]) {
    if (!isObject(item) || !isText(item.n, NAME_LIMITS.name)) return null;
    if (item.m !== undefined && !isText(item.m, NAME_LIMITS.meaning)) return null;
    if (item.o !== undefined && !isText(item.o, NAME_LIMITS.origin)) return null;
    names.push({ n: item.n, ...(item.m !== undefined ? { m: item.m as string } : {}), ...(item.o !== undefined ? { o: item.o as string } : {}) });
  }
  return { id: raw.id, ...(raw.mother !== undefined ? { mother: raw.mother as string } : {}), at: raw.at, names };
}

/** Só as notas válidas de uma lista que veio de fora (do armazenamento do aparelho, por exemplo). */
export const validVotes = (raw: unknown): Vote[] =>
  Array.isArray(raw)
    ? raw
        .slice(0, NP.vote)
        .flatMap((item): Vote[] =>
          isObject(item) && isText(item.n, NAME_LIMITS.name) && isInt(item.s, 1, 5) && (item.x === undefined || isText(item.x, NP.voteNote)) ? [{ n: item.n, s: item.s, ...(item.x !== undefined ? { x: item.x as string } : {}) }] : [],
        )
    : [];

export function buildNamesVote(pack: Pick<NamesPack, 'id'>, votes: Vote[], who: string, now: LocalDateTime): NamesVote {
  const name = cleanNameText(who)?.slice(0, NP.who);
  return { id: pack.id, ...(name ? { who: name } : {}), at: now, votes: votes.slice(0, NP.vote) };
}

export function validateNamesVote(raw: unknown): NamesVote | null {
  if (!isObject(raw) || !isPackId(raw.id) || !isDateTime(raw.at)) return null;
  if (raw.who !== undefined && !isText(raw.who, NP.who)) return null;
  if (!Array.isArray(raw.votes) || raw.votes.length === 0 || raw.votes.length > NP.vote) return null;
  const votes: Vote[] = [];
  for (const item of raw.votes as unknown[]) {
    if (!isObject(item) || !isText(item.n, NAME_LIMITS.name) || !isInt(item.s, 1, 5)) return null;
    if (item.x !== undefined && !isText(item.x, NP.voteNote)) return null;
    votes.push({ n: item.n, s: item.s, ...(item.x !== undefined ? { x: item.x as string } : {}) });
  }
  return { id: raw.id, ...(raw.who !== undefined ? { who: raw.who as string } : {}), at: raw.at, votes };
}
