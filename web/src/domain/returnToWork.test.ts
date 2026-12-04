import { describe, expect, it } from 'vitest';
import { CHECKLIST_DEFS } from '../content/checklist';
import { COUNTDOWN_WINDOW_DAYS, countdownText, daysUntilReturn, goalError, goalSummary, goalText, showCountdown } from './returnToWork';

describe('volta ao trabalho', () => {
  it('conta os dias até a volta e escreve a contagem', () => {
    expect(daysUntilReturn('2027-02-01', '2027-01-20')).toBe(12);
    expect(daysUntilReturn('2027-02-01', '2027-02-01')).toBe(0);
    expect(daysUntilReturn('2027-01-01', '2027-02-01')).toBe(-31);
    expect(daysUntilReturn(null, '2027-02-01')).toBeNull();
    expect(countdownText(12)).toBe('Faltam 12 dias para a volta ao trabalho.');
    expect(countdownText(1)).toBe('A volta ao trabalho é amanhã.');
    expect(countdownText(0)).toBe('A volta ao trabalho é hoje.');
    expect(countdownText(-3)).toBeNull();
    expect(countdownText(null)).toBeNull();
  });

  it('a contagem em Hoje vale só nos 60 dias antes da volta', () => {
    expect(COUNTDOWN_WINDOW_DAYS).toBe(60);
    expect(showCountdown(60)).toBe(true);
    expect(showCountdown(61)).toBe(false);
    expect(showCountdown(0)).toBe(true);
    expect(showCountdown(-1)).toBe(false);
    expect(showCountdown(null)).toBe(false);
  });

  it('a meta de estoque é só conta com o que ela digitou: quanto falta e quanto por dia', () => {
    expect(goalText(goalSummary(800, 350, 12))).toBe('Faltam 450 ml em 12 dias (cerca de 38 ml por dia).');
    expect(goalSummary(800, 350, 12)).toMatchObject({ missingMl: 450, perDayMl: 38, reached: false });
    expect(goalText(goalSummary(800, 800, 12))).toBe('Meta alcançada: 800 ml no estoque.');
    expect(goalText(goalSummary(800, 1000, 3))).toBe('Meta alcançada: 1000 ml no estoque.');
    expect(goalText(goalSummary(800, 300, null))).toBe('Faltam 500 ml para a meta de 800 ml.');
    expect(goalText(goalSummary(800, 300, 0))).toBe('Faltam 500 ml para a meta de 800 ml, e a volta é hoje.');
    expect(goalText(goalSummary(800, 300, -5))).toBe('Faltam 500 ml para a meta de 800 ml.'); // depois da volta
  });

  it('valida a meta digitada', () => {
    expect(goalError(800)).toBeNull();
    expect(goalError(10)).toMatch(/50 a 60000/);
    expect(goalError(null)).not.toBeNull();
    expect(goalError(80.5)).not.toBeNull();
    expect(goalError(100_000)).not.toBeNull();
  });

  it('a lista "Volta ao trabalho" do checklist traz as sugestões e nada de conteúdo jurídico', () => {
    const work = CHECKLIST_DEFS.find((d) => d.list === 'WORK')!;
    expect(work.title).toBe('Volta ao trabalho');
    expect(work.items.map((i) => i.key)).toEqual(['work-care', 'work-adapt', 'work-pump', 'work-stock', 'work-offer', 'work-docs']);
    expect(JSON.stringify(work)).not.toMatch(/lei |direito|CLT|artigo/i);
  });
});
