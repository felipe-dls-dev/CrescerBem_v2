// Jornada: a história da família em ordem, da gestação ao primeiro ano do bebê.
//
// Funções puras. Mostram só os marcos e os registros que já existem, sem remédios, sintomas nem
// mamadas do dia a dia (isso fica em Relatórios, aba Evolução). Nada aqui avalia ou diagnostica:
// as datas de trimestre e de termo são só a conta de calendário da gestação (veja gestation.ts).

import { BabyAge } from './babyAge';
import { dateOf, plusDays, plusMonths, timeOf } from './dates';
import { Formats } from './formats';
import { FULL_TERM_DAYS, MAX_GESTATION_DAYS, Gestation, datingMethodLabel } from './gestation';
import { foodsIntroduced } from './insights';
import { measurementLabel } from './labels';
import type { ReportData } from './report';
import { firstTooth, toothName, type ToothCode } from './teeth';
import { vaccineDisplayStatus, vaccineReferenceDate, vaccineTitle } from './vaccineRules';
import { ALL_MILESTONES } from '../content/milestones';
import type { Baby, LocalDate, LocalTime, MilestoneRecord, Pregnancy, RecordType } from './types';

export type JourneyWhen = 'PAST' | 'TODAY' | 'FUTURE';

export interface JourneyEvent {
  key: string;
  /** Marco da gestação ou do nascimento (sem registro por trás) ou registro feito no app. */
  kind: 'MILESTONE' | 'RECORD';
  date: LocalDate;
  time?: LocalTime | null;
  title: string;
  detail?: string | null;
  /** Idade na data: semanas de gestação (mãe) ou idade do bebê. */
  age?: string | null;
  when: JourneyWhen;
  /** Registro que abre ao tocar. */
  record?: { type: RecordType; id: number };
  /** Ou um endereço interno (ex.: a lista de marcos do desenvolvimento). */
  href?: string;
}

export interface JourneyPhase {
  id: string;
  title: string;
  subtitle?: string;
  events: JourneyEvent[];
  /** A fase em que a família está hoje. */
  current: boolean;
}

export interface JourneyInput {
  /** A mãe (perfil virtual) ou um bebê. */
  owner: Baby;
  today: LocalDate;
  /** Todos os registros do perfil, de qualquer data. */
  data: ReportData;
  /** Mãe: a gestação mais recente. Bebê: a gestação de onde ele nasceu, se houver. */
  pregnancy?: Pregnancy | null;
  /** Bebês cadastrados a partir da gestação (para os nascimentos no perfil da mãe). */
  born?: Baby[];
  /** Marcos do desenvolvimento marcados para o bebê. */
  milestones?: MilestoneRecord[];
}

/** Vacinas ainda não aplicadas só entram se forem para os próximos dias. */
export const UPCOMING_VACCINE_DAYS = 60;
const DETAIL_MAX = 160;
const FIRST_YEAR_MONTHS = 12;
const TRIMESTER_2_DAYS = 14 * 7;
const TRIMESTER_3_DAYS = 28 * 7;
const TERM_DAYS = 37 * 7;

const whenOf = (date: LocalDate, today: LocalDate): JourneyWhen => (date < today ? 'PAST' : date === today ? 'TODAY' : 'FUTURE');

const shorten = (text: string | null | undefined): string | null => {
  const t = text?.trim();
  if (!t) return null;
  return t.length > DETAIL_MAX ? `${t.slice(0, DETAIL_MAX - 1).trimEnd()}…` : t;
};

const joinText = (parts: (string | null | undefined)[]): string | null => {
  const text = parts.filter((p): p is string => !!p && p.trim() !== '').join(' · ');
  return text === '' ? null : text;
};

type Draft = Omit<JourneyEvent, 'when'>;
const make = (today: LocalDate, draft: Draft): JourneyEvent => ({ ...draft, when: whenOf(draft.date, today) });

/** Idade do bebê numa data do primeiro ano; nada antes do nascimento. */
function babyAgeLabel(birth: LocalDate, date: LocalDate): string | null {
  if (date < birth) return null;
  return date === birth ? 'dia do nascimento' : BabyAge.describe(birth, date);
}

// ---------------------------------------------------------------------------
// Registros e marcos
// ---------------------------------------------------------------------------

