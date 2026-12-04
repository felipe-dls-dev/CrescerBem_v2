// Busca nos registros do perfil ativo: procura o texto em remédios, vacinas, consultas, sintomas, alimentação, momentos, sono,
// fraldas, temperatura, atividades, perguntas, alergias, contatos e hábitos da rotina. Sem diferença de acento nem de
// maiúsculas; várias palavras valem juntas (todas precisam aparecer). Roda no aparelho, em memória. O que está na lixeira
// não entra (a lixeira é uma tabela à parte).

import { normalizeText } from './allergy';
import { contactKindLabel } from './contacts';
import { activityToTimelineItem } from './activity';
import { dateOf } from './dates';
import { diaperToTimelineItem } from './diaper';
import { examToTimelineItem } from './exams';
import { feedingTypeLabel, recordTypeLabel } from './labels';
import { sleepToTimelineItem } from './sleep';
import { temperatureToTimelineItem } from './temperature';
import {
  appointmentToTimelineItem,
  feedingToTimelineItem,
  growthToTimelineItem,
  healthToTimelineItem,
  medicationToTimelineItem,
  momentToTimelineItem,
  symptomsText,
  vaccineToTimelineItem,
  type TimelineItem,
} from './timeline';
import type {
  Activity,
  Allergy,
  Appointment,
  Contact,
  Diaper,
  Exam,
  Feeding,
  GrowthMeasurement,
  HealthEvent,
  LocalDate,
  MedicationDose,
  Moment,
  Question,
  RecordType,
  RoutineItem,
  Sleep,
  Temperature,
  Vaccine,
} from './types';

export const MIN_QUERY_LENGTH = 2;
export const SEARCH_LIMIT = 100;

export type SearchKind = RecordType | 'QUESTION' | 'ALLERGY' | 'CONTACT' | 'ROUTINE';

export const searchKindLabel: Record<SearchKind, string> = {
  ...recordTypeLabel,
  QUESTION: 'Pergunta',
  ALLERGY: 'Alergia',
  CONTACT: 'Contato',
  ROUTINE: 'Rotina',
};

export interface SearchEntry {
  kind: SearchKind;
  id: number;
  /** O que aparece em destaque no resultado. */
  title: string;
  /** Linha de apoio (detalhe do registro). */
  detail: string | null;
  /** Data do registro, para ordenar (os sem data, como alergias e contatos, vão no fim). */
  date: LocalDate | null;
  /** Todo o texto pesquisável, já sem acento e em minúsculas. */
  text: string;
}

export interface SearchData {
  growth: GrowthMeasurement[];
  vaccines: Vaccine[];
  appointments: Appointment[];
  healthEvents: HealthEvent[];
  feedings: Feeding[];
  medications: MedicationDose[];
  moments: Moment[];
  sleeps: Sleep[];
  diapers: Diaper[];
  temperatures: Temperature[];
  activities: Activity[];
  questions: Question[];
  allergies: Allergy[];
  contacts: Contact[];
  routineItems: RoutineItem[];
  exams: Exam[];
}

const join = (parts: (string | null | undefined)[]): string => normalizeText(parts.filter((p): p is string => !!p && p.trim() !== '').join(' '));

function fromItem(kind: RecordType, item: TimelineItem, extra: (string | null | undefined)[]): SearchEntry {
  return { kind, id: item.id, title: item.title, detail: item.detail ?? null, date: item.date, text: join([item.title, item.detail, ...extra]) };
}

