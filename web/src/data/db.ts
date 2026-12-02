// Banco de dados local (IndexedDB via Dexie). Nada sai do navegador.
// Espelha as tabelas de data/db/AppDatabase.kt do app Android.

import Dexie, { type Table } from 'dexie';
import type {
  Appointment,
  Baby,
  ChecklistItem,
  Feeding,
  GrowthMeasurement,
  HealthEvent,
  MedicationDose,
  MilestoneRecord,
  Moment,
  Mother,
  Photo,
  Pregnancy,
  TrackerSession,
  Vaccine,
} from '../domain/types';

export const DB_NAME = 'crescer-bem';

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
    ] as Table<{ babyId: number }, number>[];
  }

  /** Todas as tabelas (inclui as da mãe: perfil, gestação, checklist e contadores, que não pertencem a nenhum bebê). */
  get allTables(): Table<unknown, number>[] {
    return [this.babies, ...this.recordTables, this.mother, this.pregnancies, this.checklist, this.trackers] as Table<unknown, number>[];
  }
}

export const db = new CrescerBemDB();