/** Os registros que contam a história: momentos, medidas, vacinas, consultas e alimentos novos. */
function recordEvents(data: ReportData, today: LocalDate): JourneyEvent[] {
  const out: JourneyEvent[] = [];
  const horizon = plusDays(today, UPCOMING_VACCINE_DAYS);

  for (const m of data.moments) {
    out.push(
      make(today, {
        key: `MOMENT:${m.id}`,
        kind: 'RECORD',
        date: dateOf(m.dateTime),
        time: timeOf(m.dateTime),
        title: m.title,
        detail: shorten(m.description),
        record: { type: 'MOMENT', id: m.id! },
      }),
    );
  }
  for (const g of data.measurements) {
    out.push(
      make(today, {
        key: `GROWTH:${g.id}`,
        kind: 'RECORD',
        date: g.date,
        title: `${measurementLabel[g.type]}: ${Formats.measurement(g.type, g.value, g.value2)}`,
        detail: shorten(joinText([g.place, g.notes])),
        record: { type: 'GROWTH', id: g.id! },
      }),
    );
  }
  for (const v of data.vaccines) {
    const date = vaccineReferenceDate(v);
    if (!date) continue;
    const status = vaccineDisplayStatus(v, today);
    const upcoming = (status === 'PLANNED' || status === 'PENDING') && date >= today && date <= horizon;
    if (status !== 'APPLIED' && !upcoming) continue;
    out.push(
      make(today, {
        key: `VACCINE:${v.id}`,
        kind: 'RECORD',
        date,
        title: `${status === 'APPLIED' ? 'Vacina aplicada' : 'Vacina prevista'}: ${vaccineTitle(v)}`,
        detail: status === 'APPLIED' ? shorten(joinText([v.place])) : null,
        record: { type: 'VACCINE', id: v.id! },
      }),
    );
  }
  for (const a of data.appointments) {
    const date = dateOf(a.dateTime);
    const done = a.status === 'DONE';
    if (!done && !(a.status === 'SCHEDULED' && date >= today)) continue;
    out.push(
      make(today, {
        key: `APPOINTMENT:${a.id}`,
        kind: 'RECORD',
        date,
        time: timeOf(a.dateTime),
        title: `${done ? 'Consulta' : 'Consulta marcada'}: ${a.title}`,
        detail: shorten(joinText([a.professional, a.place])),
        record: { type: 'APPOINTMENT', id: a.id! },
      }),
    );
  }
  // Exames já feitos (da gestante). O resultado que ela anotou não entra na Jornada: só o nome e o dia.
  for (const x of data.exams) {
    if (x.id === undefined || !x.doneDate) continue;
    out.push(make(today, { key: `EXAM:${x.id}`, kind: 'RECORD', date: x.doneDate, title: `Exame: ${x.name}`, detail: null, record: { type: 'EXAM', id: x.id } }));
  }
  const tooth = firstTooth(data.teeth ?? []);
  if (tooth) {
    out.push(make(today, { key: 'TOOTH:first', kind: 'RECORD', date: tooth.date, title: 'Primeiro dente', detail: toothName(tooth.code as ToothCode) }));
  }
  for (const f of foodsIntroduced(data.feedings)) {
    out.push(make(today, { key: `FOOD:${f.food.toLowerCase()}`, kind: 'RECORD', date: f.first, title: `Primeira vez: ${f.food}` }));
  }
  return out;
}

/** Começo da gestação, ultrassom, trimestres, termo e data provável do parto. */
function gestationMilestones(p: Pregnancy, today: LocalDate, until?: LocalDate | null): JourneyEvent[] {
  const start = plusDays(p.dueDate, -FULL_TERM_DAYS);
  // Gestação que já terminou: nada depois do fim (ex.: a data provável do parto de quem nasceu antes).
  const last = until ?? (p.status === 'ACTIVE' ? null : (p.endedAt ?? null));
  const at = (days: number) => plusDays(start, days);
  const startDetail =
    p.method === 'LMP' ? 'Primeiro dia da última menstruação.' : `Data estimada a partir de: ${datingMethodLabel[p.method].toLowerCase()}.`;
  const drafts: Draft[] = [
    { key: 'G:start', kind: 'MILESTONE', date: start, title: 'Começo da gestação', detail: startDetail },
    { key: 'G:t2', kind: 'MILESTONE', date: at(TRIMESTER_2_DAYS), title: 'Começa o 2º trimestre', detail: '14 semanas de gestação.' },
    { key: 'G:t3', kind: 'MILESTONE', date: at(TRIMESTER_3_DAYS), title: 'Começa o 3º trimestre', detail: '28 semanas de gestação.' },
    { key: 'G:term', kind: 'MILESTONE', date: at(TERM_DAYS), title: 'A gestação chega às 37 semanas', detail: 'A partir daqui, o bebê é considerado a termo.' },
    { key: 'G:due', kind: 'MILESTONE', date: p.dueDate, title: 'Data provável do parto', detail: '40 semanas. É só uma estimativa: o bebê pode nascer antes ou depois.' },
  ];
  if (p.ultrasoundDate && p.ultrasoundWeeks != null) {
    const days = p.ultrasoundDays ?? 0;
    drafts.push({
      key: 'G:ultrasound',
      kind: 'MILESTONE',
      date: p.ultrasoundDate,
      title: 'Ultrassom de datação',
      detail: `${p.ultrasoundWeeks} semanas${days > 0 ? ` e ${days} dias` : ''} no exame.`,
    });
  }
  return drafts.filter((d) => last === null || d.date <= last).map((d) => make(today, d));
}

