// @vitest-environment node
// Cópia de segurança: ida e volta, senha errada, arquivo adulterado e dados inválidos. Tudo fictício.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CrescerBemDB } from '../data/db';
import { createRepos } from '../data/repo';
import { Prefs } from '../data/prefs';
import { fromBase64, toBase64, WrongPasswordError } from './crypto';
import { createBackup, InvalidBackupError, isEncrypted, parseEnvelope, readBackup, restoreBackup } from './backup';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});

const FAST = 1000; // iterações baixas só nos testes, para ficarem rápidos
const PASSWORD = 'senha-de-teste';

let db: CrescerBemDB;
let repos: ReturnType<typeof createRepos>;

async function fill(target: ReturnType<typeof createRepos>) {
  const babyId = await target.babies.save({ name: 'Bebê Teste', birthDate: '2026-09-01', sex: 'FEMALE', colorIndex: 2 });
  await target.records.saveGrowth({ babyId, date: '2026-11-05', type: 'WEIGHT', value: 4.25, notes: 'ok' });
  await target.records.addSuggestedVaccines((await target.babies.get(babyId))!);
  await target.records.saveAppointment({ babyId, title: 'Pediatra', dateTime: '2026-11-30T09:30', status: 'SCHEDULED' });
  await target.records.saveHealthEvent({
    babyId,
    dateTime: '2026-11-12T03:00',
    symptoms: ['COLIC', 'FEVER'],
    intensity: 'MODERATE',
    temperatureCelsius: 37.9,
    soughtCare: true,
  });
  await target.records.saveFeeding({ babyId, dateTime: '2026-11-12T06:00', type: 'FRUIT', food: 'Banana', firstTime: true });
  await target.records.saveMedicationDoses([
    { babyId, name: 'Remédio', scheduledAt: '2026-11-18T08:00', status: 'SCHEDULED', seriesId: 1 },
    { babyId, name: 'Remédio', scheduledAt: '2026-11-18T16:00', status: 'GIVEN', givenAt: '2026-11-18T16:10', seriesId: 1 },
  ]);
  const momentId = await target.records.saveMoment({ babyId, dateTime: '2026-11-02T15:00', title: 'Primeiro sorriso' });
  await target.photos.sync(babyId, 'MOMENT', momentId, [], [new Blob([new Uint8Array([1, 2, 3, 250, 255])], { type: 'image/jpeg' })]);
  return babyId;
}

async function dump(d: CrescerBemDB) {
  const photos = await d.photos.toArray();
  return {
    babies: await d.babies.toArray(),
    growth: await d.growth.toArray(),
    vaccines: await d.vaccines.toArray(),
    appointments: await d.appointments.toArray(),
    healthEvents: await d.healthEvents.toArray(),
    feedings: await d.feedings.toArray(),
    medications: await d.medications.toArray(),
    moments: await d.moments.toArray(),
    photos: await Promise.all(
      photos.map(async ({ blob, ...rest }) => ({ ...rest, type: blob.type, bytes: [...new Uint8Array(await blob.arrayBuffer())] })),
    ),
  };
}

beforeEach(async () => {
  store.clear();
  db = new CrescerBemDB(`teste-${Math.random()}`);
  await db.open();
  repos = createRepos(db);
});

describe('exportar e importar', () => {
  it('ida e volta com senha preserva todos os dados, inclusive os bytes das fotos', async () => {
    await fill(repos);
    const before = await dump(db);
    const file = await createBackup(db, PASSWORD, '2026-11-19T10:00:00Z', FAST);

    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    const summary = await restoreBackup(other, file, PASSWORD);

    expect(await dump(other)).toEqual(before);
    expect(summary.babies).toBe(1);
    expect(summary.photos).toBe(1);
    expect(summary.records).toBeGreaterThan(20);
  });

  it('ida e volta sem senha também funciona', async () => {
    await fill(repos);
    const before = await dump(db);
    const file = await createBackup(db, null);
    expect(isEncrypted(file)).toBe(false);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, file, null);
    expect(await dump(other)).toEqual(before);
  });

  it('arquivo criptografado não deixa dados de saúde à mostra', async () => {
    await fill(repos);
    const file = await createBackup(db, PASSWORD, undefined, FAST);
    expect(isEncrypted(file)).toBe(true);
    for (const secret of ['Bebê Teste', 'Pediatra', 'Banana', 'Primeiro sorriso']) {
      expect(file).not.toContain(secret);
    }
  });

  it('senha curta é recusada', async () => {
    await expect(createBackup(db, '123', undefined, FAST)).rejects.toThrow(/pelo menos/);
  });

  it('restaurar substitui os dados atuais (não mistura)', async () => {
    const babyId = await fill(repos);
    const file = await createBackup(db, PASSWORD, undefined, FAST);
    await repos.records.saveMoment({ babyId, dateTime: '2026-11-03T10:00', title: 'Criado depois da cópia' });
    await restoreBackup(db, file, PASSWORD);
    const titles = (await db.moments.toArray()).map((m) => m.title);
    expect(titles).toEqual(['Primeiro sorriso']);
  });

  it('depois de restaurar, novos registros continuam com ids novos', async () => {
    const babyId = await fill(repos);
    const file = await createBackup(db, null);
    await restoreBackup(db, file, null);
    const maxBefore = Math.max(...(await db.moments.toArray()).map((m) => m.id!));
    const id = await repos.records.saveMoment({ babyId, dateTime: '2026-11-04T10:00', title: 'Novo' });
    expect(id).toBeGreaterThan(maxBefore);
  });

  it('bebê ativo que não existe na cópia é descartado', async () => {
    await fill(repos);
    const file = await createBackup(db, null);
    Prefs.setActiveBabyId(999);
    await restoreBackup(db, file, null);
    expect(Prefs.getActiveBabyId()).toBeNull();
  });
});

