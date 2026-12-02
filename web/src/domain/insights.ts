// Relatórios de evolução (BI): agrupa os registros em séries e totais para os gráficos.
// Funções puras, sem tela e sem banco. Só descrevem o que foi registrado: nada aqui diagnostica.

import { daysBetween, minusDays, plusDays, dateOf, toEpochDay } from './dates';
import { FULL_TERM_DAYS, Gestation } from './gestation';
import { vaccineDisplayStatus } from './vaccineRules';
import type { Feeding, GrowthMeasurement, HealthEvent, LocalDate, LocalDateTime, MedicationDose, Appointment, Symptom, Vaccine } from './types';

export interface XY {
  x: number;
  y: number;
}

// --- Períodos e semanas ---

export type Period = 7 | 30 | 90 | 'ALL';

export const periodLabel: Record<string, string> = { '7': 'Últimos 7 dias', '30': 'Últimos 30 dias', '90': 'Últimos 90 dias', ALL: 'Tudo' };

/** Primeiro dia do período que termina em [today]; "tudo" começa em [first]. */
export function periodStart(period: Period, today: LocalDate, first: LocalDate): LocalDate {
  if (period === 'ALL') return first < today ? first : today;
  return minusDays(today, period - 1);
}

export interface WeekBucket {
  start: LocalDate;
  end: LocalDate;
  count: number;
}

/** Contagem de datas em [weeks] blocos de 7 dias, o último terminando em [end]. */
export function countPerWeek(dates: LocalDate[], end: LocalDate, weeks: number): WeekBucket[] {
  const buckets: WeekBucket[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const bEnd = minusDays(end, i * 7);
    buckets.push({ start: minusDays(bEnd, 6), end: bEnd, count: 0 });
  }
  for (const d of dates) {
    const b = buckets.find((w) => d >= w.start && d <= w.end);
    if (b) b.count++;
  }
  return buckets;
}

/** Quantas semanas mostrar para o período (no máximo [cap]). */
export function weeksFor(period: Period, start: LocalDate, end: LocalDate, cap = 26): number {
  if (period !== 'ALL') return Math.min(cap, Math.ceil(period / 7));
  return Math.min(cap, Math.max(4, Math.ceil((daysBetween(start, end) + 1) / 7)));
}

/** Datas de todos os registros (para medir a constância de uso). */
export function recordDates(data: {
  measurements: GrowthMeasurement[];
  vaccines: Vaccine[];
  appointments: Appointment[];
  healthEvents: HealthEvent[];
  feedings: Feeding[];
  moments: { dateTime: LocalDateTime }[];
  medications: MedicationDose[];
}): LocalDate[] {
  return [
    ...data.measurements.map((m) => m.date),
    ...data.vaccines.filter((v) => v.status === 'APPLIED' && v.appliedDate).map((v) => v.appliedDate!),
    ...data.appointments.filter((a) => a.status !== 'CANCELED').map((a) => dateOf(a.dateTime)),
    ...data.healthEvents.map((e) => dateOf(e.dateTime)),
    ...data.feedings.map((f) => dateOf(f.dateTime)),
    ...data.moments.map((m) => dateOf(m.dateTime)),
    ...data.medications.filter((m) => m.status === 'GIVEN').map((m) => dateOf(m.givenAt ?? m.scheduledAt)),
  ];
}

// --- Remédios ---

export interface Adherence {
  given: number;
  skipped: number;
  /** Já passou da hora e não foi marcada como dada nem pulada. */
  missed: number;
  upcoming: number;
  /** Doses que já deviam ter sido dadas (dadas + puladas + sem registro). */
  due: number;
  /** Percentual de doses dadas entre as que já deviam ter sido dadas; null se ainda não há nenhuma. */
  percent: number | null;
}

