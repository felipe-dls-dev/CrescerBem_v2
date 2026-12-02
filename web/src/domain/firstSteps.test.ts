import { describe, expect, it } from 'vitest';
import { firstSteps, firstStepsProgress, type FirstStepsInput } from './firstSteps';

const empty: FirstStepsInput = {
  growth: 0,
  vaccines: 21,
  vaccinesApplied: 0,
  appointments: 0,
  dailyRecords: 0,
  tourDone: false,
  agendaAvailable: true,
  agendaOn: false,
  lastBackup: null,
};

describe('primeiros passos', () => {
  it('logo depois do cadastro: só o bebê está feito', () => {
    const steps = firstSteps(empty);
    expect(steps.map((s) => s.id)).toEqual(['bebe', 'tour', 'medidas', 'vacinas', 'consulta', 'registro', 'agenda', 'copia']);
    expect(steps.filter((s) => s.done).map((s) => s.id)).toEqual(['bebe']);
    expect(firstStepsProgress(steps)).toEqual({ done: 1, total: 8 });
  });

  it('cada item se marca sozinho conforme os registros', () => {
    const steps = firstSteps({
      ...empty,
      growth: 2,
      vaccinesApplied: 1,
      appointments: 1,
      dailyRecords: 3,
      tourDone: true,
      agendaOn: true,
      lastBackup: '2026-12-01',
    });
    expect(steps.every((s) => s.done)).toBe(true);
    expect(firstStepsProgress(steps)).toEqual({ done: 8, total: 8 });
  });

  it('sem vacinas cadastradas, sugere adicionar; sem Google Agenda configurado, o item some', () => {
    const steps = firstSteps({ ...empty, vaccines: 0, agendaAvailable: false });
    expect(steps.find((s) => s.id === 'vacinas')?.label).toBe('Adicionar as vacinas');
    expect(steps.some((s) => s.id === 'agenda')).toBe(false);
    expect(steps).toHaveLength(7);
  });
});
