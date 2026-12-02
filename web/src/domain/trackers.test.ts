import { describe, expect, it } from 'vitest';
import {
  CONTRACTION_PATTERN_REACHED,
  HOUR,
  MINUTE,
  SECOND,
  WHEN_TO_SEEK_CARE,
  contractionPattern,
  contractionStats,
  formatClock,
  formatSpan,
  intervalsSec,
  movementAlert,
  movementStats,
} from './trackers';
import type { TrackerItem, TrackerSession } from './types';

const T0 = 1_700_000_000_000;
/** Contrações de [duration] segundos, uma a cada [every] segundos, [n] vezes. */
const series = (n: number, every: number, duration: number, from = T0): TrackerItem[] =>
  Array.from({ length: n }, (_, i) => ({ start: from + i * every * SECOND, end: from + (i * every + duration) * SECOND }));

describe('relógio e períodos', () => {
  it('formata m:ss e períodos longos', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(45)).toBe('0:45');
    expect(formatClock(725)).toBe('12:05');
    expect(formatClock(-3)).toBe('0:00');
    expect(formatSpan(35 * MINUTE)).toBe('35 min');
    expect(formatSpan(65 * MINUTE)).toBe('1 h 05 min');
    expect(formatSpan(2 * HOUR)).toBe('2 h 00 min');
  });
});

describe('estatísticas das contrações', () => {
  it('conta, mede duração e intervalo (começo a começo) e tira a média das últimas', () => {
    const items = series(4, 300, 45);
    const s = contractionStats(items);
    expect(s).toMatchObject({ count: 4, inProgress: false, lastDurationSec: 45, lastIntervalSec: 300, avgDurationSec: 45, avgIntervalSec: 300 });
    expect(intervalsSec(items)).toEqual([300, 300, 300]);
  });

  it('uma contração em andamento conta, mas não entra na duração', () => {
    const items = [...series(2, 240, 50), { start: T0 + 480 * SECOND }];
    const s = contractionStats(items);
    expect(s.count).toBe(3);
    expect(s.inProgress).toBe(true);
    expect(s.lastDurationSec).toBe(50);
    expect(s.avgDurationSec).toBe(50);
  });

  it('sem contrações tudo é nulo', () => {
    expect(contractionStats([])).toEqual({ count: 0, inProgress: false, lastDurationSec: null, lastIntervalSec: null, avgDurationSec: null, avgIntervalSec: null });
  });

  it('só as últimas cinco entram na média', () => {
    const items = [...series(5, 600, 20), ...series(6, 120, 60, T0 + 10 * 600 * SECOND)];
    const s = contractionStats(items);
    expect(s.avgDurationSec).toBe(60);
    expect(s.avgIntervalSec).toBe(120);
  });
});

describe('padrão da Caderneta da Gestante: a cada 5 minutos, 30 segundos ou mais, por mais de 1 hora', () => {
  it('13 contrações de 40 s a cada 5 min cobrem 1 hora e 40 segundos: atingiu', () => {
    const p = contractionPattern(series(13, 300, 40));
    expect(p.reached).toBe(true);
    expect(p.runCount).toBe(13);
    expect(p.spanMin).toBeGreaterThan(60);
  });

  it('exatamente 1 hora não é "mais de 1 hora"', () => {
    const items = series(13, 300, 0 + 30).slice(0, 12);
    // 12 contrações a cada 5 min: do começo da primeira ao fim da última, 55 min e 30 s
    const p = contractionPattern(items);
    expect(p.reached).toBe(false);
    expect(p.spanMin).toBeCloseTo(55.5, 1);
  });

  it('uma pausa maior que 5 minutos recomeça a contagem', () => {
    const before = series(10, 300, 45);
    const after = series(4, 280, 45, T0 + 10 * 300 * SECOND + 20 * MINUTE);
    const p = contractionPattern([...before, ...after]);
    expect(p.runCount).toBe(4);
    expect(p.reached).toBe(false);
  });

  it('intervalo de 5 min e 20 s ainda vale (folga de 30 s); de 6 min não', () => {
    expect(contractionPattern(series(14, 320, 40)).reached).toBe(true);
    expect(contractionPattern(series(14, 360, 40)).runCount).toBe(1);
  });

  it('contração curta (menos de 30 s) quebra a sequência', () => {
    const items = [...series(10, 300, 40), ...series(1, 300, 20, T0 + 10 * 300 * SECOND)];
    expect(contractionPattern(items).runCount).toBe(0);
    const middle = series(13, 300, 40);
    middle[6] = { ...middle[6], end: middle[6].start + 15 * SECOND };
    const p = contractionPattern(middle);
    expect(p.runCount).toBe(6);
    expect(p.reached).toBe(false);
  });

  it('sem contrações terminadas não há padrão', () => {
    expect(contractionPattern([])).toEqual({ runCount: 0, spanMin: 0, reached: false });
    expect(contractionPattern([{ start: T0 }])).toEqual({ runCount: 0, spanMin: 0, reached: false });
  });
});

describe('movimentos do bebê', () => {
  const session = (items: number[], endedAt?: number): TrackerSession => ({ kind: 'MOVEMENTS', startedAt: T0, endedAt: endedAt ?? null, items: items.map((s) => ({ start: T0 + s * SECOND })) });

  it('conta, mede o tempo desde o último e quanto levou para chegar a 10', () => {
    const s = session([60, 120, 300, 301, 400, 500, 600, 650, 700, 780, 900]);
    const stats = movementStats(s, T0 + 1000 * SECOND);
    expect(stats.count).toBe(11);
    expect(stats.elapsedMs).toBe(1000 * SECOND);
    expect(stats.sinceLastMs).toBe(100 * SECOND);
    expect(stats.tenAfterMs).toBe(780 * SECOND);
    expect(movementStats(session([10, 20]), T0 + 30 * SECOND).tenAfterMs).toBeNull();
  });

  it('sem movimentos o tempo conta desde o começo da sessão', () => {
    const stats = movementStats(session([]), T0 + 90 * SECOND);
    expect(stats).toMatchObject({ count: 0, sinceLastMs: 90 * SECOND });
  });

  it('o aviso só vem com mais de 4 horas sem movimento numa contagem em andamento', () => {
    const open = session([60]);
    expect(movementAlert(movementStats(open, T0 + 4 * HOUR), open)).toBe(false); // 4 h menos 1 min
    expect(movementAlert(movementStats(open, T0 + 60 * SECOND + 4 * HOUR + SECOND), open)).toBe(true);
    const closed = session([60], T0 + 10 * HOUR);
    expect(movementAlert(movementStats(closed, T0 + 11 * HOUR), closed)).toBe(false);
  });
});

describe('textos de segurança', () => {
  it('a lista de quando procurar atendimento traz as fontes oficiais, sem inventar números', () => {
    const all = `${WHEN_TO_SEEK_CARE.join(' ')} ${CONTRACTION_PATTERN_REACHED}`;
    expect(all).toContain('a cada 5 minutos, por 30 segundos ou mais');
    expect(all).toContain('mais de 1 hora');
    expect(all).toContain('Perda de líquido pela vagina');
    expect(all).toContain('mais de 4 horas');
    expect(all).toContain('antes de 37 semanas');
    expect(all).not.toMatch(/\b5-1-1\b/);
  });
});
