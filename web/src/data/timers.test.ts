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
