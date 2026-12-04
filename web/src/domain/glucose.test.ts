import { describe, expect, it } from 'vitest';
import { GLUCOSE_NOTE_MAX, cleanTargets, describeReading, glucoseMomentLabel, isAboveTarget, parseGlucose, parseTarget, readingsOfDay, summaryByMoment, targetFor } from './glucose';
import { GLUCOSE_MOMENTS, type GlucoseReading, type GlucoseTarget } from './types';

const r = (id: number, dateTime: string, mgdl: number, moment: GlucoseReading['moment']): GlucoseReading => ({ id, babyId: -1, dateTime, mgdl, moment });
const targets: GlucoseTarget[] = [
  { moment: 'FASTING', maxMgdl: 95 },
  { moment: 'AFTER_1H', maxMgdl: 140 },
];

describe('glicemia em casa', () => {
  it('lê o valor digitado e recusa o que não é medida', () => {
    expect(parseGlucose('95')).toEqual({ value: 95 });
    expect(parseGlucose(' 110 mg/dL ')).toEqual({ value: 110 });
    expect(parseGlucose('')).toHaveProperty('error');
    expect(parseGlucose('9,5')).toHaveProperty('error');
    expect(parseGlucose('abc')).toHaveProperty('error');
    expect(parseGlucose('19')).toHaveProperty('error'); // abaixo do possível
    expect(parseGlucose('601')).toHaveProperty('error'); // acima do possível
    expect(parseGlucose('1000')).toHaveProperty('error');
    expect(GLUCOSE_NOTE_MAX).toBe(200);
  });

  it('a meta é digitada pela mãe: vazio é "sem meta" e o resto precisa ser um valor possível', () => {
    expect(parseTarget('')).toEqual({ value: null });
    expect(parseTarget('95')).toEqual({ value: 95 });
    expect(parseTarget('30')).toHaveProperty('error');
    expect(parseTarget('301')).toHaveProperty('error');
    expect(parseTarget('9,5')).toHaveProperty('error');
  });

  it('só compara com a meta que ela anotou para o momento; sem meta, não marca nada', () => {
    expect(targetFor(targets, 'FASTING')).toBe(95);
    expect(targetFor(targets, 'AFTER_2H')).toBeNull();
    expect(targetFor(undefined, 'FASTING')).toBeNull();
    expect(isAboveTarget({ mgdl: 96, moment: 'FASTING' }, targets)).toBe(true);
    expect(isAboveTarget({ mgdl: 95, moment: 'FASTING' }, targets)).toBe(false); // igual à meta não passa dela
    expect(isAboveTarget({ mgdl: 300, moment: 'AFTER_2H' }, targets)).toBe(false); // sem meta para esse momento
    expect(isAboveTarget({ mgdl: 300, moment: 'FASTING' }, null)).toBe(false);
  });

  it('metas guardadas no aparelho são conferidas de novo ao ler: um por momento, valores possíveis', () => {
    expect(
      cleanTargets([
        { moment: 'FASTING', maxMgdl: 95 },
        { moment: 'FASTING', maxMgdl: 100 }, // repetido
        { moment: 'AFTER_1H', maxMgdl: 5 }, // impossível
        { moment: 'XXX', maxMgdl: 100 },
        { moment: 'AFTER_2H', maxMgdl: 120.5 },
        'lixo',
        null,
        { moment: 'AFTER_2H', maxMgdl: 120 },
      ]),
    ).toEqual([
      { moment: 'FASTING', maxMgdl: 95 },
      { moment: 'AFTER_2H', maxMgdl: 120 },
    ]);
    expect(cleanTargets('x')).toEqual([]);
  });

  it('resume por momento no período: quantas, menor, maior, média e quantas passaram da meta anotada', () => {
    const readings = [
      r(1, '2026-11-10T07:00', 90, 'FASTING'),
      r(2, '2026-11-11T07:00', 100, 'FASTING'),
      r(3, '2026-11-12T07:00', 92, 'FASTING'),
      r(4, '2026-11-12T10:00', 150, 'AFTER_1H'),
      r(5, '2026-11-12T13:00', 130, 'AFTER_2H'),
      r(6, '2026-10-01T07:00', 200, 'FASTING'), // fora do período
    ];
    const summary = summaryByMoment(readings, targets, '2026-11-01', '2026-11-30');
    expect(summary.map((s) => s.moment)).toEqual(['FASTING', 'AFTER_1H', 'AFTER_2H']);
    expect(summary[0]).toEqual({ moment: 'FASTING', count: 3, min: 90, max: 100, average: 94, above: 1 });
    expect(summary[1]).toMatchObject({ count: 1, above: 1 });
    expect(summary[2]).toMatchObject({ count: 1, average: 130, above: null }); // sem meta: não se compara
    expect(summaryByMoment([], targets, '2026-11-01', '2026-11-30')).toEqual([]);
  });

  it('as medidas de um dia vêm da mais antiga para a mais nova, e os momentos têm nome', () => {
    const readings = [r(1, '2026-11-10T13:00', 130, 'AFTER_2H'), r(2, '2026-11-10T07:00', 90, 'FASTING'), r(3, '2026-11-11T07:00', 95, 'FASTING')];
    expect(readingsOfDay(readings, '2026-11-10').map((x) => x.id)).toEqual([2, 1]);
    expect(GLUCOSE_MOMENTS.every((m) => glucoseMomentLabel[m].length > 0)).toBe(true);
    expect(describeReading({ mgdl: 90, moment: 'FASTING' })).toBe('90 mg/dL · em jejum');
  });
});
