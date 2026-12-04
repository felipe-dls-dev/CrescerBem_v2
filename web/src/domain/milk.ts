// Ordenha e estoque de leite materno: quando foi ordenhado, onde foi guardado, até quando vale e o que usar primeiro.
//
// Prazos (Ministério da Saúde, Guia Alimentar para Crianças Brasileiras Menores de 2 Anos, versão resumida, 2021, seção "Como
// guardar o leite retirado do peito"): o frasco guardado no congelador ou freezer vale por até 15 dias (para doar a um Banco
// de Leite Humano, o transporte deve ser antes desse prazo) e, na prateleira da geladeira mais próxima ao congelador, por até
// 12 horas; "se ultrapassar esses prazos de armazenamento, o leite deverá ser descartado". Quando vários leites são guardados
// no mesmo frasco, a validade conta a partir da data da primeira coleta. O leite descongelado não deve ser congelado de novo e
// deve ser usado em até 12 horas na geladeira. O app só calcula a validade com esses prazos e nunca diz que um leite "está bom".
// REVISÃO DE SAÚDE: pendente (prazos de armazenamento do leite e orientações de conservação, do guia citado acima).

import { dateOf, minutesBetween, plusMinutes } from './dates';
import { Formats } from './formats';
import { formatSpan, MINUTE } from './trackers';
import type { LocalDateTime, MilkExpression, MilkSide, MilkStorage } from './types';

export const MILK_SOURCE = 'Guia Alimentar para Crianças Brasileiras Menores de 2 Anos, versão resumida (Ministério da Saúde, 2021), "Como guardar o leite retirado do peito"';

/** Validade em minutos de cada forma de guardar (geladeira: 12 horas; congelador ou freezer: 15 dias). */
export const MILK_VALID_MINUTES: Record<Exclude<MilkStorage, 'NOW'>, number> = { FRIDGE: 12 * 60, FREEZER: 15 * 24 * 60 };

/** Quando falta menos que isso para vencer, a lista avisa. */
export const EXPIRING_SOON_MINUTES = 24 * 60;

export const MILK_ML_RANGE = { min: 1, max: 1500 } as const;

export const milkSideLabel: Record<MilkSide, string> = { LEFT: 'Peito esquerdo', RIGHT: 'Peito direito', BOTH: 'Os dois peitos' };
export const milkStorageLabel: Record<MilkStorage, string> = { FRIDGE: 'Geladeira', FREEZER: 'Congelador ou freezer', NOW: 'Uso imediato' };

export const MILK_GUIDE: string[] = [
  'O frasco com o leite retirado deve ser guardado no congelador ou freezer por até 15 dias (se for doar para um Banco de Leite Humano, transporte antes desse prazo) ou na prateleira mais próxima ao congelador da geladeira por até 12 horas. Se ultrapassar esses prazos de armazenamento, o leite deverá ser descartado.',
  'Tampe bem o frasco, anote a data da retirada e cole uma etiqueta no frasco. Quando vários leites forem guardados no mesmo frasco, a validade conta a partir da data da primeira coleta.',
  'Se o leite estiver congelado, descongele no próprio frasco em banho-maria com o fogo apagado até que se desmanche todo o gelo. O leite materno não deve ser fervido nem aquecido no micro-ondas.',
  'O leite descongelado que ficou no frasco não deve ser congelado novamente: deve ficar na prateleira de cima da geladeira por até 12 horas e, se não for oferecido nesse prazo, deve ser descartado. Restos de leite do copo, xícara ou colher que a criança não tenha mamado devem ser descartados.',
];

export const milkErrors = (ml: number | null): string[] => (ml === null || !Number.isInteger(ml) || ml < MILK_ML_RANGE.min || ml > MILK_ML_RANGE.max ? [`Informe os ml, de ${MILK_ML_RANGE.min} a ${MILK_ML_RANGE.max}.`] : []);

/** Até quando o leite vale, ou null se foi para uso imediato (não entra no estoque). */
export function expiresAt(e: Pick<MilkExpression, 'dateTime' | 'storage'>): LocalDateTime | null {
  return e.storage === 'NOW' ? null : plusMinutes(e.dateTime, MILK_VALID_MINUTES[e.storage]);
}

export type MilkStatus = 'AVAILABLE' | 'EXPIRED' | 'USED' | 'DISCARDED' | 'IMMEDIATE';

export function milkStatus(e: MilkExpression, now: LocalDateTime): MilkStatus {
  if (e.usedAt) return 'USED';
  if (e.discardedAt) return 'DISCARDED';
  if (e.storage === 'NOW') return 'IMMEDIATE';
  return (expiresAt(e) as string) <= now ? 'EXPIRED' : 'AVAILABLE';
}

export const milkStatusLabel: Record<MilkStatus, string> = { AVAILABLE: 'No estoque', EXPIRED: 'Vencido', USED: 'Usado', DISCARDED: 'Descartado', IMMEDIATE: 'Uso imediato' };

/** "vence em 5 h 30 min", "vence em 3 dias", "venceu há 2 h". */
export function timeLeftText(e: MilkExpression, now: LocalDateTime): string {
  const end = expiresAt(e);
  if (!end) return '';
  const left = minutesBetween(now, end);
  if (left <= 0) return `venceu há ${formatSpan(Math.max(1, -left) * MINUTE)}`;
  if (left >= 2 * 24 * 60) return `vence em ${Math.floor(left / (24 * 60))} dias`;
  return `vence em ${formatSpan(left * MINUTE)}`;
}

/** Vence nas próximas 24 horas (e ainda não venceu)? */
export const expiringSoon = (e: MilkExpression, now: LocalDateTime): boolean => milkStatus(e, now) === 'AVAILABLE' && minutesBetween(now, expiresAt(e) as string) <= EXPIRING_SOON_MINUTES;

export interface MilkStock {
  /** O que ainda vale, na ordem de "use primeiro" (vence antes primeiro). */
  available: MilkExpression[];
  /** O que venceu sem ser usado: a caderneta do guia manda descartar. */
  expired: MilkExpression[];
  totalMl: number;
  fridgeMl: number;
  freezerMl: number;
  /** Os que vencem nas próximas 24 horas. */
  soon: MilkExpression[];
}

export function milkStock(list: MilkExpression[], now: LocalDateTime): MilkStock {
  const available = list.filter((e) => milkStatus(e, now) === 'AVAILABLE').sort((a, b) => ((expiresAt(a) as string) < (expiresAt(b) as string) ? -1 : (expiresAt(a) as string) > (expiresAt(b) as string) ? 1 : (a.id ?? 0) - (b.id ?? 0)));
  const expired = list.filter((e) => milkStatus(e, now) === 'EXPIRED').sort((a, b) => ((expiresAt(a) as string) < (expiresAt(b) as string) ? -1 : 1));
  const sum = (items: MilkExpression[]) => items.reduce((total, e) => total + e.ml, 0);
  return {
    available,
    expired,
    totalMl: sum(available),
    fridgeMl: sum(available.filter((e) => e.storage === 'FRIDGE')),
    freezerMl: sum(available.filter((e) => e.storage === 'FREEZER')),
    soon: available.filter((e) => expiringSoon(e, now)),
  };
}

/** Linha de uma ordenha: "120 ml · Peito esquerdo · Geladeira · 12/11 às 08:30". */
export const describeMilk = (e: MilkExpression): string => `${e.ml} ml · ${milkSideLabel[e.side]} · ${milkStorageLabel[e.storage]} · ${Formats.shortDate(dateOf(e.dateTime))} às ${Formats.time(e.dateTime.slice(11, 16))}`;
