import { describe, expect, it } from 'vitest';
import { nextDueDose } from './quickLog';
import type { MedicationDose } from './types';

const dose = (id: number, scheduledAt: string, status: MedicationDose['status'] = 'SCHEDULED'): MedicationDose => ({
  id,
  babyId: 1,
  name: `Remédio ${id}`,
  scheduledAt,
  status,
});
const AT = '2026-11-19T10:00';

describe('qual dose o botão Remédio dado marca', () => {
  it('a dose agendada mais antiga dentro da janela (até 1 hora à frente, até 24 horas atrasada)', () => {
    const list = [dose(1, '2026-11-19T11:00'), dose(2, '2026-11-19T08:00'), dose(3, '2026-11-19T09:30')];
    expect(nextDueDose(list, AT)?.id).toBe(2);
  });

  it('dose daqui a mais de 1 hora ainda não aparece, e dose de mais de 24 horas atrás também não', () => {
    expect(nextDueDose([dose(1, '2026-11-19T11:01')], AT)).toBeUndefined();
    expect(nextDueDose([dose(1, '2026-11-19T11:00')], AT)?.id).toBe(1);
    expect(nextDueDose([dose(1, '2026-11-18T09:59')], AT)).toBeUndefined();
    expect(nextDueDose([dose(1, '2026-11-18T10:00')], AT)?.id).toBe(1);
  });

  it('dose já dada ou pulada não conta', () => {
    expect(nextDueDose([dose(1, '2026-11-19T09:00', 'GIVEN'), dose(2, '2026-11-19T09:10', 'SKIPPED')], AT)).toBeUndefined();
  });

  it('sem doses, nada', () => {
    expect(nextDueDose([], AT)).toBeUndefined();
  });
});
