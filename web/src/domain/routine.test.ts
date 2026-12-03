import { describe, expect, it } from 'vitest';
import { ROUTINE_SUGGESTIONS, ROUTINE_TEXT_MAX, cleanRoutineText, hasRoutineItem, routineProgress, routineWeek, sortedItems } from './routine';
import type { RoutineCheck, RoutineItem } from './types';

const item = (id: number, text: string, order = id, active = true): RoutineItem => ({ id, babyId: 1, text, order, active });
const check = (id: number, itemId: number, date: string): RoutineCheck => ({ id, babyId: 1, itemId, date });

describe('rotina diária', () => {
  it('limpa o texto: espaços sobrando, tamanho máximo e vazio', () => {
    expect(cleanRoutineText('  Banho   de   manhã  ')).toBe('Banho de manhã');
    expect(cleanRoutineText('   ')).toBeNull();
    expect(cleanRoutineText('x'.repeat(100))).toHaveLength(ROUTINE_TEXT_MAX);
  });

  it('item repetido, sem diferença de maiúsculas ou acentos', () => {
    const list = [item(1, 'Banho'), item(2, 'Passeio')];
    expect(hasRoutineItem(list, 'banho')).toBe(true);
    expect(hasRoutineItem(list, 'PASSEIO')).toBe(true);
    expect(hasRoutineItem(list, 'Leitura')).toBe(false);
    expect(hasRoutineItem(list, 'Banho', 1)).toBe(false); // renomear para o próprio nome não é repetição
    expect(hasRoutineItem([item(3, 'Música')], 'musica')).toBe(true);
  });

  it('lista na ordem escolhida, com desempate pelo id', () => {
    expect(sortedItems([item(3, 'C', 1), item(1, 'A', 2), item(2, 'B', 2)]).map((i) => i.text)).toEqual(['C', 'A', 'B']);
  });

  it('progresso do dia: só conta os itens ativos e as marcações daquele dia', () => {
    const items = [item(1, 'Banho'), item(2, 'Passeio'), item(3, 'Leitura', 3, false)];
    const checks = [check(1, 1, '2026-11-19'), check(2, 3, '2026-11-19'), check(3, 2, '2026-11-18')];
    expect(routineProgress(items, checks, '2026-11-19')).toEqual({ total: 2, done: 1 });
    expect(routineProgress(items, checks, '2026-11-18')).toEqual({ total: 2, done: 1 });
    expect(routineProgress(items, checks, '2026-11-17')).toEqual({ total: 2, done: 0 });
    expect(routineProgress([], [], '2026-11-19')).toEqual({ total: 0, done: 0 });
  });

  it('últimos dias: uma linha por item (inclusive os escondidos), do dia mais antigo ao mais novo', () => {
    const items = [item(1, 'Banho'), item(2, 'Leitura', 2, false)];
    const rows = routineWeek(items, [check(1, 1, '2026-11-19'), check(2, 1, '2026-11-17'), check(3, 2, '2026-11-19')], '2026-11-19', 7);
    expect(rows.map((r) => r.item.text)).toEqual(['Banho', 'Leitura']);
    expect(rows[0].days.map((d) => d.date)[0]).toBe('2026-11-13');
    expect(rows[0].days.map((d) => d.done)).toEqual([false, false, false, false, true, false, true]);
    expect(rows[1].days[6].done).toBe(true);
  });

  it('as ideias são só texto, sem conteúdo clínico (remédio, vitamina, dose)', () => {
    for (const text of [...ROUTINE_SUGGESTIONS.baby, ...ROUTINE_SUGGESTIONS.mother]) expect(text).not.toMatch(/rem[eé]dio|vitamina|dose|suplement|medicament/i);
  });
});
