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



describe('rotina diária', () => {
  it('acrescenta no fim, recusa vazio, repetido e lista cheia', async () => {
    expect(await repos.routine.add(babyId, '  ')).toBeNull();
    const a = await repos.routine.add(babyId, 'Banho');
    const b = await repos.routine.add(babyId, 'Passeio');
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(await repos.routine.add(babyId, 'banho')).toBeNull(); // repetido
    expect((await repos.routine.items(babyId)).map((i) => [i.text, i.order])).toEqual([
      ['Banho', 1],
      ['Passeio', 2],
    ]);
    for (let i = 0; i < 18; i++) await repos.routine.add(babyId, 'Hábito ' + i);
    expect((await repos.routine.items(babyId)).length).toBe(20);
    expect(await repos.routine.add(babyId, 'Mais um')).toBeNull(); // lista cheia
  });

  it('muda a ordem trocando com o vizinho e não passa dos extremos', async () => {
    const a = (await repos.routine.add(babyId, 'A'))!;
    const b = (await repos.routine.add(babyId, 'B'))!;
    const c = (await repos.routine.add(babyId, 'C'))!;
    await repos.routine.move(c, -1);
    expect((await repos.routine.items(babyId)).map((i) => i.text)).toEqual(['A', 'C', 'B']);
    await repos.routine.move(a, -1); // já é o primeiro
    await repos.routine.move(b, 1); // já é o último
    expect((await repos.routine.items(babyId)).map((i) => i.text)).toEqual(['A', 'C', 'B']);
    await repos.routine.move(a, 1);
    expect((await repos.routine.items(babyId)).map((i) => i.text)).toEqual(['C', 'A', 'B']);
  });

  it('renomear recusa vazio e nome de outro item, e aceita o próprio nome', async () => {
    const a = (await repos.routine.add(babyId, 'Banho'))!;
    await repos.routine.add(babyId, 'Passeio');
    expect(await repos.routine.rename(a, 'passeio')).toBe(false);
    expect(await repos.routine.rename(a, '   ')).toBe(false);
    expect(await repos.routine.rename(a, 'Banho')).toBe(true);
    expect(await repos.routine.rename(a, 'Banho de sol')).toBe(true);
    expect((await repos.routine.items(babyId))[0].text).toBe('Banho de sol');
  });

  it('marcar e desmarcar o dia, sem duplicar, e esconder guarda o histórico', async () => {
    const id = (await repos.routine.add(babyId, 'Banho'))!;
    const item = (await repos.routine.items(babyId))[0];
    await repos.routine.setDone(item, '2026-11-19', true);
    await repos.routine.setDone(item, '2026-11-19', true);
    await repos.routine.setDone(item, '2026-11-18', true);
    expect(await repos.routine.checks(babyId, '2026-11-19', '2026-11-19')).toHaveLength(1);
    expect(await repos.routine.checks(babyId, '2026-11-01', '2026-11-30')).toHaveLength(2);
    await repos.routine.setDone(item, '2026-11-19', false);
    expect(await repos.routine.checks(babyId, '2026-11-19', '2026-11-19')).toHaveLength(0);
    await repos.routine.setActive(id, false);
    expect((await repos.routine.items(babyId))[0].active).toBe(false);
    expect(await repos.routine.checks(babyId, '2026-11-18', '2026-11-18')).toHaveLength(1);
  });

  it('apagar o item leva o histórico dele; cada perfil vê só a sua rotina', async () => {
    await repos.routine.add(MOTHER_OWNER, 'Caminhada');
    const id = (await repos.routine.add(babyId, 'Banho'))!;
    const item = (await repos.routine.items(babyId))[0];
    const other = (await repos.routine.items(MOTHER_OWNER))[0];
    await repos.routine.setDone(item, '2026-11-19', true);
    await repos.routine.setDone(other, '2026-11-19', true);
    expect((await repos.routine.items(babyId)).map((i) => i.text)).toEqual(['Banho']);
    await repos.routine.remove(id);
    expect(await repos.routine.items(babyId)).toEqual([]);
    expect(await db.routineChecks.count()).toBe(1); // sobrou só a da mãe
  });

  it('excluir o bebê leva a rotina dele, e apagar o perfil da mãe leva a dela', async () => {
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.routine.add(babyId, 'Banho');
    await repos.routine.setDone((await repos.routine.items(babyId))[0], '2026-11-19', true);
    await repos.routine.add(MOTHER_OWNER, 'Caminhada');
    await repos.babies.delete((await repos.babies.get(babyId))!);
    expect(await db.routineItems.count()).toBe(1);
    expect(await db.routineChecks.count()).toBe(0);
    await repos.pregnancies.deleteAll();
    expect(await db.routineItems.count()).toBe(0);
  });
});


