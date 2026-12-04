// Lixeira: o texto que identifica um registro apagado e a conta dos dias que faltam para ele sumir de vez.
// Regras puras, sem banco (o banco está em data/repo.ts).

import { activityToTimelineItem } from './activity';
import { Formats } from './formats';
import { diaperToTimelineItem } from './diaper';
import { examToTimelineItem } from './exams';
import { sleepToTimelineItem } from './sleep';
import { temperatureToTimelineItem } from './temperature';
import {
  appointmentToTimelineItem,
  feedingToTimelineItem,
  growthToTimelineItem,
  healthToTimelineItem,
  medicationToTimelineItem,
  momentToTimelineItem,
  vaccineToTimelineItem,
  type TimelineItem,
} from './timeline';
import {
  TRASH_DAYS,
  type Activity,
  type Appointment,
  type Diaper,
  type Feeding,
  type GrowthMeasurement,
  type HealthEvent,
  type LocalDate,
  type MedicationDose,
  type Exam,
  type Moment,
  type Sleep,
  type Temperature,
  type TrashableType,
  type Vaccine,
} from './types';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Todos os tipos que podem ir para a lixeira. */
export const TRASHABLE_TYPES: TrashableType[] = ['MOMENT', 'VACCINE', 'APPOINTMENT', 'HEALTH_EVENT', 'GROWTH', 'FEEDING', 'MEDICATION', 'SLEEP', 'DIAPER', 'TEMPERATURE', 'ACTIVITY', 'EXAM'];

/**
 * Texto curto do registro para a lista da lixeira, no mesmo estilo da linha do tempo
 * ("Peso: 5,2 kg", "Vacina: BCG"), seguido da data do registro quando ela existe.
 */
export function trashLabel(type: TrashableType, row: Record<string, unknown>, today: LocalDate): string {
  const item = toTimelineItem(type, row, today);
  if (!item) return type === 'VACCINE' ? `Vacina: ${(row as unknown as Vaccine).name}` : 'Registro';
  return `${item.title} (${Formats.date(item.date)})`;
}

function toTimelineItem(type: TrashableType, row: Record<string, unknown>, today: LocalDate): TimelineItem | null {
  switch (type) {
    case 'GROWTH':
      return growthToTimelineItem(row as unknown as GrowthMeasurement);
    case 'VACCINE':
      return vaccineToTimelineItem(row as unknown as Vaccine, today);
    case 'APPOINTMENT':
      return appointmentToTimelineItem(row as unknown as Appointment);
    case 'HEALTH_EVENT':
      return healthToTimelineItem(row as unknown as HealthEvent);
    case 'FEEDING':
      return feedingToTimelineItem(row as unknown as Feeding);
    case 'MEDICATION':
      return medicationToTimelineItem(row as unknown as MedicationDose);
    case 'MOMENT':
      return momentToTimelineItem(row as unknown as Moment);
    case 'SLEEP':
      return sleepToTimelineItem(row as unknown as Sleep);
    case 'DIAPER':
      return diaperToTimelineItem(row as unknown as Diaper);
    case 'TEMPERATURE':
      return temperatureToTimelineItem(row as unknown as Temperature);
    case 'ACTIVITY':
      return activityToTimelineItem(row as unknown as Activity);
    case 'EXAM':
      return examToTimelineItem(row as unknown as Exam);
  }
}

/** O registro já passou do prazo da lixeira? */
export const isTrashExpired = (deletedAt: number, nowMs: number): boolean => nowMs - deletedAt >= TRASH_DAYS * DAY_MS;

/** Dias inteiros que faltam para o registro sumir da lixeira (0 = some hoje). */
export const trashDaysLeft = (deletedAt: number, nowMs: number): number =>
  Math.max(0, TRASH_DAYS - Math.floor((nowMs - deletedAt) / DAY_MS));

export function trashDaysLeftText(deletedAt: number, nowMs: number): string {
  const days = trashDaysLeft(deletedAt, nowMs);
  if (days === 0) return 'Some hoje';
  return days === 1 ? 'Some amanhã' : `Some em ${days} dias`;
}