describe('arquivos com problema não alteram os dados atuais', () => {
  let before: Awaited<ReturnType<typeof dump>>;
  let good: string;

  beforeEach(async () => {
    await fill(repos);
    before = await dump(db);
    good = await createBackup(db, PASSWORD, undefined, FAST);
  });

  it('senha errada', async () => {
    await expect(restoreBackup(db, good, 'outra-senha')).rejects.toBeInstanceOf(WrongPasswordError);
    expect(await dump(db)).toEqual(before);
  });

  it('sem senha em arquivo protegido', async () => {
    await expect(restoreBackup(db, good, null)).rejects.toBeInstanceOf(InvalidBackupError);
    expect(await dump(db)).toEqual(before);
  });

  it('conteúdo cifrado adulterado é detectado', async () => {
    const env = JSON.parse(good);
    const bytes = fromBase64(env.data);
    bytes[bytes.length - 20] ^= 0xff;
    env.data = toBase64(bytes);
    await expect(restoreBackup(db, JSON.stringify(env), PASSWORD)).rejects.toBeInstanceOf(WrongPasswordError);
    expect(await dump(db)).toEqual(before);
  });

  it('texto que não é JSON', async () => {
    await expect(restoreBackup(db, 'isto não é json', null)).rejects.toBeInstanceOf(InvalidBackupError);
    expect(await dump(db)).toEqual(before);
  });

  it('JSON de outro programa', async () => {
    await expect(restoreBackup(db, JSON.stringify({ foo: 1 }), null)).rejects.toBeInstanceOf(InvalidBackupError);
    expect(await dump(db)).toEqual(before);
  });

  it('versão mais nova que a suportada', async () => {
    const env = JSON.parse(good);
    env.version = 99;
    expect(() => parseEnvelope(JSON.stringify(env))).toThrow(/mais nova/);
  });

  it('número de iterações absurdo é recusado sem travar', async () => {
    const env = JSON.parse(good);
    env.kdf.iterations = 999_999_999;
    await expect(restoreBackup(db, JSON.stringify(env), PASSWORD)).rejects.toThrow(/inválido/);
  });

  async function plainWith(mutate: (data: Record<string, Record<string, unknown>[]>) => void): Promise<string> {
    const env = JSON.parse(await createBackup(db, null));
    mutate(env.data);
    return JSON.stringify(env);
  }

  it('data inválida num registro', async () => {
    const file = await plainWith((d) => (d.growth[0].date = '2026-02-31'));
    await expect(restoreBackup(db, file, null)).rejects.toThrow(/"date" inválido/);
    expect(await dump(db)).toEqual(before);
  });

  it('valor de tipo desconhecido', async () => {
    const file = await plainWith((d) => (d.healthEvents[0].symptoms = ['INVENTADO']));
    await expect(restoreBackup(db, file, null)).rejects.toThrow(/"symptoms" inválido/);
  });

  it('registro que aponta para um bebê inexistente', async () => {
    const file = await plainWith((d) => (d.moments[0].babyId = 12345));
    await expect(restoreBackup(db, file, null)).rejects.toThrow(/sem bebê correspondente/);
    expect(await dump(db)).toEqual(before);
  });

  it('ids repetidos', async () => {
    const file = await plainWith((d) => d.babies.push({ ...d.babies[0] }));
    await expect(restoreBackup(db, file, null)).rejects.toThrow(/repetidos/);
  });

  it('tabela faltando', async () => {
    const file = await plainWith((d) => delete (d as Record<string, unknown>).photos);
    await expect(restoreBackup(db, file, null)).rejects.toThrow(/incompleta/);
  });

  it('campos desconhecidos são descartados (não entram no banco)', async () => {
    const file = await plainWith((d) => (d.moments[0].script = '<img onerror=alert(1)>'));
    const data = await readBackup(file, null);
    expect(data.moments[0]).not.toHaveProperty('script');
  });
});

describe('mãe e gestação na cópia de segurança', () => {
  it('ida e volta preserva o perfil da mãe, a gestação em curso e a que virou nascimento', async () => {
    await repos.mother.save({ name: 'Mãe Teste', bloodType: 'A+' });
    await repos.pregnancies.save({ status: 'ACTIVE', babiesCount: 2, method: 'ULTRASOUND', ultrasoundDate: '2026-11-01', ultrasoundWeeks: 12, ultrasoundDays: 3, dueDate: '2027-04-15', babyName: 'Futuro' });
    const file = await createBackup(db, PASSWORD, undefined, FAST);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, file, PASSWORD);
    expect(await other.mother.toArray()).toEqual(await db.mother.toArray());
    expect(await other.pregnancies.toArray()).toEqual(await db.pregnancies.toArray());
    expect((await other.pregnancies.toArray())[0].method).toBe('ULTRASOUND');
  });

  it('cópia antiga (versão 1, sem mãe nem gestação) continua restaurando e apaga a gestação atual', async () => {
    await fill(repos);
    const file = await createBackup(db, null);
    const envelope = JSON.parse(file);
    envelope.version = 1;
    delete envelope.data.mother;
    delete envelope.data.pregnancies;

    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    const otherRepos = createRepos(other);
    await otherRepos.mother.save({ name: 'Será substituída' });
    await otherRepos.pregnancies.save({ status: 'ACTIVE', babiesCount: 1, method: 'DUE_DATE', dueDate: '2027-01-01' });
    const summary = await restoreBackup(other, JSON.stringify(envelope), null);
    expect(summary.babies).toBe(1);
    expect(await other.mother.count()).toBe(0);
    expect(await other.pregnancies.count()).toBe(0);
  });

  it('gestação com dados inválidos na cópia é recusada sem alterar nada', async () => {
    await repos.pregnancies.save({ status: 'ACTIVE', babiesCount: 1, method: 'DUE_DATE', dueDate: '2027-01-01' });
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.data.pregnancies[0].dueDate = '31/12/2027';
    await expect(restoreBackup(db, JSON.stringify(envelope), null)).rejects.toBeInstanceOf(InvalidBackupError);
    expect(await db.pregnancies.count()).toBe(1);
  });
});

