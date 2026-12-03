import { describe, expect, it } from 'vitest';
import {
  TUMMY_SLEEP_WARNING,
  TUMMY_TIME_TIP,
  activityByDay,
  activityErrors,
  activityMinutes,
  activityToTimelineItem,
  activityTotalOn,
  describeActivity,
  formatActivityDuration,
} from './activity';
import type { Activity } from './types';

const act = (id: number, start: string, end: string): Activity => ({ id, babyId: 1, kind: 'TUMMY_TIME', start, end });

describe('atividades cronometradas', () => {
  it('duração e texto', () => {
    expect(activityMinutes(act(1, '2026-11-19T10:00', '2026-11-19T10:07'))).toBe(7);
    expect(activityMinutes(act(1, '2026-11-19T10:10', '2026-11-19T10:00'))).toBe(0);
    expect(formatActivityDuration(0)).toBe('menos de 1 min');
    expect(formatActivityDuration(7)).toBe('7 min');
    expect(formatActivityDuration(65)).toBe('1 h 05 min');
    expect(describeActivity(act(1, '2026-11-19T10:00', '2026-11-19T10:07'))).toBe('7 min · das 10:00 às 10:07');
  });

  it('entra na linha do tempo com o nome da atividade', () => {
    expect(activityToTimelineItem(act(5, '2026-11-19T10:00', '2026-11-19T10:07'))).toEqual({
      type: 'ACTIVITY',
      id: 5,
      date: '2026-11-19',
      time: '10:00',
      title: 'Barriga para baixo',
      detail: '7 min · das 10:00 às 10:07',
    });
    expect(activityToTimelineItem({ ...act(6, '2026-11-19T08:00', '2026-11-19T08:10'), kind: 'PELVIC_FLOOR' }).title).toBe('Exercício do assoalho pélvico');
  });

  it('erros do formulário em linguagem simples', () => {
    expect(activityErrors(null, '2026-11-19T10:00')).toEqual(['Informe quando começou.']);
    expect(activityErrors('2026-11-19T10:00', null)).toEqual(['Informe quando terminou.']);
    expect(activityErrors('2026-11-19T10:00', '2026-11-19T10:00')).toEqual(['O fim precisa ser depois do começo.']);
    expect(activityErrors('2026-11-19T08:00', '2026-11-19T14:01')).toEqual(['Confira as horas: essa atividade tem mais de 6 horas.']);
    expect(activityErrors('2026-11-19T10:00', '2026-11-19T10:05')).toEqual([]);
  });

  it('total do dia e dos últimos dias', () => {
    const list = [act(1, '2026-11-19T09:00', '2026-11-19T09:05'), act(2, '2026-11-19T15:00', '2026-11-19T15:10'), act(3, '2026-11-17T09:00', '2026-11-17T09:03')];
    expect(activityTotalOn(list, '2026-11-19')).toEqual({ date: '2026-11-19', minutes: 15, count: 2 });
    expect(activityTotalOn(list, '2026-11-18')).toEqual({ date: '2026-11-18', minutes: 0, count: 0 });
    const week = activityByDay(list, '2026-11-19', 7);
    expect(week).toHaveLength(7);
    expect(week[0].date).toBe('2026-11-13');
    expect(week[6].minutes).toBe(15);
  });
});

describe('textos da Caderneta de Saúde da Criança', () => {
  it('seguem a Caderneta e não inventam tempo recomendado', () => {
    expect(TUMMY_TIME_TIP).toContain('Caderneta de Saúde da Criança');
    expect(TUMMY_TIME_TIP).toContain('levantar a cabeça');
    expect(TUMMY_SLEEP_WARNING).toContain('nunca deve ficar de barriga para baixo');
    expect(TUMMY_SLEEP_WARNING).toContain('barriga para cima');
    expect(`${TUMMY_TIME_TIP} ${TUMMY_SLEEP_WARNING}`).not.toMatch(/\d+ ?(min|minutos|vezes)/i); // sem número de tempo ou de vezes
  });
});
