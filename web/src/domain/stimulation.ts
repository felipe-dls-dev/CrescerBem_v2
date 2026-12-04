// Brincadeiras por idade: escolhe a faixa da Caderneta de Saúde da Criança que combina com a idade do bebê e a "ideia do dia".
// A ideia do dia só repete a cada volta completa pelas brincadeiras da faixa e é a mesma o dia inteiro (não sorteia).

import { BabyAge } from './babyAge';
import type { LocalDate } from './types';
import { STIMULATION_BANDS, type StimulationBand, type StimulationItem } from '../content/stimulation';

/** A faixa da idade em meses completos; depois dos 3 anos a caderneta não traz mais sugestões. */
export function bandForMonths(months: number): StimulationBand | null {
  if (!Number.isFinite(months) || months < 0) return null;
  return STIMULATION_BANDS.find((b) => months >= b.from && months < b.to) ?? null;
}

export const bandFor = (birthDate: LocalDate, on: LocalDate): StimulationBand | null => bandForMonths(BabyAge.months(birthDate, on));

export const playItems = (band: StimulationBand): StimulationItem[] => band.items.filter((i) => i.play);

/** A brincadeira do dia: a mesma durante o dia todo e que anda uma por dia pelas da faixa. Sem faixa, não há ideia. */
export function dailyIdea(birthDate: LocalDate, on: LocalDate): { band: StimulationBand; item: StimulationItem } | null {
  const band = bandFor(birthDate, on);
  if (!band) return null;
  const plays = playItems(band);
  if (plays.length === 0) return null;
  return { band, item: plays[Math.max(0, BabyAge.days(birthDate, on)) % plays.length] };
}
