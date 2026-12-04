import { describe, expect, it } from 'vitest';
import { PREGNANCY_VACCINES_OTHERS, PREGNANCY_VACCINES_SOURCE, PregnancyVaccines } from './vaccineRules';
import type { Vaccine } from './types';

// Data provável do parto 2027-03-01: 280 dias antes é o primeiro dia da última menstruação, 2026-05-25.
const DUE = '2027-03-01';

describe('vacinas sugeridas da gestante', () => {
  it('traz as da caderneta para toda gestante, e deixa as de situação específica para a equipe', () => {
    const names = PregnancyVaccines.suggestions.map((s) => s.name);
    expect(names).toEqual(['dTpa (difteria, tétano e coqueluche)', 'VSR (vírus sincicial respiratório)', 'Influenza (gripe)', 'Covid-19', 'Hepatite B']);
    expect(PREGNANCY_VACCINES_OTHERS).toMatch(/febre amarela/);
    expect(PREGNANCY_VACCINES_OTHERS).toMatch(/raiva/);
    expect(PREGNANCY_VACCINES_SOURCE).toMatch(/Caderneta Brasileira da Gestante/);
  });

  it('a data sai da semana indicada pela caderneta (dTpa a partir da 20ª, VSR a partir da 28ª); as demais ficam sem data', () => {
    const list = PregnancyVaccines.suggestedFor(-1, DUE);
    const by = Object.fromEntries(list.map((v) => [v.name.split(' ')[0], v]));
    expect(by.dTpa.scheduledDate).toBe('2026-10-12'); // 2026-05-25 + 140 dias
    expect(by.VSR.scheduledDate).toBe('2026-12-07'); // 2026-05-25 + 196 dias
    expect(by.Influenza.scheduledDate).toBeNull();
    expect(by['Covid-19'].scheduledDate).toBeNull();
    expect(by.Hepatite.scheduledDate).toBeNull();
    expect(list.every((v) => v.babyId === -1 && v.status === 'SCHEDULED' && !!v.notes)).toBe(true);
  });

  it('não repete o que já existe (mesmo nome e dose, sem diferença de maiúsculas)', () => {
    const existing: Vaccine[] = [{ babyId: -1, name: 'COVID-19', dose: '1 dose a cada gestação', status: 'APPLIED', appliedDate: '2026-09-01' }];
    const missing = PregnancyVaccines.missingFor(-1, DUE, existing);
    expect(missing).toHaveLength(4);
    expect(missing.map((v) => v.name)).not.toContain('Covid-19');
    expect(PregnancyVaccines.missingFor(-1, DUE, PregnancyVaccines.suggestedFor(-1, DUE))).toEqual([]);
  });
});
