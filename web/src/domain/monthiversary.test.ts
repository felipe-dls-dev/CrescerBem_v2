// Mesversário: quando sugerir a foto do mês, o prazo, o que já foi feito e o mês pedido por endereço. Dados fictícios.

import { describe, expect, it } from 'vitest';
import { MONTHIVERSARY_GRACE_DAYS, monthTitle, monthiversaryDate, monthiversaryToCelebrate, monthsDone, parseMonth } from './monthiversary';
import type { Moment } from './types';

describe('o dia do mesversário', () => {
  it('é a data em que o bebê completa os meses', () => {
    expect(monthiversaryDate('2026-01-10', 1)).toBe('2026-02-10');
    expect(monthiversaryDate('2026-01-10', 12)).toBe('2027-01-10');
  });

  it('nascido num dia que não existe no mês, cai no último dia do mês', () => {
    expect(monthiversaryDate('2026-01-31', 1)).toBe('2026-02-28');
    expect(monthiversaryDate('2026-01-31', 2)).toBe('2026-03-31');
    expect(monthiversaryDate('2026-01-30', 1)).toBe('2026-02-28');
  });

  it('o título concorda com o número', () => {
    expect(monthTitle(1)).toBe('1 mês');
    expect(monthTitle(7)).toBe('7 meses');
  });
});

describe('quando sugerir a foto do mês', () => {
  const birth = '2026-01-10';

  it('no dia do mesversário e nos dias seguintes, até o prazo', () => {
    expect(monthiversaryToCelebrate(birth, '2026-03-10')).toEqual({ months: 2, date: '2026-03-10' });
    expect(monthiversaryToCelebrate(birth, '2026-03-17')).toEqual({ months: 2, date: '2026-03-10' }); // 7 dias depois ainda vale
    expect(monthiversaryToCelebrate(birth, '2026-03-18')).toBeNull(); // 8 dias depois, não
    expect(MONTHIVERSARY_GRACE_DAYS).toBe(7);
  });

  it('antes do primeiro mesversário e depois do 12º não há sugestão', () => {
    expect(monthiversaryToCelebrate(birth, '2026-02-09')).toBeNull();
    expect(monthiversaryToCelebrate(birth, '2026-01-10')).toBeNull(); // dia do nascimento
    expect(monthiversaryToCelebrate(birth, '2027-01-18')).toBeNull();
    expect(monthiversaryToCelebrate(birth, '2027-06-10')).toBeNull();
  });

  it('o 12º mesversário (1 ano) ainda conta', () => {
    expect(monthiversaryToCelebrate(birth, '2027-01-10')).toEqual({ months: 12, date: '2027-01-10' });
  });

  it('mês que já tem a foto guardada não é sugerido de novo', () => {
    expect(monthiversaryToCelebrate(birth, '2026-03-10', new Set([2]))).toBeNull();
    expect(monthiversaryToCelebrate(birth, '2026-03-10', new Set([1, 3]))).not.toBeNull();
  });

  it('com o mesversário caindo no fim do mês curto, avisa no último dia', () => {
    expect(monthiversaryToCelebrate('2026-01-31', '2026-02-28')).toEqual({ months: 1, date: '2026-02-28' });
  });
});

describe('meses feitos', () => {
  const moment = (over: Partial<Moment>): Moment => ({ id: 1, babyId: 1, dateTime: '2026-03-10T10:00', title: 'x', ...over });

  it('só os momentos do tipo MONTHLY com mês inteiro contam', () => {
    const done = monthsDone([moment({ kind: 'MONTHLY', month: 2 }), moment({ kind: 'MONTHLY', month: 5 }), moment({ kind: 'BIRTH_STORY', month: 9 }), moment({}), moment({ kind: 'MONTHLY' })]);
    expect([...done].sort()).toEqual([2, 5]);
  });
});

describe('mês pedido pelo endereço', () => {
  it('aceita de 1 a 12 e recusa o resto', () => {
    expect(parseMonth('1')).toBe(1);
    expect(parseMonth('12')).toBe(12);
    expect(parseMonth('0')).toBeNull();
    expect(parseMonth('13')).toBeNull();
    expect(parseMonth('abc')).toBeNull();
    expect(parseMonth('3.5')).toBeNull();
    expect(parseMonth('-2')).toBeNull();
    expect(parseMonth('')).toBeNull();
    expect(parseMonth(null)).toBeNull();
    expect(parseMonth(undefined)).toBeNull();
  });
});
