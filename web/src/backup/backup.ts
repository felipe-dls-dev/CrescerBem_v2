// Cópia de segurança: exporta tudo para um arquivo e restaura a partir dele.
// O arquivo é gerado e lido só no aparelho; nada passa por servidor. Como o app não tem nuvem,
// este arquivo é a única forma de guardar os dados fora do navegador ou levá-los a outro aparelho.

import type { CrescerBemDB } from '../data/db';
import { Prefs } from '../data/prefs';
import { parseDate } from '../domain/dates';
import { isToothCode } from '../domain/teeth';
import {
  ACCEPTANCES,
  APPOINTMENT_STATUSES,
  BREAST_SIDES,
  FEEDING_TYPES,
  FOOD_TEXTURES,
  INTENSITIES,
  ACTIVITY_KINDS,
  ALL_MEASUREMENT_TYPES,
  ALLERGY_KINDS,
  CHECKLIST_LISTS,
  CONTACT_KINDS,
  STOOL_COLORS,
  STOOL_CONSISTENCIES,
  TRACKER_KINDS,
  MEDICATION_STATUSES,
  RECORD_TYPES,
  DATING_METHODS,
  PREGNANCY_STATUSES,
  GLUCOSE_MOMENTS,
  EXAM_PERIODS,
  MILK_SIDES,
  MILK_STORAGES,
  SEXES,
  SYMPTOMS,
  VACCINE_STATUSES,
  MOTHER_OWNER,
  type Photo,
} from '../domain/types';
import { decryptText, encryptText, fromBase64, toBase64, type EncryptedPayload } from './crypto';

export const BACKUP_FORMAT = 'crescer-bem-backup';
/**
 * Versão 2 inclui mãe e gestação; a 3, marcos, checklist e contadores; a 4, o `uid` e o `updatedAt` de cada
 * registro; a 5, o sono; a 6, as fraldas; a 7, a temperatura; a 8, as atividades; a 9, a rotina diária; a 10, as alergias; a 11, os contatos; a 12, a observação do cartão de emergência (campo opcional do bebê e da mãe); a 13, as perguntas para a consulta. Cópias antigas continuam podendo ser restauradas (os registros ganham um uid ao entrar).
 * A lixeira não entra na cópia: o que foi apagado não deve voltar por um arquivo.
 */
export const BACKUP_VERSION = 25;

export interface BackupOptions {
  /** Não leva os vídeos: a cópia fica bem menor (os vídeos continuam no aparelho). */
  withoutVideos?: boolean;
}
export const MIN_PASSWORD_LENGTH = 6;

export class InvalidBackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidBackupError';
  }
}

/** Foto dentro do arquivo: o Blob vira texto base64. */
interface PhotoRow extends Omit<Photo, 'blob'> {
  mime: string;
  base64: string;
}

type Row = Record<string, unknown>;

export interface BackupData {
  babies: Row[];
  growth: Row[];
  vaccines: Row[];
  appointments: Row[];
  healthEvents: Row[];
  feedings: Row[];
  medications: Row[];
  moments: Row[];
  photos: Row[];
  /** Só nas cópias a partir da versão 2. */
  mother: Row[];
  pregnancies: Row[];
  /** Só nas cópias a partir da versão 3. */
  milestones: Row[];
  checklist: Row[];
  trackers: Row[];
  /** Só nas cópias a partir da versão 5. */
  sleeps: Row[];
  /** Só nas cópias a partir da versão 6. */
  diapers: Row[];
  /** Só nas cópias a partir da versão 7. */
  temperatures: Row[];
  /** Só nas cópias a partir da versão 8. */
  activities: Row[];
  /** Só nas cópias a partir da versão 9. */
  routineItems: Row[];
  routineChecks: Row[];
  /** Só nas cópias a partir da versão 10. */
  allergies: Row[];
  /** Só nas cópias a partir da versão 11. */
  contacts: Row[];
  /** Só nas cópias a partir da versão 13. */
  questions: Row[];
  /** Só nas cópias a partir da versão 14. */
  babyNames: Row[];
  /** Só nas cópias a partir da versão 16. */
  glucose: Row[];
  /** Só nas cópias a partir da versão 17. */
  birthPlans: Row[];
  /** Só nas cópias a partir da versão 18. */
  exams: Row[];
  /** Só nas cópias a partir da versão 19. */
  moods: Row[];
  /** Só nas cópias a partir da versão 20. */
  milkExpressions: Row[];
  /** Só nas cópias a partir da versão 23. */
  letters: Row[];
  visits: Row[];
  /** Só nas cópias a partir da versão 24. */
  teeth: Row[];
}