describe('registros da mãe na cópia de segurança', () => {
  it('ida e volta preserva consultas, remédios e fotos da mãe; sem o perfil dela a cópia é recusada', async () => {
    await repos.mother.save({ name: 'Mãe Teste' });
    const id = await repos.records.saveAppointment({ babyId: -1, title: 'Pré-natal', dateTime: '2026-12-10T09:00', status: 'SCHEDULED' });
    await repos.photos.sync(-1, 'APPOINTMENT', id, [], [new Blob([new Uint8Array([9, 8, 7])], { type: 'image/jpeg' })]);
    const file = await createBackup(db, null);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, file, null);
    expect((await other.appointments.toArray())[0]).toMatchObject({ babyId: -1, title: 'Pré-natal' });
    expect(await other.photos.count()).toBe(1);

    const broken = JSON.parse(file);
    broken.data.mother = [];
    await expect(restoreBackup(other, JSON.stringify(broken), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});

describe('medidas do pré-natal, marcos, checklist e contadores na cópia de segurança', () => {
  async function fillNew(target: CrescerBemDB, r: ReturnType<typeof createRepos>) {
    await r.mother.save({ name: 'Mãe Teste' });
    const babyId = await r.babies.save({ name: 'Bebê Teste', birthDate: '2026-09-01', colorIndex: 1 });
    await r.records.saveGrowth({ babyId: -1, date: '2026-11-05', type: 'BLOOD_PRESSURE', value: 128, value2: 84 });
    await r.records.saveGrowth({ babyId: -1, date: '2026-11-06', type: 'UTERINE_HEIGHT', value: 26.5 });
    await r.records.saveGrowth({ babyId: -1, date: '2026-11-07', type: 'FETAL_HEART_RATE', value: 142 });
    await target.milestones.add({ babyId, key: 'M2-smile', achievedDate: '2026-10-20' });
    await target.checklist.add({ list: 'MOTHER_BAG', key: 'docs-id', done: true });
    await target.checklist.add({ list: 'HOME', text: 'Comprar berço', done: false });
    await target.trackers.add({ kind: 'CONTRACTIONS', startedAt: 1_700_000_000_000, endedAt: 1_700_000_900_000, items: [{ start: 1_700_000_100_000, end: 1_700_000_160_000 }, { start: 1_700_000_400_000, end: 1_700_000_470_000 }] });
    await target.trackers.add({ kind: 'MOVEMENTS', startedAt: 1_700_100_000_000, items: [{ start: 1_700_100_030_000 }] });
    return babyId;
  }

  it('ida e volta preserva a pressão (as duas medidas), os marcos, o checklist e as sessões de contagem', async () => {
    await fillNew(db, repos);
    const file = await createBackup(db, PASSWORD, undefined, FAST);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, file, PASSWORD);
    const bp = (await other.growth.toArray()).find((g) => g.type === 'BLOOD_PRESSURE')!;
    expect(bp).toMatchObject({ value: 128, value2: 84, babyId: -1 });
    expect((await other.growth.toArray()).map((g) => g.type).sort()).toEqual(['BLOOD_PRESSURE', 'FETAL_HEART_RATE', 'UTERINE_HEIGHT']);
    expect(await other.milestones.toArray()).toEqual(await db.milestones.toArray());
    expect(await other.checklist.toArray()).toEqual(await db.checklist.toArray());
    expect(await other.trackers.toArray()).toEqual(await db.trackers.toArray());
  });

  it('cópia da versão 2 (sem marcos, checklist nem contadores) continua restaurando e limpa essas tabelas', async () => {
    await fillNew(db, repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 2;
    delete envelope.data.milestones;
    delete envelope.data.checklist;
    delete envelope.data.trackers;
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await other.checklist.add({ list: 'HOME', text: 'Será substituído', done: false });
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect(await other.milestones.count()).toBe(0);
    expect(await other.checklist.count()).toBe(0);
    expect(await other.trackers.count()).toBe(0);
    expect(await other.growth.count()).toBe(3);
  });

  it('marco que aponta para um bebê inexistente, sessão com item inválido e lista desconhecida são recusados', async () => {
    await fillNew(db, repos);
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((d) => (d.milestones[0].babyId = 99)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.trackers[0].items[0].start = 'x')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.checklist[0].list = 'OUTRA')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.growth[0].value2 = 'alto')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    expect(await db.trackers.count()).toBe(2);
  });

  it('apagar a gestação e o perfil da mãe também apaga o checklist e os contadores; marcos saem com o bebê', async () => {
    const babyId = await fillNew(db, repos);
    await repos.pregnancies.deleteAll();
    expect(await db.checklist.count()).toBe(0);
    expect(await db.trackers.count()).toBe(0);
    expect(await db.milestones.count()).toBe(1);
    await repos.babies.delete((await repos.babies.get(babyId))!);
    expect(await db.milestones.count()).toBe(0);
  });
});

describe('uid, updatedAt e lixeira na cópia de segurança (versão 4)', () => {
  it('ida e volta preserva o uid e o updatedAt de cada registro', async () => {
    await fill(repos);
    const before = (await db.moments.toArray()) as { uid?: string; updatedAt?: number }[];
    expect(before[0].uid).toBeTruthy();
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, await createBackup(db, null), null);
    const after = (await other.moments.toArray()) as { uid?: string; updatedAt?: number }[];
    expect(after.map((m) => [m.uid, m.updatedAt])).toEqual(before.map((m) => [m.uid, m.updatedAt]));
    expect(((await other.babies.toArray())[0] as { uid?: string }).uid).toBe(((await db.babies.toArray())[0] as { uid?: string }).uid);
    expect(((await other.photos.toArray())[0] as { uid?: string }).uid).toBe(((await db.photos.toArray())[0] as { uid?: string }).uid);
  });

  it('cópia da versão 3 (sem uid nem updatedAt) continua restaurando; os registros ganham as marcas ao entrar', async () => {
    await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 3;
    for (const rows of Object.values(envelope.data) as Record<string, unknown>[][]) {
      for (const row of rows) {
        delete row.uid;
        delete row.updatedAt;
      }
    }
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, JSON.stringify(envelope), null);
    const moments = (await other.moments.toArray()) as { uid?: string; updatedAt?: number }[];
    expect(moments).toHaveLength(1);
    expect(moments[0].uid).toBeTruthy();
    expect(moments[0].updatedAt).toBeGreaterThan(0);
  });

  it('uid que não é texto é recusado', async () => {
    await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.data.moments[0].uid = 42;
    await expect(restoreBackup(db, JSON.stringify(envelope), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });

  it('a lixeira não entra na cópia, e restaurar uma cópia esvazia a lixeira', async () => {
    const babyId = await fill(repos);
    await repos.records.delete('MOMENT', (await repos.records.listMoments(babyId))[0].id!);
    expect(await db.trash.count()).toBe(1);
    const text = await createBackup(db, null);
    expect(text).not.toContain('Primeiro sorriso');
    await restoreBackup(db, text, null);
    expect(await db.trash.count()).toBe(0);
    expect(await db.moments.count()).toBe(0);
  });
});

describe('sono na cópia de segurança (versão 5)', () => {
  it('ida e volta preserva o sono do bebê e o da mãe', async () => {
    const babyId = await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.records.saveSleep({ babyId, start: '2026-11-19T21:00', end: '2026-11-20T05:30', notes: 'acordou 2 vezes' });
    await repos.records.saveSleep({ babyId: -1, start: '2026-11-19T23:00', end: '2026-11-20T04:00' });
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, await createBackup(db, PASSWORD, undefined, FAST), PASSWORD);
    expect(await other.sleeps.toArray()).toEqual(await db.sleeps.toArray());
  });

  it('cópia da versão 4 (sem a tabela de sono) continua restaurando e esvazia o sono atual', async () => {
    const babyId = await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 4;
    delete envelope.data.sleeps;
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await other.sleeps.add({ babyId, start: '2026-11-01T10:00', end: '2026-11-01T11:00' });
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect(await other.sleeps.count()).toBe(0);
    expect(await other.babies.count()).toBe(1);
  });

  it('sono com data inválida ou de bebê que não existe é recusado', async () => {
    const babyId = await fill(repos);
    await repos.records.saveSleep({ babyId, start: '2026-11-19T21:00', end: '2026-11-20T05:30' });
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((d) => (d.sleeps[0].end = '2026-13-45T10:00')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.sleeps[0].babyId = 99)), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});

describe('fraldas na cópia de segurança (versão 6)', () => {
  it('ida e volta preserva cor, consistência e observação', async () => {
    const babyId = await fill(repos);
    await repos.records.saveDiaper({ babyId, dateTime: '2026-11-19T11:00', pee: true, poop: true, stoolColor: 'PALE', stoolConsistency: 'PASTY', notes: 'avisei o pediatra' });
    await repos.records.saveDiaper({ babyId, dateTime: '2026-11-19T14:00', pee: true, poop: false });
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, await createBackup(db, PASSWORD, undefined, FAST), PASSWORD);
    expect(await other.diapers.toArray()).toEqual(await db.diapers.toArray());
  });

  it('cópia da versão 5 (sem fraldas) continua restaurando e esvazia as fraldas atuais', async () => {
    const babyId = await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 5;
    delete envelope.data.diapers;
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await other.diapers.add({ babyId, dateTime: '2026-11-01T10:00', pee: true, poop: false });
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect(await other.diapers.count()).toBe(0);
    expect(await other.babies.count()).toBe(1);
  });

  it('cor desconhecida, marcador que não é verdadeiro ou falso e bebê inexistente são recusados', async () => {
    const babyId = await fill(repos);
    await repos.records.saveDiaper({ babyId, dateTime: '2026-11-19T11:00', pee: true, poop: true, stoolColor: 'YELLOW' });
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((d) => (d.diapers[0].stoolColor = 'AZUL')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.diapers[0].pee = 'sim')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.diapers[0].babyId = 99)), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});

