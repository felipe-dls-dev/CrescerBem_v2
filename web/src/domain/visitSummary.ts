// Resumo desde a última consulta: o que foi anotado entre a última consulta feita e hoje, num relatório curto para levar
// à próxima. Reaproveita o modelo de relatório (ReportDocument), então a tela e o PDF usam o mesmo conteúdo.
// Só descreve o que a família anotou (médias, totais, maiores valores). Não interpreta, não diz se está "normal".

import { BabyAge } from './babyAge';
import { describeAllergy } from './allergy';
import { dateOf, daysBetween, minusDays, timeOf } from './dates';
import { achievedInOrder } from './development';
import { diapersByDay } from './diaper';
import { Formats, plural } from './formats';
import { intensityLabel, measurementLabel, stoolColorLabel, symptomLabel } from './labels';
import { feedingDaily, averageOfActiveDays, adherenceByMedication, topSymptoms, vaccineCoverage, weeklyGainGrams } from './insights';
import { answeredBetween, openQuestions } from './questions';
import type { ReportBlock, ReportDocument, ReportSection } from './report';
import { averageSleepMinutes, formatSleepDuration, sleepByDay } from './sleep';
import { Texts } from './texts';
import { FeedingSummaries } from './feedingSummary';
import { symptomsText } from './timeline';
import {
  ALL_MEASUREMENT_TYPES,
  type Allergy,
  type Appointment,
  type Baby,
  type Diaper,
  type Feeding,
  type GrowthMeasurement,
  type HealthEvent,
  type LocalDate,
  type LocalDateTime,
  type MeasurementType,
  type MedicationDose,
  type MilestoneRecord,
  type Question,
  type Sleep,
  type Temperature,
  type Vaccine,
} from './types';

/** Quantas consultas passadas aparecem para escolher o ponto de partida. */
export const VISIT_CHOICES_MAX = 6;
/** Sem consulta feita anotada, o resumo cobre os últimos dias. */
export const FALLBACK_DAYS = 30;
const EVENTS_MAX = 10;
const SLEEP_DAYS_MAX = 366;

/** Consultas já feitas (status "Realizada", de hoje para trás), a mais recente primeiro. */
export function doneVisits(appointments: Appointment[], today: LocalDate): Appointment[] {
  return appointments
    .filter((a) => a.status === 'DONE' && dateOf(a.dateTime) <= today)
    .sort((a, b) => (a.dateTime < b.dateTime ? 1 : a.dateTime > b.dateTime ? -1 : (b.id ?? 0) - (a.id ?? 0)))
    .slice(0, VISIT_CHOICES_MAX);
}

/** Primeiro dia coberto pelo resumo: o dia da consulta, ou 30 dias atrás se não há consulta. */
export const visitStartDay = (since: Appointment | null, today: LocalDate): LocalDate => (since ? dateOf(since.dateTime) : minusDays(today, FALLBACK_DAYS - 1));

/** "Consulta de 12/11/2026 (Pediatra)" — o texto de cada opção. */
export const visitChoiceLabel = (a: Appointment): string => `${Formats.date(dateOf(a.dateTime))} - ${a.title}`;

export interface VisitSummaryInput {
  baby: Baby;
  /** A consulta de partida (a última feita), ou null para os últimos 30 dias. */
  since: Appointment | null;
  /** Todas as consultas do perfil (para achar a próxima). */
  appointments: Appointment[];
  /** Todas as medidas do perfil, de qualquer data. */
  measurements: GrowthMeasurement[];
  /** Todas as vacinas do perfil. */
  vaccines: Vaccine[];
  healthEvents: HealthEvent[];
  feedings: Feeding[];
  medications: MedicationDose[];
  sleeps: Sleep[];
  diapers: Diaper[];
  temperatures: Temperature[];
  milestones: MilestoneRecord[];
  allergies: Allergy[];
  questions: Question[];
  today: LocalDate;
  now: LocalDateTime;
}

const nonBlank = (text: string | null | undefined): string | null => (text && text.trim() !== '' ? text.trim() : null);
const decimal1 = (value: number): string => Formats.decimal(Math.round(value * 10) / 10, 1);
const withDays = (count: number): string => `em ${plural(count, 'dia com registro', 'dias com registro')}`;

