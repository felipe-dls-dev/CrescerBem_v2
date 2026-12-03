// @vitest-environment node
// Testes da camada de dados com um IndexedDB de mentira (fake-indexeddb). Dados 100% fictícios.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CrescerBemDB } from './db';
import { createRepos } from './repo';
import { Prefs } from './prefs';
import { MOTHER_OWNER, type Baby, type MedicationDose } from '../domain/types';

// localStorage simples em memória (no Node não existe).
const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});

let db: CrescerBemDB;
let repos: ReturnType<typeof createRepos>;

beforeEach(async () => {
  store.clear();
  db = new CrescerBemDB(`teste-${Math.random()}`);
  await db.open();
  repos = createRepos(db);
});

const baby = (over: Partial<Baby> = {}): Baby => ({ name: 'Bebê Teste', birthDate: '2026-09-01', colorIndex: 0, ...over });

describe('bebês', () => {
  it('salvar um bebê novo o deixa ativo e atribui id', async () => {
    const id = await repos.babies.save(baby());
    expect(id).toBeGreaterThan(0);
    expect(Prefs.getActiveBabyId()).toBe(id);
  });

  it('lista do mais novo para o mais velho', async () => {
    await repos.babies.save(baby({ name: 'Velho', birthDate: '2025-01-01' }));
    await repos.babies.save(baby({ name: 'Novo', birthDate: '2026-10-01' }));
    expect((await repos.babies.list()).map((b) => b.name)).toEqual(['Novo', 'Velho']);
  });

  it('bebê ativo cai para o primeiro quando o escolhido não existe', async () => {
    await repos.babies.save(baby({ name: 'A', birthDate: '2026-01-01' }));
    const list = await repos.babies.list();
    expect(repos.babies.resolveActive(list, 999)!.name).toBe('A');
    expect(repos.babies.resolveActive([], null)).toBeNull();
  });

  it('próxima cor usa a primeira ainda livre', async () => {
    await repos.babies.save(baby({ colorIndex: 0 }));
    await repos.babies.save(baby({ colorIndex: 1 }));
    expect(await repos.babies.nextColorIndex(8)).toBe(2);
  });

  it('excluir o bebê apaga todos os registros e fotos dele, e só os dele', async () => {
    const a = await repos.babies.save(baby({ name: 'A' }));
    const b = await repos.babies.save(baby({ name: 'B' }));
    for (const babyId of [a, b]) {
      const id = await repos.records.saveMoment({ babyId, dateTime: '2026-11-01T10:00', title: 'x' });
      await repos.photos.sync(babyId, 'MOMENT', id, [], [new Blob(['foto'])]);
      await repos.records.saveGrowth({ babyId, date: '2026-11-01', type: 'WEIGHT', value: 4 });
      await repos.records.saveFeeding({ babyId, dateTime: '2026-11-01T10:00', type: 'FORMULA', firstTime: false });
    }
    await repos.babies.delete((await repos.babies.get(a))!);

    expect(await db.moments.where('babyId').equals(a).count()).toBe(0);
    expect(await db.photos.where('babyId').equals(a).count()).toBe(0);
    expect(await db.growth.where('babyId').equals(a).count()).toBe(0);
    expect(await db.moments.where('babyId').equals(b).count()).toBe(1);
    expect(await db.photos.where('babyId').equals(b).count()).toBe(1);
    expect(await repos.babies.get(a)).toBeUndefined();
  });
});

