// Relatório independente de formato; o PDF (ver report/pdfReport.ts) é só uma forma de desenhá-lo.

import { BabyAge } from './babyAge';
import { dateOf } from './dates';
import { FeedingSummaries } from './feedingSummary';
import { Formats } from './formats';
import {
  acceptanceLabel,
  appointmentStatusLabel,
  feedingTypeLabel,
  foodTextureLabel,
  intensityLabel,
  isSolid,
  measurementLabel,
  recordTypePluralLabel,
  yesNo,
} from './labels';
import { developmentReportBlocks } from './development';
import { activityLabel, activityMinutes, formatActivityDuration } from './activity';
import { describeAllergy } from './allergy';
import { examDate, examStatus, examStatusLabel } from './exams';
import { glucoseMomentLabel, isAboveTarget, targetFor } from './glucose';
import { answeredBetween, openQuestions } from './questions';
import { describeDiaper } from './diaper';
import { formatSleepDuration, sleepKind, sleepMinutes } from './sleep';
import { babyGrowthParts, pregnancyMeasureParts, pregnancyWeightParts, type ChartBlock } from './reportCharts';
import { Texts } from './texts';
import { medicationReferenceTime, medicationStatusText, symptomsText } from './timeline';
import { vaccineDisplayLabel, vaccineDisplayStatus, vaccineReferenceDate, vaccineTitle } from './vaccineRules';
import {
  ALL_MEASUREMENT_TYPES,
  type Activity,
  type Allergy,
  type Tooth,
  type Appointment,
  type Baby,
  type Diaper,
  type Exam,
  type Feeding,
  type GlucoseReading,
  type GlucoseTarget,
  type GrowthMeasurement,
  type HealthEvent,
  type LocalDate,
  type LocalDateTime,
  type MedicationDose,
  type MilestoneRecord,
  type Moment,
  type Question,
  type RecordType,
  type Sleep,
  type Temperature,
  type Vaccine,
} from './types';

/** Pedido do responsável na tela de relatórios. */
export interface ReportRequest {
  baby: Baby;
  start: LocalDate;
  end: LocalDate;
  types: RecordType[];
  includePhotos: boolean;
}

export function validateReportRequest(request: ReportRequest): void {
  if (request.end < request.start) throw new Error('O fim do período não pode ser antes do início.');
}

/** Chave "TIPO:id" de um registro, usada para ligar fotos aos registros. */
export const recordKey = (type: RecordType, id: number): string => `${type}:${id}`;

/** Registros carregados do banco para montar o relatório. */
export interface ReportData {
  measurements: GrowthMeasurement[];
  vaccines: Vaccine[];
  appointments: Appointment[];
  healthEvents: HealthEvent[];
  feedings: Feeding[];
  moments: Moment[];
  medications: MedicationDose[];
  sleeps: Sleep[];
  diapers: Diaper[];
  temperatures: Temperature[];
  activities: Activity[];
  exams: Exam[];
  /** Identificadores das fotos de cada registro (chave de recordKey). */
  photos: Record<string, number[]>;
  /** Todas as medidas do perfil, de qualquer data: os gráficos de crescimento mostram a história inteira. */
  growthHistory?: GrowthMeasurement[];
  /** Data provável do parto da gestação atual (só no relatório da mãe). */
  dueDate?: LocalDate | null;
  /** Dentes de leite marcados (só a Jornada usa: o primeiro dente). */
  teeth?: Tooth[];
  /** Alergias anotadas no perfil (aparecem no relatório, de qualquer período). */
  allergies?: Allergy[];
  /** Perguntas e respostas do perfil (as em aberto sempre; as respondidas só as do período). */
  questions?: Question[];
  /** Marcos do desenvolvimento marcados para o bebê (só no relatório do bebê). */
  milestones?: MilestoneRecord[];
  /** Glicemia em casa e as metas que a mãe anotou (só no relatório da mãe que acompanha a glicemia). */
  glucose?: GlucoseReading[];
  glucoseTargets?: GlucoseTarget[];
}

export const emptyReportData = (): ReportData => ({
  measurements: [],
  vaccines: [],
  appointments: [],
  healthEvents: [],
  feedings: [],
  moments: [],
  medications: [],
  sleeps: [],
  diapers: [],
  temperatures: [],
  activities: [],
  exams: [],
  photos: {},
});

