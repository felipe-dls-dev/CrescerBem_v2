import { describe, expect, it } from 'vitest';
import { GAIN_RANGE_KG, MIN_WEEKLY_GAIN_G, bmi, chartWeek, classifyBmi, weightGainSummary } from './weightGain';
import type { GrowthMeasurement } from './types';

const DUE = '2027-03-01'; // primeiro dia da gestação: 2026-05-25
const w = (id: number, date: string, value: number): GrowthMeasurement => ({ id, babyId: -1, date, type: 'WEIGHT', value });

describe('IMC antes da gestação', () => {
  it('calcula com uma casa decimal e recusa o que falta', () => {
    expect(bmi(60, 165)).toBe(22);
    expect(bmi(70, 160)).toBe(27.3);
    expect(bmi(null, 165)).toBeNull();
    expect(bmi(60, undefined)).toBeNull();
    expect(bmi(0, 165)).toBeNull();
  });

  it('classe pelos cortes da caderneta: <18,5; 18,5 a <25; 25 a <30; 30 ou mais', () => {
    expect(classifyBmi(18.4)).toBe('UNDERWEIGHT');
    expect(classifyBmi(18.5)).toBe('NORMAL');
    expect(classifyBmi(24.9)).toBe('NORMAL');
    expect(classifyBmi(25)).toBe('OVERWEIGHT');
    expect(classifyBmi(29.9)).toBe('OVERWEIGHT');
    expect(classifyBmi(30)).toBe('OBESE');
  });

  it('as faixas e as taxas são as do texto da caderneta, e a faixa diminui com o IMC', () => {
    expect(GAIN_RANGE_KG).toEqual({ UNDERWEIGHT: { min: 9.7, max: 12.2 }, NORMAL: { min: 8, max: 12 }, OVERWEIGHT: { min: 7, max: 9 }, OBESE: { min: 5, max: 7.2 } });
    expect(MIN_WEEKLY_GAIN_G).toEqual({ UNDERWEIGHT: 242, NORMAL: 200, OVERWEIGHT: 175, OBESE: 125 });
  });
});

describe('semana para os gráficos (regra da caderneta)', () => {
  it('1 a 3 dias = semanas completas; 4 a 6 dias = a semana seguinte', () => {
    // 12 semanas e 2 dias → 12; 13 semanas e 5 dias → 14. Dia 0 da gestação = 2026-05-25.
    expect(chartWeek(DUE, '2026-08-19')).toBe(12); // 84 + 2 dias
    expect(chartWeek(DUE, '2026-08-29')).toBe(14); // 91 + 5 dias
    expect(chartWeek(DUE, '2026-05-25')).toBe(0);
    expect(chartWeek(DUE, '2027-03-01')).toBe(40);
    expect(chartWeek(DUE, '2026-05-01')).toBe(0); // antes do começo não fica negativo
  });
});

describe('resumo do ganho de peso', () => {
  const base = { preWeightKg: 60, heightCm: 165, due: DUE, today: '2026-12-01', babiesCount: 1 };

  it('sem o peso de antes ou sem a altura não há resumo', () => {
    expect(weightGainSummary({ ...base, preWeightKg: null, weights: [] })).toBeNull();
    expect(weightGainSummary({ ...base, heightCm: null, weights: [] })).toBeNull();
  });

  it('mostra o IMC, a classe, a faixa total e o último peso com o ganho (peso medido − peso antes)', () => {
    const s = weightGainSummary({ ...base, weights: [w(1, '2026-07-01', 61), w(2, '2026-10-20', 66.5), w(3, '2026-06-01', 59)] })!;
    expect(s).toMatchObject({ bmi: 22, klass: 'NORMAL', range: { min: 8, max: 12 }, minWeeklyGainG: 200 });
    expect(s.last).toEqual({ date: '2026-10-20', kg: 66.5, gainKg: 6.5, week: 21 });
  });

  it('só conta pesos de depois do começo da gestação e de até hoje (peso de antes de engravidar e peso futuro ficam de fora)', () => {
    const s = weightGainSummary({ ...base, weights: [w(1, '2026-04-01', 58), w(2, '2026-12-20', 80), w(3, '2026-09-01', 63)] })!;
    expect(s.last).toMatchObject({ date: '2026-09-01', kg: 63, gainKg: 3 });
  });

  it('ignora medidas que não são peso, e o ganho pode ser negativo (o app só descreve)', () => {
    const height: GrowthMeasurement = { id: 9, babyId: -1, date: '2026-10-01', type: 'HEIGHT', value: 165 };
    const s = weightGainSummary({ ...base, weights: [height, w(1, '2026-10-02', 59)] })!;
    expect(s.last).toMatchObject({ kg: 59, gainKg: -1 });
  });

  it('gêmeos: sem faixa (a caderneta diz que o instrumento não foi testado), mas com o ganho', () => {
    const s = weightGainSummary({ ...base, babiesCount: 2, weights: [w(1, '2026-10-02', 64)] })!;
    expect(s.range).toBeNull();
    expect(s.last!.gainKg).toBe(4);
  });

  it('sem nenhum peso na gestação ainda, só o IMC e a faixa', () => {
    const s = weightGainSummary({ ...base, weights: [] })!;
    expect(s.last).toBeNull();
    expect(s.range).toEqual({ min: 8, max: 12 });
  });
});
