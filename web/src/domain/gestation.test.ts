import { describe, expect, it } from 'vitest';
import { Gestation, type DatingInput } from './gestation';

const input = (over: Partial<DatingInput> = {}): DatingInput => ({
  method: 'LMP',
  lmp: '',
  ultrasoundDate: '',
  ultrasoundWeeks: '',
  ultrasoundDays: '',
  dueDate: '',
  ...over,
});

describe('gestação', () => {
  it('DPP = última menstruação + 280 dias', () => {
    expect(Gestation.dueFromLmp('2026-01-01')).toBe('2026-10-08');
    expect(Gestation.resolveDue(input({ lmp: '2026-01-01' }))).toBe('2026-10-08');
  });

  it('DPP pelo ultrassom: a idade medida no exame é descontada dos 280 dias', () => {
    // 20 semanas em 2026-06-01 = 140 dias → faltam 140 dias.
    expect(Gestation.dueFromUltrasound('2026-06-01', 20, 0)).toBe('2026-10-19');
    expect(Gestation.resolveDue(input({ method: 'ULTRASOUND', ultrasoundDate: '2026-06-01', ultrasoundWeeks: '20', ultrasoundDays: '3' }))).toBe('2026-10-16');
    // Dias em branco contam como zero.
    expect(Gestation.resolveDue(input({ method: 'ULTRASOUND', ultrasoundDate: '2026-06-01', ultrasoundWeeks: '20' }))).toBe('2026-10-19');
  });

  it('DPP informada pela equipe vale como está; entradas incompletas ou absurdas não resolvem', () => {
    expect(Gestation.resolveDue(input({ method: 'DUE_DATE', dueDate: '2026-12-25' }))).toBe('2026-12-25');
    expect(Gestation.resolveDue(input())).toBeNull();
    expect(Gestation.resolveDue(input({ method: 'ULTRASOUND', ultrasoundDate: '2026-06-01', ultrasoundWeeks: '3' }))).toBeNull();
    expect(Gestation.resolveDue(input({ method: 'ULTRASOUND', ultrasoundDate: '2026-06-01', ultrasoundWeeks: '20', ultrasoundDays: '7' }))).toBeNull();
  });

  it('semanas e dias, trimestre e dias até a DPP', () => {
    const due = '2026-10-08'; // DUM 2026-01-01
    expect(Gestation.describe(due, '2026-01-01')).toBe('0 dias');
    expect(Gestation.describe(due, '2026-01-06')).toBe('5 dias');
    expect(Gestation.describe(due, '2026-01-08')).toBe('1 semana');
    expect(Gestation.describe(due, '2026-06-18')).toBe('24 semanas'); // 168 dias após a DUM
    expect(Gestation.describe(due, '2026-06-21')).toBe('24 semanas e 3 dias');
    expect(Gestation.ageDays(due, '2026-06-21')).toBe(171);
    expect(Gestation.describe(due, '2026-10-08')).toBe('40 semanas');
    expect(Gestation.daysToDue(due, '2026-10-01')).toBe(7);
    expect(Gestation.daysToDue(due, '2026-10-10')).toBe(-2);
    expect([0, 97, 98, 195, 196, 280].map((d) => Gestation.trimester(d))).toEqual([1, 1, 2, 2, 3, 3]);
  });

  it('semanas completas ao nascer (prematuro, a termo) com limites seguros', () => {
    const due = '2026-10-08';
    expect(Gestation.weeksAtBirth(due, '2026-10-08')).toBe(40);
    expect(Gestation.weeksAtBirth(due, '2026-08-20')).toBe(33); // 231 dias = 33 semanas
    expect(Gestation.weeksAtBirth(due, '2025-01-01')).toBe(0);
    expect(Gestation.weeksAtBirth(due, '2030-01-01')).toBe(45);
  });

  it('erros de formulário: futuro, passou de 43 semanas, começando no futuro, falta de dados', () => {
    const today = '2026-12-01';
    expect(Gestation.datingError(input({ lmp: '2026-06-01' }), today)).toBeNull(); // ~26 semanas
    expect(Gestation.datingError(input({ lmp: '2026-12-10' }), today)).toMatch(/futuro/);
    expect(Gestation.datingError(input({ lmp: '2025-12-01' }), today)).toMatch(/mais de 43 semanas/);
    expect(Gestation.datingError(input({ method: 'DUE_DATE', dueDate: '2027-12-01' }), today)).toMatch(/começando no futuro/);
    expect(Gestation.datingError(input({ method: 'DUE_DATE', dueDate: '2027-02-01' }), today)).toBeNull();
    expect(Gestation.datingError(input(), today)).toMatch(/última menstruação/);
    expect(Gestation.datingError(input({ method: 'ULTRASOUND', ultrasoundDate: '2026-11-01', ultrasoundWeeks: '99' }), today)).toMatch(/ultrassom/);
  });
});