interface PlainEnvelope {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  encrypted: false;
  data: BackupData;
}

interface EncryptedEnvelope extends EncryptedPayload {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  encrypted: true;
}

export type BackupEnvelope = PlainEnvelope | EncryptedEnvelope;

export interface ImportSummary {
  babies: number;
  records: number;
  photos: number;
}

// ---------------------------------------------------------------------------
// Exportar
// ---------------------------------------------------------------------------

async function snapshot(db: CrescerBemDB, options: BackupOptions): Promise<BackupData> {
  const photos = await db.photos.toArray();
  const photoRows: PhotoRow[] = [];
  for (const { blob, ...rest } of photos) {
    if (options.withoutVideos && blob.type.toLowerCase().startsWith('video/')) continue; // cópia menor: sem os vídeos
    photoRows.push({ ...rest, mime: blob.type || 'image/jpeg', base64: toBase64(new Uint8Array(await blob.arrayBuffer())) });
  }
  const rows = (items: object[]) => items as Row[];
  return {
    babies: rows(await db.babies.toArray()),
    growth: rows(await db.growth.toArray()),
    vaccines: rows(await db.vaccines.toArray()),
    appointments: rows(await db.appointments.toArray()),
    healthEvents: rows(await db.healthEvents.toArray()),
    feedings: rows(await db.feedings.toArray()),
    medications: rows(await db.medications.toArray()),
    moments: rows(await db.moments.toArray()),
    photos: rows(photoRows),
    mother: rows(await db.mother.toArray()),
    pregnancies: rows(await db.pregnancies.toArray()),
    milestones: rows(await db.milestones.toArray()),
    checklist: rows(await db.checklist.toArray()),
    trackers: rows(await db.trackers.toArray()),
    sleeps: rows(await db.sleeps.toArray()),
    diapers: rows(await db.diapers.toArray()),
    temperatures: rows(await db.temperatures.toArray()),
    activities: rows(await db.activities.toArray()),
    routineItems: rows(await db.routineItems.toArray()),
    routineChecks: rows(await db.routineChecks.toArray()),
    allergies: rows(await db.allergies.toArray()),
    contacts: rows(await db.contacts.toArray()),
    questions: rows(await db.questions.toArray()),
    babyNames: rows(await db.babyNames.toArray()),
    glucose: rows(await db.glucose.toArray()),
    birthPlans: rows(await db.birthPlans.toArray()),
    exams: rows(await db.exams.toArray()),
    moods: rows(await db.moods.toArray()),
    milkExpressions: rows(await db.milkExpressions.toArray()),
    letters: rows(await db.letters.toArray()),
    visits: rows(await db.visits.toArray()),
    teeth: rows(await db.teeth.toArray()),
  };
}

/**
 * Gera o texto do arquivo de cópia de segurança. Com [password] o conteúdo vai criptografado
 * (recomendado: são dados de saúde); sem senha, vai em texto legível.
 */
export async function createBackup(
  db: CrescerBemDB,
  password: string | null,
  exportedAt: string = new Date().toISOString(),
  iterations?: number,
  options: BackupOptions = {},
): Promise<string> {
  const data = await snapshot(db, options);
  if (password === null) {
    const envelope: PlainEnvelope = { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt, encrypted: false, data };
    return JSON.stringify(envelope);
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
  }
  const payload = await encryptText(JSON.stringify(data), password, iterations);
  const envelope: EncryptedEnvelope = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt,
    encrypted: true,
    ...payload,
  };
  return JSON.stringify(envelope);
}

