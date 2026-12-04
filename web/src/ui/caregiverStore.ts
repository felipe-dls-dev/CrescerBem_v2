// Guarda neste aparelho (localStorage) o que o modo babá precisa lembrar: o que a cuidadora anotou até devolver, os links
// que a mãe gerou e os links de devolução que ela já importou. Nada disso sai do aparelho. Se o armazenamento do
// navegador estiver bloqueado, tudo continua funcionando, só sem lembrar de uma visita para a outra.

import type { ReturnEntry } from '../domain/caregiver';
import { CG, validEntries } from '../domain/caregiver';
import type { Vote } from '../domain/names';
import { NP, validVotes } from '../domain/namesPack';

const ENTRIES = 'crescerbem.baba.anotacoes.';
const WHO = 'crescerbem.baba.nome';
const SENT = 'crescerbem.baba.enviados';
const IMPORTED = 'crescerbem.baba.importados';
const VOTES = 'crescerbem.nomes.notas.';
const KEEP = 30;

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* sem armazenamento: segue sem lembrar */
  }
};
const readJson = <T>(key: string, fallback: T): T => {
  try {
    const raw = read(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

/** O que a cuidadora anotou para este pacote (confere o formato de novo ao ler, porque o armazenamento pode ter sido mexido). */
export function loadEntries(packId: string): ReturnEntry[] {
  return validEntries(readJson<unknown>(ENTRIES + packId, []));
}

export function saveEntries(packId: string, entries: ReturnEntry[]): void {
  write(ENTRIES + packId, JSON.stringify(entries.slice(0, CG.entries)));
}

export function clearEntries(packId: string): void {
  try {
    localStorage.removeItem(ENTRIES + packId);
  } catch {
    /* nada a fazer */
  }
}

/** As notas que a pessoa deu na lista de nomes deste pacote (conferidas de novo ao ler). */
export const loadVotes = (packId: string): Vote[] => validVotes(readJson<unknown>(VOTES + packId, []));
export const saveVotes = (packId: string, votes: Vote[]): void => write(VOTES + packId, JSON.stringify(votes.slice(0, NP.vote)));

export const loadWho = (): string => read(WHO) ?? '';
export const saveWho = (name: string): void => write(WHO, name.slice(0, CG.who));

/** Lembra de qual bebê é cada link gerado aqui (para sugerir o perfil certo na hora de importar). */
export function rememberSent(packId: string, babyId: number): void {
  const list = readJson<{ id: string; babyId: number }[]>(SENT, []).filter((s) => s.id !== packId);
  write(SENT, JSON.stringify([{ id: packId, babyId }, ...list].slice(0, KEEP)));
}

/** O bebê para quem o link foi gerado neste aparelho, ou null se este aparelho não gerou esse link. */
export const sentBabyId = (packId: string): number | null => readJson<{ id: string; babyId: number }[]>(SENT, []).find((s) => s.id === packId)?.babyId ?? null;

export const wasImported = (hash: string): boolean => readJson<string[]>(IMPORTED, []).includes(hash);

export function markImported(hash: string): void {
  write(IMPORTED, JSON.stringify([hash, ...readJson<string[]>(IMPORTED, []).filter((h) => h !== hash)].slice(0, KEEP)));
}
