// Alimentos novos: cruza o que foi anotado na alimentação com o catálogo do Guia Alimentar (content/foods.ts).
// Funções puras. Só diz o que já foi oferecido e o que ainda não: não recomenda quando oferecer nada.

import { FOOD_GROUPS, type FoodDef, type FoodGroup } from '../content/foods';
import { dateOf } from './dates';
import type { Feeding, LocalDate } from './types';

/** Texto sem acento, em minúsculas, só com letras e números separados por um espaço ("Batata-doce" → "batata doce"). */
export function normalizeFood(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Identificador estável de um alimento do catálogo. */
export function foodKey(group: FoodGroup, def: FoodDef): string {
  return `${group.key}:${normalizeFood(def.name)}`;
}

/** Os nomes pelos quais um alimento do catálogo pode ter sido escrito: o nome (sem o parêntese) e os apelidos. */
const termsOf = (def: FoodDef): string[] => [def.name.replace(/\(.*\)/, ''), ...(def.aliases ?? [])].map(normalizeFood).filter((t) => t !== '');

interface Term {
  term: string;
  key: string;
  pattern: RegExp;
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Termos mais longos primeiro: "batata doce" é encontrado antes de "batata", e o que foi achado sai do texto, então uma
// refeição de "batata doce" conta só para a batata-doce.
const ALL_TERMS: Term[] = FOOD_GROUPS.flatMap((group) =>
  group.foods.flatMap((def) => termsOf(def).map((term) => ({ term, key: foodKey(group, def), pattern: new RegExp(`(^| )${escapeRegExp(term)}(s|es)?(?= |$)`, 'g') }))),
).sort((a, b) => b.term.length - a.term.length);

/** Quais alimentos do catálogo aparecem num texto livre ("papinha de abóbora com carne moída"). */
export function matchFoods(text: string): string[] {
  let rest = normalizeFood(text);
  const found: string[] = [];
  for (const { key, pattern } of ALL_TERMS) {
    pattern.lastIndex = 0;
    if (!pattern.test(rest)) continue;
    pattern.lastIndex = 0;
    rest = rest.replace(pattern, ' ').replace(/\s+/g, ' ').trim();
    if (!found.includes(key)) found.push(key);
  }
  return found;
}

export interface FoodStatus {
  def: FoodDef;
  key: string;
  /** Dia em que foi anotado pela primeira vez, ou null se ainda não foi oferecido. */
  first: LocalDate | null;
  times: number;
}

export interface GroupStatus {
  group: FoodGroup;
  foods: FoodStatus[];
  offered: number;
}

export interface FoodProgress {
  groups: GroupStatus[];
  /** Quantos alimentos do catálogo já foram oferecidos, e quantos o catálogo tem. */
  offered: number;
  total: number;
  /** Alimentos anotados que não estão no catálogo, com a primeira data e quantas vezes (o mais recente primeiro). */
  others: { food: string; first: LocalDate; times: number }[];
}

export function foodProgress(feedings: Feeding[]): FoodProgress {
  const seen = new Map<string, { first: LocalDate; times: number }>();
  const others = new Map<string, { food: string; first: LocalDate; times: number }>();
  for (const feeding of feedings) {
    const text = feeding.food?.trim();
    if (!text) continue;
    const day = dateOf(feeding.dateTime);
    const keys = matchFoods(text);
    if (keys.length === 0) {
      const key = normalizeFood(text);
      const current = others.get(key);
      if (!current) others.set(key, { food: text, first: day, times: 1 });
      else {
        current.times++;
        if (day < current.first) {
          current.first = day;
          current.food = text;
        }
      }
      continue;
    }
    for (const key of keys) {
      const current = seen.get(key);
      if (!current) seen.set(key, { first: day, times: 1 });
      else {
        current.times++;
        if (day < current.first) current.first = day;
      }
    }
  }
  const groups = FOOD_GROUPS.map((group) => {
    const foods = group.foods.map((def) => {
      const key = foodKey(group, def);
      const hit = seen.get(key);
      return { def, key, first: hit?.first ?? null, times: hit?.times ?? 0 };
    });
    return { group, foods, offered: foods.filter((x) => x.first !== null).length };
  });
  return {
    groups,
    offered: groups.reduce((sum, g) => sum + g.offered, 0),
    total: groups.reduce((sum, g) => sum + g.foods.length, 0),
    others: [...others.values()].sort((a, b) => (a.first < b.first ? 1 : a.first > b.first ? -1 : a.food.localeCompare(b.food, 'pt-BR'))),
  };
}