export function medicationAdherence(doses: MedicationDose[], start: LocalDate, end: LocalDate, now: LocalDateTime): Adherence {
  const a: Adherence = { given: 0, skipped: 0, missed: 0, upcoming: 0, due: 0, percent: null };
  for (const d of doses) {
    const day = dateOf(d.scheduledAt);
    if (day < start || day > end) continue;
    if (d.status === 'GIVEN') a.given++;
    else if (d.status === 'SKIPPED') a.skipped++;
    else if (d.scheduledAt < now) a.missed++;
    else a.upcoming++;
  }
  a.due = a.given + a.skipped + a.missed;
  a.percent = a.due === 0 ? null : Math.round((a.given / a.due) * 100);
  return a;
}

export interface NamedAdherence extends Adherence {
  name: string;
}

export function adherenceByMedication(doses: MedicationDose[], start: LocalDate, end: LocalDate, now: LocalDateTime): NamedAdherence[] {
  const names = [...new Set(doses.map((d) => d.name.trim()))];
  return names
    .map((name) => ({ name, ...medicationAdherence(doses.filter((d) => d.name.trim() === name), start, end, now) }))
    .filter((a) => a.due + a.upcoming > 0)
    .sort((x, y) => y.due - x.due || x.name.localeCompare(y.name));
}

// --- Sintomas ---

export function topSymptoms(events: HealthEvent[], limit = 5): { symptom: Symptom; count: number }[] {
  const counts = new Map<Symptom, number>();
  for (const e of events) for (const s of e.symptoms) counts.set(s, (counts.get(s) ?? 0) + 1);
  return [...counts].map(([symptom, count]) => ({ symptom, count })).sort((a, b) => b.count - a.count).slice(0, limit);
}

export const inRange = <T>(items: T[], day: (item: T) => LocalDate, start: LocalDate, end: LocalDate): T[] =>
  items.filter((i) => day(i) >= start && day(i) <= end);

// --- Gestação (mãe) ---

/** Peso da mãe por semana de gestação (x = semanas, com fração). Só dentro da gestação. */
export function pregnancyWeight(measurements: GrowthMeasurement[], due: LocalDate): (XY & { date: LocalDate })[] {
  return measurements
    .filter((m) => m.type === 'WEIGHT')
    .map((m) => ({ x: Gestation.ageDays(due, m.date) / 7, y: m.value, date: m.date }))
    .filter((p) => p.x >= 0 && p.x <= 45)
    .sort((a, b) => a.x - b.x);
}

/** Diferença entre a primeira e a última medida (kg) e as semanas entre elas. Só descreve. */
export function weightChange(points: { x: number; y: number }[]): { kg: number; weeks: number } | null {
  if (points.length < 2) return null;
  const first = points[0];
  const last = points[points.length - 1];
  return { kg: last.y - first.y, weeks: last.x - first.x };
}

export const PRENATAL_TARGET = 7;

export interface PrenatalSummary {
  done: number;
  target: number;
  byTrimester: [number, number, number];
  upcoming: Appointment[];
}

/** Consultas da mãe durante a gestação (da concepção até 2 semanas depois da data provável do parto). */
export function prenatalSummary(appointments: Appointment[], due: LocalDate, today: LocalDate): PrenatalSummary {
  const from = minusDays(due, FULL_TERM_DAYS);
  const to = plusDays(due, 14);
  const inPregnancy = appointments.filter((a) => dateOf(a.dateTime) >= from && dateOf(a.dateTime) <= to);
  const done = inPregnancy.filter((a) => a.status === 'DONE');
  const byTrimester: [number, number, number] = [0, 0, 0];
  for (const a of done) byTrimester[Gestation.trimester(Gestation.ageDays(due, dateOf(a.dateTime))) - 1]++;
  const upcoming = inPregnancy.filter((a) => a.status === 'SCHEDULED' && dateOf(a.dateTime) >= today).sort((a, b) => (a.dateTime < b.dateTime ? -1 : 1));
  return { done: done.length, target: PRENATAL_TARGET, byTrimester, upcoming };
}

/** Sintomas registrados em cada trimestre da gestação. */
export function symptomsByTrimester(events: HealthEvent[], due: LocalDate): [number, number, number] {
  const out: [number, number, number] = [0, 0, 0];
  for (const e of events) {
    const age = Gestation.ageDays(due, dateOf(e.dateTime));
    if (age < 0 || age > 301) continue;
    out[Gestation.trimester(age) - 1]++;
  }
  return out;
}

