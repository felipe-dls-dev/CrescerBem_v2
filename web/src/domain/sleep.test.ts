import { describe, expect, it } from 'vitest';
import {
  averageSleepMinutes,
  describeSleep,
  formatSleepDuration,
  isNightSleep,
  sleepByDay,
  sleepErrors,
  sleepKind,
  sleepMinutes,
  sleepToTimelineItem,
} from './sleep';
import type { Sleep } from './types';

const sleep = (start: string, end: string, id = 1): Sleep => ({ id, babyId: 1, start, end });

describe('sono', () => {
  it('minutos dormidos, também passando da meia-noite', () => {
    expect(sleepMinutes(sleep('2026-11-19T14:00', '2026-11-19T15:30'))).toBe(90);
    expect(sleepMinutes(sleep('2026-11-19T21:30', '2026-11-20T06:15'))).toBe(525);
    expect(sleepMinutes(sleep('2026-11-19T15:00', '2026-11-19T14:00'))).toBe(0); // dado inválido não vira tempo negativo
  });

  it('soneca ou noite: só um rótulo pela hora em que começou', () => {
    expect(isNightSleep('2026-11-19T18:59')).toBe(false);
    expect(isNightSleep('2026-11-19T19:00')).toBe(true);
    expect(isNightSleep('2026-11-19T23:30')).toBe(true);
    expect(isNightSleep('2026-11-19T00:10')).toBe(true);
    expect(isNightSleep('2026-11-19T05:59')).toBe(true);
    expect(isNightSleep('2026-11-19T06:00')).toBe(false);
    expect(sleepKind(sleep('2026-11-19T14:00', '2026-11-19T15:00'))).toBe('soneca');
    expect(sleepKind(sleep('2026-11-19T21:00', '2026-11-20T05:00'))).toBe('noite');
  });

  it('texto do registro', () => {
    expect(formatSleepDuration(45)).toBe('45 min');
    expect(formatSleepDuration(90)).toBe('1 h 30 min');
    expect(describeSleep(sleep('2026-11-19T14:00', '2026-11-19T15:30'))).toBe('1 h 30 min · das 14:00 às 15:30 · soneca');
    expect(describeSleep(sleep('2026-11-19T21:30', '2026-11-20T06:15'))).toBe('8 h 45 min · das 21:30 às 06:15 de 20/11 · noite');
  });

  it('entra na linha do tempo no horário em que começou', () => {
    expect(sleepToTimelineItem(sleep('2026-11-19T14:00', '2026-11-19T15:30', 7))).toEqual({
      type: 'SLEEP',
      id: 7,
      date: '2026-11-19',
      time: '14:00',
      title: 'Sono',
      detail: '1 h 30 min · das 14:00 às 15:30 · soneca',
    });
  });

  it('erros do formulário em linguagem simples', () => {
    expect(sleepErrors(null, '2026-11-19T10:00')).toEqual(['Informe quando dormiu.']);
    expect(sleepErrors('2026-11-19T09:00', null)).toEqual(['Informe quando acordou.']);
    expect(sleepErrors('2026-11-19T10:00', '2026-11-19T10:00')).toEqual(['O fim do sono precisa ser depois do começo.']);
    expect(sleepErrors('2026-11-19T10:00', '2026-11-19T09:00')).toEqual(['O fim do sono precisa ser depois do começo.']);
    expect(sleepErrors('2026-11-18T08:00', '2026-11-19T09:00')).toEqual(['Confira as datas: esse sono tem mais de 24 horas.']);
    expect(sleepErrors('2026-11-19T21:00', '2026-11-20T06:00')).toEqual([]);
  });
});

describe('resumo por dia', () => {
  const list = [
    sleep('2026-11-19T09:00', '2026-11-19T10:00', 1),
    sleep('2026-11-19T14:00', '2026-11-19T15:30', 2),
    sleep('2026-11-19T21:00', '2026-11-20T05:00', 3), // a noite conta no dia em que começou
    sleep('2026-11-17T13:00', '2026-11-17T14:00', 4),
  ];

  it('sete dias terminando em [end], do mais antigo ao mais novo, cada sono no dia em que começou', () => {
    const days = sleepByDay(list, '2026-11-20', 7);
    expect(days).toHaveLength(7);
    expect(days[0].date).toBe('2026-11-14');
    expect(days[6].date).toBe('2026-11-20');
    expect(days.find((d) => d.date === '2026-11-19')).toEqual({ date: '2026-11-19', minutes: 60 + 90 + 480, count: 3 });
    expect(days.find((d) => d.date === '2026-11-20')).toEqual({ date: '2026-11-20', minutes: 0, count: 0 });
    expect(days.find((d) => d.date === '2026-11-17')?.count).toBe(1);
  });

  it('a média só conta os dias com registro (dia sem registro não é dia sem sono)', () => {
    const days = sleepByDay(list, '2026-11-20', 7);
    expect(averageSleepMinutes(days)).toBe(Math.round((60 + 630) / 2));
    expect(averageSleepMinutes(sleepByDay([], '2026-11-20', 7))).toBeNull();
  });
});
