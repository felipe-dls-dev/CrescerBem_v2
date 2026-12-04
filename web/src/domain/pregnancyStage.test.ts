import { describe, expect, it } from 'vitest';
import { PREGNANCY_STAGES } from '../content/pregnancyStages';
import { completedWeeks, stageForWeek } from './pregnancyStage';

describe('o bebê nesta fase (caderneta)', () => {
  it('as fases estão em ordem e começam na semana 0', () => {
    expect(PREGNANCY_STAGES[0].fromWeek).toBe(0);
    expect(PREGNANCY_STAGES.map((s) => s.fromWeek)).toEqual([0, 5, 14, 17, 20, 25, 33, 37]);
    expect(PREGNANCY_STAGES.map((s) => s.fruit)).toEqual(['um grão de arroz', 'um limão', 'uma laranja', 'uma manga', 'um mamão pequeno', 'um abacaxi', 'um melão', 'uma melancia']);
  });

  it('cada semana cai na fase da caderneta, e semana fora de uma faixa descrita usa a fase anterior', () => {
    const fruit = (week: number) => stageForWeek(week).fruit;
    expect(fruit(0)).toBe('um grão de arroz');
    expect(fruit(4)).toBe('um grão de arroz');
    expect(fruit(5)).toBe('um limão');
    expect(fruit(13)).toBe('um limão');
    expect(fruit(14)).toBe('uma laranja');
    expect(fruit(16)).toBe('uma laranja');
    expect(fruit(17)).toBe('uma manga');
    expect(fruit(19)).toBe('uma manga'); // a caderneta não descreve a 19ª: vale a fase anterior
    expect(fruit(20)).toBe('um mamão pequeno');
    expect(fruit(24)).toBe('um mamão pequeno');
    expect(fruit(25)).toBe('um abacaxi');
    expect(fruit(32)).toBe('um abacaxi');
    expect(fruit(33)).toBe('um melão');
    expect(fruit(36)).toBe('um melão');
    expect(fruit(37)).toBe('uma melancia');
    expect(fruit(42)).toBe('uma melancia');
  });

  it('os tamanhos são os da caderneta', () => {
    expect(stageForWeek(18).size).toBe('Mede cerca de 17 a 20 cm e pesa entre 200 e 250 gramas.');
    expect(stageForWeek(30).size).toBe('Mede cerca de 34 a 43 cm e pesa entre 1 e 2 kg.');
    expect(stageForWeek(40).size).toBe('Mede cerca de 48 a 52 cm e pesa entre 3 e 4 kg.');
    expect(stageForWeek(8).size).toBeNull();
  });

  it('semanas completas pela data provável do parto, de 0 a 42, e nada antes de começar', () => {
    const due = '2027-03-01'; // dia 0 = 2026-05-25
    expect(completedWeeks(due, '2026-05-25')).toBe(0);
    expect(completedWeeks(due, '2026-06-01')).toBe(1);
    expect(completedWeeks(due, '2026-10-12')).toBe(20);
    expect(completedWeeks(due, '2027-03-01')).toBe(40);
    expect(completedWeeks(due, '2027-04-30')).toBe(42); // passou do tempo: não passa de 42
    expect(completedWeeks(due, '2026-05-01')).toBeNull();
  });
});
