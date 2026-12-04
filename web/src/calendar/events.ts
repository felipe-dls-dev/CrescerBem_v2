// Google Agenda: quais compromissos vão para a agenda "Crescer Bem" e como ficam lá.
// Lógica pura, sem rede: monta os eventos desejados e compara com os que já estão na agenda.
//
// Regras (decisão de produto de 01/12/2026):
// - A sincronia é de mão única: o Crescer Bem manda, a agenda só mostra e avisa.
// - Só o que vai de ontem em diante é gerenciado. Eventos mais antigos ficam como histórico.
// - Títulos discretos por padrão ("Consulta", "Vacina", "Remédio"): o evento aparece na tela de
//   bloqueio e em outros aparelhos ligados à conta. Detalhes só se a mãe escolher.

import { atTime, minusDays, plusDays, plusMinutes, startOfDay } from '../domain/dates';
import { MONTHIVERSARY_MAX, MONTHIVERSARY_MIN, monthTitle, monthiversaryDate } from '../domain/monthiversary';
import { recordKey } from '../domain/report';
import { vaccineReferenceDate } from '../domain/vaccineRules';
import { motherOwner } from '../domain/owner';
import { MOTHER_OWNER } from '../domain/types';
import type { Appointment, Baby, Letter, LocalDate, LocalDateTime, MedicationDose, Mother, RecordType, Vaccine } from '../domain/types';

export const CALENDAR_NAME = 'Crescer Bem';
export const CALENDAR_DESCRIPTION = 'Compromissos enviados pelo app Crescer Bem. Para mudar, use o app.';

export interface AgendaOptions {
  appointments: boolean;
  vaccines: boolean;
  medications: boolean;
  /** Mesversários de 1 a 12 meses de cada bebê. */
  monthiversaries: boolean;
  /** O dia de abrir cada carta ainda fechada. */
  letters: boolean;
  /** Títulos com o nome do bebê, da consulta, da vacina ou do remédio. Desligado por padrão. */
  details: boolean;
}

export const DEFAULT_AGENDA_OPTIONS: AgendaOptions = { appointments: true, vaccines: true, medications: true, monthiversaries: false, letters: false, details: false };

/** Avisos em minutos antes do início. Consultas como no app Android (1 dia e 2 horas antes). */
export const REMINDER_MINUTES = {
  APPOINTMENT: [24 * 60, 120],
  /** Vacina é evento de dia inteiro: 6 horas antes da meia-noite = 18h da véspera. */
  VACCINE: [6 * 60],
  MEDICATION: [0],
  /** Mesversário e carta são eventos de dia inteiro: 18h da véspera. */
  MONTHIVERSARY: [6 * 60],
  LETTER: [6 * 60],
} as const;

const APPOINTMENT_MINUTES = 60;
const MEDICATION_MINUTES = 15;

export interface AgendaInputs {
  babies: Baby[];
  /** Perfil da mãe: seus compromissos também vão para a agenda. */
  mother?: Mother | null;
  appointments: Appointment[];
  vaccines: Vaccine[];
  medications: MedicationDose[];
  /** Cartas para o bebê (só o dia de abrir vai para a agenda). */
  letters?: Letter[];
}

export interface AgendaContext {
  today: LocalDate;
  /** Fuso do aparelho (ex.: "America/Sao_Paulo"). */
  timeZone: string;
  /** Endereço do app, usado no link "Abrir no Crescer Bem". */
  appUrl: string;
}

type EventTime = { date: LocalDate } | { dateTime: string; timeZone: string };

/** Corpo do evento no formato da Google Calendar API (só os campos usados). */
export interface EventBody {
  summary: string;
  description: string;
  location?: string;
  start: EventTime;
  end: EventTime;
  transparency: 'opaque' | 'transparent';
  reminders: { useDefault: false; overrides: { method: 'popup'; minutes: number }[] };
  extendedProperties: { private: { cbKey: string; cbHash: string; cbStart: LocalDateTime } };
}

export interface DesiredEvent {
  /** "TIPO:id" do registro de origem. */
  key: string;
  /** Início no horário local; para dia inteiro, meia-noite do dia. */
  start: LocalDateTime;
  hash: string;
  body: EventBody;
}

/** Evento que já está na agenda (lido do Google ou da lista local do que já foi enviado). */
export interface ExistingEvent {
  id: string;
  key: string;
  hash: string;
  start: LocalDateTime;
}

export interface AgendaDiff {
  insert: DesiredEvent[];
  update: { id: string; event: DesiredEvent }[];
  remove: string[];
}

