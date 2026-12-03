// @vitest-environment node
// Marcas de gravação (uid, updatedAt), migração para a versão 4 do banco e lixeira. Dados fictícios.

import Dexie from 'dexie';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CrescerBemDB, newUid } from './db';
import { createRepos } from './repo';
import { MOTHER_OWNER, type MedicationDose } from '../domain/types';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});

let db: CrescerBemDB;
let repos: ReturnType<typeof createRepos>;
let babyId: number;

beforeEach(async () => {
  store.clear();
  db = new CrescerBemDB(`teste-${Math.random()}`);
  await db.open();
  repos = createRepos(db);
  babyId = await repos.babies.save({ name: 'Bebê Teste', birthDate: '2026-09-01', colorIndex: 0 });
});

const moment = (title = 'Primeiro sorriso') => ({ babyId, dateTime: '2026-11-01T10:00', title });

describe('marcas de gravação', () => {
  it('registro novo ganha uid e updatedAt', async () => {
    const id = await repos.records.saveMoment(moment());
    const row = (await db.moments.get(id)) as { uid?: string; updatedAt?: number };
    expect(row.uid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(row.updatedAt).toBeGreaterThan(0);
  });

  it('editar mantém o uid e renova o updatedAt', async () => {
    const id = await repos.records.saveMoment(moment());
    const first = (await db.moments.get(id)) as { uid?: string; updatedAt?: number };
    await new Promise((r) => setTimeout(r, 5));
    await repos.records.saveMoment({ ...(await repos.records.getMoment(id))!, title: 'Outro título' });
    const second = (await db.moments.get(id)) as { uid?: string; updatedAt?: number; title: string };
    expect(second.title).toBe('Outro título');
    expect(second.uid).toBe(first.uid);
    expect(second.updatedAt!).toBeGreaterThan(first.updatedAt!);
  });

  it('gravar a linha inteira sem o uid não o perde', async () => {
    const id = await repos.records.saveMoment(moment());
    const first = (await db.moments.get(id)) as { uid?: string };
    await db.moments.put({ id, ...moment('Sem uid') }); // um formulário que montou o objeto do zero
    expect(((await db.moments.get(id)) as { uid?: string }).uid).toBe(first.uid);
  });

  it('dois registros nunca repetem o uid, e o uid de uma cópia restaurada é mantido', async () => {
    expect(newUid()).not.toBe(newUid());
    const id = await db.moments.add({ ...moment(), uid: 'u-antigo', updatedAt: 1234 } as never);
    expect(await db.moments.get(id)).toMatchObject({ uid: 'u-antigo', updatedAt: 1234 });
  });
});

describe('migração do banco da versão 3 para a 4', () => {
  it('preenche uid e updatedAt dos registros que já existiam e cria a lixeira', async () => {
    const name = `migracao-${Math.random()}`;
    // O banco como estava na versão 3 (as mesmas tabelas e índices de antes).
    const old = new Dexie(name);
    old.version(1).stores({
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
    old.version(2).stores({ mother: '++id', pregnancies: '++id, status' });
    old.version(3).stores({ milestones: '++id, babyId, key', checklist: '++id, list', trackers: '++id, kind, startedAt' });
    await old.open();
    await old.table('babies').add({ name: 'Bebê Antigo', birthDate: '2026-01-01', colorIndex: 2 });
    await old.table('moments').bulkAdd([
      { babyId: 1, dateTime: '2026-02-01T10:00', title: 'A' },
      { babyId: 1, dateTime: '2026-02-02T10:00', title: 'B' },
    ]);
    await old.table('checklist').add({ list: 'HOME', key: 'casa-troca', done: true });
    old.close();

    const upgraded = new CrescerBemDB(name);
    await upgraded.open();
    const moments = (await upgraded.moments.toArray()) as { title: string; uid?: string; updatedAt?: number }[];
    expect(moments.map((m) => m.title)).toEqual(['A', 'B']); // nada se perdeu
    expect(moments.every((m) => !!m.uid && !!m.updatedAt)).toBe(true);
    expect(new Set(moments.map((m) => m.uid)).size).toBe(2);
    expect(((await upgraded.babies.toArray())[0] as { uid?: string }).uid).toBeTruthy();
    expect(((await upgraded.checklist.toArray())[0] as { uid?: string; done: boolean }).done).toBe(true);
    expect(await upgraded.trash.count()).toBe(0);
    upgraded.close();
  });
});

describe('lixeira', () => {
  it('apagar tira o registro da tabela e o guarda na lixeira, com a data e o texto', async () => {
    const id = await repos.records.saveGrowth({ babyId, date: '2026-11-05', type: 'WEIGHT', value: 5.2 });
    const trashIds = await repos.records.delete('GROWTH', id);
    expect(trashIds).toHaveLength(1);
    expect(await repos.records.getGrowth(id)).toBeUndefined();
    const [item] = await repos.trash.list();
    expect(item).toMatchObject({ type: 'GROWTH', recordId: id, babyId, label: 'Peso: 5,200 kg (05/11/2026)' });
    expect(item.deletedAt).toBeGreaterThan(0);
  });

  it('restaurar devolve a linha com o mesmo id e as mesmas fotos', async () => {
    const id = await repos.records.saveMoment(moment());
    await repos.photos.sync(babyId, 'MOMENT', id, [], [new Blob(['a']), new Blob(['b'])]);
    const before = (await db.moments.get(id)) as { uid?: string };
    const photoIds = (await repos.photos.forOwner('MOMENT', id)).map((p) => p.id);

    const trashIds = await repos.records.delete('MOMENT', id);
    expect(await db.photos.count()).toBe(0);

    expect(await repos.trash.restore(trashIds)).toBe(1);
    expect(await repos.records.getMoment(id)).toMatchObject({ id, title: 'Primeiro sorriso' });
    expect(((await db.moments.get(id)) as { uid?: string }).uid).toBe(before.uid); // o uid sobrevive
    expect((await repos.photos.forOwner('MOMENT', id)).map((p) => p.id)).toEqual(photoIds);
    expect(await repos.trash.count()).toBe(0);
  });

  it('não restaura por cima de outro registro que ocupou o id', async () => {
    const id = await repos.records.saveMoment(moment('Original'));
    const trashIds = await repos.records.delete('MOMENT', id);
    await db.moments.add({ id, ...moment('Outro') });
    expect(await repos.trash.restore(trashIds)).toBe(0);
    expect((await repos.records.getMoment(id))!.title).toBe('Outro');
    expect(await repos.trash.count()).toBe(1); // continua na lixeira
  });

  it('apagar as doses seguintes de uma série entra na lixeira e volta de uma vez só', async () => {
    const dose = (hour: number): MedicationDose => ({
      babyId,
      name: 'Remédio Teste',
      scheduledAt: `2026-11-18T${String(hour).padStart(2, '0')}:00`,
      status: 'SCHEDULED',
      seriesId: 1,
    });
    const ids = await repos.records.saveMedicationDoses([dose(8), dose(12), dose(16)]);
    const first = (await repos.records.getMedication(ids[0]))!;
    const following = await repos.records.deleteFollowingInSeries(first);
    expect(await db.medications.count()).toBe(1);
    expect(await repos.trash.restore(following)).toBe(2);
    expect(await db.medications.count()).toBe(3);
  });

  it('apagar um registro que não existe não faz nada', async () => {
    expect(await repos.records.delete('MOMENT', 999)).toEqual([]);
    expect(await repos.trash.count()).toBe(0);
  });

  it('bebê não vai para a lixeira', async () => {
    await expect(repos.records.delete('BABY', babyId)).rejects.toThrow();
  });

  it('limpa só o que passou de 30 dias', async () => {
    const a = await repos.records.saveMoment(moment('Velho'));
    const b = await repos.records.saveMoment(moment('Recente'));
    await repos.records.delete('MOMENT', a);
    await repos.records.delete('MOMENT', b);
    const day = 24 * 60 * 60 * 1000;
    const now = Date.now();
    const [recent, old] = await repos.trash.list();
    await db.trash.update(old.id!, { deletedAt: now - 31 * day });
    await db.trash.update(recent.id!, { deletedAt: now - 29 * day });
    expect(await repos.trash.purgeExpired(now)).toBe(1);
    expect((await repos.trash.list()).map((t) => t.recordId)).toEqual([b]);
  });

  it('apagar de vez e esvaziar', async () => {
    for (const title of ['x', 'y', 'z']) await repos.records.delete('MOMENT', await repos.records.saveMoment(moment(title)));
    const [first] = await repos.trash.list();
    await repos.trash.purge([first.id!]);
    expect(await repos.trash.count()).toBe(2);
    await repos.trash.empty();
    expect(await repos.trash.count()).toBe(0);
  });

  it('excluir o bebê leva junto o que dele estava na lixeira, e só dele', async () => {
    const other = await repos.babies.save({ name: 'Outro', birthDate: '2026-08-01', colorIndex: 1 });
    await repos.records.delete('MOMENT', await repos.records.saveMoment(moment()));
    await repos.records.delete('MOMENT', await repos.records.saveMoment({ ...moment(), babyId: other }));
    await repos.babies.delete((await repos.babies.get(babyId))!);
    expect((await repos.trash.list()).map((t) => t.babyId)).toEqual([other]);
  });

  it('apagar a gestação e o perfil da mãe leva junto a lixeira dela', async () => {
    await repos.mother.save({ name: 'Mãe Teste' });
    const mine = await repos.records.saveMoment({ ...moment(), babyId: MOTHER_OWNER });
    await repos.records.delete('MOMENT', mine);
    await repos.records.delete('MOMENT', await repos.records.saveMoment(moment()));
    await repos.pregnancies.deleteAll();
    expect((await repos.trash.list()).map((t) => t.babyId)).toEqual([babyId]);
  });

  it('apagar todos os dados esvazia a lixeira', async () => {
    await repos.records.delete('MOMENT', await repos.records.saveMoment(moment()));
    await repos.eraseEverything();
    expect(await repos.trash.count()).toBe(0);
  });
});
