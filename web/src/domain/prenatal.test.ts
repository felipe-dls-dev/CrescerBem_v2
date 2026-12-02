import { describe, expect, it } from 'vitest';
import { Formats } from './formats';
import { Plausibility } from './plausibility';
import { measureNote, pressureAlert, pressureLevel, prenatalSeries } from './prenatal';
import type { GrowthMeasurement } from './types';

const m = (id: number, date: string, type: GrowthMeasurement['type'], value: number, value2?: number): GrowthMeasurement => ({
  id,
  babyId: -1,
  date,
  type,
  value,
  ...(value2 !== undefined ? { value2 } : {}),
});

describe('pressão arterial na gestação (Ministério da Saúde)', () => {
  it('140 por 90 ou mais é alta; 160 por 110 ou mais é urgência; a máxima OU a mínima bastam', () => {
    expect(pressureLevel(120, 80)).toBe('NORMAL');
    expect(pressureLevel(139, 89)).toBe('NORMAL');
    expect(pressureLevel(140, 80)).toBe('HIGH');
    expect(pressureLevel(120, 90)).toBe('HIGH');
    expect(pressureLevel(150, 95)).toBe('HIGH');
    expect(pressureLevel(160, 100)).toBe('URGENT');
    expect(pressureLevel(150, 110)).toBe('URGENT');
    expect(pressureLevel(135)).toBe('NORMAL');
    expect(pressureLevel(145)).toBe('HIGH');
  });

  it('o aviso só existe quando a pressão está alta e traz a orientação e os sinais de alerta', () => {
    expect(pressureAlert(120, 80)).toEqual([]);
    const high = pressureAlert(142, 92).join(' ');
    expect(high).toContain('14 por 9');
    expect(high).toContain('buscar atendimento imediatamente');
    expect(high).toContain('dor de cabeça forte');
    expect(high).toContain('192 (SAMU)');
    const urgent = pressureAlert(165, 112).join(' ');
    expect(urgent).toContain('urgência');
    expect(urgent).toContain('Procure atendimento imediato');
    // O texto descreve e orienta; não diagnostica.
    expect(`${high} ${urgent}`).not.toMatch(/você tem|diagnóstico de|pré-eclâmpsia confirmada/i);
  });

  it('a frase sobre a última medida: pressão alta e batimentos dentro ou fora de 120 a 160', () => {
    expect(measureNote('BLOOD_PRESSURE', { value: 118, value2: 76 })).toBeNull();
    expect(measureNote('BLOOD_PRESSURE', { value: 142, value2: 90 })).toContain('140 × 90');
    expect(measureNote('BLOOD_PRESSURE', { value: 165, value2: 115 })).toContain('urgência');
    expect(measureNote('FETAL_HEART_RATE', { value: 140 })).toContain('entre 120 e 160');
    expect(measureNote('FETAL_HEART_RATE', { value: 120 })).toContain('entre 120 e 160');
    expect(measureNote('FETAL_HEART_RATE', { value: 160 })).toContain('entre 120 e 160');
    expect(measureNote('FETAL_HEART_RATE', { value: 175 })).toContain('fora da faixa');
    expect(measureNote('FETAL_HEART_RATE', { value: 100 })).toContain('Converse com a sua equipe');
    expect(measureNote('UTERINE_HEIGHT', { value: 26 })).toBeNull();
  });
});

describe('séries do pré-natal', () => {
  const due = '2027-03-01';
  const items = [
    m(1, '2026-10-01', 'BLOOD_PRESSURE', 118, 76),
    m(2, '2026-12-01', 'BLOOD_PRESSURE', 128, 82),
    m(3, '2026-11-01', 'UTERINE_HEIGHT', 22),
    m(4, '2026-05-01', 'BLOOD_PRESSURE', 110, 70),
  ];

  it('pontos por semana de gestação, em ordem de data, só os da gestação', () => {
    const bp = prenatalSeries(items, 'BLOOD_PRESSURE', due);
    expect(bp.map((p) => p.date)).toEqual(['2026-10-01', '2026-12-01']); // 2026-05-01 é antes da gestação (começou em 25/05)
    expect(bp[0].x).toBeCloseTo(18.4, 1);
    expect(bp[0]).toMatchObject({ y: 118, y2: 76 });
    expect(prenatalSeries(items, 'UTERINE_HEIGHT', due)).toHaveLength(1);
    expect(prenatalSeries(items, 'FETAL_HEART_RATE', due)).toEqual([]);
  });

  it('sem a data do parto, conta semanas desde a primeira medida', () => {
    const bp = prenatalSeries(items, 'BLOOD_PRESSURE');
    expect(bp.map((p) => p.date)).toEqual(['2026-05-01', '2026-10-01', '2026-12-01']);
    expect(bp[0].x).toBe(0);
    expect(bp[1].x).toBeCloseTo(21.9, 1);
  });
});

describe('formato e validação das medidas do pré-natal', () => {
  it('a pressão aparece como máxima/mínima', () => {
    expect(Formats.measurement('BLOOD_PRESSURE', 120, 80)).toBe('120/80 mmHg');
    expect(Formats.measurement('BLOOD_PRESSURE', 120)).toBe('120 mmHg');
    expect(Formats.measurement('UTERINE_HEIGHT', 26)).toBe('26,0 cm');
    expect(Formats.measurement('FETAL_HEART_RATE', 142)).toBe('142 bpm');
    expect(Formats.measurementTitle('BLOOD_PRESSURE', 118, 76)).toBe('Pressão arterial: 118/76 mmHg');
  });

  it('avisos de digitação (nunca bloqueiam): pressão em cmHg, fora do comum, altura uterina e batimentos', () => {
    expect(Plausibility.measurementWarning('BLOOD_PRESSURE', 120, 80)).toBeNull();
    expect(Plausibility.measurementWarning('BLOOD_PRESSURE', 12, 8)).toContain('cmHg');
    expect(Plausibility.measurementWarning('BLOOD_PRESSURE', 300, 80)).toContain('fora do comum');
    expect(Plausibility.measurementWarning('BLOOD_PRESSURE', 120, 20)).toContain('fora do comum');
    expect(Plausibility.measurementWarning('UTERINE_HEIGHT', 26)).toBeNull();
    expect(Plausibility.measurementWarning('UTERINE_HEIGHT', 260)).toContain('centímetros');
    expect(Plausibility.measurementWarning('FETAL_HEART_RATE', 140)).toBeNull();
    expect(Plausibility.measurementWarning('FETAL_HEART_RATE', 14)).toContain('fora do comum');
  });
});
