import { describe, expect, it } from 'vitest';
import {
  breastfeedingResult,
  currentSide,
  elapsedBySide,
  elapsedMs,
  finish,
  formatStopwatch,
  isRunning,
  localDateTimeToMs,
  pause,
  resume,
  sinceText,
  spokenDuration,
  startedAtLocal,
  startSession,
  switchSide,
} from './timers';

const SEC = 1000;
const MIN = 60 * SEC;
const T0 = new Date(2026, 10, 19, 14, 30, 0).getTime(); // 19/11/2026 14:30, horário do aparelho

describe('cronômetro', () => {
  it('começa contando e o tempo é a diferença até agora', () => {
    const s = startSession('SLEEP', 1, T0);
    expect(isRunning(s)).toBe(true);
    expect(elapsedMs(s, T0 + 90 * SEC)).toBe(90 * SEC);
  });

  it('a pausa não conta, e continuar abre outro trecho', () => {
    let s = startSession('TUMMY_TIME', 1, T0);
    s = pause(s, T0 + 2 * MIN);
    expect(isRunning(s)).toBe(false);
    expect(elapsedMs(s, T0 + 10 * MIN)).toBe(2 * MIN); // parado
    s = resume(s, T0 + 10 * MIN);
    expect(isRunning(s)).toBe(true);
    expect(elapsedMs(s, T0 + 13 * MIN)).toBe(5 * MIN); // 2 + 3
  });

  it('pausar de novo ou continuar de novo não muda nada', () => {
    const s = startSession('SLEEP', 1, T0);
    expect(resume(s, T0 + MIN)).toBe(s);
    const paused = pause(s, T0 + MIN);
    expect(pause(paused, T0 + 5 * MIN)).toBe(paused);
  });

  it('terminar fecha o trecho que corre e deixa os fechados como estão', () => {
    const s = finish(pause(startSession('SLEEP', 1, T0), T0 + 4 * MIN), T0 + 20 * MIN);
    expect(elapsedMs(s, T0 + 99 * MIN)).toBe(4 * MIN);
    const running = finish(startSession('SLEEP', 1, T0), T0 + 7 * MIN);
    expect(isRunning(running)).toBe(false);
    expect(elapsedMs(running, T0 + 99 * MIN)).toBe(7 * MIN);
  });

  it('sobrevive a fechar o app: só dependem dos horários guardados', () => {
    const saved = JSON.parse(JSON.stringify(startSession('BREASTFEEDING', 1, T0, 'LEFT')));
    expect(elapsedMs(saved, T0 + 25 * MIN)).toBe(25 * MIN);
  });

  it('relógio que anda para trás não gera tempo negativo', () => {
    const s = pause(startSession('SLEEP', 1, T0), T0 - 5 * MIN);
    expect(elapsedMs(s, T0)).toBe(0);
    expect(elapsedMs(startSession('SLEEP', 1, T0), T0 - MIN)).toBe(0);
  });
});

describe('mamada: lados', () => {
  it('trocar de lado não pausa e separa o tempo de cada peito', () => {
    let s = startSession('BREASTFEEDING', 1, T0, 'LEFT');
    s = switchSide(s, T0 + 7 * MIN, 'RIGHT');
    expect(isRunning(s)).toBe(true);
    expect(currentSide(s)).toBe('RIGHT');
    const by = elapsedBySide(s, T0 + 12 * MIN);
    expect(by.LEFT).toBe(7 * MIN);
    expect(by.RIGHT).toBe(5 * MIN);
    expect(elapsedMs(s, T0 + 12 * MIN)).toBe(12 * MIN);
  });

  it('trocar para o lado em que já está não muda nada', () => {
    const s = startSession('BREASTFEEDING', 1, T0, 'LEFT');
    expect(switchSide(s, T0 + MIN, 'LEFT')).toBe(s);
  });

  it('continuar depois da pausa volta ao mesmo peito', () => {
    let s = startSession('BREASTFEEDING', 1, T0, 'RIGHT');
    s = pause(s, T0 + 3 * MIN);
    s = resume(s, T0 + 6 * MIN);
    expect(currentSide(s)).toBe('RIGHT');
    expect(elapsedBySide(s, T0 + 8 * MIN).RIGHT).toBe(5 * MIN);
  });

  it('é possível voltar ao primeiro peito: os trechos somam', () => {
    let s = startSession('BREASTFEEDING', 1, T0, 'LEFT');
    s = switchSide(s, T0 + 4 * MIN, 'RIGHT');
    s = switchSide(s, T0 + 8 * MIN, 'LEFT');
    const by = elapsedBySide(s, T0 + 10 * MIN);
    expect(by.LEFT).toBe(6 * MIN);
    expect(by.RIGHT).toBe(4 * MIN);
  });
});

