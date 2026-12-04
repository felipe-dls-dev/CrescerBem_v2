// Cartas para o bebê: a mãe escreve agora e a carta fica "lacrada" até a data de abrir (por exemplo, o 1º aniversário). Até lá a
// tela mostra só o título e a data. Isso NÃO é criptografia: o texto fica guardado normalmente no aparelho, e a tela diz isso.

import { Formats, plural } from './formats';
import { daysBetween } from './dates';
import type { Letter, LocalDate } from './types';

export const LETTER_LIMITS = { title: 80, text: 4000 } as const;

export const SEALED_NOTE =
  'A carta fica lacrada até a data: a tela só mostra o título e o dia de abrir. Isso não é criptografia, é só para não ler antes da hora: o texto está guardado normalmente neste aparelho (e na cópia de segurança, que você pode proteger com senha).';

const clean = (text: string | null | undefined, max: number): string | null => {
  const value = (text ?? '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max).trim();
  return value === '' ? null : value;
};
export const cleanLetterTitle = (text: string | null | undefined): string | null => clean(text, LETTER_LIMITS.title);
export const cleanLetterText = (text: string | null | undefined): string | null => clean(text, LETTER_LIMITS.text);

export type LetterStatus = 'SEALED' | 'READY' | 'OPENED';

export const letterStatusLabel: Record<LetterStatus, string> = { SEALED: 'Lacrada', READY: 'Pronta para abrir', OPENED: 'Aberta' };

/** Lacrada antes da data de abrir; pronta a partir dela; aberta depois que a mãe abriu. */
export function letterStatus(l: Pick<Letter, 'openOn' | 'openedAt'>, today: LocalDate): LetterStatus {
  if (l.openedAt) return 'OPENED';
  return l.openOn <= today ? 'READY' : 'SEALED';
}

/** As cartas que já podem ser abertas e ainda não foram. */
export const lettersToOpen = (list: Letter[], today: LocalDate): Letter[] => list.filter((l) => letterStatus(l, today) === 'READY').sort((a, b) => (a.openOn < b.openOn ? -1 : a.openOn > b.openOn ? 1 : (a.id ?? 0) - (b.id ?? 0)));

/** "Abre em 120 dias", "Abre amanhã", "Abre hoje", "Podia ser aberta desde 12/11/2026". */
export function openText(l: Pick<Letter, 'openOn' | 'openedAt'>, today: LocalDate): string {
  if (l.openedAt) return `Aberta em ${Formats.date(l.openedAt)}`;
  const days = daysBetween(today, l.openOn);
  if (days > 1) return `Abre em ${plural(days, 'dia', 'dias')} (${Formats.date(l.openOn)})`;
  if (days === 1) return `Abre amanhã (${Formats.date(l.openOn)})`;
  if (days === 0) return `Abre hoje (${Formats.date(l.openOn)})`;
  return `Podia ser aberta desde ${Formats.date(l.openOn)}`;
}

/** Erros do formulário. A data de abrir precisa ser depois de hoje (carta nova) e a carta precisa ter título e texto. */
export function letterErrors(input: { title: string; text: string; openOn: string }, today: LocalDate, isNew: boolean): string[] {
  const errors: string[] = [];
  if (!cleanLetterTitle(input.title)) errors.push('Dê um título para a carta.');
  if (!cleanLetterText(input.text)) errors.push('Escreva a carta.');
  if (!input.openOn) errors.push('Escolha o dia em que a carta pode ser aberta.');
  else if (isNew && input.openOn <= today) errors.push('O dia de abrir precisa ser depois de hoje.');
  return errors;
}

/** Ordem da lista: as prontas primeiro, depois as lacradas da que abre antes para a que abre depois, e as abertas por último. */
export function sortedLetters(list: Letter[], today: LocalDate): Letter[] {
  const rank = (l: Letter) => ({ READY: 0, SEALED: 1, OPENED: 2 })[letterStatus(l, today)];
  return [...list].sort((a, b) => rank(a) - rank(b) || (a.openOn < b.openOn ? -1 : a.openOn > b.openOn ? 1 : (a.id ?? 0) - (b.id ?? 0)));
}