export type ReportBlock =
  | { kind: 'paragraph'; text: string }
  | {
      kind: 'table';
      headers: string[];
      rows: string[][];
      /** Peso relativo da largura de cada coluna. */
      weights: number[];
    }
  | { kind: 'entry'; heading: string; lines: string[]; photos: number[] }
  | ChartBlock;

export interface ReportSection {
  title: string;
  blocks: ReportBlock[];
}

export interface ReportDocument {
  title: string;
  headerLines: string[];
  sections: ReportSection[];
  footer: string;
}

/** Quantidade de registros de cada tipo, usada na pré-visualização e no resumo. */
export function countFor(data: ReportData, type: RecordType): number {
  switch (type) {
    case 'GROWTH':
      return data.measurements.length;
    case 'VACCINE':
      return data.vaccines.length;
    case 'APPOINTMENT':
      return data.appointments.length;
    case 'HEALTH_EVENT':
      return data.healthEvents.length;
    case 'FEEDING':
      return data.feedings.length;
    case 'MOMENT':
      return data.moments.length;
    case 'MEDICATION':
      return data.medications.length;
    case 'SLEEP':
      return data.sleeps.length;
    case 'DIAPER':
      return data.diapers.length;
    case 'TEMPERATURE':
      return data.temperatures.length;
    case 'ACTIVITY':
      return data.activities.length;
    case 'EXAM':
      return data.exams.length;
    case 'BABY':
    case 'BELLY':
      return 0;
  }
}

/** Ordem das seções no relatório. */
export const REPORTABLE_TYPES: RecordType[] = [
  'GROWTH',
  'VACCINE',
  'APPOINTMENT',
  'HEALTH_EVENT',
  'MEDICATION',
  'FEEDING',
  'SLEEP',
  'DIAPER',
  'TEMPERATURE',
  'ACTIVITY',
  'EXAM',
  'MOMENT',
];

const recordTypeLabelFor = (f: Feeding): string => feedingTypeLabel[f.type];
const line = (label: string, value: string | null | undefined): string | null =>
  value && value.trim() ? `${label}: ${value.trim()}` : null;
const compact = (items: (string | null)[]): string[] => items.filter((i): i is string => i !== null);
const byKey = <T>(items: T[], key: (item: T) => string): T[] =>
  [...items].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));

/** Mantém apenas registros do bebê, do período e dos tipos pedidos. */
export function filterReportData(request: ReportRequest, data: ReportData): ReportData {
  const babyId = request.baby.id;
  const inPeriod = (date: LocalDate) => date >= request.start && date <= request.end;
  const wants = (type: RecordType) => request.types.includes(type);
  return {
    measurements: wants('GROWTH')
      ? byKey(
          data.measurements.filter((m) => m.babyId === babyId && inPeriod(m.date)),
          (m) => m.date,
        )
      : [],
    vaccines: wants('VACCINE')
      ? byKey(
          data.vaccines.filter((v) => {
            const ref = vaccineReferenceDate(v);
            return v.babyId === babyId && ref !== null && inPeriod(ref);
          }),
          (v) => vaccineReferenceDate(v)!,
        )
      : [],
    appointments: wants('APPOINTMENT')
      ? byKey(
          data.appointments.filter((a) => a.babyId === babyId && inPeriod(dateOf(a.dateTime))),
          (a) => a.dateTime,
        )
      : [],
    healthEvents: wants('HEALTH_EVENT')
      ? byKey(
          data.healthEvents.filter((e) => e.babyId === babyId && inPeriod(dateOf(e.dateTime))),
          (e) => e.dateTime,
        )
      : [],
    feedings: wants('FEEDING')
      ? byKey(
          data.feedings.filter((f) => f.babyId === babyId && inPeriod(dateOf(f.dateTime))),
          (f) => f.dateTime,
        )
      : [],
    moments: wants('MOMENT')
      ? byKey(
          data.moments.filter((m) => m.babyId === babyId && inPeriod(dateOf(m.dateTime))),
          (m) => m.dateTime,
        )
      : [],
    medications: wants('MEDICATION')
      ? byKey(
          data.medications.filter((m) => m.babyId === babyId && inPeriod(dateOf(medicationReferenceTime(m)))),
          medicationReferenceTime,
        )
      : [],
    sleeps: wants('SLEEP')
      ? byKey(
          data.sleeps.filter((s) => s.babyId === babyId && inPeriod(dateOf(s.start))),
          (s) => s.start,
        )
      : [],
    diapers: wants('DIAPER')
      ? byKey(
          data.diapers.filter((d) => d.babyId === babyId && inPeriod(dateOf(d.dateTime))),
          (d) => d.dateTime,
        )
      : [],
    temperatures: wants('TEMPERATURE')
      ? byKey(
          data.temperatures.filter((t) => t.babyId === babyId && inPeriod(dateOf(t.dateTime))),
          (t) => t.dateTime,
        )
      : [],
    activities: wants('ACTIVITY')
      ? byKey(
          data.activities.filter((a) => a.babyId === babyId && inPeriod(dateOf(a.start))),
          (a) => a.start,
        )
      : [],
    exams: wants('EXAM')
      ? byKey(
          data.exams.filter((x) => x.babyId === babyId && examDate(x) !== null && inPeriod(examDate(x) as string)),
          (x) => examDate(x) as string,
        )
      : [],
    photos: request.includePhotos ? data.photos : {},
  };
}