const byDay = (a: JourneyEvent, b: JourneyEvent): number => {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  // No mesmo dia, o marco abre o dia; depois, os registros pela hora.
  if (a.kind !== b.kind) return a.kind === 'MILESTONE' ? -1 : 1;
  const ta = a.time ?? '';
  const tb = b.time ?? '';
  if (ta !== tb) return ta < tb ? -1 : 1;
  return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
};

interface PhaseSpec {
  id: string;
  title: string;
  subtitle?: string;
  /** Aparece mesmo sem nenhum evento. */
  always?: boolean;
}

/** Junta os eventos nas fases, na ordem de [specs]; fases vazias saem, menos as fixas e a atual. */
function assemble(specs: PhaseSpec[], events: JourneyEvent[], classify: (date: LocalDate) => string, currentId: string): JourneyPhase[] {
  const groups = new Map<string, JourneyEvent[]>();
  for (const e of events) {
    const id = classify(e.date);
    groups.set(id, [...(groups.get(id) ?? []), e]);
  }
  return specs
    .filter((s) => s.always || s.id === currentId || (groups.get(s.id)?.length ?? 0) > 0)
    .map((s) => ({ id: s.id, title: s.title, subtitle: s.subtitle, events: (groups.get(s.id) ?? []).sort(byDay), current: s.id === currentId }));
}

const range = (from: LocalDate, to: LocalDate): string => `${Formats.date(from)} a ${Formats.date(to)}`;

// ---------------------------------------------------------------------------
// Mãe
// ---------------------------------------------------------------------------

function motherJourney({ today, data, pregnancy, born }: JourneyInput): JourneyPhase[] {
  if (!pregnancy) return [];
  const due = pregnancy.dueDate;
  const start = plusDays(due, -FULL_TERM_DAYS);
  const births = [...(born ?? [])].sort((a, b) => (a.birthDate < b.birthDate ? -1 : a.birthDate > b.birthDate ? 1 : 0));
  const birth = pregnancy.status === 'BORN' ? (births[0]?.birthDate ?? pregnancy.endedAt ?? null) : null;
  const endedAt = pregnancy.status === 'ENDED' ? (pregnancy.endedAt ?? null) : null;
  const t2 = plusDays(start, TRIMESTER_2_DAYS);
  const t3 = plusDays(start, TRIMESTER_3_DAYS);

  const classify = (date: LocalDate): string => {
    if (date < start) return 'before';
    if (birth && date >= birth) return BabyAge.months(birth, date) >= FIRST_YEAR_MONTHS ? 'later' : 'post';
    if (endedAt && date > endedAt) return 'after';
    return `t${Gestation.trimester(Gestation.ageDays(due, date))}`;
  };

  const events: JourneyEvent[] = [...gestationMilestones(pregnancy, today)];
  if (pregnancy.status === 'BORN') {
    if (births.length === 0 && birth) events.push(make(today, { key: 'B:0', kind: 'MILESTONE', date: birth, title: 'Nascimento' }));
    for (const b of births) {
      const weeks = b.gestationalWeeksAtBirth;
      events.push(
        make(today, {
          key: `B:${b.id}`,
          kind: 'MILESTONE',
          date: b.birthDate,
          time: b.birthTime,
          title: `Nascimento de ${b.name}`,
          detail: weeks != null ? `Com ${weeks} semanas de gestação.` : null,
        }),
      );
    }
  }
  if (endedAt) events.push(make(today, { key: 'G:ended', kind: 'MILESTONE', date: endedAt, title: 'Acompanhamento da gestação encerrado' }));

  for (const e of recordEvents(data, today)) {
    const age = Gestation.ageDays(due, e.date);
    const inside = age >= 0 && age <= MAX_GESTATION_DAYS && (!birth || e.date < birth) && (!endedAt || e.date <= endedAt);
    events.push(inside ? { ...e, age: `${Gestation.describe(due, e.date)} de gestação` } : e);
  }

  const currentId = classify(today) === 'before' ? 't1' : classify(today);
  const to3 = birth ?? endedAt ?? due;
  const specs: PhaseSpec[] = [
    { id: 'before', title: 'Antes da gestação' },
    { id: 't1', title: '1º trimestre', subtitle: `Até 13 semanas e 6 dias · ${range(start, plusDays(t2, -1))}`, always: true },
    { id: 't2', title: '2º trimestre', subtitle: `De 14 a 27 semanas e 6 dias · ${range(t2, plusDays(t3, -1))}`, always: true },
    { id: 't3', title: '3º trimestre', subtitle: `A partir de 28 semanas · ${range(t3, to3 < t3 ? t3 : to3)}`, always: true },
    ...(birth
      ? [
          { id: 'post', title: 'Depois do nascimento', subtitle: `Desde ${Formats.date(birth)}` },
          { id: 'later', title: 'Depois do primeiro ano', subtitle: `A partir de ${Formats.date(plusMonths(birth, FIRST_YEAR_MONTHS))}` },
        ]
      : []),
    ...(endedAt ? [{ id: 'after', title: 'Depois do encerramento', subtitle: `Depois de ${Formats.date(endedAt)}` }] : []),
  ];
  return assemble(specs, events, classify, currentId);
}

