import { describe, expect, it } from 'vitest';
import { ENERGIES, ENERGY_LABEL, MOODS, MOOD_LABEL, MOOD_NOTE_MAX, cleanMoodNote, daysNeedingHelp, describeMood, entryOf, isEnergy, isMood, lastDays } from './mood';
import type { MoodEntry } from './types';

const e = (date: string, mood: number, extra: Partial<MoodEntry> = {}): MoodEntry => ({ id: 1, babyId: -1, date, mood, needsHelp: false, ...extra });

describe('humor e bem-estar', () => {
  it('cinco opções de humor com texto (da melhor para a pior) e três de energia', () => {
    expect(MOODS.map((m) => MOOD_LABEL[m])).toEqual(['Muito bem', 'Bem', 'Mais ou menos', 'Mal', 'Muito mal']);
    expect(ENERGIES.map((x) => ENERGY_LABEL[x])).toEqual(['Com energia', 'Cansada', 'Muito cansada']);
    expect([isMood(1), isMood(5), isMood(0), isMood(6), isMood(2.5), isMood('3')]).toEqual([true, true, false, false, false, false]);
    expect([isEnergy(1), isEnergy(3), isEnergy(4), isEnergy(null)]).toEqual([true, true, false, false]);
  });

  it('limpa a nota e corta no limite', () => {
    expect(cleanMoodNote('  dia   puxado ')).toBe('dia puxado');
    expect(cleanMoodNote('   ')).toBeNull();
    expect(cleanMoodNote('x'.repeat(500))!.length).toBe(MOOD_NOTE_MAX);
  });

  it('os últimos dias vêm do mais antigo ao mais novo, com o registro de cada um (ou nenhum), e conta os dias de ajuda', () => {
    const entries = [e('2026-11-19', 2, { needsHelp: true }), e('2026-11-17', 4), e('2026-11-14', 3, { needsHelp: true })];
    const days = lastDays(entries, '2026-11-19', 7);
    expect(days.map((d) => d.date)).toEqual(['2026-11-13', '2026-11-14', '2026-11-15', '2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19']);
    expect(days.map((d) => d.entry?.mood ?? null)).toEqual([null, 3, null, null, 4, null, 2]);
    expect(daysNeedingHelp(days)).toBe(2);
    expect(entryOf(entries, '2026-11-17')!.mood).toBe(4);
    expect(entryOf(entries, '2026-11-18')).toBeUndefined();
  });

  it('descreve o dia em palavras, sem pontuar nem diagnosticar', () => {
    expect(describeMood(e('2026-11-19', 2, { energy: 1, needsHelp: true }))).toBe('Mal · Muito cansada · precisei de ajuda');
    expect(describeMood(e('2026-11-19', 5))).toBe('Muito bem');
    const all = JSON.stringify([MOOD_LABEL, ENERGY_LABEL]);
    expect(all).not.toMatch(/depress|diagn|pontua/i);
  });
});