/**
 * Monta o documento. Filtra de novo por bebê e período, para garantir que nada
 * fora do pedido entre no relatório mesmo que a consulta tenha trazido a mais.
 */
export function buildReport(request: ReportRequest, data: ReportData, generatedAt: LocalDateTime): ReportDocument {
  validateReportRequest(request);
  const filtered = filterReportData(request, data);
  const baby = request.baby;
  const header = [
    ...(baby.isMother
      ? [`Mãe: ${baby.name}`]
      : [
          `Bebê: ${baby.name}`,
          `Nascimento: ${Formats.date(baby.birthDate)}`,
          `Idade no fim do período: ${BabyAge.describe(baby.birthDate, request.end)}`,
        ]),
    `Período: ${Formats.date(request.start)} a ${Formats.date(request.end)}`,
    `Gerado em: ${Formats.dateTime(generatedAt)}`,
  ];
  const selected = REPORTABLE_TYPES.filter((t) => request.types.includes(t));
  const sections: ReportSection[] = [summarySection(selected, filtered)];
  // As alergias valem sempre, não só no período: o profissional precisa vê-las em qualquer relatório.
  const asked = (data.questions ?? []).filter((q) => q.babyId === baby.id);
  const known = (data.allergies ?? []).filter((a) => a.babyId === baby.id);
  if (known.length > 0) {
    sections.push({
      title: 'Alergias anotadas',
      blocks: [
        {
          kind: 'table',
          headers: ['O que causa', 'Tipo e reação'],
          rows: known.map((a) => [a.name, describeAllergy(a)]),
          weights: [2, 3],
        },
      ],
    });
  }
  // As perguntas ainda sem resposta valem sempre (é o que a mãe quer levar à consulta); as respondidas, só as do período.
  const stillOpen = openQuestions(asked);
  if (stillOpen.length > 0) {
    sections.push({ title: 'Perguntas para a consulta', blocks: stillOpen.map((q) => ({ kind: 'paragraph' as const, text: `- ${q.text}` })) });
  }
  const answeredInPeriod = answeredBetween(asked, request.start, request.end);
  if (answeredInPeriod.length > 0) {
    sections.push({
      title: 'Perguntas respondidas',
      blocks: [
        {
          kind: 'table',
          headers: ['Pergunta', 'Resposta', 'Data'],
          rows: answeredInPeriod.map((q) => [q.text, q.answer ?? '', Formats.date(dateOf(q.answeredAt ?? q.createdAt))]),
          weights: [3, 3.4, 1.4],
        },
      ],
    });
  }
  // A glicemia em casa vale para a mãe que acompanha: entra o que foi medido no período, com as metas que ela anotou.
  const glucose = baby.isMother ? (data.glucose ?? []).filter((g) => g.babyId === baby.id && dateOf(g.dateTime) >= request.start && dateOf(g.dateTime) <= request.end).sort((a, b) => (a.dateTime < b.dateTime ? -1 : a.dateTime > b.dateTime ? 1 : 0)) : [];
  if (glucose.length > 0) {
    const targets = data.glucoseTargets ?? [];
    sections.push({
      title: 'Glicemia em casa',
      blocks: [
        {
          kind: 'table',
          headers: ['Data e hora', 'mg/dL', 'Momento', 'Meta anotada', 'Observação'],
          rows: glucose.map((g) => {
            const max = targetFor(targets, g.moment);
            return [Formats.dateTime(g.dateTime), String(g.mgdl), glucoseMomentLabel[g.moment], max === null ? '-' : `${max}${isAboveTarget(g, targets) ? ' (acima)' : ''}`, g.notes ?? ''];
          }),
          weights: [1.7, 0.9, 2.2, 1.4, 2],
        },
        { kind: 'paragraph', text: 'Medidas em mg/dL feitas pela própria gestante. As metas são as que ela anotou, como a equipe passou: o app não traz metas padrão e não faz diagnóstico.' },
      ],
    });
  }
  for (const type of selected) {
    switch (type) {
      case 'GROWTH':
        sections.push(growthSection(filtered, request.includePhotos, request.baby, data));
        if (!baby.isMother) {
          const own = (data.milestones ?? []).filter((m) => m.babyId === baby.id);
          const blocks = developmentReportBlocks(baby, own, request.end);
          if (blocks.length > 0) sections.push({ title: 'Marcos do desenvolvimento', blocks });
        }
        break;
      case 'VACCINE':
        sections.push(vaccineSection(filtered, request.end, request.includePhotos));
        break;
      case 'APPOINTMENT':
        sections.push(appointmentSection(filtered, request.includePhotos));
        break;
      case 'HEALTH_EVENT':
        sections.push(healthSection(filtered, request.includePhotos));
        break;
      case 'FEEDING':
        sections.push(feedingSection(filtered, request.includePhotos));
        break;
      case 'SLEEP':
        sections.push(sleepSection(filtered));
        break;
      case 'DIAPER':
        sections.push(diaperSection(filtered));
        break;
      case 'TEMPERATURE':
        sections.push(temperatureSection(filtered));
        break;
      case 'ACTIVITY':
        sections.push(activitySection(filtered));
        break;
      case 'EXAM':
        sections.push(examSection(filtered, request.includePhotos));
        break;
      case 'MOMENT':
        sections.push(momentSection(filtered, request.includePhotos));
        break;
      case 'MEDICATION':
        sections.push(medicationSection(filtered, generatedAt));
        break;
      case 'BABY':
        throw new Error('Tipo não reportável');
    }
  }
  return { title: 'Relatório de acompanhamento', headerLines: header, sections, footer: Texts.REPORT_FOOTER };
}