// ---------------------------------------------------------------------------
// Bebê
// ---------------------------------------------------------------------------

function babyJourney({ owner, today, data, pregnancy, milestones }: JourneyInput): JourneyPhase[] {
  const birth = owner.birthDate;
  const start = pregnancy ? plusDays(pregnancy.dueDate, -FULL_TERM_DAYS) : null;

  const classify = (date: LocalDate): string => {
    if (date < birth) return start && date >= start ? 'gestation' : 'before';
    const month = BabyAge.months(birth, date);
    return month >= FIRST_YEAR_MONTHS ? 'later' : `m${month}`;
  };

  const weeks = owner.gestationalWeeksAtBirth;
  const events: JourneyEvent[] = [
    ...(pregnancy ? gestationMilestones(pregnancy, today, birth) : []),
    make(today, {
      key: 'BIRTH',
      kind: 'MILESTONE',
      date: birth,
      time: owner.birthTime,
      title: `${owner.name} nasceu`,
      detail: weeks != null ? `Com ${weeks} semanas de gestação.` : null,
    }),
  ];
  for (const e of recordEvents(data, today)) events.push({ ...e, age: babyAgeLabel(birth, e.date) });
  const defs = new Map(ALL_MILESTONES.map((m) => [m.key, m.text]));
  for (const m of milestones ?? []) {
    const text = defs.get(m.key);
    if (!text) continue;
    events.push(make(today, { key: `DEV:${m.key}`, kind: 'RECORD', date: m.achievedDate, title: `Marco: ${text}`, age: babyAgeLabel(birth, m.achievedDate), href: '#/bebe/marcos' }));
  }

  const todayId = classify(today);
  const currentId = todayId === 'before' ? (start ? 'gestation' : 'm0') : todayId;
  const specs: PhaseSpec[] = [
    { id: 'before', title: 'Antes do nascimento' },
    ...(start && pregnancy ? [{ id: 'gestation', title: 'Gestação', subtitle: range(start, plusDays(birth, -1)), always: true }] : []),
    ...Array.from({ length: FIRST_YEAR_MONTHS }, (_, k) => ({
      id: `m${k}`,
      title: k === 0 ? 'Nascimento e 1º mês' : `${k + 1}º mês`,
      subtitle: range(plusMonths(birth, k), plusDays(plusMonths(birth, k + 1), -1)),
      always: k === 0,
    })),
    { id: 'later', title: 'Depois do primeiro ano', subtitle: `A partir de ${Formats.date(plusMonths(birth, FIRST_YEAR_MONTHS))}` },
  ];
  return assemble(specs, events, classify, currentId);
}

/** Monta a jornada do perfil: fases em ordem, cada uma com os marcos e registros dela. */
export function buildJourney(input: JourneyInput): JourneyPhase[] {
  return input.owner.isMother ? motherJourney(input) : babyJourney(input);
}
