import { describe, expect, it } from 'vitest';
import { ANSWER_MAX, QUESTION_TEXT_MAX, answeredBetween, answeredQuestions, cleanAnswer, cleanQuestionText, isAnswered, openQuestions, openQuestionsText } from './questions';
import type { Question } from './types';

const q = (id: number, createdAt: string, answer?: string, answeredAt?: string): Question => ({ id, babyId: 1, text: `Pergunta ${id}`, createdAt, answer, answeredAt });

describe('perguntas para a consulta', () => {
  it('limpa o texto: espaços sobrando, tamanho máximo e vazio', () => {
    expect(cleanQuestionText('  Posso   dar água?  ')).toBe('Posso dar água?');
    expect(cleanQuestionText('   ')).toBeNull();
    expect(cleanQuestionText('x'.repeat(500))).toHaveLength(QUESTION_TEXT_MAX);
    expect(cleanAnswer('  Sim,   a partir de 6 meses ')).toBe('Sim, a partir de 6 meses');
    expect(cleanAnswer(null)).toBeNull();
    expect(cleanAnswer('y'.repeat(900))).toHaveLength(ANSWER_MAX);
  });

  it('respondida é a que tem texto de resposta', () => {
    expect(isAnswered(q(1, '2026-11-01T10:00'))).toBe(false);
    expect(isAnswered(q(1, '2026-11-01T10:00', '   '))).toBe(false);
    expect(isAnswered(q(1, '2026-11-01T10:00', 'ok'))).toBe(true);
  });

  it('em aberto: da mais antiga para a mais nova, e sem as respondidas', () => {
    const list = [q(3, '2026-11-03T10:00'), q(1, '2026-11-01T10:00'), q(2, '2026-11-02T10:00', 'ok', '2026-11-05T09:00'), q(4, '2026-11-03T10:00')];
    expect(openQuestions(list).map((x) => x.id)).toEqual([1, 3, 4]);
  });

  it('respondidas: a resposta mais recente primeiro', () => {
    const list = [q(1, '2026-11-01T10:00', 'a', '2026-11-05T09:00'), q(2, '2026-11-02T10:00', 'b', '2026-11-08T09:00'), q(3, '2026-11-03T10:00')];
    expect(answeredQuestions(list).map((x) => x.id)).toEqual([2, 1]);
  });

  it('respondidas no período, pela data da resposta (ou da pergunta, se faltar)', () => {
    const list = [q(1, '2026-11-01T10:00', 'a', '2026-11-05T09:00'), q(2, '2026-10-02T10:00', 'b', '2026-11-20T09:00'), q(3, '2026-11-07T10:00', 'c')];
    expect(answeredBetween(list, '2026-11-01', '2026-11-10').map((x) => x.id)).toEqual([3, 1]);
    expect(answeredBetween(list, '2026-11-15', '2026-11-30').map((x) => x.id)).toEqual([2]);
  });

  it('texto da contagem', () => {
    expect(openQuestionsText(1)).toBe('1 pergunta para a consulta');
    expect(openQuestionsText(3)).toBe('3 perguntas para a consulta');
  });
});
