// Ações de um toque, usadas nos cartões da aba Rotina e no registro rápido de Hoje.
// Cada uma grava na hora e mostra um aviso com o botão para detalhar ou ajustar depois.

import { repos } from '../data/repo';
import { now } from '../domain/dates';
import { diaperKind } from '../domain/diaper';
import { formatSleepDuration } from '../domain/sleep';
import type { MedicationDose, TimerSession } from '../domain/types';
import { showToast } from './components';
import { formPath, navigate } from './router';

export async function logDiaper(babyId: number, pee: boolean, poop: boolean): Promise<void> {
  const id = await repos.records.saveDiaper({ babyId, dateTime: now(), pee, poop });
  showToast(`Fralda registrada: ${diaperKind({ pee, poop })}.`, {
    label: 'Detalhar',
    onAction: () => navigate(formPath({ type: 'DIAPER', id })),
  });
}

/** Mamada agora, sem lado nem duração (para detalhar depois). Para contar o tempo, use o cronômetro da Rotina. */
export async function logBreastfeeding(babyId: number): Promise<void> {
  const id = await repos.records.saveFeeding({ babyId, dateTime: now(), type: 'BREAST_MILK', firstTime: false });
  showToast('Mamada registrada.', { label: 'Detalhar', onAction: () => navigate(formPath({ type: 'FEEDING', id })) });
}

export async function startSleep(babyId: number): Promise<void> {
  await repos.timers.start('SLEEP', babyId, Date.now());
}

/** "Acordou": grava o período do sono. */
export async function wakeUp(session: TimerSession): Promise<void> {
  const { sleepId, minutes } = await repos.timers.finishSleep(session, Date.now());
  showToast(`Sono salvo: ${formatSleepDuration(minutes)}.`, {
    label: 'Editar',
    onAction: () => navigate(formPath({ type: 'SLEEP', id: sleepId })),
  });
}

/** Marca uma dose já agendada como dada agora. */
export async function giveDose(dose: MedicationDose): Promise<void> {
  await repos.records.saveMedication({ ...dose, status: 'GIVEN', givenAt: now() });
  showToast('Dose registrada como realizada.');
}
