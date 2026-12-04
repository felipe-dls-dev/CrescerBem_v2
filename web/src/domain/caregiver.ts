// Modo babá: a mãe manda um resumo do dia para quem vai cuidar do bebê (por link, sem servidor) e, se quiser, a pessoa
// devolve o que anotou (mamadas, fraldas, sono, remédios dados) por outro link, que a mãe confere antes de importar.
//
// Nada passa por servidor: os dados vão dentro do próprio link. O que vem de um link nunca é confiável: tudo é conferido
// campo a campo (veja packFields.ts) e mostrado como texto. O app não interpreta nem recomenda nada.

import { contactKindLabel } from './contacts';
import { dateOf } from './dates';
import { clip, isDateTime, isInt, isObject, isPackId, isText } from './packFields';
import { sleepErrors } from './sleep';
import type { Allergy, Baby, Contact, Diaper, Feeding, LocalDateTime, MedicationDose, Sleep } from './types';

export const CG = {
  name: 40,
  who: 40,
  note: 400,
  food: 60,
  doseName: 60,
  dosage: 40,
  allergy: 60,
  reaction: 100,
  contactLabel: 30,
  contactName: 60,
  phone: 30,
  feeds: 6,
  sleeps: 4,
  doses: 12,
  allergies: 10,
  contacts: 6,
  entries: 80,
} as const;

export type FeedKind = 'B' | 'F' | 'S' | 'W';
export const feedKindLabel: Record<FeedKind, string> = { B: 'Mamou no peito', F: 'Fórmula', S: 'Comida', W: 'Água' };

export interface PackFeed {
  at: LocalDateTime;
  k: FeedKind;
  /** Minutos de mamada. */
  m?: number;
  /** Quantidade em ml. */
  ml?: number;
  /** O que foi oferecido. */
  f?: string;
}
export interface PackSleep {
  s: LocalDateTime;
  e: LocalDateTime;
}
export interface PackDose {
  n: string;
  d?: string;
  at: LocalDateTime;
  /** Já foi dada (marcada na casa da mãe). */
  g?: 1;
}
export interface PackAllergy {
  n: string;
  r?: string;
}
export interface PackContact {
  l: string;
  n: string;
  p?: string;
}

/** O que a mãe manda. Uma lista ausente é "não foi compartilhada"; vazia é "foi compartilhada e não há nada". */
export interface CaregiverPack {
  id: string;
  baby: string;
  at: LocalDateTime;
  feeds?: PackFeed[];
  sleeps?: PackSleep[];
  doses?: PackDose[];
  allergies?: PackAllergy[];
  contacts?: PackContact[];
  note?: string;
}

export type ReturnEntry =
  | { t: 'FEED'; at: LocalDateTime; k: FeedKind; m?: number; ml?: number; f?: string }
  | { t: 'DIAPER'; at: LocalDateTime; pee: boolean; poop: boolean }
  | { t: 'SLEEP'; s: LocalDateTime; e: LocalDateTime }
  | { t: 'DOSE'; at: LocalDateTime; n: string; ds?: LocalDateTime };

export interface CaregiverReturn {
  id: string;
  baby: string;
  who?: string;
  at: LocalDateTime;
  note?: string;
  entries: ReturnEntry[];
}

// ---------------------------------------------------------------------------
// Montar o pacote da mãe
// ---------------------------------------------------------------------------

export interface PackSource {
  baby: Baby;
  feedings: Feeding[];
  sleeps: Sleep[];
  doses: MedicationDose[];
  allergies: Allergy[];
  contacts: Contact[];
  now: LocalDateTime;
}

export interface PackChoices {
  feeds: boolean;
  sleeps: boolean;
  doses: boolean;
  allergies: boolean;
  /** Só os contatos marcados (são dados de outras pessoas). */
  contactIds: number[];
  note: string;
}

const newestFirst = <T>(items: T[], at: (item: T) => string): T[] => [...items].sort((a, b) => (at(a) < at(b) ? 1 : at(a) > at(b) ? -1 : 0));
const cleanText = (text: string | null | undefined, max: number): string | undefined => {
  const value = clip(text ?? '', max);
  return value === '' ? undefined : value;
};

function feedOf(f: Feeding): PackFeed {
  const base = { at: f.dateTime };
  switch (f.type) {
    case 'BREAST_MILK':
      return { ...base, k: 'B', ...(f.durationMinutes ? { m: f.durationMinutes } : {}) };
    case 'FORMULA':
      return { ...base, k: 'F', ...(f.amountMl ? { ml: f.amountMl } : {}) };
    case 'WATER':
      return { ...base, k: 'W', ...(f.amountMl ? { ml: f.amountMl } : {}) };
    default: {
      const food = cleanText(f.food, CG.food);
      return { ...base, k: 'S', ...(food ? { f: food } : {}) };
    }
  }
}

