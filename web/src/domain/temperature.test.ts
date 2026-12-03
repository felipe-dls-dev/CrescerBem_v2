import { describe, expect, it } from 'vitest';
import {
  clockOf,
  dosesGivenOnDay,
  temperatureError,
  temperaturePointsOfDay,
  temperatureSigns,
  temperatureSummary,
  temperatureToTimelineItem,
} from './temperature';
import type { HealthEvent, MedicationDose, Temperature } from './types';

const temp = (id: number, dateTime: string, celsius: number, notes?: string): Temperature => ({ id, babyId: 1, dateTime, celsius, notes });
const symptom = (id: number, dateTime: string, temperatureCelsius: number | null): HealthEvent => ({
  id,
  babyId: 1,
  dateTime,
  symptoms: ['FEVER'],
  intensity: 'MILD',
  soughtCare: false,
  temperatureCelsius,
});
const dose = (id: number, status: MedicationDose['status'], scheduledAt: string, givenAt?: string): MedicationDose => ({
  id,
  babyId: 1,
  name: `Remédio ${id}`,
  scheduledAt,
  status,
  givenAt,
});

describe('temperatura', () => {
  it('texto do registro na linha do tempo', () => {
    expect(temperatureToTimelineItem(temp(3, '2026-11-19T20:15', 37.8))).toEqual({
      type: 'TEMPERATURE',
      id: 3,
      date: '2026-11-19',
      time: '20:15',
      title: 'Temperatura: 37,8 °C',
      detail: null,
    });
    expect(temperatureToTimelineItem(temp(3, '2026-11-19T20:15', 36.5, ' depois do banho ')).detail).toBe('depois do banho');
  });

  it('erros do campo em linguagem simples', () => {
    expect(temperatureError('')).toBe('Digite a temperatura, ex.: 37,8');
    expect(temperatureError('abc')).toBe('Digite só números, ex.: 37,8');
    expect(temperatureError('37,8')).toBeNull();
    expect(temperatureError('37.8')).toBeNull();
  });

  it('o relógio do dia', () => {
    expect(clockOf(0)).toBe('00:00');
    expect(clockOf(8 * 60 + 5)).toBe('08:05');
    expect(clockOf(23 * 60 + 59)).toBe('23:59');
  });
});

describe('sinais de atenção da temperatura (os mesmos dos sintomas)', () => {
  const at = '2026-11-19T20:00';
  it('38 °C ou mais, e abaixo de 35,5 °C', () => {
    expect(temperatureSigns(38, at, '2025-01-01')).toContain('Temperatura de 38 °C ou mais.');
    expect(temperatureSigns(35.4, at, '2025-01-01')).toContain('Temperatura abaixo de 35,5 °C.');
    expect(temperatureSigns(36.8, at, '2025-01-01')).toEqual([]);
  });

  it('febre em bebê com menos de 3 meses usa a idade; para a mãe (sem data de nascimento) só valem os limites', () => {
    expect(temperatureSigns(37.9, at, '2026-10-20')).toContain('Febre em bebê com menos de 3 meses.');
    expect(temperatureSigns(37.9, at, '2025-01-01')).toEqual([]);
    expect(temperatureSigns(37.9, at, null)).toEqual([]);
    expect(temperatureSigns(38.4, at, null)).toEqual(['Temperatura de 38 °C ou mais.']);
  });
});

describe('curva do dia', () => {
  const day = '2026-11-19';

  it('junta as medidas e as temperaturas dos sintomas, em ordem de horário, só do dia', () => {
    const points = temperaturePointsOfDay(
      day,
      [temp(1, '2026-11-19T14:00', 38.2), temp(2, '2026-11-19T08:30', 36.9), temp(3, '2026-11-18T23:00', 39)],
      [symptom(9, '2026-11-19T11:00', 37.6), symptom(10, '2026-11-19T12:00', null), symptom(11, '2026-11-20T01:00', 37.1)],
    );
    expect(points.map((p) => [p.minutes, p.celsius, p.source, p.id])).toEqual([
      [8 * 60 + 30, 36.9, 'MEASURE', 2],
      [11 * 60, 37.6, 'SYMPTOM', 9],
      [14 * 60, 38.2, 'MEASURE', 1],
    ]);
  });

  it('resumo: menor, maior e quantidade; sem pontos, nada', () => {
    const points = temperaturePointsOfDay(day, [temp(1, '2026-11-19T14:00', 38.2), temp(2, '2026-11-19T08:30', 36.9)], []);
    expect(temperatureSummary(points)).toEqual({ min: 36.9, max: 38.2, count: 2 });
    expect(temperatureSummary([])).toBeNull();
  });

  it('só as doses já dadas aparecem, no horário em que foram dadas; agendadas e de outros dias não', () => {
    const marks = dosesGivenOnDay(day, [
      dose(1, 'GIVEN', '2026-11-19T08:00', '2026-11-19T08:20'),
      dose(2, 'SCHEDULED', '2026-11-19T12:00'),
      dose(3, 'SKIPPED', '2026-11-19T13:00'),
      dose(4, 'GIVEN', '2026-11-18T22:00', '2026-11-18T22:05'),
      dose(5, 'GIVEN', '2026-11-19T16:00'), // dada, sem hora de administração: vale a hora agendada
    ]);
    expect(marks).toEqual([
      { minutes: 8 * 60 + 20, name: 'Remédio 1' },
      { minutes: 16 * 60, name: 'Remédio 5' },
    ]);
  });
});
