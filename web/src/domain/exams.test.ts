import { describe, expect, it } from 'vitest';
import { ALL_EXAM_SUGGESTIONS, EXAMS_NOTE, EXAMS_SOURCE, EXAM_CLINICAL, EXAM_HIGH_RISK, EXAM_PERIOD_LABEL, EXAM_SUGGESTIONS } from '../content/exams';
import { cleanExamName, cleanExamResult, describeExam, examDate, examErrors, examStatus, examToTimelineItem, sortedExams, suggestionByKey, suggestionsFor } from './exams';
import type { Exam } from './types';

const exam = (id: number, name: string, extra: Partial<Exam> = {}): Exam => ({ id, babyId: -1, name, period: 'T1', ...extra });

describe('catálogo de exames da caderneta', () => {
  it('traz os quatro períodos da tabela 4.2.1 com as quantidades da caderneta, sem chave repetida', () => {
    expect(Object.keys(EXAM_SUGGESTIONS)).toEqual(['T1', 'T2', 'T3', 'BIRTH']);
    expect(EXAM_SUGGESTIONS.T1).toHaveLength(15);
    expect(EXAM_SUGGESTIONS.T2).toHaveLength(4);
    expect(EXAM_SUGGESTIONS.T3).toHaveLength(8);
    expect(EXAM_SUGGESTIONS.BIRTH).toHaveLength(4);
    expect(EXAM_CLINICAL).toHaveLength(7);
    expect(EXAM_HIGH_RISK).toHaveLength(6);
    const keys = ALL_EXAM_SUGGESTIONS.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(EXAMS_SOURCE).toMatch(/Caderneta Brasileira da Gestante/);
    expect(EXAM_PERIOD_LABEL.T1).toBe('1º trimestre ou 1ª consulta de pré-natal');
  });

  it('guarda as condições da caderneta, e o app não traz valor de referência nem interpretação', () => {
    expect(suggestionByKey('t1-tipagem')!.note).toMatch(/fator Rh negativo/);
    expect(suggestionByKey('t1-us')!.note).toMatch(/entre 7 e 12 semanas/);
    expect(suggestionByKey('t2-totg')!.note).toMatch(/entre 24 e 28 semanas/);
    expect(suggestionByKey('inexistente')).toBeNull();
    expect(EXAMS_NOTE).toMatch(/não interpreta resultados nem traz valores de referência/);
    expect(JSON.stringify([EXAM_SUGGESTIONS, EXAM_CLINICAL, EXAM_HIGH_RISK])).not.toMatch(/mg\/dL|valor de refer|normal/i);
  });
});

describe('exames da mãe', () => {
  it('situação pela data: feito, pedido ou a fazer; a data da linha do tempo é a de realização ou a do pedido', () => {
    expect(examStatus(exam(1, 'x'))).toBe('TO_DO');
    expect(examStatus(exam(1, 'x', { requestedDate: '2026-11-01' }))).toBe('REQUESTED');
    expect(examStatus(exam(1, 'x', { requestedDate: '2026-11-01', doneDate: '2026-11-10' }))).toBe('DONE');
    expect(examDate(exam(1, 'x', { requestedDate: '2026-11-01', doneDate: '2026-11-10' }))).toBe('2026-11-10');
    expect(examDate(exam(1, 'x', { requestedDate: '2026-11-01' }))).toBe('2026-11-01');
    expect(examDate(exam(1, 'x'))).toBeNull();
  });

  it('só entra na linha do tempo quem tem data, com o título "Exame: nome"', () => {
    expect(examToTimelineItem(exam(1, 'Hemograma'))).toBeNull();
    expect(examToTimelineItem(exam(2, 'Hemograma', { requestedDate: '2026-11-01' }))).toEqual({ type: 'EXAM', id: 2, date: '2026-11-01', time: null, title: 'Exame: Hemograma', detail: 'Pedido' });
    expect(examToTimelineItem(exam(3, 'Hemograma', { doneDate: '2026-11-10' }))).toMatchObject({ date: '2026-11-10', detail: 'Feito' });
  });

  it('confere o formulário: nome, ordem das datas e data de realização no futuro', () => {
    expect(examErrors({ name: 'Hemograma', requestedDate: '2026-11-01', doneDate: '2026-11-10' }, '2026-11-19')).toEqual([]);
    expect(examErrors({ name: '  ', requestedDate: '', doneDate: '' }, '2026-11-19')).toEqual(['Informe o nome do exame.']);
    expect(examErrors({ name: 'x', requestedDate: '2026-11-10', doneDate: '2026-11-01' }, '2026-11-19')[0]).toMatch(/antes do pedido/);
    expect(examErrors({ name: 'x', requestedDate: '', doneDate: '2026-12-01' }, '2026-11-19')[0]).toMatch(/no futuro/);
  });

  it('limpa os textos e descreve a linha da lista', () => {
    expect(cleanExamName('  Hemograma   completo ')).toBe('Hemograma completo');
    expect(cleanExamName('   ')).toBeNull();
    expect(cleanExamName('x'.repeat(300))!.length).toBe(120);
    expect(cleanExamResult('Hb 12\n\n\n\nHt 36')).toBe('Hb 12\n\nHt 36');
    expect(describeExam(exam(1, 'x'))).toBe('A fazer');
    expect(describeExam(exam(1, 'x', { requestedDate: '2026-11-01' }))).toBe('Pedido em 01/11/2026');
    expect(describeExam(exam(1, 'x', { doneDate: '2026-11-10', result: 'ok' }))).toBe('Feito em 10/11/2026 · resultado anotado');
  });

  it('cruza o catálogo com a lista dela pela chave', () => {
    const mine = [exam(1, 'Hemograma (hemoglobina e hematócrito)', { key: 't1-hemograma', requestedDate: '2026-11-01' })];
    const t1 = suggestionsFor('T1', mine);
    expect(t1.find((s) => s.suggestion.key === 't1-hemograma')!.exam!.id).toBe(1);
    expect(t1.filter((s) => s.exam === null)).toHaveLength(14);
    expect(suggestionsFor('T3', mine).every((s) => s.exam === null)).toBe(true);
  });

  it('ordena: a fazer e pedidos primeiro (os sem data por último), depois os feitos do mais recente para o mais antigo', () => {
    const list = [
      exam(1, 'Feito antigo', { doneDate: '2026-10-01' }),
      exam(2, 'Feito novo', { doneDate: '2026-11-10' }),
      exam(3, 'Pedido', { requestedDate: '2026-11-15' }),
      exam(4, 'Sem data'),
      exam(5, 'Pedido antes', { requestedDate: '2026-11-05' }),
    ];
    expect(sortedExams(list).map((e) => e.name)).toEqual(['Pedido antes', 'Pedido', 'Sem data', 'Feito novo', 'Feito antigo']);
  });
});