describe('alergias', () => {
  it('acrescenta limpo, recusa vazio e repetido, e lista por nome', async () => {
    expect(await repos.allergies.add(babyId, { kind: 'FOOD', name: '   ' })).toBeNull();
    expect(await repos.allergies.add(babyId, { kind: 'MEDICATION', name: 'Penicilina', reaction: 'manchas' })).not.toBeNull();
    expect(await repos.allergies.add(babyId, { kind: 'MEDICATION', name: 'penicilina' })).toBeNull(); // repetida
    expect(await repos.allergies.add(babyId, { kind: 'FOOD', name: 'Penicilina' })).not.toBeNull(); // outro tipo
    await repos.allergies.add(babyId, { kind: 'FOOD', name: 'Ácaro' });
    expect((await repos.allergies.list(babyId)).map((a) => a.name)).toEqual(['Ácaro', 'Penicilina', 'Penicilina']);
  });

  it('editar recusa vazio e repetido, e aceita os mesmos dados do próprio item', async () => {
    const a = (await repos.allergies.add(babyId, { kind: 'FOOD', name: 'Ovo' }))!;
    await repos.allergies.add(babyId, { kind: 'FOOD', name: 'Leite' });
    expect(await repos.allergies.update(a, { kind: 'FOOD', name: 'leite' })).toBe(false);
    expect(await repos.allergies.update(a, { kind: 'FOOD', name: '  ' })).toBe(false);
    expect(await repos.allergies.update(a, { kind: 'FOOD', name: 'Ovo', reaction: 'vômito' })).toBe(true);
    expect((await repos.allergies.list(babyId)).find((x) => x.id === a)?.reaction).toBe('vômito');
    expect(await repos.allergies.update(999, { kind: 'FOOD', name: 'Qualquer' })).toBe(false);
  });

  it('apagar tira só aquela; cada perfil vê só as suas', async () => {
    const a = (await repos.allergies.add(babyId, { kind: 'FOOD', name: 'Ovo' }))!;
    await repos.allergies.add(MOTHER_OWNER, { kind: 'MEDICATION', name: 'Dipirona' });
    await repos.allergies.remove(a);
    expect(await repos.allergies.list(babyId)).toEqual([]);
    expect((await repos.allergies.list(MOTHER_OWNER)).map((x) => x.name)).toEqual(['Dipirona']);
  });

  it('as alergias entram no relatório do perfil, de qualquer período', async () => {
    await repos.allergies.add(babyId, { kind: 'MEDICATION', name: 'Penicilina' });
    const data = await repos.timeline.loadReportData(babyId, '2026-11-19', '2026-11-19', false);
    expect(data.allergies?.map((a) => a.name)).toEqual(['Penicilina']);
  });

  it('excluir o bebê leva as alergias dele, e apagar o perfil da mãe leva as dela', async () => {
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.allergies.add(babyId, { kind: 'FOOD', name: 'Ovo' });
    await repos.allergies.add(MOTHER_OWNER, { kind: 'MEDICATION', name: 'Dipirona' });
    await repos.babies.delete((await repos.babies.get(babyId))!);
    expect(await db.allergies.count()).toBe(1);
    await repos.pregnancies.deleteAll();
    expect(await db.allergies.count()).toBe(0);
  });
});


