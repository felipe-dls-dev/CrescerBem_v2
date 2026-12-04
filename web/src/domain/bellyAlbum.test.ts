// Álbum da barriga: semanas, dono das fotos, semana atual e comparação. Dados fictícios.

import { describe, expect, it } from 'vitest';
import { plusDays } from './dates';
import { BELLY_MAX_WEEK, BELLY_MIN_WEEK, BELLY_WEEKS, albumCount, albumCountText, bellyOwnerId, bellyPregnancyOf, bellyWeekOf, comparePair, currentBellyWeek, isBellyWeek } from './bellyAlbum';

describe('semanas do álbum', () => {
  it('vão da 4ª à 42ª, sem repetir', () => {
    expect(BELLY_WEEKS[0]).toBe(BELLY_MIN_WEEK);
    expect(BELLY_WEEKS[BELLY_WEEKS.length - 1]).toBe(BELLY_MAX_WEEK);
    expect(new Set(BELLY_WEEKS).size).toBe(BELLY_WEEKS.length);
    expect(BELLY_WEEKS).toHaveLength(39);
  });

  it('só aceita semana inteira dentro dos limites', () => {
    expect(isBellyWeek(4)).toBe(true);
    expect(isBellyWeek(42)).toBe(true);
    expect(isBellyWeek(3)).toBe(false);
    expect(isBellyWeek(43)).toBe(false);
    expect(isBellyWeek(12.5)).toBe(false);
    expect(isBellyWeek(Number.NaN)).toBe(false);
  });
});

describe('dono das fotos', () => {
  it('junta gestação e semana e separa de novo', () => {
    const id = bellyOwnerId(3, 27);
    expect(id).toBe(327);
    expect(bellyPregnancyOf(id)).toBe(3);
    expect(bellyWeekOf(id)).toBe(27);
  });

  it('gestações diferentes na mesma semana têm donos diferentes', () => {
    expect(bellyOwnerId(1, 20)).not.toBe(bellyOwnerId(2, 20));
  });
});

describe('semana atual', () => {
  const due = '2027-03-01'; // 280 dias de gestação nesse dia
  it('usa as semanas completas de gestação', () => {
    expect(currentBellyWeek(due, plusDays(due, -280 + 12 * 7 + 3))).toBe(12);
    expect(currentBellyWeek(due, plusDays(due, -280 + 28 * 7))).toBe(28);
  });

  it('antes da 4ª semana ainda não há semana do álbum', () => {
    expect(currentBellyWeek(due, plusDays(due, -280 + 3 * 7 + 6))).toBeNull();
    expect(currentBellyWeek(due, plusDays(due, -300))).toBeNull();
  });

  it('depois do termo fica na 42ª', () => {
    expect(currentBellyWeek(due, plusDays(due, 40))).toBe(BELLY_MAX_WEEK);
  });
});

describe('contagem e comparação', () => {
  it('conta semanas diferentes e ignora as fora do álbum', () => {
    expect(albumCount([5, 5, 6, 99, 2])).toBe(2);
    expect(albumCountText(0)).toBe('Nenhuma foto ainda.');
    expect(albumCountText(1)).toBe('1 semana com foto.');
    expect(albumCountText(7)).toBe('7 semanas com foto.');
  });

  it('o par para comparar sai em ordem, e some se faltar uma semana ou se forem iguais', () => {
    expect(comparePair(30, 12)).toEqual([12, 30]);
    expect(comparePair(12, 30)).toEqual([12, 30]);
    expect(comparePair(12, 12)).toBeNull();
    expect(comparePair(12, null)).toBeNull();
    expect(comparePair(2, 30)).toBeNull();
  });
});