const emptySection = (type: RecordType): ReportSection => ({
  title: recordTypePluralLabel[type],
  blocks: [{ kind: 'paragraph', text: Texts.EMPTY_PERIOD }],
});

const photosFor = (data: ReportData, type: RecordType, id: number, include: boolean): number[] =>
  include ? (data.photos[recordKey(type, id)] ?? []) : [];

function photoEntries(
  data: ReportData,
  type: RecordType,
  include: boolean,
  items: { id: number; heading: string }[],
): ReportBlock[] {
  if (!include) return [];
  const blocks: ReportBlock[] = [];
  for (const { id, heading } of items) {
    const photos = photosFor(data, type, id, true);
    if (photos.length > 0) blocks.push({ kind: 'entry', heading: `Fotos: ${heading}`, lines: [], photos });
  }
  return blocks;
}

function summarySection(types: RecordType[], data: ReportData): ReportSection {
  return {
    title: 'Resumo do período',
    blocks: [
      {
        kind: 'table',
        headers: ['Tipo de registro', 'Quantidade'],
        rows: types.map((t) => [recordTypePluralLabel[t], String(countFor(data, t))]),
        weights: [3, 1],
      },
    ],
  };
}

function medicationSection(data: ReportData, generatedAt: LocalDateTime): ReportSection {
  const items = data.medications;
  if (items.length === 0) return emptySection('MEDICATION');
  return {
    title: recordTypePluralLabel.MEDICATION,
    blocks: items.map((m) => ({
      kind: 'entry' as const,
      heading: `${Formats.dateTime(medicationReferenceTime(m))} · ${m.name}`,
      lines: compact([
        `Situação: ${medicationStatusText(m, generatedAt)}`,
        line('Dose', m.dosage),
        m.status === 'GIVEN' && m.givenAt && m.givenAt !== m.scheduledAt
          ? `Horário previsto: ${Formats.dateTime(m.scheduledAt)}`
          : null,
        line('Observações', m.notes),
      ]),
      photos: [],
    })),
  };
}

