import { describe, expect, it } from 'vitest';
import {
  PALE_STOOL_NOTICE,
  describeDiaper,
  diaperAttention,
  diaperErrors,
  diaperKind,
  diaperToTimelineItem,
  diapersByDay,
} from './diaper';
import type { Diaper } from './types';

const diaper = (over: Partial<Diaper> = {}): Diaper => ({ id: 1, babyId: 1, dateTime: '2026-11-19T10:00', pee: true, poop: false, ...over });

describe('fraldas', () => {
  it('o que a troca foi', () => {
    expect(diaperKind({ pee: true, poop: false })).toBe('Xixi');
    expect(diaperKind({ pee: false, poop: true })).toBe('Cocô');
    expect(diaperKind({ pee: true, poop: true })).toBe('Xixi e cocô');
  });

  it('texto do registro: cor e consistência só aparecem com cocô', () => {
    expect(describeDiaper(diaper())).toBe('Xixi');
    expect(describeDiaper(diaper({ pee: true, poop: true, stoolColor: 'YELLOW', stoolConsistency: 'PASTY' }))).toBe('Xixi e cocô · amarelada · pastosa');
    expect(describeDiaper(diaper({ pee: false, poop: true, stoolColor: 'PALE' }))).toBe('Cocô · clara');
    // Valores que sobraram de uma edição (a tela os limpa, mas o texto não deve confiar nisso).
    expect(describeDiaper(diaper({ pee: true, poop: false, stoolColor: 'GREEN', stoolConsistency: 'LIQUID' }))).toBe('Xixi');
  });

  it('entra na linha do tempo na hora da troca', () => {
    expect(diaperToTimelineItem(diaper({ id: 4, pee: false, poop: true }))).toEqual({
      type: 'DIAPER',
      id: 4,
      date: '2026-11-19',
      time: '10:00',
      title: 'Fralda',
      detail: 'Cocô',
    });
  });

  it('a troca precisa ter xixi, cocô ou os dois', () => {
    expect(diaperErrors(false, false)).toEqual(['Marque xixi, cocô ou os dois.']);
    expect(diaperErrors(true, false)).toEqual([]);
    expect(diaperErrors(false, true)).toEqual([]);
  });
});

describe('aviso das fezes claras (Caderneta de Saúde da Criança)', () => {
  it('só com cocô de cor clara', () => {
    expect(diaperAttention({ poop: true, stoolColor: 'PALE' })).toBe(PALE_STOOL_NOTICE);
    expect(diaperAttention({ poop: true, stoolColor: 'YELLOW' })).toBeNull();
    expect(diaperAttention({ poop: true, stoolColor: 'GREEN' })).toBeNull(); // verde, às vezes, é normal (Caderneta)
    expect(diaperAttention({ poop: true, stoolColor: 'DARK' })).toBeNull(); // escuras nos primeiros dias (Caderneta)
    expect(diaperAttention({ poop: true, stoolColor: null })).toBeNull();
    expect(diaperAttention({ poop: false, stoolColor: 'PALE' })).toBeNull(); // sem cocô, a cor não vale
  });

  it('o texto segue a Caderneta: observar a cor pela escala e procurar com urgência o serviço de saúde', () => {
    expect(PALE_STOOL_NOTICE).toContain('Caderneta de Saúde da Criança');
    expect(PALE_STOOL_NOTICE).toContain('escala de cores');
    expect(PALE_STOOL_NOTICE).toContain('procurar com urgência o serviço de saúde');
    expect(PALE_STOOL_NOTICE).not.toMatch(/diagn|doença|atresia/i); // o app não diagnostica
  });
});

describe('contagem por dia', () => {
  const list = [
    diaper({ id: 1, dateTime: '2026-11-19T08:00', pee: true, poop: false }),
    diaper({ id: 2, dateTime: '2026-11-19T11:00', pee: true, poop: true }),
    diaper({ id: 3, dateTime: '2026-11-19T15:00', pee: false, poop: true }),
    diaper({ id: 4, dateTime: '2026-11-17T09:00', pee: true, poop: false }),
  ];

  it('sete dias terminando em [end]; uma troca com xixi e cocô conta uma vez no total', () => {
    const days = diapersByDay(list, '2026-11-20', 7);
    expect(days).toHaveLength(7);
    expect(days[0].date).toBe('2026-11-14');
    expect(days[6].date).toBe('2026-11-20');
    expect(days.find((d) => d.date === '2026-11-19')).toEqual({ date: '2026-11-19', pee: 2, poop: 2, total: 3 });
    expect(days.find((d) => d.date === '2026-11-17')).toEqual({ date: '2026-11-17', pee: 1, poop: 0, total: 1 });
    expect(days.find((d) => d.date === '2026-11-20')).toEqual({ date: '2026-11-20', pee: 0, poop: 0, total: 0 });
  });
});