describe('registros', () => {
  let babyId: number;
  beforeEach(async () => {
    babyId = await repos.babies.save(baby());
  });

  it('salvar sem id cria; salvar com id atualiza', async () => {
    const id = await repos.records.saveGrowth({ babyId, date: '2026-11-01', type: 'WEIGHT', value: 4.0 });
    await repos.records.saveGrowth({ ...(await repos.records.getGrowth(id))!, value: 4.2 });
    expect(await db.growth.count()).toBe(1);
    expect((await repos.records.getGrowth(id))!.value).toBe(4.2);
  });

  it('várias medidas de uma vez: salva todas, na ordem, ou nenhuma', async () => {
    const ids = await repos.records.saveGrowthMany([
      { babyId, date: '2026-11-01', type: 'WEIGHT', value: 4.25 },
      { babyId, date: '2026-11-01', type: 'HEIGHT', value: 54.5 },
      { babyId, date: '2026-11-01', type: 'HEAD_CIRCUMFERENCE', value: 36 },
    ]);
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
    expect((await Promise.all(ids.map((id) => repos.records.getGrowth(id)))).map((g) => g!.type)).toEqual(['WEIGHT', 'HEIGHT', 'HEAD_CIRCUMFERENCE']);

    // Se uma falhar (aqui, a data não pode ser gravada), nada do lote fica salvo.
    const before = await db.growth.count();
    await expect(
      repos.records.saveGrowthMany([
        { babyId, date: '2026-11-02', type: 'WEIGHT', value: 4.3 },
        { babyId, date: Symbol('x') as unknown as string, type: 'HEIGHT', value: 55 },
      ]),
    ).rejects.toBeDefined();
    expect(await db.growth.count()).toBe(before);
  });

  it('medidas listadas da mais recente para a mais antiga', async () => {
    await repos.records.saveGrowth({ babyId, date: '2026-11-01', type: 'WEIGHT', value: 4.0 });
    await repos.records.saveGrowth({ babyId, date: '2026-11-20', type: 'WEIGHT', value: 4.6 });
    expect((await repos.records.listGrowth(babyId)).map((g) => g.value)).toEqual([4.6, 4.0]);
  });

  it('vacinas sugeridas não duplicam', async () => {
    const saved = (await repos.babies.get(babyId))!;
    const first = await repos.records.addSuggestedVaccines(saved);
    expect(first).toBeGreaterThan(0);
    expect(await repos.records.addSuggestedVaccines(saved)).toBe(0);
    const list = await repos.records.listVaccines(babyId);
    expect(list).toHaveLength(first);
    expect(list[0].recommendedAgeMonths).toBe(0);
  });

  it('vacinas avulsas (sem idade) ficam no fim da lista', async () => {
    await repos.records.saveVaccine({ babyId, name: 'Avulsa', status: 'SCHEDULED', scheduledDate: '2026-01-01' });
    await repos.records.saveVaccine({ babyId, name: 'Com idade', status: 'SCHEDULED', recommendedAgeMonths: 12 });
    expect((await repos.records.listVaccines(babyId)).map((v) => v.name)).toEqual(['Com idade', 'Avulsa']);
  });

  it('próximas consultas: só agendadas, a partir de agora, mais próxima primeiro', async () => {
    const base = { babyId, status: 'SCHEDULED' as const };
    await repos.records.saveAppointment({ ...base, title: 'Longe', dateTime: '2026-12-20T09:00' });
    await repos.records.saveAppointment({ ...base, title: 'Perto', dateTime: '2026-11-20T09:00' });
    await repos.records.saveAppointment({ ...base, title: 'Passada', dateTime: '2026-11-01T09:00' });
    await repos.records.saveAppointment({ ...base, title: 'Cancelada', dateTime: '2026-11-21T09:00', status: 'CANCELED' });
    const next = await repos.records.upcomingAppointments(babyId, '2026-11-19T00:00');
    expect(next.map((a) => a.title)).toEqual(['Perto', 'Longe']);
  });

  it('alimentos já oferecidos: um por nome, com a data da primeira vez', async () => {
    const f = (dateTime: string, food: string) => ({ babyId, dateTime, type: 'FRUIT' as const, food, firstTime: false });
    await repos.records.saveFeeding(f('2026-11-05T10:00', ' Banana '));
    await repos.records.saveFeeding(f('2026-11-03T10:00', 'banana'));
    await repos.records.saveFeeding(f('2026-11-10T10:00', 'Maçã'));
    await repos.records.saveFeeding({ babyId, dateTime: '2026-11-11T10:00', type: 'WATER', firstTime: false });
    const tried = await repos.records.foodsTried(babyId);
    expect(tried).toEqual([
      { food: 'Maçã', firstDateTime: '2026-11-10T10:00' },
      { food: 'banana', firstDateTime: '2026-11-03T10:00' },
    ]);
  });

  it('alimentação de um dia não inclui o dia seguinte à meia-noite', async () => {
    const f = (dateTime: string) => ({ babyId, dateTime, type: 'FORMULA' as const, firstTime: false });
    await repos.records.saveFeeding(f('2026-11-17T23:59'));
    await repos.records.saveFeeding(f('2026-11-18T00:00'));
    expect(await repos.records.listFeedingsOn(babyId, '2026-11-17')).toHaveLength(1);
  });

  it('excluir um registro exclui as fotos dele', async () => {
    const id = await repos.records.saveMoment({ babyId, dateTime: '2026-11-01T10:00', title: 'x' });
    await repos.photos.sync(babyId, 'MOMENT', id, [], [new Blob(['a']), new Blob(['b'])]);
    expect(await repos.photos.forOwner('MOMENT', id)).toHaveLength(2);
    await repos.records.delete('MOMENT', id);
    expect(await repos.records.getMoment(id)).toBeUndefined();
    expect(await db.photos.count()).toBe(0);
  });

  it('sincronizar fotos mantém as escolhidas, apaga as removidas e adiciona as novas', async () => {
    const id = await repos.records.saveMoment({ babyId, dateTime: '2026-11-01T10:00', title: 'x' });
    await repos.photos.sync(babyId, 'MOMENT', id, [], [new Blob(['a']), new Blob(['b'])]);
    const [first] = await repos.photos.forOwner('MOMENT', id);
    await repos.photos.sync(babyId, 'MOMENT', id, [first.id!], [new Blob(['c'])]);
    const after = await repos.photos.forOwner('MOMENT', id);
    expect(after).toHaveLength(2);
    expect(after[0].id).toBe(first.id);
  });
});