describe('o que a mamada vira no registro', () => {
  it('um peito só', () => {
    const s = finish(startSession('BREASTFEEDING', 1, T0, 'RIGHT'), T0 + 11 * MIN);
    expect(breastfeedingResult(s, T0 + 11 * MIN)).toEqual({ breastSide: 'RIGHT', durationMinutes: 11, leftMinutes: 0, rightMinutes: 11 });
  });

  it('os dois peitos: lado "os dois" e o total é a soma', () => {
    let s = startSession('BREASTFEEDING', 1, T0, 'LEFT');
    s = switchSide(s, T0 + 7 * MIN + 20 * SEC, 'RIGHT');
    s = finish(s, T0 + 13 * MIN);
    expect(breastfeedingResult(s, T0 + 13 * MIN)).toEqual({ breastSide: 'BOTH', durationMinutes: 13, leftMinutes: 7, rightMinutes: 6 });
  });

  it('mamada de segundos conta 1 minuto, nunca 0', () => {
    const s = finish(startSession('BREASTFEEDING', 1, T0, 'LEFT'), T0 + 10 * SEC);
    expect(breastfeedingResult(s, T0 + 10 * SEC)).toEqual({ breastSide: 'LEFT', durationMinutes: 1, leftMinutes: 1, rightMinutes: 0 });
  });

  it('a pausa não entra na duração', () => {
    let s = startSession('BREASTFEEDING', 1, T0, 'LEFT');
    s = pause(s, T0 + 5 * MIN);
    s = resume(s, T0 + 30 * MIN);
    s = finish(s, T0 + 35 * MIN);
    expect(breastfeedingResult(s, T0 + 35 * MIN).durationMinutes).toBe(10);
  });
});

describe('horário do registro', () => {
  it('"quando começou" no formato dos registros, no horário do aparelho', () => {
    expect(startedAtLocal(startSession('SLEEP', 1, T0))).toBe('2026-11-19T14:30');
  });

  it('e de volta para milissegundos', () => {
    expect(localDateTimeToMs('2026-11-19T14:30')).toBe(T0);
    expect(localDateTimeToMs('2026-11-19')).toBe(new Date(2026, 10, 19, 0, 0).getTime());
  });
});

describe('textos do cronômetro', () => {
  it('relógio', () => {
    expect(formatStopwatch(0)).toBe('0:00');
    expect(formatStopwatch(7 * MIN + 20 * SEC)).toBe('7:20');
    expect(formatStopwatch(59 * MIN + 59 * SEC + 999)).toBe('59:59');
    expect(formatStopwatch(65 * MIN + 7 * SEC)).toBe('1:05:07');
    expect(formatStopwatch(-5)).toBe('0:00');
  });

  it('por extenso, para leitor de tela', () => {
    expect(spokenDuration(0)).toBe('0 segundos');
    expect(spokenDuration(SEC)).toBe('1 segundo');
    expect(spokenDuration(7 * MIN + 20 * SEC)).toBe('7 minutos e 20 segundos');
    expect(spokenDuration(5 * MIN)).toBe('5 minutos');
    expect(spokenDuration(60 * MIN + MIN + SEC)).toBe('1 hora, 1 minuto e 1 segundo');
  });

  it('quanto tempo faz', () => {
    expect(sinceText(T0, T0 + 20 * SEC)).toBe('agora há pouco');
    expect(sinceText(T0, T0 + 35 * MIN)).toBe('há 35 min');
    expect(sinceText(T0, T0 + 2 * 60 * MIN + 10 * MIN)).toBe('há 2 h 10 min');
    expect(sinceText(T0, T0 + 3 * 60 * MIN)).toBe('há 3 h');
    expect(sinceText(T0, T0 + 26 * 60 * MIN)).toBe('há 1 dia');
    expect(sinceText(T0, T0 - 5 * MIN)).toBe('agora há pouco');
  });
});