/** Começo da janela gerenciada: meia-noite de ontem. */
export const windowStart = (today: LocalDate): LocalDateTime => startOfDay(minusDays(today, 1));

/** Hash curto e estável (FNV-1a de 32 bits). Só serve para saber se o evento mudou. */
export function hashText(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

const timed = (dateTime: LocalDateTime, timeZone: string): EventTime => ({ dateTime: `${dateTime}:00`, timeZone });

const deepLink = (appUrl: string, type: RecordType, id: number) => `${appUrl}#/form/${type}?id=${id}`;

function finish(
  key: string,
  start: LocalDateTime,
  fields: Omit<EventBody, 'extendedProperties' | 'reminders' | 'description'> & { lines: string[]; reminders: readonly number[] },
  link: string,
): DesiredEvent {
  const { lines, reminders, ...rest } = fields;
  const description = [...lines, 'Lembrete criado pelo Crescer Bem.', `Abrir no app: ${link}`].join('\n');
  const base = {
    summary: rest.summary,
    description,
    ...(rest.location ? { location: rest.location } : {}),
    start: rest.start,
    end: rest.end,
    transparency: rest.transparency,
    reminders: { useDefault: false as const, overrides: reminders.map((minutes) => ({ method: 'popup' as const, minutes })) },
  };
  const hash = hashText(JSON.stringify([key, base]));
  return { key, start, hash, body: { ...base, extendedProperties: { private: { cbKey: key, cbHash: hash, cbStart: start } } } };
}

/** Eventos que deveriam estar na agenda agora, em ordem cronológica. */
export function buildDesired(inputs: AgendaInputs, options: AgendaOptions, ctx: AgendaContext): DesiredEvent[] {
  const from = windowStart(ctx.today);
  const fromDate = from.slice(0, 10);
  const owners = inputs.mother ? [...inputs.babies, motherOwner(inputs.mother)] : inputs.babies;
  const names = new Map(owners.map((b) => [b.id, b.name]));
  const who = (id: number) => (id === MOTHER_OWNER ? 'Mãe' : 'Bebê');
  const result: DesiredEvent[] = [];

  if (options.appointments) {
    for (const a of inputs.appointments) {
      const baby = names.get(a.babyId);
      if (a.id === undefined || baby === undefined || a.status === 'CANCELED' || a.dateTime < from) continue;
      const key = recordKey('APPOINTMENT', a.id);
      result.push(
        finish(
          key,
          a.dateTime,
          {
            summary: options.details ? `Consulta de ${baby}: ${a.title}` : 'Consulta',
            lines: options.details
              ? [`${who(a.babyId)}: ${baby}`, a.professional && `Profissional: ${a.professional}`, a.reason && `Motivo: ${a.reason}`].filter((l): l is string => !!l)
              : [],
            location: options.details ? (a.place ?? undefined) : undefined,
            start: timed(a.dateTime, ctx.timeZone),
            end: timed(plusMinutes(a.dateTime, APPOINTMENT_MINUTES), ctx.timeZone),
            transparency: 'opaque',
            reminders: REMINDER_MINUTES.APPOINTMENT,
          },
          deepLink(ctx.appUrl, 'APPOINTMENT', a.id),
        ),
      );
    }
  }

  if (options.vaccines) {
    for (const v of inputs.vaccines) {
      const baby = names.get(v.babyId);
      const date = vaccineReferenceDate(v);
      if (v.id === undefined || baby === undefined || v.status === 'NOT_APPLICABLE' || date === null || date < fromDate) continue;
      const key = recordKey('VACCINE', v.id);
      const name = v.dose ? `${v.name} (${v.dose})` : v.name;
      result.push(
        finish(
          key,
          atTime(date),
          {
            summary: options.details ? `Vacina de ${baby}: ${name}` : 'Vacina',
            lines: options.details ? [`${who(v.babyId)}: ${baby}`, `Vacina: ${name}`] : [],
            start: { date },
            end: { date: plusDays(date, 1) },
            transparency: 'transparent',
            reminders: REMINDER_MINUTES.VACCINE,
          },
          deepLink(ctx.appUrl, 'VACCINE', v.id),
        ),
      );
    }
  }

  if (options.medications) {
    for (const m of inputs.medications) {
      const baby = names.get(m.babyId);
      if (m.id === undefined || baby === undefined || m.status === 'SKIPPED' || m.scheduledAt < from) continue;
      const key = recordKey('MEDICATION', m.id);
      const name = m.dosage ? `${m.name} (${m.dosage})` : m.name;
      result.push(
        finish(
          key,
          m.scheduledAt,
          {
            summary: options.details ? `Remédio de ${baby}: ${name}` : 'Remédio',
            lines: options.details ? [`${who(m.babyId)}: ${baby}`, `Remédio: ${name}`] : [],
            start: timed(m.scheduledAt, ctx.timeZone),
            end: timed(plusMinutes(m.scheduledAt, MEDICATION_MINUTES), ctx.timeZone),
            transparency: 'transparent',
            reminders: REMINDER_MINUTES.MEDICATION,
          },
          deepLink(ctx.appUrl, 'MEDICATION', m.id),
        ),
      );
    }
  }

  if (options.monthiversaries) {
    for (const b of inputs.babies) {
      if (b.id === undefined) continue;
      for (let months = MONTHIVERSARY_MIN; months <= MONTHIVERSARY_MAX; months++) {
        const date = monthiversaryDate(b.birthDate, months);
        if (date < fromDate) continue;
        result.push(
          finish(
            `MONTHIVERSARY:${b.id}:${months}`,
            atTime(date),
            {
              summary: options.details ? `${monthTitle(months)} de ${b.name}` : 'Mesversário',
              lines: options.details ? [`Bebê: ${b.name}`] : [],
              start: { date },
              end: { date: plusDays(date, 1) },
              transparency: 'transparent',
              reminders: REMINDER_MINUTES.MONTHIVERSARY,
            },
            `${ctx.appUrl}#/mesversario?mes=${months}`,
          ),
        );
      }
    }
  }

  if (options.letters) {
    for (const l of inputs.letters ?? []) {
      const baby = names.get(l.babyId);
      // Só cartas ainda fechadas; o título e o texto da carta nunca vão para a agenda, nem com os detalhes ligados.
      if (l.id === undefined || baby === undefined || l.openedAt || l.openOn < fromDate) continue;
      result.push(
        finish(
          `LETTER:${l.id}`,
          atTime(l.openOn),
          {
            summary: options.details ? `Carta para ${baby}` : 'Carta',
            lines: options.details ? [`Bebê: ${baby}`] : [],
            start: { date: l.openOn },
            end: { date: plusDays(l.openOn, 1) },
            transparency: 'transparent',
            reminders: REMINDER_MINUTES.LETTER,
          },
          `${ctx.appUrl}#/cartas`,
        ),
      );
    }
  }

  return result.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.key < b.key ? -1 : 1));
}