/** Nome sugerido para o arquivo, ex.: "crescer-bem-copia-2026-11-19.json". */
export const backupFileName = (day: string): string => `crescer-bem-copia-${day}.json`;

// ---------------------------------------------------------------------------
// Ler e validar
// ---------------------------------------------------------------------------

export function parseEnvelope(text: string): BackupEnvelope {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new InvalidBackupError('Este arquivo não parece ser uma cópia de segurança do Crescer Bem.');
  }
  const env = parsed as Partial<BackupEnvelope> | null;
  if (!env || typeof env !== 'object' || env.format !== BACKUP_FORMAT) {
    throw new InvalidBackupError('Este arquivo não parece ser uma cópia de segurança do Crescer Bem.');
  }
  if (typeof env.version !== 'number' || env.version > BACKUP_VERSION) {
    throw new InvalidBackupError('Esta cópia foi feita por uma versão mais nova do Crescer Bem. Atualize o app e tente de novo.');
  }
  return env as BackupEnvelope;
}

/** Diz se o arquivo precisa de senha (sem tentar abrir). */
export function isEncrypted(text: string): boolean {
  return parseEnvelope(text).encrypted === true;
}

// Validadores simples: cada um responde "este valor serve?".
type Check = (value: unknown) => boolean;
const isString: Check = (v) => typeof v === 'string';
const isNum: Check = (v) => typeof v === 'number' && Number.isFinite(v);
const isInt: Check = (v) => typeof v === 'number' && Number.isInteger(v);
const isId: Check = (v) => typeof v === 'number' && Number.isInteger(v) && v > 0;
const isBool: Check = (v) => typeof v === 'boolean';
/** O relato de parto: só as quatro respostas conhecidas, cada uma um texto. */
const isBirthStory: Check = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.entries(v as Record<string, unknown>).every(([k, x]) => ['started', 'who', 'meeting', 'remember'].includes(k) && typeof x === 'string');
/** Dono de um registro: id de um bebê ou o perfil da mãe (-1). */
const isMonthOfLife: Check = (v) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 12;
const isToothCodeValue: Check = (v) => isToothCode(v);
const isOwnerId: Check = (v) => isId(v) || v === MOTHER_OWNER;
const oneOf =
  (options: readonly string[]): Check =>
  (v) =>
    typeof v === 'string' && options.includes(v);
const isDate: Check = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const { year, month, day } = parseDate(v);
  if (month < 1 || month > 12 || day < 1) return false;
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
};
const isTime: Check = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const isDateTime: Check = (v) => typeof v === 'string' && isDate(v.slice(0, 10)) && v[10] === 'T' && isTime(v.slice(11));
const optional =
  (check: Check): Check =>
  (v) =>
    v === undefined || v === null || check(v);
const listOf =
  (check: Check): Check =>
  (v) =>
    Array.isArray(v) && v.every(check);

type Spec = Record<string, Check>;