describe('temperatura na cópia de segurança (versão 7)', () => {
  it('ida e volta preserva as medidas do bebê e as da mãe', async () => {
    const babyId = await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.records.saveTemperature({ babyId, dateTime: '2026-11-19T14:00', celsius: 38.1, notes: 'depois da vacina' });
    await repos.records.saveTemperature({ babyId: -1, dateTime: '2026-11-20T09:00', celsius: 36.7 });
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, await createBackup(db, PASSWORD, undefined, FAST), PASSWORD);
    expect(await other.temperatures.toArray()).toEqual(await db.temperatures.toArray());
  });

  it('cópia da versão 6 (sem temperaturas) continua restaurando e esvazia as atuais', async () => {
    const babyId = await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 6;
    delete envelope.data.temperatures;
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await other.temperatures.add({ babyId, dateTime: '2026-11-01T10:00', celsius: 37 });
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect(await other.temperatures.count()).toBe(0);
    expect(await other.babies.count()).toBe(1);
  });

  it('temperatura que não é número, ou de bebê inexistente, é recusada', async () => {
    const babyId = await fill(repos);
    await repos.records.saveTemperature({ babyId, dateTime: '2026-11-19T14:00', celsius: 38.1 });
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((d) => (d.temperatures[0].celsius = 'quente')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.temperatures[0].babyId = 99)), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});

describe('atividades na cópia de segurança (versão 8)', () => {
  it('ida e volta preserva as sessões do bebê e as da mãe', async () => {
    const babyId = await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.records.saveActivity({ babyId, kind: 'TUMMY_TIME', start: '2026-11-19T09:00', end: '2026-11-19T09:05', notes: 'gostou' });
    await repos.records.saveActivity({ babyId: -1, kind: 'PELVIC_FLOOR', start: '2026-11-19T20:00', end: '2026-11-19T20:10' });
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, await createBackup(db, PASSWORD, undefined, FAST), PASSWORD);
    expect(await other.activities.toArray()).toEqual(await db.activities.toArray());
  });

  it('cópia da versão 7 (sem atividades) continua restaurando e esvazia as atuais', async () => {
    const babyId = await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 7;
    delete envelope.data.activities;
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await other.activities.add({ babyId, kind: 'TUMMY_TIME', start: '2026-11-01T10:00', end: '2026-11-01T10:05' });
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect(await other.activities.count()).toBe(0);
    expect(await other.babies.count()).toBe(1);
  });

  it('tipo de atividade desconhecido ou bebê inexistente são recusados', async () => {
    const babyId = await fill(repos);
    await repos.records.saveActivity({ babyId, kind: 'TUMMY_TIME', start: '2026-11-19T09:00', end: '2026-11-19T09:05' });
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((d) => (d.activities[0].kind = 'CORRIDA')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.activities[0].babyId = 99)), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});



describe('rotina diária na cópia de segurança (versão 9)', () => {
  it('ida e volta preserva os hábitos, a ordem, o que está escondido e as marcações', async () => {
    const babyId = await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.routine.add(babyId, 'Banho');
    await repos.routine.add(babyId, 'Passeio');
    await repos.routine.add(-1, 'Caminhada');
    const items = await repos.routine.items(babyId);
    await repos.routine.setActive(items[1].id!, false);
    await repos.routine.setDone(items[0], '2026-11-19', true);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, await createBackup(db, PASSWORD, undefined, FAST), PASSWORD);
    expect(await other.routineItems.toArray()).toEqual(await db.routineItems.toArray());
    expect(await other.routineChecks.toArray()).toEqual(await db.routineChecks.toArray());
  });

  it('cópia da versão 8 (sem rotina) continua restaurando e esvazia a rotina atual', async () => {
    const babyId = await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 8;
    delete envelope.data.routineItems;
    delete envelope.data.routineChecks;
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await other.routineItems.add({ babyId, text: 'Será substituído', order: 1, active: true });
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect(await other.routineItems.count()).toBe(0);
    expect(await other.babies.count()).toBe(1);
  });

  it('marcação sem item, texto que não é texto e bebê inexistente são recusados', async () => {
    const babyId = await fill(repos);
    await repos.routine.add(babyId, 'Banho');
    await repos.routine.setDone((await repos.routine.items(babyId))[0], '2026-11-19', true);
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((d) => (d.routineChecks[0].itemId = 99)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.routineItems[0].text = 7)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.routineItems[0].babyId = 99)), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});


