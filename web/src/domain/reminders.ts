// Avisos neste aparelho, com o app aberto ou usado há pouco: quais lembretes estão na hora. Lógica pura. Os avisos são discretos
// de propósito ("Remédio", "Consulta"): aparecem na tela de bloqueio, e o nome do bebê, do remédio e da consulta não vão nelas.
// Com o app fechado quem avisa é o Google Agenda (ou, no Android, o próprio aparelho): o navegador não deixa um site agendar avisos.

import { minutesBetween } from './dates';
import type { Appointment, LocalDateTime, MedicationDose } from './types';

/** Uma dose só vira aviso até 60 minutos depois da hora; passou disso, o aviso já não ajuda. */
export const DOSE_WINDOW_MINUTES = 60;
/** A consulta avisa quando falta até 2 horas (como o segundo aviso do Google Agenda). */
export const APPOINTMENT_LEAD_MINUTES = 120;

export interface DueReminder {
  /** Chave estável: o mesmo lembrete nunca avisa duas vezes. */
  key: string;
  title: string;
  body: string;
  /** Para onde o toque no aviso leva. */
  url: string;
}

export interface ReminderInput {
  now: LocalDateTime;
  medications: MedicationDose[];
  appointments: Appointment[];
  /** Chaves de lembretes que já avisaram. */
  notified: ReadonlySet<string>;
}

export function dueReminders({ now, medications, appointments, notified }: ReminderInput): DueReminder[] {
  const out: DueReminder[] = [];
  for (const m of medications) {
    if (m.id === undefined || m.status !== 'SCHEDULED') continue;
    const late = minutesBetween(m.scheduledAt, now);
    if (late < 0 || late > DOSE_WINDOW_MINUTES) continue;
    const key = `MED:${m.id}:${m.scheduledAt}`;
    if (!notified.has(key)) out.push({ key, title: 'Remédio', body: 'Está na hora de uma dose. Toque para abrir o Crescer Bem.', url: `#/form/MEDICATION?id=${m.id}` });
  }
  for (const a of appointments) {
    if (a.id === undefined || a.status !== 'SCHEDULED') continue;
    const left = minutesBetween(now, a.dateTime);
    if (left < 0 || left > APPOINTMENT_LEAD_MINUTES) continue;
    const key = `APT:${a.id}:${a.dateTime}`;
    if (!notified.has(key)) out.push({ key, title: 'Consulta', body: 'Tem uma consulta daqui a pouco. Toque para abrir o Crescer Bem.', url: `#/form/APPOINTMENT?id=${a.id}` });
  }
  return out.sort((x, y) => (x.key < y.key ? -1 : 1));
}

/** Lista de chaves já avisadas guardada como texto (uma por linha, com o dia). Só chaves: nenhum dado de saúde. */
export function encodeNotified(map: ReadonlyMap<string, string>): string {
  return [...map].map(([key, day]) => `${day}|${key}`).join('\n');
}

export function decodeNotified(text: string | null): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of (text ?? '').split('\n')) {
    const at = line.indexOf('|');
    if (at <= 0) continue;
    const day = line.slice(0, at);
    const key = line.slice(at + 1);
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && key !== '') map.set(key, day);
  }
  return map;
}

/** Esquece as chaves de mais de 3 dias (a janela de um aviso é de horas). */
export function pruneNotified(map: ReadonlyMap<string, string>, today: string, keepDays = 3): Map<string, string> {
  const limit = new Date(`${today}T00:00:00Z`).getTime() - keepDays * 86_400_000;
  return new Map([...map].filter(([, day]) => new Date(`${day}T00:00:00Z`).getTime() >= limit));
}