const SPECS: Record<keyof BackupData, Spec> = {
  babies: {
    id: isId,
    name: isString,
    birthDate: isDate,
    birthTime: optional(isTime),
    sex: optional(oneOf(SEXES)),
    bloodType: optional(isString),
    notes: optional(isString),
    colorIndex: isInt,
    gestationalWeeksAtBirth: optional(isInt),
    emergencyNote: optional(isString),
  },
  growth: {
    id: isId,
    babyId: isOwnerId,
    date: isDate,
    type: oneOf(ALL_MEASUREMENT_TYPES),
    value: isNum,
    value2: optional(isNum),
    place: optional(isString),
    notes: optional(isString),
  },
  vaccines: {
    id: isId,
    babyId: isOwnerId,
    name: isString,
    dose: optional(isString),
    recommendedAgeMonths: optional(isInt),
    scheduledDate: optional(isDate),
    appliedDate: optional(isDate),
    status: oneOf(VACCINE_STATUSES),
    lot: optional(isString),
    place: optional(isString),
    reaction: optional(isString),
    notes: optional(isString),
  },
  appointments: {
    id: isId,
    babyId: isOwnerId,
    title: isString,
    dateTime: isDateTime,
    status: oneOf(APPOINTMENT_STATUSES),
    professional: optional(isString),
    place: optional(isString),
    reason: optional(isString),
    guidance: optional(isString),
    notes: optional(isString),
  },
  healthEvents: {
    id: isId,
    babyId: isOwnerId,
    dateTime: isDateTime,
    symptoms: listOf(oneOf(SYMPTOMS)),
    otherSymptom: optional(isString),
    intensity: oneOf(INTENSITIES),
    temperatureCelsius: optional(isNum),
    duration: optional(isString),
    actionsTaken: optional(isString),
    soughtCare: isBool,
    notes: optional(isString),
  },
  feedings: {
    id: isId,
    babyId: isOwnerId,
    dateTime: isDateTime,
    type: oneOf(FEEDING_TYPES),
    breastSide: optional(oneOf(BREAST_SIDES)),
    durationMinutes: optional(isNum),
    leftMinutes: optional(isNum),
    rightMinutes: optional(isNum),
    amountMl: optional(isNum),
    food: optional(isString),
    texture: optional(oneOf(FOOD_TEXTURES)),
    acceptance: optional(oneOf(ACCEPTANCES)),
    firstTime: isBool,
    reaction: optional(isString),
    notes: optional(isString),
  },
  medications: {
    id: isId,
    babyId: isOwnerId,
    name: isString,
    dosage: optional(isString),
    scheduledAt: isDateTime,
    status: oneOf(MEDICATION_STATUSES),
    givenAt: optional(isDateTime),
    notes: optional(isString),
    seriesId: optional(isInt),
  },
  moments: {
    id: isId,
    babyId: isOwnerId,
    dateTime: isDateTime,
    title: isString,
    description: optional(isString),
    kind: optional(oneOf(['BIRTH_STORY', 'MONTHLY'] as const)),
    month: optional(isMonthOfLife),
    story: optional(isBirthStory),
  },
  photos: {
    id: isId,
    babyId: isOwnerId,
    ownerType: oneOf(RECORD_TYPES),
    ownerId: isId,
    addedAt: isDateTime,
    caption: optional(isString),
    // Foto, áudio ou vídeo; o tipo pode trazer o codec, como "audio/webm;codecs=opus".
    mime: (v) => typeof v === 'string' && /^(image|audio|video)\/[a-z0-9.+-]+(;[ a-z0-9.=,_-]{1,60})?$/i.test(v),
    base64: (v) => typeof v === 'string' && /^[A-Za-z0-9+/]*={0,2}$/.test(v),
  },
  mother: {
    id: isId,
    name: optional(isString),
    bloodType: optional(isString),
    notes: optional(isString),
    emergencyNote: optional(isString),
    returnToWorkDate: optional(isDate),
    milkGoalMl: optional(isInt),
    heightCm: optional(isNum),
    tracksGlucose: optional(isBool),
    glucoseTargets: optional(listOf((v) => !!v && typeof v === 'object' && oneOf(GLUCOSE_MOMENTS)((v as { moment?: unknown }).moment) && isInt((v as { maxMgdl?: unknown }).maxMgdl))),
  },
  pregnancies: {
    id: isId,
    status: oneOf(PREGNANCY_STATUSES),
    babyName: optional(isString),
    babiesCount: isInt,
    method: oneOf(DATING_METHODS),
    lmp: optional(isDate),
    ultrasoundDate: optional(isDate),
    ultrasoundWeeks: optional(isInt),
    ultrasoundDays: optional(isInt),
    dueDate: isDate,
    notes: optional(isString),
    preWeightKg: optional(isNum),
    babyIds: optional(listOf(isId)),
    endedAt: optional(isDate),
  },
  milestones: {
    id: isId,
    babyId: isId,
    key: isString,
    achievedDate: isDate,
  },
  checklist: {
    id: isId,
    list: oneOf(CHECKLIST_LISTS),
    key: optional(isString),
    text: optional(isString),
    done: isBool,
    hidden: optional(isBool),
  },
  sleeps: {
    id: isId,
    babyId: isOwnerId,
    start: isDateTime,
    end: isDateTime,
    notes: optional(isString),
  },
  diapers: {
    id: isId,
    babyId: isOwnerId,
    dateTime: isDateTime,
    pee: isBool,
    poop: isBool,
    stoolColor: optional(oneOf(STOOL_COLORS)),
    stoolConsistency: optional(oneOf(STOOL_CONSISTENCIES)),
    notes: optional(isString),
  },
  temperatures: {
    id: isId,
    babyId: isOwnerId,
    dateTime: isDateTime,
    celsius: isNum,
    notes: optional(isString),
  },
  activities: {
    id: isId,
    babyId: isOwnerId,
    kind: oneOf(ACTIVITY_KINDS),
    start: isDateTime,
    end: isDateTime,
    notes: optional(isString),
  },
  routineItems: {
    id: isId,
    babyId: isOwnerId,
    text: isString,
    order: isInt,
    active: isBool,
  },
  routineChecks: {
    id: isId,
    babyId: isOwnerId,
    itemId: isId,
    date: isDate,
  },
  allergies: {
    id: isId,
    babyId: isOwnerId,
    kind: oneOf(ALLERGY_KINDS),
    name: isString,
    reaction: optional(isString),
  },
  contacts: {
    id: isId,
    kind: oneOf(CONTACT_KINDS),
    name: isString,
    phone: optional(isString),
    address: optional(isString),
    notes: optional(isString),
    chosen: optional(isBool),
  },
  questions: {
    id: isId,
    babyId: isOwnerId,
    text: isString,
    createdAt: isDateTime,
    answer: optional(isString),
    answeredAt: optional(isDateTime),
    appointmentId: optional(isId),
  },
  letters: {
    id: isId,
    babyId: isOwnerId,
    writtenAt: isDate,
    openOn: isDate,
    title: isString,
    text: isString,
    openedAt: optional(isDate),
  },
  visits: {
    id: isId,
    babyId: isOwnerId,
    date: isDate,
    who: isString,
    gift: optional(isString),
    thanked: isBool,
    notes: optional(isString),
  },
  teeth: {
    id: isId,
    babyId: isOwnerId,
    code: isToothCodeValue,
    date: isDate,
  },
  milkExpressions: {
    id: isId,
    babyId: isOwnerId,
    dateTime: isDateTime,
    side: oneOf(MILK_SIDES),
    ml: isInt,
    storage: oneOf(MILK_STORAGES),
    usedAt: optional(isDateTime),
    discardedAt: optional(isDateTime),
    notes: optional(isString),
  },
  moods: {
    id: isId,
    babyId: isOwnerId,
    date: isDate,
    mood: isInt,
    energy: optional(isInt),
    needsHelp: isBool,
    notes: optional(isString),
  },
  exams: {
    id: isId,
    babyId: isOwnerId,
    key: optional(isString),
    name: isString,
    period: oneOf(EXAM_PERIODS),
    requestedDate: optional(isDate),
    doneDate: optional(isDate),
    result: optional(isString),
    notes: optional(isString),
  },
  birthPlans: {
    id: isId,
    babyId: isOwnerId,
    companion: optional(isString),
    support: optional(isString),
    preferredName: optional(isString),
    wishes: listOf(isString),
    other: optional(isString),
  },
  glucose: {
    id: isId,
    babyId: isOwnerId,
    dateTime: isDateTime,
    mgdl: isInt,
    moment: oneOf(GLUCOSE_MOMENTS),
    notes: optional(isString),
  },
  babyNames: {
    id: isId,
    babyId: isOwnerId,
    name: isString,
    meaning: optional(isString),
    origin: optional(isString),
    note: optional(isString),
    favorite: isBool,
    partnerScore: optional(isNum),
    partnerNote: optional(isString),
  },
  trackers: {
    id: isId,
    kind: oneOf(TRACKER_KINDS),
    startedAt: isNum,
    endedAt: optional(isNum),
    items: listOf((v) => !!v && typeof v === 'object' && isNum((v as { start?: unknown }).start) && optional(isNum)((v as { end?: unknown }).end)),
  },
};