describe('medicamentos em série', () => {
  let babyId: number;
  const dose = (h: number, over: Partial<MedicationDose> = {}): MedicationDose => ({
    babyId,
    name: 'Remédio',
    dosage: '5 ml',
    scheduledAt: `2026-11-18T${String(h).padStart(2, '0')}:00`,
    status: 'SCHEDULED',
    seriesId: 1,
    ...over,
  });

  beforeEach(async () => {
    babyId = await repos.babies.save(baby());
  });

  it('próximo número de série começa em 1 e avança', async () => {
    expect(await repos.records.nextSeriesId()).toBe(1);
    await repos.records.saveMedicationDoses([dose(8, { seriesId: 1 })]);
    expect(await repos.records.nextSeriesId()).toBe(2);
  });

  it('doses seguintes: mesma série, ainda agendadas, depois da dose', async () => {
    const ids = await repos.records.saveMedicationDoses([dose(8), dose(12), dose(16, { status: 'GIVEN' }), dose(20), dose(10, { seriesId: 2 })]);
    const first = (await repos.records.getMedication(ids[0]))!;
    const following = await repos.records.followingInSeries(first);
    expect(following.map((m) => m.scheduledAt)).toEqual(['2026-11-18T12:00', '2026-11-18T20:00']);
  });

  it('editar a dose repete nome, dose, observações e deslocamento nas seguintes', async () => {
    const ids = await repos.records.saveMedicationDoses([dose(8), dose(12), dose(16)]);
    const original = (await repos.records.getMedication(ids[0]))!;
    const updated = { ...original, name: 'Novo nome', dosage: '10 gotas', scheduledAt: '2026-11-18T08:30' };
    const n = await repos.records.applyEditToFollowing(original, updated);
    expect(n).toBe(2);
    const second = (await repos.records.getMedication(ids[1]))!;
    expect(second.name).toBe('Novo nome');
    expect(second.dosage).toBe('10 gotas');
    expect(second.scheduledAt).toBe('2026-11-18T12:30');
  });

  it('excluir as seguintes não mexe na própria dose', async () => {
    const ids = await repos.records.saveMedicationDoses([dose(8), dose(12), dose(16)]);
    const first = (await repos.records.getMedication(ids[0]))!;
    expect(await repos.records.deleteFollowingInSeries(first)).toHaveLength(2);
    expect(await db.medications.count()).toBe(1);
  });
});