/**
 * O que fazer para a agenda ficar igual ao desejado. Eventos que começam antes de [from] são
 * histórico e nunca são mexidos. Eventos repetidos com a mesma chave (sobras de uma sincronia
 * interrompida) são apagados.
 */
export function diffAgenda(desired: DesiredEvent[], existing: ExistingEvent[], from: LocalDateTime): AgendaDiff {
  const byKey = new Map<string, ExistingEvent[]>();
  for (const e of existing) {
    if (e.start < from) continue;
    const list = byKey.get(e.key);
    if (list) list.push(e);
    else byKey.set(e.key, [e]);
  }
  const diff: AgendaDiff = { insert: [], update: [], remove: [] };
  const wanted = new Set<string>();
  for (const d of desired) {
    wanted.add(d.key);
    const found = byKey.get(d.key);
    if (!found) {
      diff.insert.push(d);
      continue;
    }
    const keep = found.find((e) => e.hash === d.hash) ?? found[0];
    if (keep.hash !== d.hash) diff.update.push({ id: keep.id, event: d });
    for (const extra of found) if (extra !== keep) diff.remove.push(extra.id);
  }
  for (const [key, list] of byKey) if (!wanted.has(key)) diff.remove.push(...list.map((e) => e.id));
  return diff;
}

export const isEmptyDiff = (d: AgendaDiff): boolean => d.insert.length === 0 && d.update.length === 0 && d.remove.length === 0;

// --- Lista local do que já foi enviado (só chaves, hashes e horários: nenhum dado de saúde) ---

export function encodeSent(events: DesiredEvent[]): string {
  return events.map((e) => `${e.key}|${e.hash}|${e.start}`).join('\n');
}

export function decodeSent(text: string | null): ExistingEvent[] {
  if (!text) return [];
  return text
    .split('\n')
    .map((line) => line.split('|'))
    .filter((parts) => parts.length === 3 && parts.every((p) => p !== ''))
    .map(([key, hash, start]) => ({ id: key, key, hash, start }));
}
