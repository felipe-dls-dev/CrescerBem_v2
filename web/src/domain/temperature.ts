// Temperatura: o texto do registro, os pontos da curva do dia e os sinais de atenção.
//
// Só junta o que foi registrado (as medidas de temperatura e as temperaturas dos sintomas) e marca no gráfico as doses
// de remédio JÁ registradas como dadas. O app NÃO calcula dose, NÃO sugere intervalo entre doses e não diz se "é febre":
// os sinais de atenção são os mesmos de sempre (domain/attentionSigns.ts), sempre com o aviso educativo.

import { AttentionSigns } from './attentionSigns';
import { dateOf, minutesBetween, timeOf } from './dates';
import { Formats } from './formats';
import type { TimelineItem } from './timeline';
import type { HealthEvent, LocalDate, LocalDateTime, MedicationDose, Temperature } from './types';

export function temperatureToTimelineItem(t: Temperature): TimelineItem {
  return {
    type: 'TEMPERATURE',
    id: t.id!,
    date: dateOf(t.dateTime),
    time: timeOf(t.dateTime),
    title: `Temperatura: ${Formats.temperature(t.celsius)}`,
    detail: t.notes?.trim() ? t.notes.trim() : null,
  };
}

/** Erro do campo de temperatura, em linguagem simples, ou null. */
export function temperatureError(text: string): string | null {
  const value = Formats.parseDecimal(text);
  if (text.trim() === '') return 'Digite a temperatura, ex.: 37,8';
  if (value === null) return 'Digite só números, ex.: 37,8';
  return null;
}

/**
 * Sinais de atenção de uma medida: os mesmos de um sintoma com esta temperatura. [birthDate] é a data de nascimento
 * do bebê (a regra de febre em menor de 3 meses usa a idade); para a mãe, passe null (só valem os limites de temperatura).
 */
export function temperatureSigns(celsius: number, dateTime: LocalDateTime, birthDate: LocalDate | null): string[] {
  const event: HealthEvent = { babyId: 0, dateTime, symptoms: [], intensity: 'MILD', soughtCare: false, temperatureCelsius: celsius };
  return AttentionSigns.evaluate(event, birthDate ?? '1900-01-01');
}

export interface TempPoint {
  /** Id do registro de origem (uma medida de temperatura ou um sintoma). */
  id: number;
  /** Minutos desde 0h do dia. */
  minutes: number;
  celsius: number;
  /** De onde veio: uma medida de temperatura ou um sintoma com temperatura. */
  source: 'MEASURE' | 'SYMPTOM';
}

const minutesIntoDay = (day: LocalDate, dateTime: LocalDateTime): number => minutesBetween(`${day}T00:00`, dateTime);

/** Pontos do dia: as medidas e as temperaturas dos sintomas, em ordem de horário. */
export function temperaturePointsOfDay(day: LocalDate, temperatures: Temperature[], events: HealthEvent[]): TempPoint[] {
  const points: TempPoint[] = [
    ...temperatures.filter((t) => dateOf(t.dateTime) === day).map((t) => ({ id: t.id!, minutes: minutesIntoDay(day, t.dateTime), celsius: t.celsius, source: 'MEASURE' as const })),
    ...events
      .filter((e) => e.temperatureCelsius != null && dateOf(e.dateTime) === day)
      .map((e) => ({ id: e.id!, minutes: minutesIntoDay(day, e.dateTime), celsius: e.temperatureCelsius!, source: 'SYMPTOM' as const })),
  ];
  return points.sort((a, b) => a.minutes - b.minutes);
}

export interface DoseMark {
  minutes: number;
  name: string;
}

/** Doses do dia que já foram registradas como dadas, no horário em que foram dadas. Doses só agendadas não entram. */
export function dosesGivenOnDay(day: LocalDate, doses: MedicationDose[]): DoseMark[] {
  return doses
    .filter((d) => d.status === 'GIVEN' && dateOf(d.givenAt ?? d.scheduledAt) === day)
    .map((d) => ({ minutes: minutesIntoDay(day, d.givenAt ?? d.scheduledAt), name: d.name }))
    .sort((a, b) => a.minutes - b.minutes);
}

/** "08:30". */
export const clockOf = (minutes: number): string => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export interface TempSummary {
  min: number;
  max: number;
  count: number;
}

export function temperatureSummary(points: TempPoint[]): TempSummary | null {
  if (points.length === 0) return null;
  const values = points.map((p) => p.celsius);
  return { min: Math.min(...values), max: Math.max(...values), count: points.length };
}