describe('alergias na cópia de segurança (versão 10)', () => {
  it('ida e volta preserva as alergias do bebê e as da mãe', async () => {
    const babyId = await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.allergies.add(babyId, { kind: 'MEDICATION', name: 'Penicilina', reaction: 'manchas' });
    await repos.allergies.add(-1, { kind: 'FOOD', name: 'Camarão' });
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, await createBackup(db, PASSWORD, undefined, FAST), PASSWORD);
    expect(await other.allergies.toArray()).toEqual(await db.allergies.toArray());
  });

  it('cópia da versão 9 (sem alergias) continua restaurando e esvazia as atuais', async () => {
    const babyId = await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 9;
    delete envelope.data.allergies;
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await other.allergies.add({ babyId, kind: 'FOOD', name: 'Será substituída' });
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect(await other.allergies.count()).toBe(0);
    expect(await other.babies.count()).toBe(1);
  });

  it('tipo desconhecido, nome que não é texto e bebê inexistente são recusados', async () => {
    const babyId = await fill(repos);
    await repos.allergies.add(babyId, { kind: 'FOOD', name: 'Ovo' });
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((d) => (d.allergies[0].kind = 'POEIRA')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.allergies[0].name = 5)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.allergies[0].babyId = 99)), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});


describe('contatos na cópia de segurança (versão 11)', () => {
  it('ida e volta preserva os contatos e a maternidade escolhida', async () => {
    await fill(repos);
    await repos.contacts.add({ kind: 'PEDIATRICIAN', name: 'Dra. Bia', phone: '(11) 91234-5678', notes: 'plantão' });
    const m = (await repos.contacts.add({ kind: 'MATERNITY', name: 'Maternidade A', address: 'Rua das Flores, 10' })) as { id: number };
    await repos.contacts.toggleChosenMaternity(m.id);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, await createBackup(db, PASSWORD, undefined, FAST), PASSWORD);
    expect(await other.contacts.toArray()).toEqual(await db.contacts.toArray());
  });

  it('cópia da versão 10 (sem contatos) continua restaurando e esvazia os atuais', async () => {
    await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 10;
    delete envelope.data.contacts;
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await other.contacts.add({ kind: 'OTHER', name: 'Será substituído' });
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect(await other.contacts.count()).toBe(0);
    expect(await other.babies.count()).toBe(1);
  });

  it('tipo desconhecido, nome que não é texto e escolha que não é verdadeiro ou falso são recusados', async () => {
    await fill(repos);
    await repos.contacts.add({ kind: 'MATERNITY', name: 'Maternidade A' });
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((d) => (d.contacts[0].kind = 'DENTISTA')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.contacts[0].name = 5)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.contacts[0].chosen = 'sim')), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});


describe('observação do cartão de emergência na cópia de segurança (versão 12)', () => {
  it('ida e volta preserva a observação do bebê e a da mãe', async () => {
    const babyId = await fill(repos);
    await repos.babies.save({ ...(await repos.babies.get(babyId))!, emergencyNote: 'Asma leve' });
    await repos.mother.save({ name: 'Mãe Teste', bloodType: 'A-', emergencyNote: 'Hipertensa' });
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, await createBackup(db, PASSWORD, undefined, FAST), PASSWORD);
    expect((await other.babies.toArray())[0]).toMatchObject({ emergencyNote: 'Asma leve' });
    expect((await other.mother.toArray())[0]).toMatchObject({ emergencyNote: 'Hipertensa', bloodType: 'A-' });
  });

  it('cópia da versão 11 (sem o campo) continua restaurando', async () => {
    await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 11;
    for (const row of envelope.data.babies) delete row.emergencyNote;
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect((await other.babies.toArray())[0].emergencyNote).toBeUndefined();
  });

  it('observação que não é texto é recusada', async () => {
    const babyId = await fill(repos);
    await repos.babies.save({ ...(await repos.babies.get(babyId))!, emergencyNote: 'Asma' });
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.data.babies[0].emergencyNote = 42;
    await expect(restoreBackup(db, JSON.stringify(envelope), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});


describe('perguntas na cópia de segurança (versão 13)', () => {
  it('ida e volta preserva as perguntas, as respostas e as da mãe', async () => {
    const babyId = await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    const a = (await repos.questions.add(babyId, 'Posso dar água?'))!;
    await repos.questions.answer(a, 'A partir de 6 meses', 3, '2026-11-20T09:00');
    await repos.questions.add(babyId, 'Sem resposta ainda');
    await repos.questions.add(-1, 'Da mãe');
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, await createBackup(db, PASSWORD, undefined, FAST), PASSWORD);
    expect(await other.questions.toArray()).toEqual(await db.questions.toArray());
  });

  it('cópia da versão 12 (sem perguntas) continua restaurando e esvazia as atuais', async () => {
    const babyId = await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 12;
    delete envelope.data.questions;
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await other.questions.add({ babyId, text: 'Será substituída', createdAt: '2026-11-01T10:00' });
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect(await other.questions.count()).toBe(0);
    expect(await other.babies.count()).toBe(1);
  });

  it('texto que não é texto, data inválida e bebê inexistente são recusados', async () => {
    const babyId = await fill(repos);
    await repos.questions.add(babyId, 'Posso dar água?');
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((d) => (d.questions[0].text = 5)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.questions[0].createdAt = '2026-13-45T10:00')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.questions[0].babyId = 99)), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});


describe('lista de nomes na cópia de segurança', () => {
  it('ida e volta mantém nomes, favoritos e notas do parceiro', async () => {
    const babyId = await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.names.add(-1, { name: 'Helena', meaning: 'luz', origin: 'grega', note: 'minha avó', favorite: true });
    await repos.names.add(-1, { name: 'Cecília' });
    await repos.names.applyVotes(-1, [{ n: 'Helena', s: 5, x: 'amei' }]);
    const text = await createBackup(db, null);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, text, null);
    expect(await other.babyNames.toArray()).toEqual(await db.babyNames.toArray());
    expect(babyId).toBeGreaterThan(0);
  });

  it('cópia da versão 13 (sem nomes) continua restaurando e esvazia a lista atual', async () => {
    await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 13;
    delete envelope.data.babyNames;
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await other.mother.add({ name: 'Mãe Teste' });
    await other.babyNames.add({ babyId: -1, name: 'Será substituído', favorite: false });
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect(await other.babyNames.count()).toBe(0);
    expect(await other.babies.count()).toBe(1);
  });

  it('nota fora de 1 a 5, nome que não é texto e dono inexistente são recusados', async () => {
    await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.names.add(-1, { name: 'Helena' });
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((d) => (d.babyNames[0].name = 5)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.babyNames[0].favorite = 'sim')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.babyNames[0].babyId = 99)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.mother = [])), null)).rejects.toBeInstanceOf(InvalidBackupError); // nomes da mãe sem o perfil dela
  });
});