// --- Bebê ---

export interface FeedingDay {
  date: LocalDate;
  breastfeedings: number;
  breastMinutes: number;
  formulaMl: number;
  meals: number;
}

export function feedingDaily(feedings: Feeding[], start: LocalDate, end: LocalDate): FeedingDay[] {
  const days: FeedingDay[] = [];
  const total = daysBetween(start, end) + 1;
  for (let i = 0; i < total; i++) days.push({ date: plusDays(start, i), breastfeedings: 0, breastMinutes: 0, formulaMl: 0, meals: 0 });
  const index = (d: LocalDate) => toEpochDay(d) - toEpochDay(start);
  for (const f of feedings) {
    const row = days[index(dateOf(f.dateTime))];
    if (!row) continue;
    if (f.type === 'BREAST_MILK') {
      row.breastfeedings++;
      row.breastMinutes += f.durationMinutes ?? 0;
    } else if (f.type === 'FORMULA') row.formulaMl += f.amountMl ?? 0;
    else if (f.type === 'FRUIT' || f.type === 'SOLID_MEAL') row.meals++;
  }
  return days;
}

/** Média por dia, considerando só os dias com algum registro de alimentação. */
export function averageOfActiveDays(days: FeedingDay[], pick: (d: FeedingDay) => number): number | null {
  const active = days.filter((d) => d.breastfeedings + d.formulaMl + d.meals > 0);
  if (active.length === 0) return null;
  return active.reduce((sum, d) => sum + pick(d), 0) / active.length;
}

export interface FoodIntroduced {
  food: string;
  first: LocalDate;
  times: number;
}

/** Alimentos já oferecidos, com a data da primeira vez; o mais recente primeiro. */
export function foodsIntroduced(feedings: Feeding[]): FoodIntroduced[] {
  const groups = new Map<string, FoodIntroduced>();
  for (const f of feedings) {
    const food = f.food?.trim();
    if (!food) continue;
    const key = food.toLowerCase();
    const day = dateOf(f.dateTime);
    const g = groups.get(key);
    if (!g) groups.set(key, { food, first: day, times: 1 });
    else {
      g.times++;
      if (day < g.first) {
        g.first = day;
        g.food = food;
      }
    }
  }
  return [...groups.values()].sort((a, b) => (a.first < b.first ? 1 : a.first > b.first ? -1 : a.food.localeCompare(b.food)));
}

export interface VaccineCoverage {
  applied: number;
  overdue: number;
  pending: number;
  planned: number;
  total: number;
}

/** Situação das vacinas (as "não se aplica" ficam de fora). */
export function vaccineCoverage(vaccines: Vaccine[], today: LocalDate): VaccineCoverage {
  const c: VaccineCoverage = { applied: 0, overdue: 0, pending: 0, planned: 0, total: 0 };
  for (const v of vaccines) {
    const s = vaccineDisplayStatus(v, today);
    if (s === 'NOT_APPLICABLE') continue;
    c.total++;
    if (s === 'APPLIED') c.applied++;
    else if (s === 'OVERDUE') c.overdue++;
    else if (s === 'PENDING') c.pending++;
    else c.planned++;
  }
  return c;
}

/** Variação de peso (g por semana) entre as duas últimas medidas; null com menos de duas. */
export function weeklyGainGrams(points: { date: LocalDate; value: number }[]): { grams: number; from: LocalDate; to: LocalDate } | null {
  const sorted = [...points].sort((a, b) => (a.date < b.date ? -1 : 1));
  if (sorted.length < 2) return null;
  const a = sorted[sorted.length - 2];
  const b = sorted[sorted.length - 1];
  const days = daysBetween(a.date, b.date);
  if (days <= 0) return null;
  return { grams: ((b.value - a.value) * 1000 * 7) / days, from: a.date, to: b.date };
}