/** Gráficos da seção de medidas: mãe (peso na gestação) ou bebê (curvas da OMS). Usam a história toda. */
function growthCharts(baby: Baby, source: ReportData): ReportBlock[] {
  const history = (source.growthHistory ?? []).filter((m) => m.babyId === baby.id);
  return baby.isMother ? [...pregnancyWeightParts(history, source.dueDate), ...pregnancyMeasureParts(history, source.dueDate)] : babyGrowthParts(baby, history);
}

function growthSection(data: ReportData, includePhotos: boolean, baby: Baby, source: ReportData): ReportSection {
  const items = data.measurements;
  const charts = growthCharts(baby, source);
  if (items.length === 0) {
    if (charts.length === 0) return emptySection('GROWTH');
    return { title: recordTypePluralLabel.GROWTH, blocks: [{ kind: 'paragraph', text: Texts.EMPTY_PERIOD }, ...charts] };
  }
  const blocks: ReportBlock[] = [
    {
      kind: 'table',
      headers: ['Data', 'Medida', 'Valor', 'Local / observação'],
      rows: items.map((m) => [
        Formats.date(m.date),
        measurementLabel[m.type],
        Formats.measurement(m.type, m.value, m.value2),
        [m.place, m.notes].filter((x): x is string => !!x && x.trim() !== '').join(' · '),
      ]),
      weights: [1.2, 1.5, 1.2, 2.6],
    },
  ];
  for (const type of ALL_MEASUREMENT_TYPES) {
    const ofType = items.filter((m) => m.type === type);
    if (ofType.length === 0) continue;
    // Último pela data; em empate fica o primeiro da lista (igual ao maxByOrNull do Kotlin).
    const last = ofType.reduce((best, m) => (m.date > best.date ? m : best));
    blocks.push({
      kind: 'paragraph',
      text:
        `Último registro de ${measurementLabel[type].toLowerCase()} no período: ` +
        `${Formats.measurement(type, last.value, last.value2)} em ${Formats.date(last.date)}.`,
    });
  }
  blocks.push(...charts);
  blocks.push(
    ...photoEntries(
      data,
      'GROWTH',
      includePhotos,
      items.map((m) => ({ id: m.id!, heading: `${measurementLabel[m.type]} em ${Formats.date(m.date)}` })),
    ),
  );
  return { title: recordTypePluralLabel.GROWTH, blocks };
}

function vaccineSection(data: ReportData, end: LocalDate, includePhotos: boolean): ReportSection {
  const items = data.vaccines;
  if (items.length === 0) return emptySection('VACCINE');
  const blocks: ReportBlock[] = [
    {
      kind: 'table',
      headers: ['Vacina', 'Dose', 'Situação', 'Data', 'Lote / local / reação'],
      rows: items.map((v) => [
        v.name,
        v.dose ?? '',
        vaccineDisplayLabel[vaccineDisplayStatus(v, end)],
        vaccineReferenceDate(v) ? Formats.date(vaccineReferenceDate(v)!) : '',
        [
          v.lot && v.lot.trim() ? `Lote ${v.lot}` : null,
          v.place,
          v.reaction && v.reaction.trim() ? `Reação: ${v.reaction}` : null,
          v.notes,
        ]
          .filter((x): x is string => !!x && x.trim() !== '')
          .join(' · '),
      ]),
      weights: [2.4, 1.1, 1.1, 1.1, 2.4],
    },
    { kind: 'paragraph', text: Texts.VACCINE_NOTE },
    ...photoEntries(
      data,
      'VACCINE',
      includePhotos,
      items.map((v) => ({ id: v.id!, heading: vaccineTitle(v) })),
    ),
  ];
  return { title: recordTypePluralLabel.VACCINE, blocks };
}