/** Transforma os registros em entradas pesquisáveis. */
export function buildSearchEntries(data: SearchData, today: LocalDate): SearchEntry[] {
  const out: SearchEntry[] = [];
  for (const g of data.growth) out.push(fromItem('GROWTH', growthToTimelineItem(g), [g.place, g.notes]));
  for (const v of data.vaccines) {
    const item = vaccineToTimelineItem(v, today);
    const base: SearchEntry = item
      ? fromItem('VACCINE', item, [])
      : { kind: 'VACCINE', id: v.id!, title: `Vacina: ${v.name}`, detail: null, date: null, text: '' };
    out.push({ ...base, text: join([base.title, base.detail, v.name, v.dose, v.lot, v.place, v.reaction, v.notes]) });
  }
  for (const a of data.appointments) out.push(fromItem('APPOINTMENT', appointmentToTimelineItem(a), [a.professional, a.place, a.reason, a.guidance, a.notes]));
  for (const e of data.healthEvents) out.push(fromItem('HEALTH_EVENT', healthToTimelineItem(e), [symptomsText(e), e.otherSymptom, e.duration, e.actionsTaken, e.notes]));
  for (const f of data.feedings) out.push(fromItem('FEEDING', feedingToTimelineItem(f), [feedingTypeLabel[f.type], f.food, f.reaction, f.notes]));
  for (const m of data.medications) out.push(fromItem('MEDICATION', medicationToTimelineItem(m), [m.name, m.dosage, m.notes]));
  for (const m of data.moments) out.push(fromItem('MOMENT', momentToTimelineItem(m), [m.title, m.description]));
  for (const s of data.sleeps) out.push(fromItem('SLEEP', sleepToTimelineItem(s), [s.notes]));
  for (const d of data.diapers) out.push(fromItem('DIAPER', diaperToTimelineItem(d), [d.notes]));
  for (const t of data.temperatures) out.push(fromItem('TEMPERATURE', temperatureToTimelineItem(t), [t.notes]));
  for (const a of data.activities) out.push(fromItem('ACTIVITY', activityToTimelineItem(a), [a.notes]));
  for (const x of data.exams) {
    const item = examToTimelineItem(x);
    if (item) out.push(fromItem('EXAM', item, [x.name, x.result, x.notes]));
    else out.push({ kind: 'EXAM', id: x.id!, title: `Exame: ${x.name}`, detail: 'A fazer', date: null, text: join([x.name, x.result, x.notes, 'exame a fazer']) });
  }
  for (const q of data.questions) {
    out.push({ kind: 'QUESTION', id: q.id!, title: q.text, detail: q.answer ? `Resposta: ${q.answer}` : 'Em aberto', date: dateOf(q.answeredAt ?? q.createdAt), text: join([q.text, q.answer]) });
  }
  for (const a of data.allergies) {
    out.push({ kind: 'ALLERGY', id: a.id!, title: a.name, detail: a.reaction ? `Reação: ${a.reaction}` : null, date: null, text: join([a.name, a.reaction, 'alergia']) });
  }
  for (const c of data.contacts) {
    out.push({
      kind: 'CONTACT',
      id: c.id!,
      title: c.name,
      detail: [contactKindLabel[c.kind], c.phone].filter(Boolean).join(' · '),
      date: null,
      text: join([c.name, contactKindLabel[c.kind], c.phone, c.address, c.notes]),
    });
  }
  for (const r of data.routineItems) out.push({ kind: 'ROUTINE', id: r.id!, title: r.text, detail: r.active ? null : 'Escondido', date: null, text: join([r.text, 'rotina']) });
  return out;
}

/** Palavras da busca, sem acento e em minúsculas. Vazio se a busca é curta demais. */
export function queryWords(query: string): string[] {
  const normalized = normalizeText(query);
  return normalized.length < MIN_QUERY_LENGTH ? [] : normalized.split(' ');
}

/**
 * Entradas que contêm todas as palavras da busca. Mais recentes primeiro; os sem data (alergias, contatos, hábitos) no fim.
 * Devolve até [limit] resultados.
 */
export function searchEntries(entries: SearchEntry[], query: string, limit: number = SEARCH_LIMIT): { results: SearchEntry[]; total: number } {
  const words = queryWords(query);
  if (words.length === 0) return { results: [], total: 0 };
  const found = entries.filter((e) => words.every((w) => e.text.includes(w)));
  found.sort((a, b) => (a.date && b.date ? (a.date < b.date ? 1 : a.date > b.date ? -1 : 0) : a.date ? -1 : b.date ? 1 : 0) || a.kind.localeCompare(b.kind) || a.id - b.id);
  return { results: found.slice(0, limit), total: found.length };
}
