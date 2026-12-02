import { describe, expect, it } from 'vitest';
import { PRETERM_BELOW_WEEKS, bandsFor, curveAgeMonths, growthChart, lmsAt, curveRows, normalCdf, percentileOf, positionBand, valueAtZ, zScore } from './growthCurves';
import {
  adherenceByMedication,
  averageOfActiveDays,
  foodsIntroduced,
  countPerWeek,
  feedingDaily,
  medicationAdherence,
  periodStart,
  pregnancyWeight,
  prenatalSummary,
  symptomsByTrimester,
  topSymptoms,
  vaccineCoverage,
  weeklyGainGrams,
  weeksFor,
  weightChange,
} from './insights';
import type { Appointment, Baby, Feeding, GrowthMeasurement, HealthEvent, MedicationDose, Vaccine } from './types';

describe('curvas da OMS', () => {
  it('as faixas batem com a tabela publicada pela OMS (meninos, peso ao nascer e aos 6 meses)', () => {
    const bands = bandsFor('WEIGHT', 'MALE');
    expect(bands).toHaveLength(25);
    // Tabela da OMS (arredondada em 0,1 kg): mês 0 → P3 2,5 · P15 2,9 · P50 3,3 · P85 3,9 · P97 4,3
    expect(bands[0].p3).toBeCloseTo(2.5, 1);
    expect(bands[0].p15).toBeCloseTo(2.9, 1);
    expect(bands[0].p50).toBeCloseTo(3.3464, 4);
    expect(bands[0].p85).toBeCloseTo(3.9, 1);
    expect(bands[0].p97).toBeCloseTo(4.3, 1);
    // Mês 6: P3 6,4 · P15 7,1 · P50 7,9 · P85 8,9 · P97 9,7
    expect(bands[6].p3).toBeCloseTo(6.4, 1);
    expect(bands[6].p50).toBeCloseTo(7.9, 1);
    expect(bands[6].p15).toBeCloseTo(7.1, 1);
    expect(bands[6].p85).toBeCloseTo(8.9, 1);
    expect(bands[6].p97).toBeCloseTo(9.7, 1);
  });

  it('comprimento e perímetro cefálico (meninas, mês 0) também conferem', () => {
    expect(bandsFor('HEIGHT', 'FEMALE')[0].p50).toBeCloseTo(49.1, 1);
    expect(bandsFor('HEIGHT', 'FEMALE')[0].p3).toBeCloseTo(45.6, 1);
    expect(bandsFor('HEAD_CIRCUMFERENCE', 'MALE')[0].p50).toBeCloseTo(34.5, 1);
    expect(bandsFor('HEAD_CIRCUMFERENCE', 'MALE')[0].p97).toBeCloseTo(36.9, 1);
  });

  it('percentil: a mediana é 50, e valor e z são inversos', () => {
    expect(percentileOf('WEIGHT', 'MALE', 0, 3.3464)).toBeCloseTo(50, 1);
    const lms = lmsAt(curveRows('WEIGHT', 'FEMALE'), 3.5);
    expect(zScore(lms, valueAtZ(lms, 1.2))).toBeCloseTo(1.2, 6);
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 3);
    expect(normalCdf(-1.0364)).toBeCloseTo(0.15, 3);
    // P97 da tabela aos 6 meses (meninos): 9,7 kg → perto do percentil 97
    expect(percentileOf('WEIGHT', 'MALE', 6, 9.7)).toBeGreaterThan(96);
    expect(percentileOf('WEIGHT', 'MALE', 6, 9.7)).toBeLessThan(98);
  });

  it('interpola entre os meses', () => {
    const rows = curveRows('WEIGHT', 'MALE');
    expect(lmsAt(rows, 1.5).M).toBeCloseTo((rows[1][2] + rows[2][2]) / 2, 6);
    expect(lmsAt(rows, 99).M).toBe(rows[24][2]); // limita no último mês
    expect(lmsAt(rows, -3).M).toBe(rows[0][2]);
  });

  it('faixas de posição só descrevem: abaixo de 3, 3 a 15, 15 a 85, 85 a 97, acima de 97', () => {
    expect([1, 10, 50, 90, 99].map(positionBand)).toEqual(['BELOW', 'LOW', 'MIDDLE', 'HIGH', 'ABOVE']);
  });

  it('prematuro usa a idade corrigida; a termo, não', () => {
    const term: Baby = { name: 'A', birthDate: '2026-01-01', colorIndex: 0, gestationalWeeksAtBirth: 40 };
    const preterm: Baby = { name: 'B', birthDate: '2026-01-01', colorIndex: 0, gestationalWeeksAtBirth: 32 };
    const unknown: Baby = { name: 'C', birthDate: '2026-01-01', colorIndex: 0 };
    // 90 dias de vida: a termo = 90 dias; com 32 semanas faltavam 8 semanas (56 dias) → 34 dias corrigidos
    expect(curveAgeMonths(term, '2026-04-01').months).toBeCloseTo(90 / 30.4375, 6);
    expect(curveAgeMonths(unknown, '2026-04-01').corrected).toBe(false);
    const c = curveAgeMonths(preterm, '2026-04-01');
    expect(c.corrected).toBe(true);
    expect(c.months).toBeCloseTo(34 / 30.4375, 6);
    expect(PRETERM_BELOW_WEEKS).toBe(37);
    // nunca negativa
    expect(curveAgeMonths(preterm, '2026-01-10').months).toBe(0);
  });

  it('gráfico do bebê: pontos em ordem, percentil calculado, fora dos 24 meses fica de fora', () => {
    const baby: Baby = { name: 'Bebê Teste', birthDate: '2026-01-01', colorIndex: 0, sex: 'MALE' };
    const m = (date: string, value: number, type: GrowthMeasurement['type'] = 'WEIGHT'): GrowthMeasurement => ({ babyId: 1, date, type, value });
    const chart = growthChart(baby, 'MALE', 'WEIGHT', [m('2026-03-01', 5.8), m('2026-01-01', 3.3), m('2026-02-01', 4.5, 'HEIGHT'), m('2029-01-01', 14)]);
    expect(chart.points.map((p) => p.date)).toEqual(['2026-01-01', '2026-03-01']);
    expect(chart.points[0].percentile).toBeGreaterThan(40);
    expect(chart.points[0].percentile).toBeLessThan(55);
    expect(chart.corrected).toBe(false);
  });
});