describe('contatos', () => {
  it('acrescenta limpo, recusa nome vazio e telefone inválido, e lista com a ordem do app', async () => {
    expect(await repos.contacts.add({ kind: 'OTHER', name: ' ' })).toEqual({ error: 'Digite o nome do contato.' });
    expect('error' in (await repos.contacts.add({ kind: 'OTHER', name: 'Ana', phone: 'abc' }))).toBe(true);
    await repos.contacts.add({ kind: 'PEDIATRICIAN', name: 'Dra. Bia', phone: '(11) 91234-5678' });
    await repos.contacts.add({ kind: 'MATERNITY', name: 'Maternidade A', address: 'Rua das Flores, 10' });
    expect((await repos.contacts.list()).map((c) => c.name)).toEqual(['Maternidade A', 'Dra. Bia']);
  });

  it('a lista aceita até 40 contatos', async () => {
    for (let i = 0; i < 40; i++) await repos.contacts.add({ kind: 'OTHER', name: 'Contato ' + i });
    expect(await repos.contacts.add({ kind: 'OTHER', name: 'Mais um' })).toEqual({ error: 'A lista aceita até 40 contatos.' });
  });

  it('escolher a maternidade: só uma de cada vez, só para o tipo maternidade, e escolher de novo tira a escolha', async () => {
    const a = (await repos.contacts.add({ kind: 'MATERNITY', name: 'Maternidade A' })) as { id: number };
    const b = (await repos.contacts.add({ kind: 'MATERNITY', name: 'Maternidade B' })) as { id: number };
    const p = (await repos.contacts.add({ kind: 'PEDIATRICIAN', name: 'Dra. Bia' })) as { id: number };
    await repos.contacts.toggleChosenMaternity(a.id);
    await repos.contacts.toggleChosenMaternity(b.id);
    expect((await repos.contacts.list()).filter((c) => c.chosen).map((c) => c.name)).toEqual(['Maternidade B']);
    await repos.contacts.toggleChosenMaternity(p.id); // pediatra não vira maternidade escolhida
    expect((await repos.contacts.list()).filter((c) => c.chosen).map((c) => c.name)).toEqual(['Maternidade B']);
    await repos.contacts.toggleChosenMaternity(b.id);
    expect((await repos.contacts.list()).filter((c) => c.chosen)).toEqual([]);
  });

  it('editar troca os dados; mudar o tipo de uma maternidade escolhida tira a escolha', async () => {
    const a = (await repos.contacts.add({ kind: 'MATERNITY', name: 'Maternidade A' })) as { id: number };
    await repos.contacts.toggleChosenMaternity(a.id);
    expect(await repos.contacts.update(a.id, { kind: 'MATERNITY', name: 'Maternidade Central', phone: '3333-4444' })).toEqual({ ok: true });
    expect((await repos.contacts.list())[0]).toMatchObject({ name: 'Maternidade Central', phone: '3333-4444', chosen: true });
    expect(await repos.contacts.update(a.id, { kind: 'OTHER', name: 'Outro' })).toEqual({ ok: true });
    expect((await repos.contacts.list())[0].chosen).toBe(false);
    expect(await repos.contacts.update(999, { kind: 'OTHER', name: 'X' })).toEqual({ error: 'Esse contato não existe mais.' });
    expect('error' in (await repos.contacts.update(a.id, { kind: 'OTHER', name: '' }))).toBe(true);
  });

  it('apagar tira só aquele; os contatos são da família: excluir o bebê e apagar o perfil da mãe não os levam', async () => {
    await repos.mother.save({ name: 'Mãe Teste' });
    const a = (await repos.contacts.add({ kind: 'PEDIATRICIAN', name: 'Dra. Bia' })) as { id: number };
    await repos.contacts.add({ kind: 'MATERNITY', name: 'Maternidade A' });
    await repos.babies.delete((await repos.babies.get(babyId))!);
    await repos.pregnancies.deleteAll();
    expect(await db.contacts.count()).toBe(2);
    await repos.contacts.remove(a.id);
    expect((await repos.contacts.list()).map((c) => c.name)).toEqual(['Maternidade A']);
    await repos.eraseEverything(); // apagar tudo leva os contatos
    expect(await db.contacts.count()).toBe(0);
  });
});


