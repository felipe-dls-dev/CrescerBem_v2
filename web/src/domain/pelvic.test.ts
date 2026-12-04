import { describe, expect, it } from 'vitest';
import { PELVIC_LIMITS, buildSteps, cleanPelvicConfig, parsePelvicConfig, progressAt, stepLabel, stepPosition, totalSeconds, type PelvicConfig } from './pelvic';

const config: PelvicConfig = { contractSeconds: 5, relaxSeconds: 3, reps: 2, sets: 2, restSeconds: 10 };

describe('exercício do assoalho pélvico guiado', () => {
  it('os passos: contrair e relaxar em cada repetição, descanso entre as séries e nenhum depois da última', () => {
    const steps = buildSteps(config);
    expect(steps.map((s) => `${s.kind[0]}${s.seconds}`)).toEqual(['C5', 'R3', 'C5', 'R3', 'R10', 'C5', 'R3', 'C5', 'R3']);
    expect(steps.map((s) => [s.set, s.rep])).toEqual([
      [1, 1],
      [1, 1],
      [1, 2],
      [1, 2],
      [1, 2],
      [2, 1],
      [2, 1],
      [2, 2],
      [2, 2],
    ]);
    expect(steps[4].kind).toBe('REST');
    expect(totalSeconds(steps)).toBe(5 + 3 + 5 + 3 + 10 + 5 + 3 + 5 + 3);
    expect(buildSteps({ ...config, restSeconds: 0 }).some((s) => s.kind === 'REST')).toBe(false);
    expect(buildSteps({ ...config, sets: 1 }).some((s) => s.kind === 'REST')).toBe(false);
  });

  it('em que passo está depois de N segundos, quanto falta, e quando termina', () => {
    const steps = buildSteps(config);
    expect(progressAt(steps, 0)).toMatchObject({ done: false, index: 0, remaining: 5 });
    expect(progressAt(steps, 4.2)).toMatchObject({ index: 0, remaining: 1 });
    expect(progressAt(steps, 5)).toMatchObject({ index: 1, remaining: 3 });
    expect(progressAt(steps, 16)).toMatchObject({ index: 4, remaining: 10 }); // começou o descanso
    expect(progressAt(steps, 100)).toMatchObject({ done: true, remaining: 0, elapsed: 42, total: 42 });
    expect(progressAt(steps, 42).done).toBe(true);
    expect(progressAt(steps, 41.9).done).toBe(false);
  });

  it('os rótulos e a posição ("série 2 de 3 · repetição 5 de 10")', () => {
    const steps = buildSteps(config);
    expect(stepLabel.CONTRACT).toBe('Contraia');
    expect(stepLabel.RELAX).toBe('Relaxe');
    expect(stepPosition(steps[2], config)).toBe('Série 1 de 2 · repetição 2 de 2');
    expect(stepPosition(steps[4], config)).toBe('Descanso depois da série 1 de 2');
  });

  it('só aceita o que a mãe digitou dentro dos limites, e diz campo a campo o que está errado; o app não traz valores prontos', () => {
    const ok = parsePelvicConfig({ contractSeconds: '5', relaxSeconds: '5', reps: '10', sets: '3', restSeconds: '30' });
    expect(ok).toEqual({ config: { contractSeconds: 5, relaxSeconds: 5, reps: 10, sets: 3, restSeconds: 30 } });
    const bad = parsePelvicConfig({ contractSeconds: '0', relaxSeconds: '61', reps: '', sets: '2,5', restSeconds: '301' });
    expect('errors' in bad && Object.keys(bad.errors).sort()).toEqual(['contractSeconds', 'relaxSeconds', 'reps', 'restSeconds', 'sets']);
    expect(parsePelvicConfig({ contractSeconds: '5', relaxSeconds: '5', reps: '10', sets: '3', restSeconds: '0' })).toHaveProperty('config'); // sem descanso vale
    expect(PELVIC_LIMITS.reps).toEqual({ min: 1, max: 50 });
  });

  it('a configuração guardada é conferida de novo ao ler', () => {
    expect(cleanPelvicConfig(config)).toEqual(config);
    expect(cleanPelvicConfig({ ...config, reps: 0 })).toBeNull();
    expect(cleanPelvicConfig({ ...config, sets: '3' })).toBeNull();
    expect(cleanPelvicConfig({ contractSeconds: 5 })).toBeNull();
    expect(cleanPelvicConfig(null)).toBeNull();
    expect(cleanPelvicConfig('x')).toBeNull();
  });
});
