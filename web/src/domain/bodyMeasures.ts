// Peso, altura e perímetro cefálico do bebê registrados no mesmo momento (um só formulário).

import { Formats } from './formats';
import { measurementLabel } from './labels';
import { Plausibility } from './plausibility';
import { MEASUREMENT_TYPES, type BodyMeasurementType } from './types';

/** O que foi digitado em cada campo. Campo vazio = não foi medido. */
export type BodyMeasureTexts = Record<BodyMeasurementType, string>;

export interface BodyMeasureEntry {
  type: BodyMeasurementType;
  value: number;
}

export const EMPTY_BODY_TEXTS: BodyMeasureTexts = { WEIGHT: '', HEIGHT: '', HEAD_CIRCUMFERENCE: '' };

const EXAMPLE: Record<BodyMeasurementType, string> = { WEIGHT: '4,250', HEIGHT: '54,5', HEAD_CIRCUMFERENCE: '36,0' };

export const NOTHING_MEASURED = 'Preencha pelo menos uma medida: peso, altura ou perímetro cefálico.';

/**
 * Lê os campos: os vazios são ignorados; o que foi digitado e não é número, ou é zero, vira problema
 * (nada é salvo enquanto houver problema). A ordem é sempre peso, altura e perímetro cefálico.
 */
export function readBodyMeasures(texts: BodyMeasureTexts): { entries: BodyMeasureEntry[]; problems: string[] } {
  const entries: BodyMeasureEntry[] = [];
  const problems: string[] = [];
  for (const type of MEASUREMENT_TYPES) {
    const text = texts[type];
    if (text.trim() === '') continue;
    const value = Formats.parseDecimal(text);
    if (value === null) problems.push(`${measurementLabel[type]}: informe só números, com vírgula (ex.: ${EXAMPLE[type]}).`);
    else if (value <= 0) problems.push(`${measurementLabel[type]}: o valor precisa ser maior que zero.`);
    else entries.push({ type, value });
  }
  if (entries.length === 0 && problems.length === 0) problems.push(NOTHING_MEASURED);
  return { entries, problems };
}

/** Avisos de valor improvável (ex.: peso em gramas), um por medida. Nunca bloqueiam o salvar. */
export function bodyMeasureWarnings(entries: BodyMeasureEntry[]): string[] {
  return entries.map((e) => Plausibility.measurementWarning(e.type, e.value)).filter((w): w is string => w !== null);
}

/** "Medida salva." (uma) ou "3 medidas salvas." (várias). */
export function savedMeasuresMessage(count: number): string {
  return count === 1 ? 'Medida salva.' : `${count} medidas salvas.`;
}