describe('linha do tempo e relatório', () => {
  it('junta todos os tipos de registro em ordem cronológica', async () => {
    const babyId = await repos.babies.save(baby());
    await repos.records.saveMoment({ babyId, dateTime: '2026-11-17T15:00', title: 'Sorriso' });
    await repos.records.saveFeeding({ babyId, dateTime: '2026-11-17T09:00', type: 'FORMULA', amountMl: 90, firstTime: false });
    await repos.records.saveGrowth({ babyId, date: '2026-11-17', type: 'WEIGHT', value: 4.2 });
    await repos.records.saveMoment({ babyId, dateTime: '2026-11-18T00:00', title: 'Fora do dia' });
    const items = await repos.timeline.range(babyId, '2026-11-17', '2026-11-17', '2026-11-17');
    expect(items.map((i) => i.type)).toEqual(['GROWTH', 'FEEDING', 'MOMENT']);
  });

  it('dados do relatório só trazem o bebê e o período pedidos; fotos só se pedidas', async () => {
    const a = await repos.babies.save(baby({ name: 'A' }));
    const b = await repos.babies.save(baby({ name: 'B' }));
    const momentA = await repos.records.saveMoment({ babyId: a, dateTime: '2026-11-05T10:00', title: 'A' });
    await repos.records.saveMoment({ babyId: b, dateTime: '2026-11-05T10:00', title: 'B' });
    await repos.records.saveMoment({ babyId: a, dateTime: '2026-12-05T10:00', title: 'Fora' });
    await repos.photos.sync(a, 'MOMENT', momentA, [], [new Blob(['foto'])]);

    const withoutPhotos = await repos.timeline.loadReportData(a, '2026-11-01', '2026-11-30', false);
    expect(withoutPhotos.moments.map((m) => m.title)).toEqual(['A']);
    expect(withoutPhotos.photos).toEqual({});

    const withPhotos = await repos.timeline.loadReportData(a, '2026-11-01', '2026-11-30', true);
    expect(Object.keys(withPhotos.photos)).toEqual([`MOMENT:${momentA}`]);
  });

  it('dados do relatório trazem todas as medidas do perfil (para os gráficos) e a data do parto da mãe', async () => {
    const a = await repos.babies.save(baby({ name: 'A' }));
    const b = await repos.babies.save(baby({ name: 'B' }));
    await repos.records.saveGrowth({ babyId: a, date: '2026-08-01', type: 'WEIGHT', value: 3.3 });
    await repos.records.saveGrowth({ babyId: a, date: '2026-11-10', type: 'WEIGHT', value: 5.9 });
    await repos.records.saveGrowth({ babyId: b, date: '2026-11-10', type: 'WEIGHT', value: 9.9 });
    const data = await repos.timeline.loadReportData(a, '2026-11-01', '2026-11-30', false);
    expect(data.measurements.map((m) => m.value)).toEqual([5.9]);
    expect(data.growthHistory?.map((m) => m.value).sort()).toEqual([3.3, 5.9]);
    expect(data.dueDate).toBeNull();

    await repos.pregnancies.save({ status: 'ACTIVE', babiesCount: 1, method: 'DUE_DATE', dueDate: '2027-03-01' });
    await repos.records.saveGrowth({ babyId: MOTHER_OWNER, date: '2026-10-01', type: 'WEIGHT', value: 64 });
    const mother = await repos.timeline.loadReportData(MOTHER_OWNER, '2026-11-01', '2026-11-30', false);
    expect(mother.dueDate).toBe('2027-03-01');
    expect(mother.growthHistory?.map((m) => m.value)).toEqual([64]);
  });
});

describe('apagar tudo', () => {
  it('limpa o banco e as preferências', async () => {
    const babyId = await repos.babies.save(baby());
    await repos.records.saveGrowth({ babyId, date: '2026-11-01', type: 'WEIGHT', value: 4 });
    Prefs.setTheme('DARK');
    await repos.eraseEverything();
    for (const table of db.allTables) expect(await table.count()).toBe(0);
    expect(Prefs.getActiveBabyId()).toBeNull();
    expect(Prefs.getTheme()).toBe('SYSTEM');
    expect(store.size).toBe(0);
  });
});

