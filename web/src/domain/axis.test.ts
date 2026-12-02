import { describe, expect, it } from 'vitest';
import { niceTicks } from './axis';

describe('marcas do eixo vertical', () => {
  it('com rótulos decimais pode usar passo de 2,5', () => {
    expect(niceTicks(18, 28)).toEqual([17.5, 20, 22.5, 25, 27.5, 30]);
  });

  it('com rótulos inteiros o passo também é inteiro (22,5 não aparece como 23)', () => {
    const ticks = niceTicks(18, 28, 4, true);
    expect(ticks.every((t) => Number.isInteger(t))).toBe(true);
    expect(ticks[0]).toBeLessThanOrEqual(18);
    expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(28);
  });

  it('intervalos pequenos continuam com passo mínimo de 1', () => {
    const ticks = niceTicks(138, 140, 4, true);
    expect(ticks.every((t) => Number.isInteger(t))).toBe(true);
    expect(ticks.length).toBeGreaterThanOrEqual(3);
  });

  it('valores iguais ainda geram uma escala', () => {
    expect(niceTicks(120, 120, 4, true).length).toBeGreaterThanOrEqual(2);
  });
});
