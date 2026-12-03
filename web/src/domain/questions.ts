// Perguntas para a consulta: a mãe anota durante a semana e vê na hora da consulta; depois anota a resposta.
// Texto livre dela. O app não responde nada e não interpreta a pergunta.

import { dateOf } from './dates';
import type { LocalDate, Question } from './types';

export const QUESTION_TEXT_MAX = 200;
export const ANSWER_MAX = 400;
export const QUESTIONS_MAX = 100;

const clean = (text: string | null | undefined, max: number): string | null => {
  const value = (text ?? '').replace(/\s+/g, ' ').trim().slice(0, max).trim();
  return value === '' ? null : value;
};

export const cleanQuestionText = (text: string): string | null => clean(text, QUESTION_TEXT_MAX);
export const cleanAnswer = (text: string | null | undefined): string | null => clean(text, ANSWER_MAX);

export const isAnswered = (q: Question): boolean => !!q.answer && q.answer.trim() !== '';

/** As perguntas ainda sem resposta, da mais antiga para a mais nova (a ordem em que ela foi pensando nas dúvidas). */
export const openQuestions = (list: Question[]): Question[] =>
  list.filter((q) => !isAnswered(q)).sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : (a.id ?? 0) - (b.id ?? 0)));

/** As respondidas, a resposta mais recente primeiro. */
export const answeredQuestions = (list: Question[]): Question[] =>
  list
    .filter(isAnswered)
    .sort((a, b) => ((b.answeredAt ?? b.createdAt) < (a.answeredAt ?? a.createdAt) ? -1 : (b.answeredAt ?? b.createdAt) > (a.answeredAt ?? a.createdAt) ? 1 : (b.id ?? 0) - (a.id ?? 0)));

/** As respondidas dentro de um período (pela data da resposta, ou da pergunta se a data da resposta faltar). */
export const answeredBetween = (list: Question[], start: LocalDate, end: LocalDate): Question[] =>
  answeredQuestions(list).filter((q) => {
    const day = dateOf(q.answeredAt ?? q.createdAt);
    return day >= start && day <= end;
  });

/** "3 perguntas para a consulta", "1 pergunta para a consulta". */
export const openQuestionsText = (count: number): string => `${count} ${count === 1 ? 'pergunta' : 'perguntas'} para a consulta`;