describe('altura e peso de antes da gestação na cópia de segurança', () => {
  it('ida e volta mantém os dois campos', async () => {
    await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste', heightCm: 165.5 });
    await repos.pregnancies.save({ status: 'ACTIVE', babiesCount: 1, method: 'LMP', lmp: '2026-05-25', dueDate: '2027-03-01', preWeightKg: 60.4 });
    const text = await createBackup(db, null);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, text, null);
    expect((await other.mother.toCollection().first())!.heightCm).toBe(165.5);
    expect((await other.pregnancies.toCollection().first())!.preWeightKg).toBe(60.4);
  });

  it('valor que não é número é recusado', async () => {
    await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste', heightCm: 165 });
    const base = JSON.parse(await createBackup(db, null));
    base.data.mother[0].heightCm = 'alta';
    await expect(restoreBackup(db, JSON.stringify(base), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});


describe('glicemia na cópia de segurança', () => {
  it('ida e volta mantém as medidas e as metas', async () => {
    await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.glucose.setTracking(true);
    await repos.glucose.setTargets([{ moment: 'FASTING', maxMgdl: 95 }, { moment: 'AFTER_1H', maxMgdl: 140 }]);
    await repos.glucose.save({ babyId: -1, dateTime: '2026-11-19T07:00', mgdl: 92, moment: 'FASTING', notes: 'depois do café' });
    const text = await createBackup(db, null);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, text, null);
    expect(await other.glucose.toArray()).toEqual(await db.glucose.toArray());
    expect(await other.mother.toCollection().first()).toEqual(await db.mother.toCollection().first());
  });

  it('cópia da versão 15 (sem glicemia) continua restaurando e esvazia a atual', async () => {
    await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 15;
    delete envelope.data.glucose;
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await other.mother.add({ name: 'Mãe Teste' });
    await other.glucose.add({ babyId: -1, dateTime: '2026-11-19T07:00', mgdl: 92, moment: 'FASTING' });
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect(await other.glucose.count()).toBe(0);
  });

  it('valor que não é inteiro, momento desconhecido, meta inválida e dono inexistente são recusados', async () => {
    await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.glucose.setTargets([{ moment: 'FASTING', maxMgdl: 95 }]);
    await repos.glucose.save({ babyId: -1, dateTime: '2026-11-19T07:00', mgdl: 92, moment: 'FASTING' });
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((d) => (d.glucose[0].mgdl = 92.5)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.glucose[0].moment = 'QUALQUER')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.glucose[0].babyId = 99)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.mother[0].glucoseTargets = [{ moment: 'FASTING', maxMgdl: 'alto' }])), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.mother[0].tracksGlucose = 'sim')), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});


describe('plano de parto na cópia de segurança', () => {
  it('ida e volta mantém o plano', async () => {
    await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.birthPlans.save(-1, { companion: 'Meu marido', support: 'Doula Bia', preferredName: 'Aninha', wishes: ['labor-move', 'birth-skin'], other: 'Música baixa' });
    const text = await createBackup(db, null);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, text, null);
    expect(await other.birthPlans.toArray()).toEqual(await db.birthPlans.toArray());
  });

  it('cópia da versão 16 (sem plano) continua restaurando e esvazia o atual', async () => {
    await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 16;
    delete envelope.data.birthPlans;
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await other.mother.add({ name: 'Mãe Teste' });
    await other.birthPlans.add({ babyId: -1, wishes: ['labor-move'] });
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect(await other.birthPlans.count()).toBe(0);
  });

  it('opções que não são lista de texto, texto que não é texto e dono inexistente são recusados', async () => {
    await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.birthPlans.save(-1, { companion: 'Meu marido', wishes: ['labor-move'] });
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((d) => (d.birthPlans[0].wishes = 'labor-move')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.birthPlans[0].wishes = [5])), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.birthPlans[0].companion = 5)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.birthPlans[0].babyId = 99)), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});


describe('exames do pré-natal na cópia de segurança', () => {
  it('ida e volta mantém os exames', async () => {
    await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.records.saveExam({ babyId: -1, key: 't1-hemograma', name: 'Hemograma', period: 'T1', requestedDate: '2026-11-01', doneDate: '2026-11-10', result: 'Hb 12', notes: 'jejum de 8 h' });
    await repos.records.saveExam({ babyId: -1, name: 'Outro', period: 'OTHER' });
    const text = await createBackup(db, null);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, text, null);
    expect(await other.exams.toArray()).toEqual(await db.exams.toArray());
  });

  it('cópia da versão 17 (sem exames) continua restaurando e esvazia a atual', async () => {
    await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 17;
    delete envelope.data.exams;
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await other.mother.add({ name: 'Mãe Teste' });
    await other.exams.add({ babyId: -1, name: 'Será substituído', period: 'T1' });
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect(await other.exams.count()).toBe(0);
  });

  it('fase desconhecida, data inválida, nome que não é texto e dono inexistente são recusados', async () => {
    await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.records.saveExam({ babyId: -1, name: 'Hemograma', period: 'T1', doneDate: '2026-11-10' });
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((d) => (d.exams[0].period = 'T9')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.exams[0].doneDate = '2026-13-45')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.exams[0].name = 5)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.exams[0].babyId = 99)), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});


describe('humor e bem-estar na cópia de segurança', () => {
  it('ida e volta mantém os registros', async () => {
    await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.moods.saveDay(-1, '2026-11-19', { mood: 3, energy: 2, needsHelp: true, notes: 'cansada' });
    const text = await createBackup(db, null);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, text, null);
    expect(await other.moods.toArray()).toEqual(await db.moods.toArray());
  });

  it('cópia da versão 18 (sem humor) continua restaurando e esvazia o atual', async () => {
    await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 18;
    delete envelope.data.moods;
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await other.mother.add({ name: 'Mãe Teste' });
    await other.moods.add({ babyId: -1, date: '2026-11-19', mood: 3, needsHelp: false });
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect(await other.moods.count()).toBe(0);
  });

  it('humor que não é inteiro, data inválida e dono inexistente são recusados', async () => {
    await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.moods.saveDay(-1, '2026-11-19', { mood: 3, needsHelp: false });
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((d) => (d.moods[0].mood = 3.5)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.moods[0].date = '2026-13-45')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.moods[0].needsHelp = 'sim')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.moods[0].babyId = 99)), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});


