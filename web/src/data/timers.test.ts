// @vitest-environment node
// Cronômetros guardados no banco: só um por tipo e perfil, sobrevivem a reabrir, e a mamada vira registro. Dados fictícios.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CrescerBemDB } from './db';
import { createRepos } from './repo';
import { pause, resume, switchSide } from '../domain/timers';
import { MOTHER_OWNER } from '../domain/types';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});

const MIN = 60_000;
const T0 = new Date(2026, 10, 19, 14, 30).getTime();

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

describe('cronômetros', () => {
  it('começar de novo devolve o que já estava contando (só um por tipo e perfil)', async () => {
    const first = await repos.timers.start('BREASTFEEDING', babyId, T0, 'LEFT');
    const again = await repos.timers.start('BREASTFEEDING', babyId, T0 + 5 * MIN, 'RIGHT');
    expect(again.id).toBe(first.id);
    expect(again.startedAt).toBe(T0);
    expect(await db.timers.count()).toBe(1);
  });

  it('tipos e perfis diferentes têm cronômetros separados', async () => {
    await repos.timers.start('BREASTFEEDING', babyId, T0, 'LEFT');
    await repos.timers.start('SLEEP', babyId, T0);
    await repos.timers.start('SLEEP', MOTHER_OWNER, T0);
    expect(await db.timers.count()).toBe(3);
    expect((await repos.timers.active('SLEEP', MOTHER_OWNER))?.babyId).toBe(MOTHER_OWNER);
    expect(await repos.timers.active('TUMMY_TIME', babyId)).toBeUndefined();
  });

  it('pausa, continuar e trocar de lado são gravados e lidos de volta', async () => {
    let s = await repos.timers.start('BREASTFEEDING', babyId, T0, 'LEFT');
    s = switchSide(s, T0 + 6 * MIN, 'RIGHT');
    s = pause(s, T0 + 9 * MIN);
    s = resume(s, T0 + 20 * MIN);
    await repos.timers.save(s);
    const back = (await repos.timers.active('BREASTFEEDING', babyId))!;
    expect(back.segments).toHaveLength(3);
    expect(back.segments.map((x) => x.side)).toEqual(['LEFT', 'RIGHT', 'RIGHT']);
  });

  it('terminar a mamada grava o registro com a hora do começo e some com o cronômetro', async () => {
    let s = await repos.timers.start('BREASTFEEDING', babyId, T0, 'LEFT');
    s = switchSide(s, T0 + 7 * MIN, 'RIGHT');
    await repos.timers.save(s);
    const { feedingId, result } = await repos.timers.finishBreastfeeding(s, T0 + 12 * MIN);
    expect(result).toEqual({ breastSide: 'BOTH', durationMinutes: 12, leftMinutes: 7, rightMinutes: 5 });
    expect(await repos.records.getFeeding(feedingId)).toMatchObject({
      babyId,
      dateTime: '2026-11-19T14:30',
      type: 'BREAST_MILK',
      breastSide: 'BOTH',
      durationMinutes: 12,
      leftMinutes: 7,
      rightMinutes: 5,
      firstTime: false,
    });
    expect(await db.timers.count()).toBe(0);
  });

  it('descartar não registra nada', async () => {
    const s = await repos.timers.start('SLEEP', babyId, T0);
    await repos.timers.discard(s.id!);
    expect(await db.timers.count()).toBe(0);
    expect(await db.feedings.count()).toBe(0);
  });

  it('excluir o bebê, apagar o perfil da mãe e apagar tudo levam os cronômetros', async () => {
    const other = await repos.babies.save({ name: 'Outro', birthDate: '2026-08-01', colorIndex: 1 });
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.timers.start('SLEEP', babyId, T0);
    await repos.timers.start('SLEEP', other, T0);
    await repos.timers.start('PELVIC_FLOOR', MOTHER_OWNER, T0);

    await repos.babies.delete((await repos.babies.get(babyId))!);
    expect((await db.timers.toArray()).map((t) => t.babyId).sort()).toEqual([MOTHER_OWNER, other].sort());
    await repos.pregnancies.deleteAll();
    expect((await db.timers.toArray()).map((t) => t.babyId)).toEqual([other]);
    await repos.eraseEverything();
    expect(await db.timers.count()).toBe(0);
  });

  it('o cronômetro não entra na cópia de segurança', async () => {
    const { createBackup } = await import('../backup/backup');
    await repos.timers.start('SLEEP', babyId, T0);
    expect(await createBackup(db, null)).not.toContain('timers');
  });
});

