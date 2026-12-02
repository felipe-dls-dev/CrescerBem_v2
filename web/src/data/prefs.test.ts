import { beforeEach, describe, expect, it } from 'vitest';
import { Prefs, PREF_KEYS } from './prefs';

beforeEach(() => localStorage.clear());

describe('tour guiado: um "já visto" para o bebê e outro para a gestação', () => {
  it('começa sem estado nenhum nos dois', () => {
    expect(Prefs.getTour('bebe')).toBeNull();
    expect(Prefs.getTour('gestacao')).toBeNull();
  });

  it('cada tour guarda o seu estado, sem mexer no do outro', () => {
    Prefs.setTour('pending', 'gestacao');
    expect(Prefs.getTour('gestacao')).toBe('pending');
    expect(Prefs.getTour('bebe')).toBeNull();

    // Ver o da gestação não gasta o do bebê.
    Prefs.setTour('done', 'gestacao');
    Prefs.setTour('pending', 'bebe');
    expect(Prefs.getTour('gestacao')).toBe('done');
    expect(Prefs.getTour('bebe')).toBe('pending');
  });

  it('o tour do bebê segue na chave de antes, para quem já o viu continuar como visto', () => {
    localStorage.setItem('crescerbem.tour', 'done');
    expect(Prefs.getTour('bebe')).toBe('done');
    expect(Prefs.getTour('gestacao')).toBeNull();
  });

  it('valores estranhos viram "sem estado"', () => {
    localStorage.setItem(PREF_KEYS.tourPregnancy, 'talvez');
    expect(Prefs.getTour('gestacao')).toBeNull();
  });

  it('"apagar tudo" mantém os dois tours como vistos', () => {
    Prefs.setTour('done', 'bebe');
    Prefs.setTour('done', 'gestacao');
    Prefs.setFirstStepsHidden(true);
    Prefs.clearAll();
    expect(Prefs.getTour('bebe')).toBe('done');
    expect(Prefs.getTour('gestacao')).toBe('done');
    expect(Prefs.getFirstStepsHidden()).toBe(false);
  });
});
