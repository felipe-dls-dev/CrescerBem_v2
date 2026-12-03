import { describe, expect, it } from 'vitest';
import { DEFAULT_NIGHT_AUTO, isNightNow, isNightTime, isValidClock, parseNightAuto } from './nightMode';

describe('horário do modo madrugada', () => {
  it('janela que passa da meia-noite (22:00 a 06:00)', () => {
    expect(isNightTime('21:59', '22:00', '06:00')).toBe(false);
    expect(isNightTime('22:00', '22:00', '06:00')).toBe(true);
    expect(isNightTime('23:59', '22:00', '06:00')).toBe(true);
    expect(isNightTime('00:00', '22:00', '06:00')).toBe(true);
    expect(isNightTime('05:59', '22:00', '06:00')).toBe(true);
    expect(isNightTime('06:00', '22:00', '06:00')).toBe(false);
    expect(isNightTime('12:00', '22:00', '06:00')).toBe(false);
  });

  it('janela no mesmo dia (13:00 a 15:30)', () => {
    expect(isNightTime('12:59', '13:00', '15:30')).toBe(false);
    expect(isNightTime('13:00', '13:00', '15:30')).toBe(true);
    expect(isNightTime('15:29', '13:00', '15:30')).toBe(true);
    expect(isNightTime('15:30', '13:00', '15:30')).toBe(false);
  });

  it('começo igual ao fim nunca liga', () => {
    expect(isNightTime('03:00', '22:00', '22:00')).toBe(false);
    expect(isNightTime('22:00', '22:00', '22:00')).toBe(false);
  });

  it('só liga se o horário automático estiver ligado', () => {
    expect(isNightNow({ on: false, from: '22:00', to: '06:00' }, '23:00')).toBe(false);
    expect(isNightNow({ on: true, from: '22:00', to: '06:00' }, '23:00')).toBe(true);
    expect(isNightNow({ on: true, from: '22:00', to: '06:00' }, '12:00')).toBe(false);
  });

  it('lê o que foi guardado; texto estranho ou horas inválidas voltam ao padrão', () => {
    expect(parseNightAuto(null)).toBe(DEFAULT_NIGHT_AUTO);
    expect(parseNightAuto('não é json')).toBe(DEFAULT_NIGHT_AUTO);
    expect(parseNightAuto('42')).toEqual(DEFAULT_NIGHT_AUTO);
    expect(parseNightAuto(JSON.stringify({ on: true, from: '20:30', to: '05:15' }))).toEqual({ on: true, from: '20:30', to: '05:15' });
    expect(parseNightAuto(JSON.stringify({ on: 'sim', from: '25:00', to: 'abc' }))).toEqual(DEFAULT_NIGHT_AUTO);
    expect(parseNightAuto(JSON.stringify({ on: true, from: '20:30' }))).toEqual({ on: true, from: '20:30', to: '06:00' });
  });

  it('valida a hora', () => {
    expect(isValidClock('00:00')).toBe(true);
    expect(isValidClock('23:59')).toBe(true);
    expect(isValidClock('24:00')).toBe(false);
    expect(isValidClock('7:00')).toBe(false);
    expect(isValidClock(null)).toBe(false);
  });
});