describe('sono', () => {
  it('"acordou" grava o período da hora em que dormiu até agora e some com o cronômetro', async () => {
    const session = await repos.timers.start('SLEEP', babyId, T0);
    const { sleepId, minutes } = await repos.timers.finishSleep(session, T0 + 95 * MIN);
    expect(minutes).toBe(95);
    expect(await repos.records.getSleep(sleepId)).toMatchObject({ babyId, start: '2026-11-19T14:30', end: '2026-11-19T16:05' });
    expect(await db.timers.count()).toBe(0);
  });

  it('sono de menos de 1 minuto vale 1 minuto (o registro precisa terminar depois de começar)', async () => {
    const session = await repos.timers.start('SLEEP', babyId, T0);
    const { sleepId, minutes } = await repos.timers.finishSleep(session, T0 + 20_000);
    expect(minutes).toBe(1);
    expect(await repos.records.getSleep(sleepId)).toMatchObject({ start: '2026-11-19T14:30', end: '2026-11-19T14:31' });
  });

  it('lista do mais recente para o mais antigo e cada perfil vê só o seu', async () => {
    await repos.records.saveSleep({ babyId, start: '2026-11-18T13:00', end: '2026-11-18T14:00' });
    await repos.records.saveSleep({ babyId, start: '2026-11-19T13:00', end: '2026-11-19T14:00' });
    await repos.records.saveSleep({ babyId: MOTHER_OWNER, start: '2026-11-19T22:00', end: '2026-11-20T05:00' });
    expect((await repos.records.listSleeps(babyId)).map((s) => s.start)).toEqual(['2026-11-19T13:00', '2026-11-18T13:00']);
    expect(await repos.records.listSleeps(MOTHER_OWNER)).toHaveLength(1);
  });

  it('entra na linha do tempo do dia e no relatório, e vai para a lixeira e volta', async () => {
    const id = await repos.records.saveSleep({ babyId, start: '2026-11-19T13:00', end: '2026-11-19T14:20' });
    const items = await repos.timeline.range(babyId, '2026-11-19', '2026-11-19', '2026-11-19');
    expect(items.find((i) => i.type === 'SLEEP')).toMatchObject({ id, time: '13:00', title: 'Sono' });
    const report = await repos.timeline.loadReportData(babyId, '2026-11-19', '2026-11-19', false);
    expect(report.sleeps).toHaveLength(1);

    const trashIds = await repos.records.delete('SLEEP', id);
    expect(await repos.records.getSleep(id)).toBeUndefined();
    expect((await repos.trash.list())[0]).toMatchObject({ type: 'SLEEP', label: expect.stringContaining('Sono') });
    expect(await repos.trash.restore(trashIds)).toBe(1);
    expect(await repos.records.getSleep(id)).toBeDefined();
  });

  it('excluir o bebê leva o sono dele', async () => {
    await repos.records.saveSleep({ babyId, start: '2026-11-19T13:00', end: '2026-11-19T14:00' });
    await repos.babies.delete((await repos.babies.get(babyId))!);
    expect(await db.sleeps.count()).toBe(0);
  });
});

describe('fraldas', () => {
  it('lista da mais recente para a mais antiga, e cada perfil vê só as suas', async () => {
    await repos.records.saveDiaper({ babyId, dateTime: '2026-11-19T08:00', pee: true, poop: false });
    await repos.records.saveDiaper({ babyId, dateTime: '2026-11-19T11:00', pee: true, poop: true, stoolColor: 'YELLOW' });
    await repos.records.saveDiaper({ babyId: MOTHER_OWNER, dateTime: '2026-11-19T12:00', pee: true, poop: false });
    expect((await repos.records.listDiapers(babyId)).map((d) => d.dateTime)).toEqual(['2026-11-19T11:00', '2026-11-19T08:00']);
    expect(await repos.records.listDiapers(MOTHER_OWNER)).toHaveLength(1);
  });

  it('entra na linha do tempo e no relatório, e vai para a lixeira e volta', async () => {
    const id = await repos.records.saveDiaper({ babyId, dateTime: '2026-11-19T11:00', pee: true, poop: true, stoolColor: 'GREEN', stoolConsistency: 'LIQUID' });
    const items = await repos.timeline.range(babyId, '2026-11-19', '2026-11-19', '2026-11-19');
    expect(items.find((i) => i.type === 'DIAPER')).toMatchObject({ id, time: '11:00', detail: 'Xixi e cocô · esverdeada · líquida' });
    expect((await repos.timeline.loadReportData(babyId, '2026-11-19', '2026-11-19', false)).diapers).toHaveLength(1);

    const trashIds = await repos.records.delete('DIAPER', id);
    expect(await repos.records.getDiaper(id)).toBeUndefined();
    expect((await repos.trash.list())[0]).toMatchObject({ type: 'DIAPER', label: expect.stringContaining('Fralda') });
    expect(await repos.trash.restore(trashIds)).toBe(1);
    expect(await repos.records.getDiaper(id)).toMatchObject({ stoolColor: 'GREEN' });
  });

  it('excluir o bebê leva as fraldas dele', async () => {
    await repos.records.saveDiaper({ babyId, dateTime: '2026-11-19T11:00', pee: true, poop: false });
    await repos.babies.delete((await repos.babies.get(babyId))!);
    expect(await db.diapers.count()).toBe(0);
  });
});