export function buildCaregiverPack(source: PackSource, choices: PackChoices, id: string): CaregiverPack {
  const today = dateOf(source.now);
  const pack: CaregiverPack = { id, baby: clip(source.baby.name, CG.name), at: source.now };
  if (choices.feeds) {
    pack.feeds = newestFirst(
      source.feedings.filter((f) => f.dateTime <= source.now),
      (f) => f.dateTime,
    )
      .slice(0, CG.feeds)
      .map(feedOf);
  }
  if (choices.sleeps) {
    pack.sleeps = newestFirst(
      source.sleeps.filter((s) => s.start <= source.now),
      (s) => s.start,
    )
      .slice(0, CG.sleeps)
      .map((s) => ({ s: s.start, e: s.end }));
  }
  if (choices.doses) {
    pack.doses = source.doses
      .filter((d) => d.status !== 'SKIPPED' && dateOf(d.scheduledAt) === today)
      .sort((a, b) => (a.scheduledAt < b.scheduledAt ? -1 : a.scheduledAt > b.scheduledAt ? 1 : 0))
      .slice(0, CG.doses)
      .map((d) => ({ n: clip(d.name, CG.doseName), ...(cleanText(d.dosage, CG.dosage) ? { d: cleanText(d.dosage, CG.dosage) } : {}), at: d.scheduledAt, ...(d.status === 'GIVEN' ? { g: 1 as const } : {}) }));
  }
  if (choices.allergies) {
    pack.allergies = source.allergies.slice(0, CG.allergies).map((a) => ({ n: clip(a.name, CG.allergy), ...(cleanText(a.reaction, CG.reaction) ? { r: cleanText(a.reaction, CG.reaction) } : {}) }));
  }
  if (choices.contactIds.length > 0) {
    pack.contacts = source.contacts
      .filter((c) => c.id !== undefined && choices.contactIds.includes(c.id))
      .slice(0, CG.contacts)
      .map((c) => ({ l: clip(contactLabelOf(c), CG.contactLabel), n: clip(c.name, CG.contactName), ...(cleanText(c.phone, CG.phone) ? { p: cleanText(c.phone, CG.phone) } : {}) }));
  }
  const note = cleanText(choices.note, CG.note);
  if (note) pack.note = note;
  return pack;
}

const contactLabelOf = (c: Contact): string => contactKindLabel[c.kind];

// ---------------------------------------------------------------------------
// Conferir o que veio do link
// ---------------------------------------------------------------------------

const FEED_KINDS: readonly string[] = ['B', 'F', 'S', 'W'];

function readFeed(raw: unknown): PackFeed | null {
  if (!isObject(raw) || !isDateTime(raw.at) || typeof raw.k !== 'string' || !FEED_KINDS.includes(raw.k)) return null;
  if (raw.m !== undefined && !isInt(raw.m, 1, 600)) return null;
  if (raw.ml !== undefined && !isInt(raw.ml, 1, 2000)) return null;
  if (raw.f !== undefined && !isText(raw.f, CG.food)) return null;
  return { at: raw.at, k: raw.k as FeedKind, ...(raw.m !== undefined ? { m: raw.m as number } : {}), ...(raw.ml !== undefined ? { ml: raw.ml as number } : {}), ...(raw.f !== undefined ? { f: raw.f as string } : {}) };
}

function readList<T>(raw: unknown, max: number, read: (item: unknown) => T | null): T[] | null | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw) || raw.length > max) return null;
  const out: T[] = [];
  for (const item of raw) {
    const value = read(item);
    if (value === null) return null;
    out.push(value);
  }
  return out;
}