describe('perguntas para a consulta', () => {
  it('anota limpo, recusa vazio e lista cheia', async () => {
    expect(await repos.questions.add(babyId, '   ')).toBeNull();
    const id = await repos.questions.add(babyId, '  Posso dar   água?  ', '2026-11-19T10:00');
    expect(id).not.toBeNull();
    expect(await repos.questions.list(babyId)).toMatchObject([{ text: 'Posso dar água?', createdAt: '2026-11-19T10:00' }]);
    for (let i = 0; i < 99; i++) await repos.questions.add(babyId, 'Pergunta ' + i);
    expect(await repos.questions.add(babyId, 'Mais uma')).toBeNull(); // 100 é o limite
  });

  it('responder guarda o texto, a hora e a consulta; resposta vazia não vale; reabrir limpa', async () => {
    const id = (await repos.questions.add(babyId, 'Posso dar água?'))!;
    expect(await repos.questions.answer(id, '   ')).toBe(false);
    expect(await repos.questions.answer(999, 'ok')).toBe(false);
    expect(await repos.questions.answer(id, ' A partir de 6 meses ', 7, '2026-11-20T09:00')).toBe(true);
    expect((await repos.questions.list(babyId))[0]).toMatchObject({ answer: 'A partir de 6 meses', answeredAt: '2026-11-20T09:00', appointmentId: 7 });
    await repos.questions.reopen(id);
    expect((await repos.questions.list(babyId))[0]).toMatchObject({ answer: null, answeredAt: null, appointmentId: null });
  });

  it('renomear recusa vazio e pergunta que não existe', async () => {
    const id = (await repos.questions.add(babyId, 'Antes'))!;
    expect(await repos.questions.rename(id, '  ')).toBe(false);
    expect(await repos.questions.rename(999, 'x')).toBe(false);
    expect(await repos.questions.rename(id, 'Depois')).toBe(true);
    expect((await repos.questions.list(babyId))[0].text).toBe('Depois');
  });

  it('cada perfil vê só as suas; apagar tira só aquela; entra no relatório', async () => {
    const mine = (await repos.questions.add(babyId, 'Do bebê'))!;
    await repos.questions.add(MOTHER_OWNER, 'Da mãe');
    expect((await repos.questions.list(babyId)).map((x) => x.text)).toEqual(['Do bebê']);
    expect((await repos.timeline.loadReportData(babyId, '2026-11-01', '2026-11-30', false)).questions?.map((x) => x.text)).toEqual(['Do bebê']);
    await repos.questions.remove(mine);
    expect(await repos.questions.list(babyId)).toEqual([]);
    expect(await repos.questions.list(MOTHER_OWNER)).toHaveLength(1);
  });

  it('excluir o bebê leva as perguntas dele, e apagar o perfil da mãe leva as dela', async () => {
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.questions.add(babyId, 'Do bebê');
    await repos.questions.add(MOTHER_OWNER, 'Da mãe');
    await repos.babies.delete((await repos.babies.get(babyId))!);
    expect(await db.questions.count()).toBe(1);
    await repos.pregnancies.deleteAll();
    expect(await db.questions.count()).toBe(0);
  });
});


describe('busca', () => {
  it('carrega os registros do perfil e a lista de contatos da família, sem o que está na lixeira nem os de outro perfil', async () => {
    await repos.mother.save({ name: 'Mãe Teste' });
    const keep = await repos.records.saveMoment({ babyId, dateTime: '2026-11-19T10:00', title: 'Fica' });
    const gone = await repos.records.saveMoment({ babyId, dateTime: '2026-11-19T11:00', title: 'Vai para a lixeira' });
    await repos.records.saveMoment({ babyId: MOTHER_OWNER, dateTime: '2026-11-19T12:00', title: 'Da mãe' });
    await repos.records.saveSleep({ babyId, start: '2026-11-19T13:00', end: '2026-11-19T14:00' });
    await repos.allergies.add(babyId, { kind: 'FOOD', name: 'Ovo' });
    await repos.questions.add(babyId, 'Posso dar água?');
    await repos.contacts.add({ kind: 'PEDIATRICIAN', name: 'Dra. Bia' });
    await repos.routine.add(babyId, 'Banho');
    await repos.records.delete('MOMENT', gone);

    const data = await repos.loadSearchData(babyId);
    expect(data.moments.map((m) => m.id)).toEqual([keep]);
    expect(data.sleeps).toHaveLength(1);
    expect(data.allergies.map((a) => a.name)).toEqual(['Ovo']);
    expect(data.questions.map((q) => q.text)).toEqual(['Posso dar água?']);
    expect(data.contacts.map((c) => c.name)).toEqual(['Dra. Bia']);
    expect(data.routineItems.map((r) => r.text)).toEqual(['Banho']);
    expect((await repos.loadSearchData(MOTHER_OWNER)).moments.map((m) => m.title)).toEqual(['Da mãe']);
  });
});