describe('períodos e semanas', () => {
  it('início do período e quantidade de semanas', () => {
    expect(periodStart(7, '2026-12-10', '2026-01-01')).toBe('2026-12-04');
    expect(periodStart('ALL', '2026-12-10', '2026-11-01')).toBe('2026-11-01');
    expect(periodStart('ALL', '2026-12-10', '2027-01-01')).toBe('2026-12-10');
    expect(weeksFor(30, '', '')).toBe(5);
    expect(weeksFor('ALL', '2026-01-01', '2026-12-31')).toBe(26);
    expect(weeksFor('ALL', '2026-12-30', '2026-12-31')).toBe(4);
  });

  it('conta registros por bloco de 7 dias terminando hoje', () => {
    const buckets = countPerWeek(['2026-12-10', '2026-12-09', '2026-12-03', '2026-12-04', '2026-11-20'], '2026-12-10', 2);
    expect(buckets.map((b) => [b.start, b.end, b.count])).toEqual([
      ['2026-11-27', '2026-12-03', 1],
      ['2026-12-04', '2026-12-10', 3],
    ]);
  });
});

describe('remédios', () => {
  const dose = (scheduledAt: string, status: MedicationDose['status'], name = 'Remédio Teste'): MedicationDose => ({ babyId: 1, name, scheduledAt, status });
  const now = '2026-12-10T12:00';

  it('regularidade: dadas, puladas, sem registro (já passou) e futuras', () => {
    const doses = [
      dose('2026-12-08T08:00', 'GIVEN'),
      dose('2026-12-08T20:00', 'GIVEN'),
      dose('2026-12-09T08:00', 'SKIPPED'),
      dose('2026-12-09T20:00', 'SCHEDULED'),
      dose('2026-12-10T20:00', 'SCHEDULED'),
      dose('2026-11-01T08:00', 'GIVEN'),
    ];
    expect(medicationAdherence(doses, '2026-12-01', '2026-12-31', now)).toEqual({ given: 2, skipped: 1, missed: 1, upcoming: 1, due: 4, percent: 50 });
    expect(medicationAdherence([], '2026-12-01', '2026-12-31', now).percent).toBeNull();
  });

  it('por remédio, em ordem de doses devidas', () => {
    const doses = [dose('2026-12-08T08:00', 'GIVEN', 'A'), dose('2026-12-08T09:00', 'GIVEN', 'B'), dose('2026-12-09T09:00', 'SCHEDULED', 'B'), dose('2026-12-20T09:00', 'SCHEDULED', 'C')];
    expect(adherenceByMedication(doses, '2026-12-01', '2026-12-31', now).map((a) => [a.name, a.due, a.percent])).toEqual([
      ['B', 2, 50],
      ['A', 1, 100],
      ['C', 0, null],
    ]);
  });
});