describe('mãe e gestação', () => {
  const pregnancy = (over: Partial<import('../domain/types').Pregnancy> = {}): import('../domain/types').Pregnancy => ({
    status: 'ACTIVE',
    babiesCount: 1,
    method: 'LMP',
    lmp: '2026-06-01',
    dueDate: '2027-03-08',
    babyName: 'Bebê Futuro',
    ...over,
  });

  it('um só perfil de mãe: salvar de novo atualiza o mesmo registro', async () => {
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.mother.save({ name: 'Mãe Teste 2', bloodType: 'O+' });
    expect(await db.mother.count()).toBe(1);
    expect(await repos.mother.get()).toMatchObject({ name: 'Mãe Teste 2', bloodType: 'O+' });
  });

  it('uma gestação nova encerra a que estava em curso', async () => {
    const first = await repos.pregnancies.save(pregnancy());
    await repos.pregnancies.save(pregnancy({ babyName: 'Outro' }));
    expect((await repos.pregnancies.active())?.babyName).toBe('Outro');
    expect((await repos.pregnancies.get(first))?.status).toBe('ENDED');
    // Editar a gestação em curso não encerra nada.
    const active = (await repos.pregnancies.active())!;
    await repos.pregnancies.save({ ...active, babyName: 'Editado' });
    expect(await db.pregnancies.where('status').equals('ACTIVE').count()).toBe(1);
  });

  it('o bebê nasceu: cria os bebês com a idade gestacional, vacinas, e encerra a gestação', async () => {
    await repos.pregnancies.save(pregnancy({ babiesCount: 2, dueDate: '2026-10-08' }));
    const active = (await repos.pregnancies.active())!;
    const ids = await repos.pregnancies.giveBirth(
      active,
      [
        { name: 'Gêmeo A', birthDate: '2026-09-10', birthTime: '08:30' },
        { name: 'Gêmeo B', birthDate: '2026-09-10' },
      ],
      true,
    );
    expect(ids).toHaveLength(2);
    const babies = await db.babies.toArray();
    expect(babies.map((b) => b.name).sort()).toEqual(['Gêmeo A', 'Gêmeo B']);
    expect(new Set(babies.map((b) => b.colorIndex)).size).toBe(2); // cores diferentes
    expect(babies[0].gestationalWeeksAtBirth).toBe(36); // 10/09 = 28 dias antes da DPP → 36 semanas
    expect(await db.vaccines.where('babyId').equals(ids[0]).count()).toBeGreaterThan(10);
    expect(await repos.pregnancies.active()).toBeUndefined();
    expect(await db.pregnancies.toArray()).toMatchObject([{ status: 'BORN', babyIds: ids, endedAt: '2026-09-10' }]);
    expect(Prefs.getActiveBabyId()).toBe(ids[0]);
  });

  it('apagar gestação e mãe não mexe nos bebês; apagar tudo limpa também as tabelas novas', async () => {
    await repos.babies.save(baby());
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.pregnancies.save(pregnancy());
    await repos.pregnancies.deleteAll();
    expect(await db.mother.count()).toBe(0);
    expect(await db.pregnancies.count()).toBe(0);
    expect(await db.babies.count()).toBe(1);
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.pregnancies.save(pregnancy());
    await repos.eraseEverything();
    expect(await db.mother.count()).toBe(0);
    expect(await db.pregnancies.count()).toBe(0);
    expect(await db.babies.count()).toBe(0);
  });

  it('acha a gestação de onde o bebê nasceu (gêmeos incluídos) e não inventa para os outros', async () => {
    const luna = await repos.babies.save(baby({ name: 'Luna' }));
    const sol = await repos.babies.save(baby({ name: 'Sol' }));
    const outra = await repos.babies.save(baby({ name: 'Outra' }));
    expect(await repos.pregnancies.forBaby(luna)).toBeUndefined();
    const id = await repos.pregnancies.save({ ...pregnancy(), status: 'BORN', babiesCount: 2, babyIds: [luna, sol], endedAt: '2026-09-01' });
    expect((await repos.pregnancies.forBaby(luna))?.id).toBe(id);
    expect((await repos.pregnancies.forBaby(sol))?.id).toBe(id);
    expect(await repos.pregnancies.forBaby(outra)).toBeUndefined();
  });
});