function appointmentSection(data: ReportData, includePhotos: boolean): ReportSection {
  const items = data.appointments;
  if (items.length === 0) return emptySection('APPOINTMENT');
  return {
    title: recordTypePluralLabel.APPOINTMENT,
    blocks: items.map((a) => ({
      kind: 'entry' as const,
      heading: `${Formats.dateTime(a.dateTime)} · ${a.title}`,
      lines: compact([
        `Situação: ${appointmentStatusLabel[a.status]}`,
        line('Profissional', a.professional),
        line('Local', a.place),
        line('Motivo', a.reason),
        line('Orientações recebidas', a.guidance),
        line('Observações', a.notes),
      ]),
      photos: photosFor(data, 'APPOINTMENT', a.id!, includePhotos),
    })),
  };
}

function healthSection(data: ReportData, includePhotos: boolean): ReportSection {
  const items = data.healthEvents;
  if (items.length === 0) return emptySection('HEALTH_EVENT');
  return {
    title: recordTypePluralLabel.HEALTH_EVENT,
    blocks: items.map((e) => ({
      kind: 'entry' as const,
      heading: `${Formats.dateTime(e.dateTime)} · ${symptomsText(e)}`,
      lines: compact([
        `Intensidade: ${intensityLabel[e.intensity]}`,
        e.temperatureCelsius != null ? `Temperatura: ${Formats.temperature(e.temperatureCelsius)}` : null,
        line('Duração', e.duration),
        line('O que foi feito', e.actionsTaken),
        `Procurou atendimento: ${yesNo(e.soughtCare)}`,
        line('Observações', e.notes),
      ]),
      photos: photosFor(data, 'HEALTH_EVENT', e.id!, includePhotos),
    })),
  };
}

function feedingSection(data: ReportData, includePhotos: boolean): ReportSection {
  const items = data.feedings;
  if (items.length === 0) return emptySection('FEEDING');
  const blocks: ReportBlock[] = [
    {
      kind: 'table',
      headers: ['Dia', 'Mamadas (min)', 'Fórmula (ml)', 'Água (ml)', 'Refeições', 'Alimentos novos'],
      rows: FeedingSummaries.byDay(items).map(([day, s]) => [
        Formats.date(day),
        s.breastfeedings === 0 ? '-' : `${s.breastfeedings} (${s.breastMinutes})`,
        s.formulaCount === 0 ? '-' : String(s.formulaMl),
        s.waterMl === 0 ? '-' : String(s.waterMl),
        s.solidMeals === 0 ? '-' : String(s.solidMeals),
        s.newFoods.join(', ') || '-',
      ]),
      weights: [1.2, 1.3, 1.1, 1, 1, 2],
    },
  ];
  const solids = items.filter((f) => isSolid(f.type));
  if (solids.length > 0) {
    blocks.push({ kind: 'paragraph', text: 'Introdução alimentar' });
    blocks.push({
      kind: 'table',
      headers: ['Data', 'Alimento', 'Forma', 'Aceitação', 'Reação / observação'],
      rows: solids.map((f) => [
        Formats.dateTime(f.dateTime),
        ((f.food ?? '').trim() || recordTypeLabelFor(f)) + (f.firstTime ? ' (1ª vez)' : ''),
        f.texture ? foodTextureLabel[f.texture] : '',
        f.acceptance ? acceptanceLabel[f.acceptance] : '',
        [f.reaction, f.notes].filter((x): x is string => !!x && x.trim() !== '').join(' · '),
      ]),
      weights: [1.5, 1.6, 1.1, 1.1, 2],
    });
  }
  blocks.push(
    ...photoEntries(
      data,
      'FEEDING',
      includePhotos,
      items.map((f) => ({ id: f.id!, heading: `${recordTypeLabelFor(f)} em ${Formats.dateTime(f.dateTime)}` })),
    ),
  );
  return { title: recordTypePluralLabel.FEEDING, blocks };
}