/** Confere um pacote da mãe. Devolve null se qualquer campo estiver fora do formato. */
export function validateCaregiverPack(raw: unknown): CaregiverPack | null {
  if (!isObject(raw) || !isPackId(raw.id) || !isText(raw.baby, CG.name) || !isDateTime(raw.at)) return null;
  if (raw.note !== undefined && !isText(raw.note, CG.note)) return null;
  const feeds = readList(raw.feeds, CG.feeds, readFeed);
  const sleeps = readList<PackSleep>(raw.sleeps, CG.sleeps, (x) => (isObject(x) && isDateTime(x.s) && isDateTime(x.e) ? { s: x.s, e: x.e } : null));
  const doses = readList<PackDose>(raw.doses, CG.doses, (x) => {
    if (!isObject(x) || !isText(x.n, CG.doseName) || !isDateTime(x.at)) return null;
    if (x.d !== undefined && !isText(x.d, CG.dosage)) return null;
    if (x.g !== undefined && x.g !== 1) return null;
    return { n: x.n, at: x.at, ...(x.d !== undefined ? { d: x.d as string } : {}), ...(x.g === 1 ? { g: 1 as const } : {}) };
  });
  const allergies = readList<PackAllergy>(raw.allergies, CG.allergies, (x) => {
    if (!isObject(x) || !isText(x.n, CG.allergy)) return null;
    if (x.r !== undefined && !isText(x.r, CG.reaction)) return null;
    return { n: x.n, ...(x.r !== undefined ? { r: x.r as string } : {}) };
  });
  const contacts = readList<PackContact>(raw.contacts, CG.contacts, (x) => {
    if (!isObject(x) || !isText(x.l, CG.contactLabel) || !isText(x.n, CG.contactName)) return null;
    if (x.p !== undefined && !(isText(x.p, CG.phone) && /^[0-9 ()+\-.]+$/.test(x.p as string))) return null;
    return { l: x.l, n: x.n, ...(x.p !== undefined ? { p: x.p as string } : {}) };
  });
  if (feeds === null || sleeps === null || doses === null || allergies === null || contacts === null) return null;
  return {
    id: raw.id,
    baby: raw.baby,
    at: raw.at,
    ...(feeds ? { feeds } : {}),
    ...(sleeps ? { sleeps } : {}),
    ...(doses ? { doses } : {}),
    ...(allergies ? { allergies } : {}),
    ...(contacts ? { contacts } : {}),
    ...(raw.note !== undefined ? { note: raw.note as string } : {}),
  };
}

function readEntry(raw: unknown): ReturnEntry | null {
  if (!isObject(raw)) return null;
  switch (raw.t) {
    case 'FEED': {
      const feed = readFeed(raw);
      return feed ? { t: 'FEED', ...feed } : null;
    }
    case 'DIAPER':
      return isDateTime(raw.at) && typeof raw.pee === 'boolean' && typeof raw.poop === 'boolean' && (raw.pee || raw.poop) ? { t: 'DIAPER', at: raw.at, pee: raw.pee, poop: raw.poop } : null;
    case 'SLEEP':
      return isDateTime(raw.s) && isDateTime(raw.e) ? { t: 'SLEEP', s: raw.s, e: raw.e } : null;
    case 'DOSE':
      if (!isDateTime(raw.at) || !isText(raw.n, CG.doseName)) return null;
      if (raw.ds !== undefined && !isDateTime(raw.ds)) return null;
      return { t: 'DOSE', at: raw.at, n: raw.n, ...(raw.ds !== undefined ? { ds: raw.ds as string } : {}) };
    default:
      return null;
  }
}

/** Só as anotações válidas de uma lista que veio de fora (do armazenamento do aparelho, por exemplo). */
export const validEntries = (raw: unknown): ReturnEntry[] =>
  Array.isArray(raw) ? raw.slice(0, CG.entries).map(readEntry).filter((e): e is ReturnEntry => e !== null) : [];

/** Confere a devolução da cuidadora. Devolve null se qualquer campo estiver fora do formato. */
export function validateCaregiverReturn(raw: unknown): CaregiverReturn | null {
  if (!isObject(raw) || !isPackId(raw.id) || !isText(raw.baby, CG.name) || !isDateTime(raw.at)) return null;
  if (raw.who !== undefined && !isText(raw.who, CG.who)) return null;
  if (raw.note !== undefined && !isText(raw.note, CG.note)) return null;
  const entries = readList(raw.entries, CG.entries, readEntry);
  if (!entries) return null;
  return { id: raw.id, baby: raw.baby, at: raw.at, ...(raw.who !== undefined ? { who: raw.who as string } : {}), ...(raw.note !== undefined ? { note: raw.note as string } : {}), entries };
}

// ---------------------------------------------------------------------------
// Do lado da cuidadora: montar a devolução
// ---------------------------------------------------------------------------

export function buildCaregiverReturn(pack: Pick<CaregiverPack, 'id' | 'baby'>, entries: ReturnEntry[], who: string, note: string, now: LocalDateTime): CaregiverReturn {
  const name = cleanText(who, CG.who);
  const text = cleanText(note, CG.note);
  return { id: pack.id, baby: pack.baby, ...(name ? { who: name } : {}), at: now, ...(text ? { note: text } : {}), entries: entries.slice(0, CG.entries) };
}