describe('ordenha e estoque de leite na cópia de segurança', () => {
  it('ida e volta mantém as ordenhas, com o que foi usado e descartado', async () => {
    await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.milk.save({ babyId: -1, dateTime: '2026-11-19T08:00', side: 'LEFT', ml: 100, storage: 'FRIDGE', notes: 'manhã' });
    await repos.milk.save({ babyId: -1, dateTime: '2026-11-18T08:00', side: 'RIGHT', ml: 80, storage: 'FREEZER' });
    await repos.milk.markUsed((await repos.milk.list(-1))[1].id!, '2026-11-19T10:00');
    const text = await createBackup(db, null);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, text, null);
    expect(await other.milkExpressions.toArray()).toEqual(await db.milkExpressions.toArray());
  });

  it('cópia da versão 19 (sem leite) continua restaurando e esvazia a atual', async () => {
    await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 19;
    delete envelope.data.milkExpressions;
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await other.mother.add({ name: 'Mãe Teste' });
    await other.milkExpressions.add({ babyId: -1, dateTime: '2026-11-19T08:00', side: 'LEFT', ml: 100, storage: 'FRIDGE' });
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect(await other.milkExpressions.count()).toBe(0);
  });

  it('lado ou lugar desconhecido, ml que não é inteiro, data inválida e dono inexistente são recusados', async () => {
    await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.milk.save({ babyId: -1, dateTime: '2026-11-19T08:00', side: 'LEFT', ml: 100, storage: 'FRIDGE' });
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((d) => (d.milkExpressions[0].side = 'CIMA')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.milkExpressions[0].storage = 'PORTA')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.milkExpressions[0].ml = 10.5)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.milkExpressions[0].dateTime = '2026-13-45T08:00')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.milkExpressions[0].babyId = 99)), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});


describe('volta ao trabalho na cópia de segurança', () => {
  it('ida e volta mantém a data e a meta de estoque', async () => {
    await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste', returnToWorkDate: '2027-02-01', milkGoalMl: 800 });
    const text = await createBackup(db, null);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, text, null);
    expect(await other.mother.toCollection().first()).toMatchObject({ returnToWorkDate: '2027-02-01', milkGoalMl: 800 });
  });

  it('data inválida e meta que não é inteira são recusadas', async () => {
    await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste', returnToWorkDate: '2027-02-01', milkGoalMl: 800 });
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((d) => (d.mother[0].returnToWorkDate = '2027-13-45')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.mother[0].milkGoalMl = 800.5)), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});


describe('relato de parto na cópia de segurança', () => {
  it('ida e volta mantém o tipo e as respostas do momento', async () => {
    const babyId = await fill(repos);
    await repos.records.saveBirthStory(babyId, '2026-09-01', null, { started: 'De madrugada.', remember: 'A música.' });
    const text = await createBackup(db, null);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, text, null);
    expect((await other.moments.toArray()).find((m) => m.kind === 'BIRTH_STORY')).toMatchObject({ story: { started: 'De madrugada.', remember: 'A música.' } });
  });

  it('tipo desconhecido, resposta que não é texto e resposta desconhecida são recusados', async () => {
    const babyId = await fill(repos);
    await repos.records.saveBirthStory(babyId, '2026-09-01', null, { started: 'De madrugada.' });
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (m: Record<string, any>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data.moments.find((m: Record<string, any>) => m.kind === 'BIRTH_STORY'));
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((m) => (m.kind = 'OUTRO')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((m) => (m.story.started = 5)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((m) => (m.story.segredo = 'x')), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});


describe('cartas e visitas na cópia de segurança', () => {
  it('ida e volta mantém as cartas (com a carta aberta) e as visitas', async () => {
    const babyId = await fill(repos);
    await repos.letters.save({ babyId, writtenAt: '2026-11-19', openOn: '2027-08-19', title: 'Lacrada', text: 'a' });
    await repos.letters.save({ babyId, writtenAt: '2026-11-19', openOn: '2027-01-01', title: 'Aberta', text: 'b', openedAt: '2027-01-02' });
    await repos.visits.save({ babyId, date: '2026-09-05', who: 'Tia Ana', gift: 'Macacão', thanked: true, notes: 'trouxe bolo' });
    const text = await createBackup(db, null);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, text, null);
    expect(await other.letters.toArray()).toEqual(await db.letters.toArray());
    expect(await other.visits.toArray()).toEqual(await db.visits.toArray());
  });

  it('cópia da versão 22 (sem cartas nem visitas) continua restaurando e esvazia as atuais', async () => {
    const babyId = await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 22;
    delete envelope.data.letters;
    delete envelope.data.visits;
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await other.babies.add({ name: 'Antigo', birthDate: '2026-01-01', colorIndex: 0 });
    await other.letters.add({ babyId: 1, writtenAt: '2026-11-19', openOn: '2027-08-19', title: 'A', text: 'a' });
    await other.visits.add({ babyId: 1, date: '2026-09-05', who: 'X', thanked: false });
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect(await other.letters.count()).toBe(0);
    expect(await other.visits.count()).toBe(0);
    expect(babyId).toBeGreaterThan(0);
  });

  it('data inválida, visita sem nome em texto, "agradeci" que não é verdadeiro/falso e dono inexistente são recusados', async () => {
    const babyId = await fill(repos);
    await repos.letters.save({ babyId, writtenAt: '2026-11-19', openOn: '2027-08-19', title: 'A', text: 'a' });
    await repos.visits.save({ babyId, date: '2026-09-05', who: 'Tia Ana', thanked: false });
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((d) => (d.letters[0].openOn = '2027-13-45')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.letters[0].text = 5)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.letters[0].babyId = 99)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.visits[0].who = 5)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.visits[0].thanked = 'sim')), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});


