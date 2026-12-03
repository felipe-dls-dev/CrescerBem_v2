// Fraldas: o que a troca foi (xixi, cocô ou os dois), o texto do registro, a contagem por dia e o aviso da cor das fezes.
//
// Fonte do aviso: Caderneta de Saúde da Criança, Ministério da Saúde, 12ª edição (2018), p. 29, "Sinais de perigo":
// "Fezes claras. Observe a cor das fezes da criança usando a escala de cores abaixo. Se a cor das fezes for
// suspeita, procure com urgência o serviço de saúde." E, nas orientações do recém-nascido: "Observe a cor das fezes
// do bebê. As fezes dos primeiros dias costumam ser escuras, ficando amareladas durante a primeira semana de vida.
// Podem também ser líquidas e, às vezes, esverdeadas. Se a criança está bem, isso não é diarreia."
// (A escala de cores é uma imagem do PDF; o app não a reproduz.) Aguardam revisão do profissional de saúde.
//
// Não há "quantidade esperada de fraldas por dia": nenhuma fonte oficial simples, então o app só conta o que foi registrado.

import { dateOf, plusDays, timeOf } from './dates';
import { stoolColorLabel, stoolConsistencyLabel } from './labels';
import type { TimelineItem } from './timeline';
import type { Diaper, LocalDate } from './types';

export function diaperKind(d: Pick<Diaper, 'pee' | 'poop'>): string {
  if (d.pee && d.poop) return 'Xixi e cocô';
  return d.poop ? 'Cocô' : 'Xixi';
}

/** "Xixi e cocô · amarelada · pastosa". */
export function describeDiaper(d: Diaper): string {
  const parts: string[] = [diaperKind(d)];
  if (d.poop && d.stoolColor) parts.push(stoolColorLabel[d.stoolColor].replace(/ \(.*\)$/, '').toLowerCase());
  if (d.poop && d.stoolConsistency) parts.push(stoolConsistencyLabel[d.stoolConsistency].toLowerCase());
  return parts.join(' · ');
}

export function diaperToTimelineItem(d: Diaper): TimelineItem {
  return {
    type: 'DIAPER',
    id: d.id!,
    date: dateOf(d.dateTime),
    time: timeOf(d.dateTime),
    title: 'Fralda',
    detail: describeDiaper(d),
  };
}

/** Erros do formulário. Lista vazia = pode salvar. */
export const diaperErrors = (pee: boolean, poop: boolean): string[] => (pee || poop ? [] : ['Marque xixi, cocô ou os dois.']);

/** Aviso mostrado depois de salvar uma fralda com fezes claras (texto da Caderneta de Saúde da Criança). */
export const PALE_STOOL_NOTICE =
  'Fezes claras. A Caderneta de Saúde da Criança manda observar a cor das fezes com a escala de cores dela e, se a cor for suspeita, procurar com urgência o serviço de saúde.';

export const STOOL_COLOR_NOTE =
  'Os primeiros dias costumam ter fezes escuras, que ficam amareladas na primeira semana. Podem ser líquidas e, às vezes, esverdeadas. Se a criança está bem, isso não é diarreia. (Caderneta de Saúde da Criança)';

/** O aviso que vale para esta troca, ou null. */
export const diaperAttention = (d: Pick<Diaper, 'poop' | 'stoolColor'>): string | null =>
  d.poop && d.stoolColor === 'PALE' ? PALE_STOOL_NOTICE : null;

export interface DiaperDay {
  date: LocalDate;
  /** Trocas com xixi. */
  pee: number;
  /** Trocas com cocô. */
  poop: number;
  /** Trocas no dia (uma troca com xixi e cocô conta uma vez). */
  total: number;
}

/** [days] dias terminando em [end], do mais antigo ao mais novo. */
export function diapersByDay(diapers: Diaper[], end: LocalDate, days: number): DiaperDay[] {
  const result: DiaperDay[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = plusDays(end, -i);
    const of = diapers.filter((d) => dateOf(d.dateTime) === date);
    result.push({ date, pee: of.filter((d) => d.pee).length, poop: of.filter((d) => d.poop).length, total: of.length });
  }
  return result;
}