describe('registros da mãe', () => {
  it('a mãe é um dono à parte: consultas e remédios dela não aparecem para o bebê e somem ao apagar o perfil', async () => {
    const babyId = await repos.babies.save(baby());
    await repos.mother.save({ name: 'Mãe Teste' });
    await repos.records.saveAppointment({ babyId: -1, title: 'Pré-natal', dateTime: '2026-12-10T09:00', status: 'SCHEDULED' });
    await repos.records.saveAppointment({ babyId, title: 'Pediatra', dateTime: '2026-12-11T09:00', status: 'SCHEDULED' });
    await repos.records.saveMedicationDoses([{ babyId: -1, name: 'Ácido fólico', scheduledAt: '2026-12-02T08:00', status: 'SCHEDULED' }]);
    expect((await repos.records.listAppointments(-1)).map((a) => a.title)).toEqual(['Pré-natal']);
    expect((await repos.records.listAppointments(babyId)).map((a) => a.title)).toEqual(['Pediatra']);
    const { Prefs: P } = await import('./prefs');
    P.setActiveBabyId(-1);
    await repos.pregnancies.deleteAll();
    expect(await repos.records.listAppointments(-1)).toEqual([]);
    expect(await db.medications.count()).toBe(0);
    expect((await repos.records.listAppointments(babyId)).length).toBe(1); // do bebê continua
    expect(P.getActiveBabyId()).toBeNull();
  });

  it('perfil ativo: sem bebês a mãe é o perfil; com bebês vale a escolha', async () => {
    const mother = { id: 1, name: 'Ana' };
    expect(repos.babies.resolveActive([], null, mother)).toMatchObject({ id: -1, name: 'Ana', isMother: true });
    expect(repos.babies.resolveActive([], null, null)).toBeNull();
    const b = baby({ id: 7 });
    expect(repos.babies.resolveActive([b], null, mother)?.id).toBe(7);
    expect(repos.babies.resolveActive([b], -1, mother)?.isMother).toBe(true);
    expect(repos.babies.resolveActive([b], -1, null)?.id).toBe(7);
  });
});

describe('contadores de contrações e de movimentos', () => {
  const T = 1_700_000_000_000;

  it('começa uma contagem, devolve a mesma enquanto estiver aberta e guarda os itens', async () => {
    expect(await repos.trackers.active('CONTRACTIONS')).toBeUndefined();
    const first = await repos.trackers.start('CONTRACTIONS', T);
    const again = await repos.trackers.start('CONTRACTIONS', T + 5000);
    expect(again.id).toBe(first.id);
    expect(again.startedAt).toBe(T);
    const withItem = await repos.trackers.setItems(first, [{ start: T + 1000 }]);
    expect((await repos.trackers.active('CONTRACTIONS'))?.items).toEqual([{ start: T + 1000 }]);
    expect(withItem.id).toBe(first.id);
    // Cada tipo tem a sua contagem.
    expect(await repos.trackers.active('MOVEMENTS')).toBeUndefined();
  });

  it('encerrar guarda no histórico (a mais recente primeiro), termina a contração aberta e some da contagem ativa', async () => {
    const a = await repos.trackers.start('CONTRACTIONS', T);
    await repos.trackers.finish(await repos.trackers.setItems(a, [{ start: T + 1000, end: T + 41_000 }, { start: T + 300_000 }]), T + 330_000);
    const b = await repos.trackers.start('CONTRACTIONS', T + 10_000_000);
    await repos.trackers.finish(await repos.trackers.setItems(b, [{ start: T + 10_001_000, end: T + 10_050_000 }]), T + 10_100_000);
    expect(await repos.trackers.active('CONTRACTIONS')).toBeUndefined();
    const history = await repos.trackers.history('CONTRACTIONS');
    expect(history.map((h) => h.startedAt)).toEqual([T + 10_000_000, T]);
    expect(history[1].items[1]).toEqual({ start: T + 300_000, end: T + 330_000 });
    expect(history[1].endedAt).toBe(T + 330_000);
  });

  it('movimentos não ganham "fim" ao encerrar; contagem vazia é apagada em vez de guardada', async () => {
    const m = await repos.trackers.start('MOVEMENTS', T);
    await repos.trackers.finish(await repos.trackers.setItems(m, [{ start: T + 1000 }, { start: T + 2000 }]), T + 60_000);
    expect((await repos.trackers.history('MOVEMENTS'))[0].items).toEqual([{ start: T + 1000 }, { start: T + 2000 }]);
    const empty = await repos.trackers.start('MOVEMENTS', T + 100_000);
    await repos.trackers.finish(empty, T + 200_000);
    expect(await repos.trackers.history('MOVEMENTS')).toHaveLength(1);
    expect(await db.trackers.count()).toBe(1);
  });

  it('o histórico respeita o limite e apagar uma contagem remove só ela', async () => {
    for (let i = 0; i < 4; i++) {
      const s = await repos.trackers.start('MOVEMENTS', T + i * 1_000_000);
      await repos.trackers.finish(await repos.trackers.setItems(s, [{ start: T + i * 1_000_000 + 500 }]), T + i * 1_000_000 + 900);
    }
    expect(await repos.trackers.history('MOVEMENTS', 3)).toHaveLength(3);
    const [latest] = await repos.trackers.history('MOVEMENTS', 1);
    await repos.trackers.delete(latest.id!);
    expect(await repos.trackers.history('MOVEMENTS')).toHaveLength(3);
  });
});

