// Dentes de leite: os 20 dentes (numeração FDI usada pelos dentistas), a data em que cada um apareceu e o primeiro dente para a
// Jornada. As idades vêm só de fontes oficiais; onde elas não dizem nada (caninos e segundos molares), o app não inventa idade.
//
// Fontes (conferidas em 04/12/2026):
// - Caderneta de Saúde da Criança, Ministério da Saúde (12ª edição, 2018), "Saúde bucal / Desenvolvimento dos dentes": o primeiro
//   dente de leite costuma aparecer aos 5 a 6 meses (pode haver alteração do sono, mais saliva, coceira na gengiva e irritabilidade);
//   o primeiro molar de leite aos 10 a 12 meses; aos 3 anos a criança já tem os 20 dentes de leite.
// - Linhas de Cuidado do Ministério da Saúde, "Saúde bucal": incisivos inferiores entre o 6º e o 8º mês, superiores entre o 8º e
//   o 10º; "o retardo na erupção não deve ser motivo de preocupação, pois ainda poderá ocorrer até o décimo sexto mês"; a primeira
//   consulta odontológica deve ser entre o primeiro dente e os 12 meses.
// REVISÃO DE SAÚDE: pendente (idades de erupção, aviso sobre o atraso, primeira consulta com o dentista e orientação de limpeza).

import { BabyAge } from './babyAge';
import type { LocalDate, Tooth } from './types';

/**
 * Códigos FDI dos dentes de leite, na ordem em que aparecem no desenho: de cima, do lado direito da criança para o esquerdo, e
 * depois os de baixo. 5x e 6x são os de cima (direito e esquerdo); 8x e 7x, os de baixo (direito e esquerdo). O último algarismo
 * vai do incisivo central (1) ao segundo molar (5).
 */
export const TOOTH_CODES = [55, 54, 53, 52, 51, 61, 62, 63, 64, 65, 85, 84, 83, 82, 81, 71, 72, 73, 74, 75] as const;
export type ToothCode = (typeof TOOTH_CODES)[number];

export const TOTAL_TEETH = TOOTH_CODES.length;

export const isToothCode = (value: unknown): value is ToothCode => typeof value === 'number' && (TOOTH_CODES as readonly number[]).includes(value);

export type ToothKind = 'CENTRAL_INCISOR' | 'LATERAL_INCISOR' | 'CANINE' | 'FIRST_MOLAR' | 'SECOND_MOLAR';
const KINDS: ToothKind[] = ['CENTRAL_INCISOR', 'LATERAL_INCISOR', 'CANINE', 'FIRST_MOLAR', 'SECOND_MOLAR'];
const KIND_NAME: Record<ToothKind, string> = {
  CENTRAL_INCISOR: 'Incisivo central',
  LATERAL_INCISOR: 'Incisivo lateral',
  CANINE: 'Canino',
  FIRST_MOLAR: 'Primeiro molar',
  SECOND_MOLAR: 'Segundo molar',
};

export const toothKind = (code: ToothCode): ToothKind => KINDS[(code % 10) - 1];
export const isUpper = (code: ToothCode): boolean => code < 70;
/** O lado é o da criança (o direito dela aparece à esquerda de quem olha o desenho). */
export const isRight = (code: ToothCode): boolean => code < 60 || code >= 80;

/** "Incisivo central superior direito". */
export const toothName = (code: ToothCode): string => `${KIND_NAME[toothKind(code)]} ${isUpper(code) ? 'superior' : 'inferior'} ${isRight(code) ? 'direito' : 'esquerdo'}`;

/**
 * Quando o dente costuma aparecer, só onde uma fonte oficial diz. Caninos e segundos molares ficam sem idade
 * (as fontes lidas não trazem).
 */
export function typicalAge(code: ToothCode): string | null {
  const kind = toothKind(code);
  if (kind === 'CENTRAL_INCISOR' || kind === 'LATERAL_INCISOR') return isUpper(code) ? 'Costuma aparecer entre o 8º e o 10º mês.' : 'Costuma aparecer entre o 6º e o 8º mês.';
  if (kind === 'FIRST_MOLAR') return 'Costuma aparecer entre os 10 e os 12 meses.';
  return null;
}

export const TEETH_NOTES = [
  'Cada criança tem o seu tempo. O primeiro dente de leite costuma aparecer entre os 5 e os 6 meses, e aos 3 anos a criança costuma ter os 20 dentes de leite (Caderneta de Saúde da Criança).',
  'Quando o dente está nascendo, pode haver alteração do sono, mais saliva, coceira na gengiva e irritabilidade (Caderneta de Saúde da Criança).',
  'O atraso na erupção não deve ser motivo de preocupação, pois ainda pode acontecer até o 16º mês (Linhas de Cuidado, Ministério da Saúde).',
  'A primeira consulta com o dentista deve ser entre o aparecimento do primeiro dente e os 12 meses de idade (Linhas de Cuidado, Ministério da Saúde).',
  'Desde o primeiro dente, a limpeza é com escova pequena de cerdas macias e menos que um grão de arroz de creme dental com flúor, duas vezes ao dia (Caderneta de Saúde da Criança).',
] as const;

export const TEETH_DISCLAIMER = 'O app só guarda o que você marcar e não avalia se a criança está no tempo certo. Se tiver dúvida, converse com a equipe de saúde ou com o dentista.';

/** O que a mãe digitou, conferido: o dente existe, a data existe, não é futura nem antes do nascimento. */
export function toothErrors(input: { date: string }, birthDate: LocalDate, today: LocalDate): string[] {
  if (!input.date) return ['Informe a data em que o dente apareceu.'];
  if (input.date > today) return ['A data não pode estar no futuro.'];
  if (input.date < birthDate) return ['A data não pode ser antes do nascimento.'];
  return [];
}

export const byCode = (list: Tooth[]): Map<number, Tooth> => new Map(list.map((t) => [t.code, t]));

/** O primeiro dente a aparecer (se houver empate de data, o de menor código). */
export function firstTooth(list: Tooth[]): Tooth | null {
  let first: Tooth | null = null;
  for (const t of list) {
    if (!isToothCode(t.code)) continue;
    if (first === null || t.date < first.date || (t.date === first.date && t.code < first.code)) first = t;
  }
  return first;
}

/** Só os dentes conhecidos, sem repetir o mesmo dente (vale o de data mais antiga). */
export function validTeeth(list: Tooth[]): Tooth[] {
  const seen = new Map<number, Tooth>();
  for (const t of list) {
    if (!isToothCode(t.code)) continue;
    const old = seen.get(t.code);
    if (!old || t.date < old.date) seen.set(t.code, t);
  }
  return [...seen.values()];
}

export const countText = (count: number): string => (count === 0 ? 'Nenhum dente de leite marcado ainda.' : count === 1 ? '1 de 20 dentes de leite.' : `${count} de 20 dentes de leite.`);

/** "Apareceu com 6 meses e 3 dias". */
export const appearedAt = (birthDate: LocalDate, date: LocalDate): string => `com ${BabyAge.describe(birthDate, date)}`;
