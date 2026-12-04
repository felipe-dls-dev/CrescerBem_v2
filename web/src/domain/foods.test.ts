import { describe, expect, it } from 'vitest';
import { FOOD_GROUPS, FOODS_ALLERGY_TEXT, FOODS_AVOID } from '../content/foods';
import { foodProgress, matchFoods, normalizeFood } from './foods';
import type { Feeding } from './types';

const feeding = (id: number, dateTime: string, food: string | null, extra: Partial<Feeding> = {}): Feeding => ({ id, babyId: 1, dateTime, type: 'SOLID_MEAL', food, firstTime: false, ...extra });
const names = (keys: string[]) => keys.map((k) => k.split(':')[1]);

describe('catálogo do guia', () => {
  it('não repete alimento nem nome dentro do catálogo', () => {
    const all = FOOD_GROUPS.flatMap((g) => g.foods.map((d) => normalizeFood(d.name)));
    expect(new Set(all).size).toBe(all.length);
    expect(FOOD_GROUPS.length).toBe(8);
    expect(FOOD_GROUPS.every((g) => g.foods.length > 0 && g.care.length > 0)).toBe(true);
  });

  it('só o leite de vaca tem o aviso de alergia (é o que o guia diz); o guia não manda esperar dias entre alimentos', () => {
    const flagged = FOOD_GROUPS.flatMap((g) => g.foods.filter((d) => d.allergyNote).map((d) => d.name));
    expect(flagged).toEqual(['Leite de vaca']);
    expect(FOODS_ALLERGY_TEXT.join(' ')).toContain('leite de vaca');
    expect(JSON.stringify(FOOD_GROUPS)).not.toMatch(/dias de observa|espere \d|aguarde \d/i);
  });

  it('a lista do que não oferecer traz açúcar, mel e pipoca', () => {
    expect(FOODS_AVOID.map((a) => a.title)).toEqual(expect.arrayContaining(['Açúcar', 'Mel', 'Pipoca']));
  });
});

describe('reconhecer alimentos num texto livre', () => {
  it('ignora acento, maiúsculas e plural', () => {
    expect(names(matchFoods('MAÇÃ'))).toEqual(['maca']);
    expect(names(matchFoods('bananas'))).toEqual(['banana']);
    expect(names(matchFoods('Abobora'))).toEqual(['abobora']);
  });

  it('acha vários alimentos numa refeição, e o termo mais longo vence', () => {
    expect(names(matchFoods('arroz, feijão e cenoura')).sort()).toEqual(['arroz', 'cenoura', 'feijao']);
    expect(names(matchFoods('batata doce amassada'))).toEqual(['batata doce']);
    expect(names(matchFoods('arroz integral'))).toEqual(['arroz integral']);
    expect(names(matchFoods('couve-flor'))).toEqual(['couve flor']);
    expect(names(matchFoods('carne de porco com batata')).sort()).toEqual(['batata', 'carne de porco']);
  });

  it('aceita os outros nomes do alimento', () => {
    expect(names(matchFoods('jerimum'))).toEqual(['abobora']);
    expect(names(matchFoods('aipim cozido'))).toEqual(['mandioca']);
    expect(names(matchFoods('mexerica'))).toEqual(['tangerina']);
    expect(names(matchFoods('Pêra'))).toEqual(['pera']);
  });

  it('não confunde pedaço de palavra com alimento', () => {
    expect(matchFoods('papinha caseira')).toEqual([]);
    expect(matchFoods('limão')).toEqual([]);
    expect(matchFoods('')).toEqual([]);
  });
});

describe('progresso da introdução alimentar', () => {
  it('conta o que foi oferecido, a primeira data e quantas vezes, por grupo', () => {
    const progress = foodProgress([
      feeding(1, '2026-11-10T12:00', 'Banana', { type: 'FRUIT' }),
      feeding(2, '2026-11-05T12:00', 'banana', { type: 'FRUIT', firstTime: true }),
      feeding(3, '2026-11-12T12:00', 'Papinha de abóbora e frango'),
      feeding(4, '2026-11-12T13:00', null),
    ]);
    const fruit = progress.groups.find((g) => g.group.key === 'frutas')!;
    expect(fruit.offered).toBe(1);
    expect(fruit.foods.find((x) => x.def.name === 'Banana')).toMatchObject({ first: '2026-11-05', times: 2 });
    expect(fruit.foods.find((x) => x.def.name === 'Uva')).toMatchObject({ first: null, times: 0 });
    expect(progress.groups.find((g) => g.group.key === 'legumes')!.foods.find((x) => x.def.name === 'Abóbora')!.first).toBe('2026-11-12');
    expect(progress.groups.find((g) => g.group.key === 'carnes')!.foods.find((x) => x.def.name === 'Frango')!.first).toBe('2026-11-12');
    expect(progress.offered).toBe(3);
    expect(progress.total).toBe(FOOD_GROUPS.reduce((sum, g) => sum + g.foods.length, 0));
    expect(progress.others).toEqual([]);
  });

  it('o que não está no catálogo vai para "outros", sem repetir e com o mais recente primeiro', () => {
    const progress = foodProgress([
      feeding(1, '2026-11-01T12:00', 'Papinha da vovó'),
      feeding(2, '2026-11-03T12:00', 'papinha da vovó'),
      feeding(3, '2026-11-08T12:00', 'Biscoito de polvilho'),
    ]);
    expect(progress.offered).toBe(0);
    expect(progress.others).toEqual([
      { food: 'Biscoito de polvilho', first: '2026-11-08', times: 1 },
      { food: 'Papinha da vovó', first: '2026-11-01', times: 2 },
    ]);
  });

  it('sem nenhuma alimentação, nada foi oferecido', () => {
    const progress = foodProgress([]);
    expect(progress.offered).toBe(0);
    expect(progress.others).toEqual([]);
    expect(progress.groups.every((g) => g.offered === 0)).toBe(true);
  });
});
