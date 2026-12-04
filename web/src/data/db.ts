// Banco de dados local (IndexedDB via Dexie). Nada sai do navegador.
// Espelha as tabelas de data/db/AppDatabase.kt do app Android.

import Dexie, { type Table } from 'dexie';
import type {
  Activity,
  Allergy,
  Appointment,
  Baby,
  ChecklistItem,
  Contact,
  Diaper,
  Feeding,
  GrowthMeasurement,
  HealthEvent,
  MedicationDose,
  MilestoneRecord,
  Moment,
  Mother,
  Photo,
  Pregnancy,
  Question,
  BabyName,
  BirthPlan,
  Exam,
  Letter,
  MilkExpression,
  Visit,
  Tooth,
  MoodEntry,
  GlucoseReading,
  RoutineCheck,
  RoutineItem,
  Sleep,
  Stamped,
  Temperature,
  TimerSession,
  TrackerSession,
  TrashItem,
  Vaccine,
} from '../domain/types';

export const DB_NAME = 'crescer-bem';

/** Identificador novo para um registro. `crypto.randomUUID` só existe em páginas seguras (https); o resto é o plano B. */
export function newUid(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export class CrescerBemDB extends Dexie {
  babies!: Table<Baby, number>;
  growth!: Table<GrowthMeasurement, number>;
  vaccines!: Table<Vaccine, number>;
  appointments!: Table<Appointment, number>;
  healthEvents!: Table<HealthEvent, number>;
  feedings!: Table<Feeding, number>;
  medications!: Table<MedicationDose, number>;
  moments!: Table<Moment, number>;
  photos!: Table<Photo, number>;
  mother!: Table<Mother, number>;
  pregnancies!: Table<Pregnancy, number>;
  milestones!: Table<MilestoneRecord, number>;
  checklist!: Table<ChecklistItem, number>;
  trackers!: Table<TrackerSession, number>;
  trash!: Table<TrashItem, number>;
  timers!: Table<TimerSession, number>;
  sleeps!: Table<Sleep, number>;
  diapers!: Table<Diaper, number>;
  temperatures!: Table<Temperature, number>;
  activities!: Table<Activity, number>;
  routineItems!: Table<RoutineItem, number>;
  routineChecks!: Table<RoutineCheck, number>;
  allergies!: Table<Allergy, number>;
  contacts!: Table<Contact, number>;
  questions!: Table<Question, number>;
  babyNames!: Table<BabyName, number>;
  glucose!: Table<GlucoseReading, number>;
  birthPlans!: Table<BirthPlan, number>;
  exams!: Table<Exam, number>;
  moods!: Table<MoodEntry, number>;
  milkExpressions!: Table<MilkExpression, number>;
  letters!: Table<Letter, number>;
  visits!: Table<Visit, number>;
  teeth!: Table<Tooth, number>;

  constructor(name: string = DB_NAME) {
    super(name);
    this.version(1).stores({
      babies: '++id, birthDate',
      growth: '++id, babyId, [babyId+date]',
      vaccines: '++id, babyId',
      appointments: '++id, babyId, [babyId+dateTime]',
      healthEvents: '++id, babyId, [babyId+dateTime]',
      feedings: '++id, babyId, [babyId+dateTime]',
      medications: '++id, babyId, [babyId+scheduledAt], seriesId',
      moments: '++id, babyId, [babyId+dateTime]',
      photos: '++id, babyId, [ownerType+ownerId]',
    });
    // Versão 2: perfil da mãe e gestação. As tabelas existentes não mudam.
    this.version(2).stores({ mother: '++id', pregnancies: '++id, status' });
    // Versão 3: marcos do desenvolvimento (do bebê), checklist da maternidade e contadores (da mãe).
    this.version(3).stores({ milestones: '++id, babyId, key', checklist: '++id, list', trackers: '++id, kind, startedAt' });
    // Versão 4: lixeira, e `uid` + `updatedAt` em todos os registros (preenchidos nos que já existem).
    // As marcas não precisam de índice: quem sincronizar varre as tabelas.
    this.version(4)
      .stores({ trash: '++id, deletedAt, babyId' })
      .upgrade(async (tx) => {
        const at = Date.now();
        // Só as tabelas que existiam na versão 4: quem vem de uma versão mais antiga passa por aqui antes de as
        // tabelas novas existirem. As tabelas novas só têm linhas criadas depois, que já nascem com as marcas.
        for (const name of STAMPED_TABLES_V4) {
          await tx
            .table(name)
            .toCollection()
            .modify((row: Stamped) => {
              row.uid ??= newUid();
              row.updatedAt ??= at;
            });
        }
      });

    // Versão 5: cronômetros em andamento (mamada, sono...). Só guardam o que está contando; ao terminar viram registros.
    this.version(5).stores({ timers: '++id, babyId, kind' });

    // Versão 6: sono do bebê (e da mãe).
    this.version(6).stores({ sleeps: '++id, babyId, [babyId+start]' });

    // Versão 7: fraldas.
    this.version(7).stores({ diapers: '++id, babyId, [babyId+dateTime]' });

    // Versão 8: temperatura.
    this.version(8).stores({ temperatures: '++id, babyId, [babyId+dateTime]' });

    // Versão 9: atividades cronometradas (barriga para baixo, assoalho pélvico).
    this.version(9).stores({ activities: '++id, babyId, kind, [babyId+start]' });

    // Versão 10: rotina diária (hábitos e marcações por dia).
    this.version(10).stores({ routineItems: '++id, babyId', routineChecks: '++id, babyId, itemId, [itemId+date]' });

    // Versão 11: alergias.
    this.version(11).stores({ allergies: '++id, babyId' });

    // Versão 12: contatos de saúde (da família, não de um perfil).
    this.version(12).stores({ contacts: '++id, kind' });

    // Versão 13: perguntas para a consulta.
    this.version(13).stores({ questions: '++id, babyId, createdAt' });

    // Versão 14: lista de nomes do bebê (da gestação, no perfil da mãe).
    this.version(14).stores({ babyNames: '++id, babyId' });

    // Versão 15: glicemia em casa (da gestante, no perfil da mãe).
    this.version(15).stores({ glucose: '++id, babyId, [babyId+dateTime]' });

    // Versão 16: plano de parto (um por perfil da mãe).
    this.version(16).stores({ birthPlans: '++id, babyId' });

    // Versão 17: exames do pré-natal (do perfil da mãe).
    this.version(17).stores({ exams: '++id, babyId' });

    // Versão 18: humor e bem-estar da mãe (um registro por dia).
    this.version(18).stores({ moods: '++id, babyId, [babyId+date]' });

    // Versão 19: ordenha e estoque de leite materno (da mãe).
    this.version(19).stores({ milkExpressions: '++id, babyId, dateTime' });

    // Versão 20: cartas para o bebê abrir mais tarde e visitas e presentes.
    this.version(20).stores({ letters: '++id, babyId, openOn', visits: '++id, babyId, date' });
    this.version(21).stores({ teeth: '++id, babyId, code' });

    // As marcas são postas aqui, no banco, e não em cada tela: ninguém precisa lembrar de gravá-las.
    for (const name of STAMPED_TABLES) {
      this.table(name).hook('creating', (_key, row: Stamped) => {
        // Restaurar uma cópia de segurança ou a lixeira traz as marcas de antes; só falta nos registros novos.
        if (!row.uid) row.uid = newUid();
        if (row.updatedAt === undefined) row.updatedAt = Date.now();
      });
      this.table(name).hook('updating', (changes: Partial<Stamped>, _key, row: Stamped) => ({
        // Quem grava a linha inteira pode não trazer o uid; ele nunca muda nem se perde.
        uid: changes.uid ?? row.uid ?? newUid(),
        updatedAt: Date.now(),
      }));
    }
  }

  /** Todas as tabelas de registros que pertencem a um bebê (todas, menos `babies`). */
  get recordTables(): Table<{ babyId: number }, number>[] {
    return [
      this.growth,
      this.vaccines,
      this.appointments,
      this.healthEvents,
      this.feedings,
      this.medications,
      this.moments,
      this.photos,
      this.milestones,
      this.timers,
      this.sleeps,
      this.diapers,
      this.temperatures,
      this.activities,
      this.routineItems,
      this.routineChecks,
      this.allergies,
      this.questions,
      this.babyNames,
      this.glucose,
      this.birthPlans,
      this.exams,
      this.moods,
      this.milkExpressions,
      this.letters,
      this.visits,
      this.teeth,
    ] as Table<{ babyId: number }, number>[];
  }

  /** Todas as tabelas (inclui as da mãe: perfil, gestação, checklist e contadores, que não pertencem a nenhum bebê, e a lixeira). */
  get allTables(): Table<unknown, number>[] {
    return [this.babies, ...this.recordTables, this.mother, this.pregnancies, this.checklist, this.trackers, this.contacts, this.trash] as Table<unknown, number>[];
  }
}

/** As tabelas com marcas na versão 4 do banco (lista fixa: a migração da versão 4 não pode conhecer tabelas criadas depois). */
const STAMPED_TABLES_V4 = [
  'babies',
  'growth',
  'vaccines',
  'appointments',
  'healthEvents',
  'feedings',
  'medications',
  'moments',
  'photos',
  'mother',
  'pregnancies',
  'milestones',
  'checklist',
  'trackers',
] as const;

/** Tabelas cujos registros levam `uid` e `updatedAt` (todas, menos a lixeira, que guarda cópias). */
const STAMPED_TABLES = [
  'babies',
  'growth',
  'vaccines',
  'appointments',
  'healthEvents',
  'feedings',
  'medications',
  'moments',
  'photos',
  'mother',
  'pregnancies',
  'milestones',
  'sleeps',
  'diapers',
  'temperatures',
  'activities',
  'routineItems',
  'routineChecks',
  'allergies',
  'contacts',
  'questions',
  'babyNames',
  'glucose',
  'birthPlans',
  'exams',
  'moods',
  'milkExpressions',
  'letters',
  'visits',
  'teeth',
  'checklist',
  'trackers',
] as const;

export const db = new CrescerBemDB();