/** Tipos em que a diferença entre duas medidas faz sentido (pressão e batimentos não são "crescimento"). */
const DIFF_TYPES: MeasurementType[] = ['WEIGHT', 'HEIGHT', 'HEAD_CIRCUMFERENCE', 'UTERINE_HEIGHT'];

const lastOf = <T extends { date: LocalDate; id?: number }>(items: T[]): T | null =>
  items.length === 0 ? null : items.reduce((best, m) => (m.date > best.date || (m.date === best.date && (m.id ?? 0) > (best.id ?? 0)) ? m : best));

const firstOf = <T extends { date: LocalDate; id?: number }>(items: T[]): T | null =>
  items.length === 0 ? null : items.reduce((best, m) => (m.date < best.date || (m.date === best.date && (m.id ?? 0) < (best.id ?? 0)) ? m : best));

const paragraph = (text: string): ReportBlock => ({ kind: 'paragraph', text });

/** Monta o resumo. Filtra tudo pelo período aqui dentro: não depende de a consulta ao banco ter vindo já recortada. */
export function buildVisitSummary(input: VisitSummaryInput): ReportDocument {
  const { baby, since, today, now } = input;
  const startDay = visitStartDay(since, today);
  const sinceTime = since?.dateTime ?? null;
  // Registros com hora contam se vieram DEPOIS da consulta (o que foi anotado na própria consulta é "da consulta").
  const inWindow = (dateTime: LocalDateTime): boolean => dateTime <= now && (sinceTime ? dateTime > sinceTime : dateOf(dateTime) >= startDay) && dateOf(dateTime) <= today;
  // Registros só com data (medidas, vacinas, marcos) contam se o dia veio DEPOIS do dia da consulta.
  const dayInWindow = (day: LocalDate): boolean => day <= today && (since ? day > startDay : day >= startDay);

  const dayCount = daysBetween(startDay, today) + 1;
  const isMother = !!baby.isMother;
  const sections: ReportSection[] = [];

  // Na última consulta
  if (since) {
    const lines = [
      `${since.title}, em ${Formats.dateTime(since.dateTime)}${nonBlank(since.professional) ? `, com ${nonBlank(since.professional)}` : ''}${nonBlank(since.place) ? ` (${nonBlank(since.place)})` : ''}.`,
      nonBlank(since.reason) ? `Motivo: ${nonBlank(since.reason)}` : null,
      nonBlank(since.guidance) ? `Orientações anotadas: ${nonBlank(since.guidance)}` : null,
      nonBlank(since.notes) ? `Observações: ${nonBlank(since.notes)}` : null,
    ].filter((l): l is string => l !== null);
    sections.push({ title: 'Na última consulta', blocks: lines.map(paragraph) });
  } else {
    sections.push({
      title: 'Período',
      blocks: [paragraph(`Nenhuma consulta realizada foi anotada no app, então o resumo cobre os últimos ${FALLBACK_DAYS} dias. Marque a consulta como "Realizada" para o resumo começar a partir dela.`)],
    });
  }

  // Medidas
  const measureRows: string[][] = [];
  const measureNotes: ReportBlock[] = [];
  for (const type of ALL_MEASUREMENT_TYPES) {
    const ofType = input.measurements.filter((m) => m.type === type);
    const fresh = ofType.filter((m) => dayInWindow(m.date));
    const current = lastOf(fresh);
    if (!current) continue;
    const before = since ? lastOf(ofType.filter((m) => m.date <= startDay)) : (() => {
      const first = firstOf(fresh);
      return first && first !== current ? first : null;
    })();
    const show = (m: GrowthMeasurement) => `${Formats.measurement(type, m.value, m.value2)} (${Formats.shortDate(m.date)})`;
    let diff = '-';
    if (before && DIFF_TYPES.includes(type)) {
      const delta = current.value - before.value;
      diff = type === 'WEIGHT' ? `${Formats.signed(Math.round(delta * 1000), 0)} g` : `${Formats.signed(Math.round(delta * 10) / 10, 1)} cm`;
    }
    measureRows.push([measurementLabel[type], before ? show(before) : '-', show(current), diff]);
    if (type === 'WEIGHT' && before) {
      const gain = weeklyGainGrams([
        { date: before.date, value: before.value },
        { date: current.date, value: current.value },
      ]);
      if (gain) measureNotes.push(paragraph(`Peso: média de ${Formats.signed(Math.round(gain.grams), 0)} g por semana, entre ${Formats.shortDate(gain.from)} e ${Formats.shortDate(gain.to)}.`));
    }
  }
  if (measureRows.length > 0) {
    sections.push({
      title: 'Medidas',
      blocks: [
        { kind: 'table', headers: ['Medida', since ? 'Na consulta' : 'Antes', 'Última', 'Diferença'], rows: measureRows, weights: [1.6, 1.7, 1.7, 1.2] },
        ...measureNotes,
        paragraph(since ? 'A coluna "Na consulta" mostra a última medida até o dia da consulta.' : 'A coluna "Antes" mostra a primeira medida do período.'),
      ],
    });
  } else {
    sections.push({ title: 'Medidas', blocks: [paragraph('Nenhuma medida anotada depois da consulta.')] });
  }

  // Alimentação (só do bebê)
  const feedings = input.feedings.filter((f) => inWindow(f.dateTime));
  if (!isMother && feedings.length > 0) {
    const days = feedingDaily(feedings, startDay, today);
    const active = days.filter((d) => d.breastfeedings + d.formulaMl + d.meals > 0).length;
    const breast = averageOfActiveDays(days, (d) => d.breastfeedings);
    const minutes = averageOfActiveDays(days, (d) => d.breastMinutes);
    const formula = averageOfActiveDays(days, (d) => d.formulaMl);
    const meals = averageOfActiveDays(days, (d) => d.meals);
    const blocks: ReportBlock[] = [];
    if (breast !== null && breast > 0) blocks.push(paragraph(`- Mamadas no peito: ${decimal1(breast)} por dia${minutes ? `, cerca de ${Math.round(minutes)} min no total por dia (só as que tiveram o tempo anotado)` : ''}.`));
    if (formula !== null && formula > 0) blocks.push(paragraph(`- Fórmula: ${Math.round(formula)} ml por dia.`));
    if (meals !== null && meals > 0) blocks.push(paragraph(`- Refeições com alimentos (fruta ou refeição): ${decimal1(meals)} por dia.`));
    const newFoods = FeedingSummaries.summarize(feedings).newFoods;
    if (newFoods.length > 0) blocks.push(paragraph(`- Alimentos novos anotados: ${newFoods.join(', ')}.`));
    blocks.push(paragraph(`Médias ${withDays(active)}, de ${plural(days.length, 'dia', 'dias')} no período.`));
    sections.push({ title: 'Alimentação', blocks });
  }

  // Sono
  const sleeps = input.sleeps.filter((s) => inWindow(s.start));
  if (sleeps.length > 0) {
    const byDay = sleepByDay(sleeps, today, Math.min(dayCount, SLEEP_DAYS_MAX));
    const average = averageSleepMinutes(byDay);
    const active = byDay.filter((d) => d.count > 0).length;
    if (average !== null) {
      sections.push({ title: 'Sono', blocks: [paragraph(`Média de ${formatSleepDuration(average)} de sono por dia, somando sonecas e noite, ${withDays(active)}.`)] });
    }
  }

  // Fraldas
  const diapers = input.diapers.filter((d) => inWindow(d.dateTime));
  if (!isMother && diapers.length > 0) {
    const byDay = diapersByDay(diapers, today, Math.min(dayCount, SLEEP_DAYS_MAX)).filter((d) => d.total > 0);
    const mean = (pick: (d: (typeof byDay)[number]) => number) => byDay.reduce((sum, d) => sum + pick(d), 0) / byDay.length;
    const blocks: ReportBlock[] = [
      paragraph(`Média de ${decimal1(mean((d) => d.total))} trocas por dia (com xixi: ${decimal1(mean((d) => d.pee))}; com cocô: ${decimal1(mean((d) => d.poop))}), ${withDays(byDay.length)}.`),
    ];
    const pale = diapers.filter((d) => d.poop && d.stoolColor === 'PALE').length;
    if (pale > 0) blocks.push(paragraph(`Cocô de cor "${stoolColorLabel.PALE.toLowerCase()}" anotado ${plural(pale, 'vez', 'vezes')}.`));
    sections.push({ title: 'Fraldas', blocks });
  }

  // Sintomas e temperatura
  const events = input.healthEvents.filter((e) => inWindow(e.dateTime)).sort((a, b) => (a.dateTime < b.dateTime ? 1 : a.dateTime > b.dateTime ? -1 : 0));
  const temps = input.temperatures.filter((t) => inWindow(t.dateTime));
  const readings: { celsius: number; dateTime: LocalDateTime }[] = [
    ...temps.map((t) => ({ celsius: t.celsius, dateTime: t.dateTime })),
    ...events.filter((e) => e.temperatureCelsius != null).map((e) => ({ celsius: e.temperatureCelsius as number, dateTime: e.dateTime })),
  ];
  if (events.length === 0 && readings.length === 0) {
    sections.push({ title: 'Sintomas e temperatura', blocks: [paragraph('Nenhum sintoma nem temperatura anotados depois da consulta.')] });
  } else {
    const blocks: ReportBlock[] = [];
    if (events.length > 0) {
      const top = topSymptoms(events, 5).map((s) => `${symptomLabel[s.symptom].toLowerCase()} (${s.count})`);
      blocks.push(paragraph(`${plural(events.length, 'ocorrência anotada', 'ocorrências anotadas')}${top.length > 0 ? `. Mais anotados: ${top.join(', ')}` : ''}.`));
      blocks.push({
        kind: 'table',
        headers: ['Data', 'Sintomas', 'Intensidade', 'Temperatura'],
        rows: events.slice(0, EVENTS_MAX).map((e) => [
          Formats.shortDate(dateOf(e.dateTime)),
          symptomsText(e),
          intensityLabel[e.intensity],
          e.temperatureCelsius != null ? Formats.temperature(e.temperatureCelsius) : '-',
        ]),
        weights: [1, 3, 1.4, 1.4],
      });
      if (events.length > EVENTS_MAX) blocks.push(paragraph(`Mostrando as ${EVENTS_MAX} mais recentes de ${events.length}.`));
    }
    if (readings.length > 0) {
      const highest = readings.reduce((best, r) => (r.celsius > best.celsius ? r : best));
      blocks.push(
        paragraph(`${plural(readings.length, 'medida de temperatura anotada', 'medidas de temperatura anotadas')}. Maior: ${Formats.temperature(highest.celsius)} em ${Formats.shortDate(dateOf(highest.dateTime))} às ${Formats.time(timeOf(highest.dateTime))}.`),
      );
    }
    sections.push({ title: 'Sintomas e temperatura', blocks });
  }

  // Remédios
  const doses = input.medications.filter((m) => dateOf(m.scheduledAt) <= today && (sinceTime ? m.scheduledAt > sinceTime : dateOf(m.scheduledAt) >= startDay));
  const byMedication = adherenceByMedication(doses, startDay, today, now);
  if (byMedication.length === 0) {
    sections.push({ title: 'Remédios', blocks: [paragraph('Nenhum remédio anotado depois da consulta.')] });
  } else {
    sections.push({
      title: 'Remédios',
      blocks: [
        {
          kind: 'table',
          headers: ['Remédio', 'Dadas', 'Puladas', 'Sem registro', 'Agendadas'],
          rows: byMedication.map((m) => [m.name, String(m.given), String(m.skipped), String(m.missed), String(m.upcoming)]),
          weights: [3, 1, 1.2, 1.5, 1.4],
        },
        paragraph('"Sem registro" são as doses cuja hora passou sem ter sido marcada como dada nem pulada.'),
      ],
    });
  }

  // Vacinas
  const applied = input.vaccines
    .filter((v) => v.status === 'APPLIED' && v.appliedDate && dayInWindow(v.appliedDate))
    .sort((a, b) => ((a.appliedDate as string) < (b.appliedDate as string) ? -1 : 1));
  const coverage = vaccineCoverage(input.vaccines, today);
  if (applied.length > 0 || coverage.total > 0) {
    const blocks: ReportBlock[] = [];
    if (applied.length > 0) {
      blocks.push({
        kind: 'table',
        headers: ['Vacina aplicada', 'Data'],
        rows: applied.map((v) => [`${v.name}${nonBlank(v.dose) ? ` (${nonBlank(v.dose)})` : ''}`, Formats.date(v.appliedDate as string)]),
        weights: [3.5, 1.4],
      });
    } else {
      blocks.push(paragraph('Nenhuma vacina anotada como aplicada depois da consulta.'));
    }
    if (coverage.total > 0) {
      blocks.push(paragraph(`No calendário do app hoje: ${coverage.applied} aplicadas, ${coverage.overdue} em atraso e ${coverage.pending + coverage.planned} ainda por aplicar.`));
    }
    sections.push({ title: 'Vacinas', blocks });
  }

  // Marcos do desenvolvimento (só do bebê)
  if (!isMother) {
    const marks = achievedInOrder(input.milestones).filter((m) => dayInWindow(m.achievedDate));
    if (marks.length > 0) {
      sections.push({
        title: 'Marcos novos',
        blocks: [
          {
            kind: 'table',
            headers: ['Marco', 'Quando'],
            rows: marks.map((m) => [m.text, Formats.date(m.achievedDate)]),
            weights: [4, 1.4],
          },
        ],
      });
    }
  }

  // Alergias (valem sempre) e perguntas
  if (input.allergies.length > 0) {
    sections.push({
      title: 'Alergias anotadas',
      blocks: [{ kind: 'table', headers: ['O que causa', 'Tipo e reação'], rows: input.allergies.map((a) => [a.name, describeAllergy(a)]), weights: [2, 3] }],
    });
  }
  const stillOpen = openQuestions(input.questions);
  sections.push({
    title: 'Perguntas para a próxima consulta',
    blocks: stillOpen.length > 0 ? stillOpen.map((q) => paragraph(`- ${q.text}`)) : [paragraph('Nenhuma pergunta anotada.')],
  });
  const answered = answeredBetween(input.questions, startDay, today);
  if (answered.length > 0) {
    sections.push({
      title: 'Perguntas respondidas no período',
      blocks: [
        {
          kind: 'table',
          headers: ['Pergunta', 'Resposta'],
          rows: answered.map((q) => [q.text, q.answer ?? '']),
          weights: [3, 3.4],
        },
      ],
    });
  }

  // Próxima consulta
  const next = input.appointments
    .filter((a) => a.status === 'SCHEDULED' && a.dateTime >= now)
    .sort((a, b) => (a.dateTime < b.dateTime ? -1 : a.dateTime > b.dateTime ? 1 : 0))[0];
  if (next) sections.push({ title: 'Próxima consulta agendada', blocks: [paragraph(`${next.title}, em ${Formats.dateTime(next.dateTime)}${nonBlank(next.professional) ? `, com ${nonBlank(next.professional)}` : ''}.`)] });

  const header = [
    ...(isMother ? [`Mãe: ${baby.name}`] : [`Bebê: ${baby.name}`, `Nascimento: ${Formats.date(baby.birthDate)}`, `Idade hoje: ${BabyAge.describe(baby.birthDate, today)}`]),
    since ? `Desde a consulta de ${Formats.date(dateOf(since.dateTime))} até hoje (${Formats.date(today)}), ${plural(daysBetween(dateOf(since.dateTime), today), 'dia', 'dias')}.` : `Período: ${Formats.date(startDay)} a ${Formats.date(today)}.`,
    `Gerado em: ${Formats.dateTime(now)}`,
  ];
  return { title: since ? 'Resumo desde a última consulta' : `Resumo dos últimos ${FALLBACK_DAYS} dias`, headerLines: header, sections, footer: Texts.REPORT_FOOTER };
}

/** Nome do arquivo: "resumo-consulta-ana-2026-11-19.pdf" (sem acento, em minúsculas). */
export function visitSummaryFileName(name: string, day: LocalDate): string {
  const slug = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `resumo-consulta-${slug || 'perfil'}-${dateOf(day)}.pdf`;
}