describe('lista de nomes', () => {
  beforeEach(async () => {
    await repos.mother.save({ name: 'Mãe Teste' });
  });

  it('anota nomes sem repetir (sem acento nem maiúsculas) e limpa os textos', async () => {
    const a = await repos.names.add(MOTHER_OWNER, { name: '  Maria   Clara ', meaning: ' luz ', origin: '', note: null });
    expect(a.ok).toBe(true);
    expect((await repos.names.add(MOTHER_OWNER, { name: 'maria clara' })).ok).toBe(false);
    expect(await repos.names.add(MOTHER_OWNER, { name: '   ' })).toEqual({ ok: false, reason: 'EMPTY' });
    expect(await repos.names.add(MOTHER_OWNER, { name: 'MARIA CLARA' })).toEqual({ ok: false, reason: 'DUPLICATE' });
    const [saved] = await repos.names.list(MOTHER_OWNER);
    expect(saved).toMatchObject({ name: 'Maria Clara', meaning: 'luz', origin: null, note: null, favorite: false });
  });

  it('respeita o limite da lista', async () => {
    for (let i = 0; i < 100; i++) await repos.names.add(MOTHER_OWNER, { name: `Nome ${i}` });
    expect(await repos.names.add(MOTHER_OWNER, { name: 'Um a mais' })).toEqual({ ok: false, reason: 'FULL' });
    expect(await db.babyNames.count()).toBe(100);
  });

  it('editar mantém a nota do parceiro e não deixa repetir outro nome; favorito liga e desliga', async () => {
    const a = (await repos.names.add(MOTHER_OWNER, { name: 'Ana' })) as { ok: true; id: number };
    const b = (await repos.names.add(MOTHER_OWNER, { name: 'Bia' })) as { ok: true; id: number };
    await repos.names.applyVotes(MOTHER_OWNER, [{ n: 'ana', s: 4, x: 'gostei' }]);
    expect(await repos.names.update(a.id, { name: 'Ana Júlia', meaning: 'graça' })).toBe('OK');
    expect(await repos.names.update(a.id, { name: 'bia' })).toBe('DUPLICATE');
    expect(await repos.names.update(a.id, { name: '  ' })).toBe('EMPTY');
    expect(await repos.names.update(999, { name: 'Zé' })).toBe('MISSING');
    expect(await db.babyNames.get(a.id)).toMatchObject({ name: 'Ana Júlia', meaning: 'graça', partnerScore: 4, partnerNote: 'gostei' });
    await repos.names.setFavorite(b.id, true);
    expect((await db.babyNames.get(b.id))!.favorite).toBe(true);
    await repos.names.setFavorite(b.id, false);
    expect((await db.babyNames.get(b.id))!.favorite).toBe(false);
  });

  it('as notas do parceiro ligam pelo texto do nome, trocam a nota anterior e ignoram nome que não existe', async () => {
    await repos.names.add(MOTHER_OWNER, { name: 'Helena' });
    await repos.names.add(MOTHER_OWNER, { name: 'Cecília' });
    expect(await repos.names.applyVotes(MOTHER_OWNER, [{ n: 'helena', s: 5 }, { n: 'CECILIA', s: 2, x: 'meio longo' }, { n: 'Fantasma', s: 3 }])).toBe(2);
    expect(await repos.names.applyVotes(MOTHER_OWNER, [{ n: 'Helena', s: 3, x: 'agora nem tanto' }])).toBe(1);
    const byName = Object.fromEntries((await repos.names.list(MOTHER_OWNER)).map((n) => [n.name, n]));
    expect(byName.Helena).toMatchObject({ partnerScore: 3, partnerNote: 'agora nem tanto' });
    expect(byName.Cecília).toMatchObject({ partnerScore: 2, partnerNote: 'meio longo' });
  });

  it('apagar o perfil da mãe leva a lista; excluir um bebê não mexe nela', async () => {
    await repos.names.add(MOTHER_OWNER, { name: 'Helena' });
    await repos.babies.delete((await repos.babies.get(babyId))!);
    expect(await db.babyNames.count()).toBe(1);
    await repos.pregnancies.deleteAll();
    expect(await db.babyNames.count()).toBe(0);
  });
});


describe('vacinas da gestação', () => {
  it('adiciona as sugeridas ao perfil da mãe uma única vez e não mexe nas do bebê', async () => {
    await repos.mother.save({ name: 'Mãe Teste' });
    expect(await repos.records.addSuggestedPregnancyVaccines(MOTHER_OWNER, '2027-03-01')).toBe(5);
    expect(await repos.records.addSuggestedPregnancyVaccines(MOTHER_OWNER, '2027-03-01')).toBe(0);
    expect(await repos.records.listVaccines(MOTHER_OWNER)).toHaveLength(5);
    expect(await repos.records.listVaccines(babyId)).toHaveLength(0);
  });
});
