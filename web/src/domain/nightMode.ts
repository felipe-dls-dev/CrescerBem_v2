// Modo madrugada: tela preta com texto âmbar, para mamadas e trocas no escuro. Pode ligar sozinho num horário.
// Regras puras do horário (sem relógio nem tela).

import type { LocalTime } from './types';

export interface NightAuto {
  on: boolean;
  /** Hora em que o modo madrugada começa (ex.: "22:00"). */
  from: LocalTime;
  /** Hora em que termina (ex.: "06:00"). Pode ser "menor" que o começo: a janela passa da meia-noite. */
  to: LocalTime;
}

export const DEFAULT_NIGHT_AUTO: NightAuto = { on: false, from: '22:00', to: '06:00' };

export const isValidClock = (value: unknown): value is LocalTime => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** Lê o que foi guardado; qualquer coisa estranha vira o padrão (desligado), e horas inválidas voltam ao padrão. */
export function parseNightAuto(raw: string | null): NightAuto {
  if (!raw) return DEFAULT_NIGHT_AUTO;
  try {
    const p = JSON.parse(raw) as Partial<NightAuto> | null;
    if (!p || typeof p !== 'object') return DEFAULT_NIGHT_AUTO;
    return {
      on: p.on === true,
      from: isValidClock(p.from) ? p.from : DEFAULT_NIGHT_AUTO.from,
      to: isValidClock(p.to) ? p.to : DEFAULT_NIGHT_AUTO.to,
    };
  } catch {
    return DEFAULT_NIGHT_AUTO;
  }
}

/**
 * [at] está dentro da janela [from, to)? Se o começo é depois do fim (22:00 a 06:00) a janela passa da meia-noite.
 * Começo igual ao fim não é janela nenhuma (nunca liga), para não ficar a noite inteira por engano.
 */
export function isNightTime(at: LocalTime, from: LocalTime, to: LocalTime): boolean {
  if (from === to) return false;
  return from < to ? at >= from && at < to : at >= from || at < to;
}

/** O modo madrugada está ligado agora pelo horário? */
export const isNightNow = (auto: NightAuto, at: LocalTime): boolean => auto.on && isNightTime(at, auto.from, auto.to);