/** Texto de uma anotação, para a lista da cuidadora e a conferência da mãe. */
export function describeEntry(e: ReturnEntry): string {
  switch (e.t) {
    case 'FEED': {
      const parts = [feedKindLabel[e.k]];
      if (e.f) parts.push(e.f);
      if (e.m) parts.push(`${e.m} min`);
      if (e.ml) parts.push(`${e.ml} ml`);
      return parts.join(' · ');
    }
    case 'DIAPER':
      return `Fralda: ${e.pee && e.poop ? 'xixi e cocô' : e.pee ? 'xixi' : 'cocô'}`;
    case 'SLEEP':
      return `Dormiu das ${e.s.slice(11, 16)} às ${e.e.slice(11, 16)}`;
    case 'DOSE':
      return `Remédio dado: ${e.n}`;
  }
}

/** Quando a anotação aconteceu (o começo, no caso do sono). */
export const entryTime = (e: ReturnEntry): LocalDateTime => (e.t === 'SLEEP' ? e.s : e.at);

// ---------------------------------------------------------------------------
// Do lado da mãe: transformar a devolução em registros
// ---------------------------------------------------------------------------

export interface ImportItem {
  entry: ReturnEntry;
  /** Por que não dá para importar (a anotação aparece na lista, sem caixa de marcar). */
  problem: string | null;
}

/** Confere cada anotação contra o relógio da mãe: não aceita data no futuro e confere o sono. */
export function checkEntries(entries: ReturnEntry[], now: LocalDateTime): ImportItem[] {
  const limit = new Date(`${now}:00Z`).getTime() + 24 * 60 * 60_000;
  const future = (dt: LocalDateTime) => new Date(`${dt}:00Z`).getTime() > limit;
  return entries.map((entry) => {
    if (future(entryTime(entry))) return { entry, problem: 'A data está no futuro.' };
    if (entry.t === 'SLEEP') {
      const errors = sleepErrors(entry.s, entry.e);
      if (errors.length > 0) return { entry, problem: errors[0] };
    }
    return { entry, problem: null };
  });
}

export interface ImportPlan {
  feedings: Feeding[];
  diapers: Diaper[];
  sleeps: Sleep[];
  /** Doses que já existiam agendadas e passam a "Realizada". */
  doseUpdates: MedicationDose[];
  /** Doses dadas que não tinham agendamento correspondente. */
  newDoses: MedicationDose[];
}

const norm = (text: string): string => text.trim().toLowerCase();

/** Transforma as anotações escolhidas em registros do bebê. Cada registro leva "Anotado por ..." nas observações. */
export function planImport(entries: ReturnEntry[], babyId: number, existingDoses: MedicationDose[], who: string | undefined): ImportPlan {
  const plan: ImportPlan = { feedings: [], diapers: [], sleeps: [], doseUpdates: [], newDoses: [] };
  const notes = `Anotado por ${who ?? 'quem cuidou'} (modo babá)`;
  const taken = new Set<number>();
  for (const e of entries) {
    switch (e.t) {
      case 'FEED':
        plan.feedings.push({
          babyId,
          dateTime: e.at,
          type: e.k === 'B' ? 'BREAST_MILK' : e.k === 'F' ? 'FORMULA' : e.k === 'W' ? 'WATER' : 'SOLID_MEAL',
          ...(e.m ? { durationMinutes: e.m } : {}),
          ...(e.ml ? { amountMl: e.ml } : {}),
          ...(e.f ? { food: e.f } : {}),
          firstTime: false,
          notes,
        });
        break;
      case 'DIAPER':
        plan.diapers.push({ babyId, dateTime: e.at, pee: e.pee, poop: e.poop, notes });
        break;
      case 'SLEEP':
        plan.sleeps.push({ babyId, start: e.s, end: e.e, notes });
        break;
      case 'DOSE': {
        const match = e.ds
          ? existingDoses.find((d) => d.id !== undefined && !taken.has(d.id) && d.status === 'SCHEDULED' && norm(d.name) === norm(e.n) && d.scheduledAt === e.ds)
          : undefined;
        if (match && match.id !== undefined) {
          taken.add(match.id);
          plan.doseUpdates.push({ ...match, status: 'GIVEN', givenAt: e.at, notes: [match.notes, notes].filter(Boolean).join(' · ') });
        } else {
          plan.newDoses.push({ babyId, name: e.n, scheduledAt: e.at, status: 'GIVEN', givenAt: e.at, notes });
        }
        break;
      }
    }
  }
  return plan;
}