// Toda linha pode trazer as marcas de gravação (cópias até a versão 3 não têm).
for (const spec of Object.values(SPECS)) {
  spec.uid = optional(isString);
  spec.updatedAt = optional(isNum);
}

/** Tabelas que cópias antigas podem não ter. */
const NEW_TABLES: (keyof BackupData)[] = ['mother', 'pregnancies', 'milestones', 'checklist', 'trackers', 'sleeps', 'diapers', 'temperatures', 'activities', 'routineItems', 'routineChecks', 'allergies', 'contacts', 'questions', 'babyNames', 'glucose', 'birthPlans', 'exams', 'moods', 'milkExpressions', 'letters', 'visits', 'teeth'];
/** Tabelas que não apontam para um bebê (são da mãe). */
const OWNERLESS_TABLES: (keyof BackupData)[] = ['mother', 'pregnancies', 'checklist', 'trackers', 'contacts'];

/** Confere a estrutura e devolve só os campos conhecidos de cada registro. */
export function validateBackupData(raw: unknown): BackupData {
  if (!raw || typeof raw !== 'object') throw new InvalidBackupError('A cópia de segurança está vazia ou danificada.');
  const out = {} as BackupData;
  for (const table of Object.keys(SPECS) as (keyof BackupData)[]) {
    const found = (raw as Record<string, unknown>)[table];
    const rows = found === undefined && NEW_TABLES.includes(table) ? [] : found;
    if (!Array.isArray(rows)) throw new InvalidBackupError(`A cópia de segurança está incompleta (falta "${table}").`);
    const spec = SPECS[table];
    out[table] = rows.map((row, index) => {
      if (!row || typeof row !== 'object') throw new InvalidBackupError(`Registro ${index + 1} de "${table}" está danificado.`);
      const clean: Record<string, unknown> = {};
      for (const [field, check] of Object.entries(spec)) {
        const value = (row as Record<string, unknown>)[field];
        if (!check(value)) {
          throw new InvalidBackupError(`Registro ${index + 1} de "${table}" tem o campo "${field}" inválido.`);
        }
        if (value !== undefined) clean[field] = value;
      }
      return clean;
    });
  }
  // Integridade: todo registro aponta para um bebê que existe, e ids não se repetem.
  const babyIds = new Set(out.babies.map((b) => b.id as number));
  if (out.mother.length > 0) babyIds.add(MOTHER_OWNER); // registros da mãe só valem com o perfil dela
  for (const table of Object.keys(SPECS) as (keyof BackupData)[]) {
    const ids = new Set<number>();
    for (const row of out[table]) {
      const id = row.id as number;
      if (ids.has(id)) throw new InvalidBackupError(`A cópia de segurança tem registros repetidos em "${table}".`);
      ids.add(id);
      if (table !== 'babies' && !OWNERLESS_TABLES.includes(table) && !babyIds.has(row.babyId as number)) {
        throw new InvalidBackupError(`A cópia de segurança tem um registro de "${table}" sem bebê correspondente.`);
      }
    }
  }
  // Cada marcação da rotina aponta para um item que existe.
  const itemIds = new Set(out.routineItems.map((r) => r.id as number));
  for (const check of out.routineChecks) {
    if (!itemIds.has(check.itemId as number)) throw new InvalidBackupError('A cópia de segurança tem uma marcação da rotina sem item correspondente.');
  }
  return out;
}