function examSection(data: ReportData, includePhotos: boolean): ReportSection {
  const items = data.exams;
  if (items.length === 0) return emptySection('EXAM');
  return {
    title: recordTypePluralLabel.EXAM,
    blocks: [
      {
        kind: 'table',
        headers: ['Data', 'Exame', 'Situação', 'Resultado'],
        rows: items.map((x) => [Formats.date(examDate(x) as string), x.name, examStatusLabel[examStatus(x)], [x.result, x.notes].filter((t): t is string => !!t && t.trim() !== '').join(' · ')]),
        weights: [1.2, 3, 1.2, 3],
      },
      { kind: 'paragraph', text: 'Resultados como a gestante anotou, do laudo do laboratório. O app não interpreta resultados nem traz valores de referência.' },
      ...photoEntries(
        data,
        'EXAM',
        includePhotos,
        items.map((x) => ({ id: x.id!, heading: `${x.name} (${Formats.date(examDate(x) as string)})` })),
      ),
    ],
  };
}

function activitySection(data: ReportData): ReportSection {
  const items = data.activities;
  if (items.length === 0) return emptySection('ACTIVITY');
  const total = items.reduce((sum, a) => sum + activityMinutes(a), 0);
  return {
    title: recordTypePluralLabel.ACTIVITY,
    blocks: [
      { kind: 'paragraph', text: `${items.length} ${items.length === 1 ? 'sessão registrada' : 'sessões registradas'}, somando ${formatActivityDuration(total)}.` },
      {
        kind: 'table',
        headers: ['Data e hora', 'Atividade', 'Duração'],
        rows: items.map((a) => [Formats.dateTime(a.start), activityLabel[a.kind], formatActivityDuration(activityMinutes(a))]),
        weights: [2, 2.4, 1.4],
      },
    ],
  };
}

function temperatureSection(data: ReportData): ReportSection {
  const items = data.temperatures;
  if (items.length === 0) return emptySection('TEMPERATURE');
  return {
    title: recordTypePluralLabel.TEMPERATURE,
    blocks: [
      {
        kind: 'table',
        headers: ['Data e hora', 'Temperatura', 'Observação'],
        rows: items.map((t) => [Formats.dateTime(t.dateTime), Formats.temperature(t.celsius), t.notes?.trim() ?? '']),
        weights: [2, 1.4, 2.4],
      },
    ],
  };
}

function diaperSection(data: ReportData): ReportSection {
  const items = data.diapers;
  if (items.length === 0) return emptySection('DIAPER');
  const pee = items.filter((d) => d.pee).length;
  const poop = items.filter((d) => d.poop).length;
  return {
    title: recordTypePluralLabel.DIAPER,
    blocks: [
      { kind: 'paragraph', text: `${items.length} ${items.length === 1 ? 'troca registrada' : 'trocas registradas'}: ${pee} com xixi e ${poop} com cocô.` },
      {
        kind: 'table',
        headers: ['Data e hora', 'Fralda'],
        rows: items.map((d) => [Formats.dateTime(d.dateTime), describeDiaper(d)]),
        weights: [2, 3],
      },
    ],
  };
}

function sleepSection(data: ReportData): ReportSection {
  const items = data.sleeps;
  if (items.length === 0) return emptySection('SLEEP');
  const total = items.reduce((sum, s) => sum + sleepMinutes(s), 0);
  return {
    title: recordTypePluralLabel.SLEEP,
    blocks: [
      { kind: 'paragraph', text: `${items.length} ${items.length === 1 ? 'registro' : 'registros'} de sono, somando ${formatSleepDuration(total)}.` },
      {
        kind: 'table',
        headers: ['Dormiu', 'Acordou', 'Duração', 'Tipo'],
        rows: items.map((s) => [Formats.dateTime(s.start), Formats.dateTime(s.end), formatSleepDuration(sleepMinutes(s)), sleepKind(s)]),
        weights: [2.2, 2.2, 1.3, 1],
      },
    ],
  };
}

function momentSection(data: ReportData, includePhotos: boolean): ReportSection {
  const items = data.moments;
  if (items.length === 0) return emptySection('MOMENT');
  return {
    title: recordTypePluralLabel.MOMENT,
    blocks: items.map((m) => ({
      kind: 'entry' as const,
      heading: `${Formats.dateTime(m.dateTime)} · ${m.title}`,
      lines: compact([m.description && m.description.trim() ? m.description : null]),
      photos: photosFor(data, 'MOMENT', m.id!, includePhotos),
    })),
  };
}
