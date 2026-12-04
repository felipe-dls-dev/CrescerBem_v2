// Avisos neste aparelho: o que está na hora, sem repetir, com texto discreto. Dados fictícios.

import { describe, expect, it } from 'vitest';
import { APPOINTMENT_LEAD_MINUTES, DOSE_WINDOW_MINUTES, decodeNotified, dueReminders, encodeNotified, pruneNotified } from './reminders';
import type { Appointment, MedicationDose } from './types';

const dose = (over: Partial<MedicationDose> = {}): MedicationDose => ({ id: 1, babyId: 1, name: 'Remédio Secreto', dosage: '5 ml', scheduledAt: '2026-12-01T20:00', status: 'SCHEDULED', ...over });
const apt = (over: Partial<Appointment> = {}): Appointment => ({ id: 2, babyId: 1, title: 'Pediatra Secreta', dateTime: '2026-12-01T10:00', status: 'SCHEDULED', ...over });
const none = new Set<string>();

describe('doses', () => {
  it('avisam na hora e até 60 minutos depois, não antes', () => {
    expect(dueReminders({ now: '2026-12-01T19:59', medications: [dose()], appointments: [], notified: none })).toEqual([]);
    expect(dueReminders({ now: '2026-12-01T20:00', medications: [dose()], appointments: [], notified: none })).toHaveLength(1);
    expect(dueReminders({ now: `2026-12-01T21:00`, medications: [dose()], appointments: [], notified: none })).toHaveLength(1);
    expect(DOSE_WINDOW_MINUTES).toBe(60);
    expect(dueReminders({ now: '2026-12-01T21:01', medications: [dose()], appointments: [], notified: none })).toEqual([]);
  });

  it('só doses agendadas: dada, pulada ou sem id não avisam', () => {
    const now = '2026-12-01T20:05';
    expect(dueReminders({ now, medications: [dose({ status: 'GIVEN' }), dose({ id: 3, status: 'SKIPPED' }), dose({ id: undefined })], appointments: [], notified: none })).toEqual([]);
  });

  it('o aviso é discreto: nenhum nome, dose ou local', () => {
    const [r] = dueReminders({ now: '2026-12-01T20:00', medications: [dose()], appointments: [], notified: none });
    expect(r.title).toBe('Remédio');
    expect(JSON.stringify(r)).not.toMatch(/Secreto|5 ml/);
    expect(r.url).toBe('#/form/MEDICATION?id=1');
  });
});

describe('consultas', () => {
  it('avisam quando faltam 2 horas ou menos, até a hora da consulta', () => {
    expect(APPOINTMENT_LEAD_MINUTES).toBe(120);
    expect(dueReminders({ now: '2026-12-01T07:59', medications: [], appointments: [apt()], notified: none })).toEqual([]);
    expect(dueReminders({ now: '2026-12-01T08:00', medications: [], appointments: [apt()], notified: none })).toHaveLength(1);
    expect(dueReminders({ now: '2026-12-01T10:00', medications: [], appointments: [apt()], notified: none })).toHaveLength(1);
    expect(dueReminders({ now: '2026-12-01T10:01', medications: [], appointments: [apt()], notified: none })).toEqual([]);
  });

  it('só consultas agendadas, com texto discreto', () => {
    const now = '2026-12-01T09:00';
    expect(dueReminders({ now, medications: [], appointments: [apt({ status: 'DONE' }), apt({ id: 5, status: 'CANCELED' })], notified: none })).toEqual([]);
    const [r] = dueReminders({ now, medications: [], appointments: [apt()], notified: none });
    expect(r.title).toBe('Consulta');
    expect(JSON.stringify(r)).not.toContain('Secreta');
  });

  it('remarcar a consulta gera um aviso novo (a chave leva o horário)', () => {
    const first = dueReminders({ now: '2026-12-01T09:00', medications: [], appointments: [apt()], notified: none });
    const seen = new Set(first.map((r) => r.key));
    expect(dueReminders({ now: '2026-12-01T09:05', medications: [], appointments: [apt()], notified: seen })).toEqual([]);
    expect(dueReminders({ now: '2026-12-01T09:05', medications: [], appointments: [apt({ dateTime: '2026-12-01T10:30' })], notified: seen })).toHaveLength(1);
  });
});

describe('sem repetir', () => {
  it('o que já avisou não avisa de novo', () => {
    const input = { now: '2026-12-01T20:10', medications: [dose()], appointments: [], notified: none };
    const [r] = dueReminders(input);
    expect(dueReminders({ ...input, notified: new Set([r.key]) })).toEqual([]);
  });

  it('a lista guardada em texto ida e volta e ignora linhas estragadas', () => {
    const map = new Map([['MED:1:2026-12-01T20:00', '2026-12-01'], ['APT:2:2026-12-01T10:00', '2026-12-01']]);
    expect(decodeNotified(encodeNotified(map))).toEqual(map);
    expect([...decodeNotified('lixo\n|sem dia\n2026-13|x\n2026-12-01|\n2026-12-01|ok\n').keys()]).toEqual(['ok']);
    expect(decodeNotified(null).size).toBe(0);
  });

  it('esquece o que tem mais de 3 dias', () => {
    const map = new Map([['a', '2026-11-27'], ['b', '2026-11-28'], ['c', '2026-12-01']]);
    expect([...pruneNotified(map, '2026-12-01').keys()]).toEqual(['b', 'c']);
  });
});