describe('gestação da mãe', () => {
  const due = '2027-03-08'; // DUM 2026-06-01
  const w = (date: string, value: number): GrowthMeasurement => ({ babyId: -1, date, type: 'WEIGHT', value });

  it('peso por semana de gestação, só dentro da gestação, e variação sem julgamento', () => {
    const pts = pregnancyWeight([w('2026-09-07', 66), w('2026-06-01', 60), w('2026-05-01', 59), { ...w('2026-07-01', 170), type: 'HEIGHT' }], due);
    expect(pts.map((p) => [Math.round(p.x * 10) / 10, p.y])).toEqual([
      [0, 60],
      [14, 66],
    ]);
    expect(weightChange(pts)).toEqual({ kg: 6, weeks: 14 });
    expect(weightChange(pts.slice(0, 1))).toBeNull();
  });

  it('consultas durante a gestação: realizadas por trimestre, meta de 7 e as próximas', () => {
    const a = (dateTime: string, status: Appointment['status']): Appointment => ({ babyId: -1, title: 'Consulta', dateTime, status });
    const s = prenatalSummary(
      [
        a('2026-07-01T09:00', 'DONE'), // 4 semanas: 1º
        a('2026-09-15T09:00', 'DONE'), // 15 semanas: 2º
        a('2026-10-20T09:00', 'DONE'), // 20 semanas: 2º
        a('2027-01-20T09:00', 'DONE'), // 33 semanas: 3º
        a('2027-02-01T09:00', 'CANCELED'),
        a('2027-02-10T09:00', 'SCHEDULED'),
        a('2025-01-01T09:00', 'DONE'), // antes da gestação: fora
        a('2027-05-01T09:00', 'DONE'), // depois do parto: fora
      ],
      due,
      '2027-02-01',
    );
    expect(s.done).toBe(4);
    expect(s.target).toBe(7);
    expect(s.byTrimester).toEqual([1, 2, 1]);
    expect(s.upcoming.map((x) => x.dateTime)).toEqual(['2027-02-10T09:00']);
  });

  it('sintomas por trimestre', () => {
    const e = (dateTime: string): HealthEvent => ({ babyId: -1, dateTime, symptoms: ['COUGH'], intensity: 'MILD', soughtCare: false });
    expect(symptomsByTrimester([e('2026-07-01T10:00'), e('2026-07-02T10:00'), e('2026-12-01T10:00'), e('2020-01-01T10:00')], due)).toEqual([2, 1, 0]); // 1/12 = 26 semanas: 2º trimestre
  });

  it('sintomas mais comuns', () => {
    const e = (symptoms: HealthEvent['symptoms']): HealthEvent => ({ babyId: 1, dateTime: '2026-12-01T10:00', symptoms, intensity: 'MILD', soughtCare: false });
    expect(topSymptoms([e(['FEVER', 'COUGH']), e(['COUGH']), e(['COUGH']), e(['FEVER'])], 2)).toEqual([
      { symptom: 'COUGH', count: 3 },
      { symptom: 'FEVER', count: 2 },
    ]);
  });
});

