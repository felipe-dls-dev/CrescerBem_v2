// Registro em um toque (Hoje): qual dose de remédio o botão "Remédio dado" marca.
// A regra só escolhe uma dose JÁ AGENDADA pela mãe; o app não sugere remédio, dose nem intervalo.

import { minutesBetween } from './dates';
import type { LocalDateTime, MedicationDose } from './types';

/** O botão aparece para doses agendadas até 1 hora à frente (ou atrasadas até 24 horas): as que fazem sentido marcar agora. */
export const DOSE_WINDOW = { aheadMinutes: 60, behindMinutes: 24 * 60 } as const;

/** A dose agendada mais antiga dentro da janela, ou undefined. */
export function nextDueDose(doses: MedicationDose[], at: LocalDateTime): MedicationDose | undefined {
  return doses
    .filter((d) => {
      if (d.status !== 'SCHEDULED') return false;
      const diff = minutesBetween(at, d.scheduledAt); // positivo = ainda vai chegar
      return diff <= DOSE_WINDOW.aheadMinutes && diff >= -DOSE_WINDOW.behindMinutes;
    })
    .sort((a, b) => (a.scheduledAt < b.scheduledAt ? -1 : a.scheduledAt > b.scheduledAt ? 1 : (a.id ?? 0) - (b.id ?? 0)))[0];
}
