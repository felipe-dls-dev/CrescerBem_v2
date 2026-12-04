// Exames do pré-natal: o que foi pedido, o que já foi feito e o resultado que a mãe anotou. O app NÃO interpreta
// resultado nem guarda valores de referência; só organiza datas e texto. Os exames sugeridos vêm da caderneta (content/exams.ts).

import { ALL_EXAM_SUGGESTIONS, EXAM_SUGGESTIONS, type ExamSuggestion } from '../content/exams';
import { Formats } from './formats';
import { EXAM_PERIODS, type Exam, type ExamPeriodKey, type LocalDate } from './types';
import type { TimelineItem } from './timeline';

export const EXAM_LIMITS = { name: 120, result: 600, notes: 400, names: 200 } as const;

const clean = (text: string | null | undefined, max: number): string | null => {
  const value = (text ?? '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max).trim();
  return value === '' ? null : value;
};

export const cleanExamName = (text: string | null | undefined): string | null => clean(text, EXAM_LIMITS.name);
export const cleanExamResult = (text: string | null | undefined): string | null => clean(text, EXAM_LIMITS.result);
export const cleanExamNotes = (text: string | null | undefined): string | null => clean(text, EXAM_LIMITS.notes);

export type ExamStatus = 'TO_DO' | 'REQUESTED' | 'DONE';

export const examStatusLabel: Record<ExamStatus, string> = { TO_DO: 'A fazer', REQUESTED: 'Pedido', DONE: 'Feito' };

/** Feito se tem data de realização; pedido se só tem data do pedido; senão, a fazer. */
export const examStatus = (e: Pick<Exam, 'requestedDate' | 'doneDate'>): ExamStatus => (e.doneDate ? 'DONE' : e.requestedDate ? 'REQUESTED' : 'TO_DO');

/** A data que vale para o exame na linha do tempo: a de realização, ou a do pedido; sem nenhuma, não entra. */
export const examDate = (e: Pick<Exam, 'requestedDate' | 'doneDate'>): LocalDate | null => e.doneDate ?? e.requestedDate ?? null;

/** Erros do formulário. Lista vazia = pode salvar. */
export function examErrors(input: { name: string; requestedDate: string; doneDate: string }, today: LocalDate): string[] {
  const errors: string[] = [];
  if (!cleanExamName(input.name)) errors.push('Informe o nome do exame.');
  if (input.requestedDate && input.doneDate && input.doneDate < input.requestedDate) errors.push('A data em que foi feito não pode ser antes do pedido.');
  if (input.doneDate && input.doneDate > today) errors.push('A data em que foi feito não pode estar no futuro. Se ainda vai fazer, deixe em branco.');
  return errors;
}

/** Linha do tempo (só exames com alguma data). */
export function examToTimelineItem(e: Exam): TimelineItem | null {
  const date = examDate(e);
  if (!date) return null;
  const status = examStatus(e);
  return { type: 'EXAM', id: e.id!, date, time: null, title: `Exame: ${e.name}`, detail: status === 'DONE' ? 'Feito' : 'Pedido' };
}

/** Texto curto de uma linha da lista ("Feito em 12/11/2026 · resultado anotado"). */
export function describeExam(e: Exam): string {
  const status = examStatus(e);
  const parts: string[] = [];
  if (status === 'DONE') parts.push(`Feito em ${Formats.date(e.doneDate as string)}`);
  else if (status === 'REQUESTED') parts.push(`Pedido em ${Formats.date(e.requestedDate as string)}`);
  else parts.push('A fazer');
  if (e.result) parts.push('resultado anotado');
  return parts.join(' · ');
}

/** O catálogo da caderneta cruzado com a lista da mãe: cada sugestão diz se já está na lista dela (e em que situação). */
export interface SuggestionState {
  suggestion: ExamSuggestion;
  exam: Exam | null;
}

export function suggestionsFor(period: Exclude<ExamPeriodKey, 'OTHER'>, mine: Exam[]): SuggestionState[] {
  return EXAM_SUGGESTIONS[period].map((suggestion) => ({ suggestion, exam: mine.find((e) => e.key === suggestion.key) ?? null }));
}

/** Os exames da mãe, os a fazer e pedidos primeiro (mais antigo primeiro) e os feitos depois (mais recente primeiro). */
export function sortedExams(list: Exam[]): Exam[] {
  const rank = (e: Exam) => (examStatus(e) === 'DONE' ? 1 : 0);
  return [...list].sort((a, b) => {
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    const da = examDate(a) ?? '9999-99-99';
    const db = examDate(b) ?? '9999-99-99';
    if (rank(a) === 0) return da < db ? -1 : da > db ? 1 : (a.id ?? 0) - (b.id ?? 0);
    return da < db ? 1 : da > db ? -1 : (b.id ?? 0) - (a.id ?? 0);
  });
}

export const isExamPeriod = (v: unknown): v is ExamPeriodKey => typeof v === 'string' && (EXAM_PERIODS as readonly string[]).includes(v);

/** O nome do exame sugerido pelo catálogo da caderneta, pela chave. */
export const suggestionByKey = (key: string | null | undefined): ExamSuggestion | null => ALL_EXAM_SUGGESTIONS.find((s) => s.key === key) ?? null;