describe('bebê', () => {
  it('alimentação por dia e média dos dias com registro', () => {
    const f = (dateTime: string, over: Partial<Feeding>): Feeding => ({ babyId: 1, dateTime, type: 'BREAST_MILK', firstTime: false, ...over });
    const days = feedingDaily(
      [
        f('2026-12-01T08:00', { durationMinutes: 15 }),
        f('2026-12-01T12:00', { durationMinutes: 10 }),
        f('2026-12-01T18:00', { type: 'FORMULA', amountMl: 90 }),
        f('2026-12-03T09:00', { type: 'FRUIT' }),
        f('2026-11-30T09:00', {}), // fora do período
      ],
      '2026-12-01',
      '2026-12-04',
    );
    expect(days.map((d) => [d.date, d.breastfeedings, d.breastMinutes, d.formulaMl, d.meals])).toEqual([
      ['2026-12-01', 2, 25, 90, 0],
      ['2026-12-02', 0, 0, 0, 0],
      ['2026-12-03', 0, 0, 0, 1],
      ['2026-12-04', 0, 0, 0, 0],
    ]);
    expect(averageOfActiveDays(days, (d) => d.breastfeedings)).toBe(1); // (2 + 0) / 2 dias com registro
    expect(averageOfActiveDays(days.slice(1, 2), (d) => d.breastfeedings)).toBeNull();
  });

  it('alimentos introduzidos: primeira data, quantas vezes, mais recente primeiro', () => {
    const f = (dateTime: string, food?: string): Feeding => ({ babyId: 1, dateTime, type: 'FRUIT', food, firstTime: false });
    expect(foodsIntroduced([f('2026-12-05T10:00', 'Banana'), f('2026-12-01T10:00', 'banana'), f('2026-12-03T10:00', 'Maçã'), f('2026-12-04T10:00'), f('2026-12-04T11:00', '  ')])).toEqual([
      { food: 'Maçã', first: '2026-12-03', times: 1 },
      { food: 'banana', first: '2026-12-01', times: 2 },
    ]);
  });

  it('cobertura de vacinas ignora as que não se aplicam', () => {
    const v = (over: Partial<Vaccine>): Vaccine => ({ babyId: 1, name: 'V', status: 'SCHEDULED', scheduledDate: '2026-12-01', ...over });
    const c = vaccineCoverage(
      [v({ status: 'APPLIED', appliedDate: '2026-11-01' }), v({ scheduledDate: '2026-10-01' }), v({ scheduledDate: '2026-12-20' }), v({ status: 'NOT_APPLICABLE' })],
      '2026-12-10',
    );
    expect(c.total).toBe(3);
    expect(c.applied).toBe(1);
    expect(c.overdue + c.pending).toBe(1);
    expect(c.planned).toBe(1);
  });

  it('ganho por semana entre as duas últimas medidas', () => {
    const gain = weeklyGainGrams([{ date: '2026-11-10', value: 4.0 }, { date: '2026-11-24', value: 4.4 }]);
    expect(gain?.grams).toBeCloseTo(200, 6);
    expect([gain?.from, gain?.to]).toEqual(['2026-11-10', '2026-11-24']);
    expect(weeklyGainGrams([{ date: '2026-11-10', value: 4.0 }])).toBeNull();
  });
});