/** Abre o arquivo (decifrando, se preciso) e devolve os dados já validados. Não altera nada no banco. */
export async function readBackup(text: string, password: string | null): Promise<BackupData> {
  const env = parseEnvelope(text);
  let data: unknown;
  if (env.encrypted) {
    if (password === null || password === '') throw new InvalidBackupError('Esta cópia está protegida por senha.');
    const plain = await decryptText(env, password);
    try {
      data = JSON.parse(plain);
    } catch {
      throw new InvalidBackupError('A cópia de segurança está danificada.');
    }
  } else {
    data = env.data;
  }
  return validateBackupData(data);
}

// ---------------------------------------------------------------------------
// Restaurar
// ---------------------------------------------------------------------------

/**
 * Substitui TODOS os dados do aparelho pelos da cópia. Tudo acontece numa única transação:
 * se algo falhar no meio, os dados atuais continuam intactos.
 */
export async function restoreBackup(
  db: CrescerBemDB,
  text: string,
  password: string | null,
): Promise<ImportSummary> {
  const data = await readBackup(text, password);
  const photos: Photo[] = (data.photos as unknown as PhotoRow[]).map(({ mime, base64, ...rest }) => ({
    ...rest,
    blob: new Blob([fromBase64(base64) as BlobPart], { type: mime }),
  }));

  await db.transaction('rw', db.allTables, async () => {
    for (const table of db.allTables) await table.clear();
    await db.babies.bulkAdd(data.babies as never[]);
    await db.growth.bulkAdd(data.growth as never[]);
    await db.vaccines.bulkAdd(data.vaccines as never[]);
    await db.appointments.bulkAdd(data.appointments as never[]);
    await db.healthEvents.bulkAdd(data.healthEvents as never[]);
    await db.feedings.bulkAdd(data.feedings as never[]);
    await db.medications.bulkAdd(data.medications as never[]);
    await db.moments.bulkAdd(data.moments as never[]);
    await db.photos.bulkAdd(photos);
    await db.mother.bulkAdd(data.mother as never[]);
    await db.pregnancies.bulkAdd(data.pregnancies as never[]);
    await db.milestones.bulkAdd(data.milestones as never[]);
    await db.checklist.bulkAdd(data.checklist as never[]);
    await db.trackers.bulkAdd(data.trackers as never[]);
    await db.sleeps.bulkAdd(data.sleeps as never[]);
    await db.diapers.bulkAdd(data.diapers as never[]);
    await db.temperatures.bulkAdd(data.temperatures as never[]);
    await db.activities.bulkAdd(data.activities as never[]);
    await db.routineItems.bulkAdd(data.routineItems as never[]);
    await db.routineChecks.bulkAdd(data.routineChecks as never[]);
    await db.allergies.bulkAdd(data.allergies as never[]);
    await db.contacts.bulkAdd(data.contacts as never[]);
    await db.questions.bulkAdd(data.questions as never[]);
    await db.babyNames.bulkAdd(data.babyNames as never[]);
    await db.glucose.bulkAdd(data.glucose as never[]);
    await db.birthPlans.bulkAdd(data.birthPlans as never[]);
    await db.exams.bulkAdd(data.exams as never[]);
    await db.moods.bulkAdd(data.moods as never[]);
    await db.milkExpressions.bulkAdd(data.milkExpressions as never[]);
    await db.letters.bulkAdd(data.letters as never[]);
    await db.visits.bulkAdd(data.visits as never[]);
    await db.teeth.bulkAdd(data.teeth as never[]);
  });

  // O bebê ativo salvo pode não existir na cópia.
  const active = Prefs.getActiveBabyId();
  if (active !== null && !data.babies.some((b) => b.id === active)) Prefs.setActiveBabyId(null);

  const records =
    data.growth.length +
    data.vaccines.length +
    data.appointments.length +
    data.healthEvents.length +
    data.feedings.length +
    data.medications.length +
    data.sleeps.length +
    data.diapers.length +
    data.temperatures.length +
    data.activities.length +
    data.moments.length;
  return { babies: data.babies.length, records, photos: data.photos.length };
}