describe('temperatura', () => {
  it('lista da mais recente para a mais antiga, e cada perfil vê só a sua', async () => {
    await repos.records.saveTemperature({ babyId, dateTime: '2026-11-19T08:00', celsius: 36.8 });
    await repos.records.saveTemperature({ babyId, dateTime: '2026-11-19T14:00', celsius: 38.1, notes: 'depois da vacina' });
    await repos.records.saveTemperature({ babyId: MOTHER_OWNER, dateTime: '2026-11-19T12:00', celsius: 36.5 });
    expect((await repos.records.listTemperatures(babyId)).map((t) => t.celsius)).toEqual([38.1, 36.8]);
    expect(await repos.records.listTemperatures(MOTHER_OWNER)).toHaveLength(1);
  });

  it('entra na linha do tempo e no relatório, e vai para a lixeira e volta', async () => {
    const id = await repos.records.saveTemperature({ babyId, dateTime: '2026-11-19T14:00', celsius: 38.1 });
    const items = await repos.timeline.range(babyId, '2026-11-19', '2026-11-19', '2026-11-19');
    expect(items.find((i) => i.type === 'TEMPERATURE')).toMatchObject({ id, time: '14:00', title: 'Temperatura: 38,1 °C' });
    expect((await repos.timeline.loadReportData(babyId, '2026-11-19', '2026-11-19', false)).temperatures).toHaveLength(1);

    const trashIds = await repos.records.delete('TEMPERATURE', id);
    expect(await repos.records.getTemperature(id)).toBeUndefined();
    expect((await repos.trash.list())[0]).toMatchObject({ type: 'TEMPERATURE', label: expect.stringContaining('38,1') });
    expect(await repos.trash.restore(trashIds)).toBe(1);
    expect(await repos.records.getTemperature(id)).toMatchObject({ celsius: 38.1 });
  });

  it('excluir o bebê leva as temperaturas dele', async () => {
    await repos.records.saveTemperature({ babyId, dateTime: '2026-11-19T14:00', celsius: 38.1 });
    await repos.babies.delete((await repos.babies.get(babyId))!);
    expect(await db.temperatures.count()).toBe(0);
  });
});

describe('atividades (barriga para baixo)', () => {
  it('terminar grava a sessão com o tipo do cronômetro e some com o cronômetro', async () => {
    const session = await repos.timers.start('TUMMY_TIME', babyId, T0);
    const { activityId, minutes } = await repos.timers.finishActivity(session, T0 + 6 * MIN);
    expect(minutes).toBe(6);
    expect(await repos.records.getActivity(activityId)).toMatchObject({ babyId, kind: 'TUMMY_TIME', start: '2026-11-19T14:30', end: '2026-11-19T14:36' });
    expect(await db.timers.count()).toBe(0);
  });

  it('sessão de menos de 1 minuto vale 1 minuto no registro', async () => {
    const session = await repos.timers.start('TUMMY_TIME', babyId, T0);
    const { activityId } = await repos.timers.finishActivity(session, T0 + 15_000);
    expect(await repos.records.getActivity(activityId)).toMatchObject({ start: '2026-11-19T14:30', end: '2026-11-19T14:31' });
  });

  it('lista por tipo, da mais recente para a mais antiga; cada perfil vê só o seu', async () => {
    await repos.records.saveActivity({ babyId, kind: 'TUMMY_TIME', start: '2026-11-19T09:00', end: '2026-11-19T09:05' });
    await repos.records.saveActivity({ babyId, kind: 'TUMMY_TIME', start: '2026-11-19T15:00', end: '2026-11-19T15:04' });
    await repos.records.saveActivity({ babyId: MOTHER_OWNER, kind: 'PELVIC_FLOOR', start: '2026-11-19T10:00', end: '2026-11-19T10:05' });
    expect((await repos.records.listActivities(babyId, 'TUMMY_TIME')).map((a) => a.start)).toEqual(['2026-11-19T15:00', '2026-11-19T09:00']);
    expect(await repos.records.listActivities(babyId, 'PELVIC_FLOOR')).toHaveLength(0);
    expect(await repos.records.listActivities(MOTHER_OWNER)).toHaveLength(1);
  });

  it('entra na linha do tempo e no relatório, e vai para a lixeira e volta; some com o bebê', async () => {
    const id = await repos.records.saveActivity({ babyId, kind: 'TUMMY_TIME', start: '2026-11-19T09:00', end: '2026-11-19T09:05' });
    const items = await repos.timeline.range(babyId, '2026-11-19', '2026-11-19', '2026-11-19');
    expect(items.find((i) => i.type === 'ACTIVITY')).toMatchObject({ id, time: '09:00', title: 'Barriga para baixo' });
    expect((await repos.timeline.loadReportData(babyId, '2026-11-19', '2026-11-19', false)).activities).toHaveLength(1);
    const trashIds = await repos.records.delete('ACTIVITY', id);
    expect(await repos.records.getActivity(id)).toBeUndefined();
    expect(await repos.trash.restore(trashIds)).toBe(1);
    await repos.babies.delete((await repos.babies.get(babyId))!);
    expect(await db.activities.count()).toBe(0);
  });
});

