// @vitest-environment node
// Contrato dos tipos de registro (F0.4 do plano): cada tipo de registro com data é guardado, vai para a lixeira e volta, entra na
// cópia de segurança, aparece nos dados do relatório e some junto com o bebê. Um tipo novo que ninguém lembrou de tratar em algum
// desses lugares faz este teste falhar: o `Record<TrashableType, ...>` abaixo obriga a escrever um exemplo para o tipo novo.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createBackup, restoreBackup } from '../backup/backup';
import { countFor } from '../domain/report';
import { RECORD_TYPES, type RecordType, type TrashableType } from '../domain/types';
import { CrescerBemDB } from './db';
import { createRepos, type Repos } from './repo';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});

type Sample = (repos: Repos, babyId: number) => Promise<number>;

/** Um registro de exemplo de cada tipo e o nome da tabela onde ele é guardado. */
const CONTRACT: Record<TrashableType, { table: keyof CrescerBemDB & string; sample: Sample }> = {
  MOMENT: { table: 'moments', sample: (r, babyId) => r.records.saveMoment({ babyId, dateTime: '2026-11-02T10:00', title: 'Momento' }) },
  VACCINE: { table: 'vaccines', sample: (r, babyId) => r.records.saveVaccine({ babyId, name: 'Pentavalente', dose: '1ª dose', scheduledDate: '2026-12-01', status: 'SCHEDULED' }) },
  APPOINTMENT: { table: 'appointments', sample: (r, babyId) => r.records.saveAppointment({ babyId, title: 'Pediatra', dateTime: '2026-12-03T09:30', status: 'SCHEDULED' }) },
  HEALTH_EVENT: { table: 'healthEvents', sample: (r, babyId) => r.records.saveHealthEvent({ babyId, dateTime: '2026-11-12T03:00', symptoms: ['COLIC'], intensity: 'MODERATE', soughtCare: false }) },
  GROWTH: { table: 'growth', sample: (r, babyId) => r.records.saveGrowth({ babyId, date: '2026-11-05', type: 'WEIGHT', value: 4.25 }) },
  FEEDING: { table: 'feedings', sample: (r, babyId) => r.records.saveFeeding({ babyId, dateTime: '2026-11-12T06:00', type: 'FRUIT', food: 'Banana', firstTime: true }) },
  MEDICATION: { table: 'medications', sample: (r, babyId) => r.records.saveMedication({ babyId, name: 'Remédio', scheduledAt: '2026-11-18T08:00', status: 'SCHEDULED' }) },
  SLEEP: { table: 'sleeps', sample: (r, babyId) => r.records.saveSleep({ babyId, start: '2026-11-18T13:00', end: '2026-11-18T14:00' }) },
  DIAPER: { table: 'diapers', sample: (r, babyId) => r.records.saveDiaper({ babyId, dateTime: '2026-11-19T08:00', pee: true, poop: false }) },
  TEMPERATURE: { table: 'temperatures', sample: (r, babyId) => r.records.saveTemperature({ babyId, dateTime: '2026-11-19T09:00', celsius: 36.8 }) },
  ACTIVITY: { table: 'activities', sample: (r, babyId) => r.records.saveActivity({ babyId, kind: 'TUMMY_TIME', start: '2026-11-19T10:00', end: '2026-11-19T10:05' }) },
  EXAM: { table: 'exams', sample: (r, babyId) => r.records.saveExam({ babyId, name: 'Hemograma', period: 'T1', requestedDate: '2026-11-01' }) },
};

const TYPES = Object.keys(CONTRACT) as TrashableType[];

let db: CrescerBemDB;
let repos: Repos;
let babyId: number;

beforeEach(async () => {
  store.clear();
  db = new CrescerBemDB(`contrato-${Math.random()}`);
  await db.open();
  repos = createRepos(db);
  babyId = await repos.babies.save({ name: 'Bebê Contrato', birthDate: '2026-09-01', sex: 'FEMALE', colorIndex: 0 });
});

const rows = (type: TrashableType) => (db[CONTRACT[type].table] as unknown as { toArray(): Promise<{ id: number; babyId: number }[]> }).toArray();

describe('contrato dos tipos de registro', () => {
  it('o contrato cobre todos os tipos de registro com data (só o bebê e o dono das fotos da barriga ficam de fora)', () => {
    const covered = new Set<RecordType>(TYPES);
    expect(RECORD_TYPES.filter((t) => !covered.has(t)).sort()).toEqual(['BABY', 'BELLY']);
  });

  it.each(TYPES)('%s: guarda, vai para a lixeira, volta e some com o bebê', async (type) => {
    const id = await CONTRACT[type].sample(repos, babyId);
    expect((await rows(type)).map((r) => r.id)).toContain(id);

    const trashIds = await repos.records.delete(type, id);
    expect(trashIds).toHaveLength(1);
    expect((await rows(type)).map((r) => r.id)).not.toContain(id);
    expect((await db.trash.toArray()).map((t) => t.type)).toEqual([type]);

    expect(await repos.trash.restore(trashIds)).toBe(1);
    expect((await rows(type)).map((r) => r.id)).toContain(id);
    expect(await db.trash.count()).toBe(0);

    await repos.babies.delete((await repos.babies.get(babyId))!);
    expect(await rows(type)).toEqual([]);
  });

  it.each(TYPES)('%s: entra na cópia de segurança e volta igual', async (type) => {
    await CONTRACT[type].sample(repos, babyId);
    const text = await createBackup(db, null);
    const other = new CrescerBemDB(`contrato-${Math.random()}`);
    await other.open();
    await restoreBackup(other, text, null);
    const back = await (other[CONTRACT[type].table] as unknown as { toArray(): Promise<unknown[]> }).toArray();
    expect(back).toEqual(await rows(type));
    expect(back.length).toBeGreaterThan(0);
  });

  it.each(TYPES)('%s: aparece nos dados do relatório, quando o relatório tem esse tipo', async (type) => {
    await CONTRACT[type].sample(repos, babyId);
    const data = await repos.timeline.loadReportData(babyId, '2026-01-01', '2027-12-31', false);
    // O relatório conta todos os tipos com a mesma função: nenhum tipo pode ficar sem contagem.
    expect(countFor(data, type)).toBeGreaterThanOrEqual(1);
  });

  it('apagar o perfil da mãe leva os registros dela de todos os tipos', async () => {
    await repos.mother.save({ name: 'Mãe Contrato' });
    for (const type of TYPES) await CONTRACT[type].sample(repos, -1);
    await repos.pregnancies.deleteAll();
    for (const type of TYPES) expect((await rows(type)).filter((r) => r.babyId === -1), type).toEqual([]);
  });
});
