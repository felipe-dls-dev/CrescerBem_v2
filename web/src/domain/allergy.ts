// Alergias: a lista que a mãe anota e o aviso ao registrar um remédio ou alimento de mesmo nome.
// O app NÃO conclui que há alergia nem diz o que fazer: repete o que foi anotado e manda conferir com o profissional de saúde.

import type { Allergy, AllergyKind } from './types';

export const ALLERGY_NAME_MAX = 60;
export const ALLERGY_REACTION_MAX = 120;

export const allergyKindLabel: Record<AllergyKind, string> = {
  MEDICATION: 'Remédio',
  FOOD: 'Alimento',
  OTHER: 'Outra',
};

/** Texto para comparar: minúsculas, sem acento e sem espaços sobrando. */
export const normalizeText = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const clean = (text: string | null | undefined, max: number): string => (text ?? '').replace(/\s+/g, ' ').trim().slice(0, max).trim();

export interface AllergyInput {
  kind: AllergyKind;
  name: string;
  reaction?: string | null;
}

/** Entrada limpa, ou null se o nome ficou vazio. */
export function cleanAllergy(input: AllergyInput): { kind: AllergyKind; name: string; reaction: string | null } | null {
  const name = clean(input.name, ALLERGY_NAME_MAX);
  if (name === '') return null;
  return { kind: input.kind, name, reaction: clean(input.reaction, ALLERGY_REACTION_MAX) || null };
}

/** Já existe uma alergia do mesmo tipo e nome (sem diferença de maiúsculas ou acentos)? */
export const hasAllergy = (allergies: Allergy[], input: Pick<AllergyInput, 'kind' | 'name'>, ignoreId?: number): boolean =>
  allergies.some((a) => a.id !== ignoreId && a.kind === input.kind && normalizeText(a.name) === normalizeText(input.name));

/**
 * As alergias anotadas cujo nome aparece no texto digitado (ou vice-versa: "penicilina" para "Penicilina V 500").
 * Só vale para o tipo pedido (ou "Outra"). Textos com menos de 3 letras não casam, para não dar falso aviso.
 */
export function matchAllergies(allergies: Allergy[], text: string, kind: AllergyKind): Allergy[] {
  const typed = normalizeText(text);
  if (typed.length < 3) return [];
  return allergies.filter((a) => {
    if (a.kind !== kind && a.kind !== 'OTHER') return false;
    const known = normalizeText(a.name);
    return known.length >= 3 && (typed.includes(known) || known.includes(typed));
  });
}

/** O aviso antes de salvar. */
export function allergyWarning(matches: Allergy[], isMother: boolean): string {
  const names = matches.map((a) => a.name).join(', ');
  return `${isMother ? 'Você anotou' : 'Foi anotada'} alergia a ${names}. Confira com ${isMother ? 'a sua equipe de saúde' : 'o pediatra ou o profissional de saúde'} antes de ${
    matches.every((a) => a.kind === 'FOOD') ? 'oferecer' : 'usar'
  }. O app só repete o que foi anotado.`;
}

/** "Remédio · reação: manchas na pele". */
export const describeAllergy = (a: Pick<Allergy, 'kind' | 'reaction'>): string =>
  a.reaction ? `${allergyKindLabel[a.kind]} · reação: ${a.reaction}` : allergyKindLabel[a.kind];

/** Ordem da lista: por nome, sem diferença de acento ou de maiúsculas. */
export const sortedAllergies = (allergies: Allergy[]): Allergy[] =>
  [...allergies].sort((a, b) => normalizeText(a.name).localeCompare(normalizeText(b.name), 'pt-BR') || (a.id ?? 0) - (b.id ?? 0));