describe('dentes na cópia de segurança', () => {
  it('ida e volta mantém os dentes', async () => {
    const babyId = await fill(repos);
    await repos.teeth.mark(babyId, 51, '2026-08-01');
    await repos.teeth.mark(babyId, 85, '2026-10-01');
    const text = await createBackup(db, null);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, text, null);
    expect(await other.teeth.toArray()).toEqual(await db.teeth.toArray());
  });

  it('cópia da versão 23 (sem dentes) continua restaurando e esvazia os atuais', async () => {
    await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 23;
    delete envelope.data.teeth;
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await other.babies.add({ name: 'Antigo', birthDate: '2026-01-01', colorIndex: 0 });
    await other.teeth.add({ babyId: 1, code: 51, date: '2026-08-01' });
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect(await other.teeth.count()).toBe(0);
  });

  it('código de dente permanente, data inválida e dono inexistente são recusados', async () => {
    const babyId = await fill(repos);
    await repos.teeth.mark(babyId, 51, '2026-08-01');
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad((d) => (d.teeth[0].code = 11)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.teeth[0].code = '51')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.teeth[0].date = '2026-13-45')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (d.teeth[0].babyId = 99)), null)).rejects.toBeInstanceOf(InvalidBackupError);
  });
});


describe('foto do mês e álbum da barriga na cópia de segurança', () => {
  it('ida e volta mantém o momento MONTHLY, a foto do mês e as fotos do álbum da barriga', async () => {
    const babyId = await fill(repos);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.records.saveMonthly(babyId, 2, '2026-11-01', new Blob([new Uint8Array([9, 8, 7])], { type: 'image/jpeg' }));
    await repos.photos.sync(-1, 'BELLY', 112, [], [new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' })]);
    const text = await createBackup(db, null);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, text, null);
    const monthly = (await other.moments.toArray()).filter((m) => m.kind === 'MONTHLY');
    expect(monthly).toHaveLength(1);
    expect(monthly[0]).toMatchObject({ month: 2, title: '2 meses' });
    const belly = (await other.photos.toArray()).filter((p) => p.ownerType === 'BELLY');
    expect(belly).toHaveLength(1);
    expect(belly[0]).toMatchObject({ babyId: -1, ownerId: 112 });
    expect(belly[0].blob.size).toBe(3);
  });

  it('mês de vida fora de 1 a 12, tipo de momento desconhecido e foto do álbum de quem não tem perfil de mãe são recusados', async () => {
    const babyId = await fill(repos);
    await repos.records.saveMonthly(babyId, 2, '2026-11-01', new Blob(['a'], { type: 'image/jpeg' }));
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mutate: (data: Record<string, any[]>) => void) => {
      const copy = JSON.parse(JSON.stringify(base));
      mutate(copy.data);
      return JSON.stringify(copy);
    };
    const monthly = (d: Record<string, any[]>) => d.moments.find((m) => m.kind === 'MONTHLY');
    await expect(restoreBackup(db, bad((d) => (monthly(d).month = 13)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (monthly(d).month = 2.5)), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad((d) => (monthly(d).kind = 'OUTRO')), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(
      restoreBackup(db, bad((d) => d.photos.push({ ...d.photos[0], id: 999, babyId: -1, ownerType: 'BELLY', ownerId: 112 })), null),
    ).rejects.toBeInstanceOf(InvalidBackupError);
  });

  it('cópia de antes do mesversário (momento sem kind MONTHLY nem month) continua restaurando', async () => {
    await fill(repos);
    const envelope = JSON.parse(await createBackup(db, null));
    envelope.version = 24;
    for (const m of envelope.data.moments) {
      delete m.kind;
      delete m.month;
    }
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, JSON.stringify(envelope), null);
    expect(await other.moments.count()).toBeGreaterThan(0);
  });
});


describe('áudio e vídeo na cópia de segurança', () => {
  const clip = (type: string, bytes: number[]) => new Blob([new Uint8Array(bytes)], { type });

  it('ida e volta mantém áudio e vídeo (inclusive o tipo com codec) e a foto', async () => {
    const babyId = await fill(repos);
    const momentId = await repos.records.saveMoment({ babyId, dateTime: '2026-11-03T10:00', title: 'Com áudio e vídeo' });
    await repos.photos.sync(babyId, 'MOMENT', momentId, [], [clip('audio/webm;codecs=opus', [1, 2, 3, 4]), clip('video/mp4', [9, 8, 7, 6, 5])]);
    const text = await createBackup(db, null);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, text, null);
    const back = (await other.photos.toArray()).filter((p) => p.ownerType === 'MOMENT' && p.ownerId === momentId);
    expect(back.map((p) => [p.blob.type, p.blob.size]).sort()).toEqual([
      ['audio/webm;codecs=opus', 4],
      ['video/mp4', 5],
    ]);
    expect((await other.photos.toArray()).length).toBe((await db.photos.toArray()).length);
  });

  it('"sem vídeos" tira só os vídeos: a foto e o áudio continuam, e a cópia fica menor', async () => {
    const babyId = await fill(repos);
    const momentId = await repos.records.saveMoment({ babyId, dateTime: '2026-11-03T10:00', title: 'Com mídia' });
    await repos.photos.sync(babyId, 'MOMENT', momentId, [], [clip('audio/webm', [1, 2, 3]), clip('video/webm', Array.from({ length: 5000 }, (_, i) => i % 250))]);
    const full = await createBackup(db, null);
    const light = await createBackup(db, null, undefined, undefined, { withoutVideos: true });
    expect(light.length).toBeLessThan(full.length);
    const other = new CrescerBemDB(`teste-${Math.random()}`);
    await other.open();
    await restoreBackup(other, light, null);
    const kinds = (await other.photos.toArray()).map((p) => p.blob.type.split('/')[0]).sort();
    expect(kinds).toContain('audio');
    expect(kinds).toContain('image');
    expect(kinds).not.toContain('video');
    // Os vídeos continuam no aparelho de origem.
    expect((await db.photos.toArray()).some((p) => p.blob.type.startsWith('video/'))).toBe(true);
  });

  it('tipo de arquivo que não é foto, áudio nem vídeo, ou com texto estranho, é recusado', async () => {
    const babyId = await fill(repos);
    const momentId = await repos.records.saveMoment({ babyId, dateTime: '2026-11-03T10:00', title: 'Mídia' });
    await repos.photos.sync(babyId, 'MOMENT', momentId, [], [clip('audio/webm', [1, 2, 3])]);
    const base = JSON.parse(await createBackup(db, null));
    const bad = (mime: string) => {
      const copy = JSON.parse(JSON.stringify(base));
      copy.data.photos[copy.data.photos.length - 1].mime = mime;
      return JSON.stringify(copy);
    };
    await expect(restoreBackup(db, bad('application/pdf'), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad('text/html'), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad('video/mp4;<script>alert(1)</script>'), null)).rejects.toBeInstanceOf(InvalidBackupError);
    await expect(restoreBackup(db, bad('audio/webm;codecs=opus'), null)).resolves.toBeDefined();
  });
});