describe('marcos do desenvolvimento', () => {
  it('marca, troca a data sem duplicar e desmarca; cada bebê tem os seus', async () => {
    const a = await repos.babies.save(baby({ name: 'A' }));
    const b = await repos.babies.save(baby({ name: 'B' }));
    await repos.milestones.set(a, 'n-rosto', '2026-09-03');
    await repos.milestones.set(a, '1-sorri', '2026-10-10');
    await repos.milestones.set(b, 'n-rosto', '2026-09-05');
    await repos.milestones.set(a, 'n-rosto', '2026-09-04');
    const forA = await repos.milestones.list(a);
    expect(forA.map((m) => [m.key, m.achievedDate]).sort()).toEqual([['1-sorri', '2026-10-10'], ['n-rosto', '2026-09-04']]);
    expect(await repos.milestones.list(b)).toHaveLength(1);
    await repos.milestones.clear(a, 'n-rosto');
    expect((await repos.milestones.list(a)).map((m) => m.key)).toEqual(['1-sorri']);
    expect(await repos.milestones.list(b)).toHaveLength(1);
    await repos.milestones.clear(a, 'nao-existe');
    expect(await db.milestones.count()).toBe(2);
  });

  it('os dados do relatório trazem os marcos do bebê e nenhum para a mãe', async () => {
    const a = await repos.babies.save(baby({ name: 'A' }));
    await repos.milestones.set(a, 'n-rosto', '2026-09-03');
    const data = await repos.timeline.loadReportData(a, '2026-11-01', '2026-11-30', false);
    expect(data.milestones?.map((m) => m.key)).toEqual(['n-rosto']);
    expect((await repos.timeline.loadReportData(MOTHER_OWNER, '2026-11-01', '2026-11-30', false)).milestones).toEqual([]);
  });
});

describe('checklist da maternidade', () => {
  it('marca sugestões (a linha nasce ao tocar), tira, traz de volta e não duplica', async () => {
    await repos.checklist.setCatalogDone('DOCUMENTS', 'docs-id', true);
    await repos.checklist.setCatalogDone('DOCUMENTS', 'docs-id', true);
    await repos.checklist.setCatalogDone('MOTHER_BAG', 'mae-sutia', true);
    expect(await db.checklist.count()).toBe(2);
    await repos.checklist.setCatalogDone('DOCUMENTS', 'docs-id', false);
    expect((await repos.checklist.list()).find((r) => r.key === 'docs-id')?.done).toBe(false);

    await repos.checklist.hideCatalog('MOTHER_BAG', 'mae-sutia');
    await repos.checklist.hideCatalog('HOME', 'casa-banho');
    const hidden = (await repos.checklist.list()).filter((r) => r.hidden);
    expect(hidden.map((r) => r.key).sort()).toEqual(['casa-banho', 'mae-sutia']);
    expect(hidden.every((r) => r.done === false)).toBe(true);

    await repos.checklist.restoreHidden();
    expect((await repos.checklist.list()).filter((r) => r.hidden)).toEqual([]);
    expect((await repos.checklist.list()).map((r) => r.key)).toEqual(['docs-id']);
  });

  it('itens próprios: texto vazio não entra, texto longo é cortado, marca e remove', async () => {
    expect(await repos.checklist.addCustom('HOME', '   ')).toBeNull();
    const id = (await repos.checklist.addCustom('HOME', `  Comprar berço ${'x'.repeat(300)}  `))!;
    const row = (await repos.checklist.list()).find((r) => r.id === id)!;
    expect(row.text!.length).toBe(160);
    expect(row.text!.startsWith('Comprar berço')).toBe(true);
    await repos.checklist.setDone(id, true);
    expect((await repos.checklist.list()).find((r) => r.id === id)?.done).toBe(true);
    await repos.checklist.remove(id);
    expect(await db.checklist.count()).toBe(0);
  });

  it('apagar todos os dados também limpa o checklist', async () => {
    await repos.checklist.addCustom('HOME', 'Item');
    await repos.eraseEverything();
    expect(await db.checklist.count()).toBe(0);
  });
});

