import { describe, expect, it } from 'vitest';
import { ALL_MILESTONES, MILESTONE_BANDS } from '../content/milestones';
import { achievedInOrder, achievedKeys, bandProgress, currentBand, developmentAgeMonths, developmentReportBlocks } from './development';
import { buildJourney } from './journey';
import { buildReport, emptyReportData } from './report';
import type { Baby, MilestoneRecord } from './types';

const baby: Baby = { id: 1, name: 'Luna', birthDate: '2026-06-01', colorIndex: 0, sex: 'FEMALE' };
const rec = (key: string, achievedDate: string, id = 1): MilestoneRecord => ({ id, babyId: 1, key, achievedDate });

describe('catálogo da Caderneta da Criança', () => {
  it('tem as 8 faixas, de 0 a 18 meses, com 4 marcos cada e chaves únicas', () => {
    expect(MILESTONE_BANDS.map((b) => `${b.from}-${b.to}`)).toEqual(['0-1', '1-2', '2-4', '4-6', '6-9', '9-12', '12-15', '15-18']);
    expect(MILESTONE_BANDS.every((b) => b.items.length === 4)).toBe(true);
    expect(new Set(ALL_MILESTONES.map((m) => m.key)).size).toBe(32);
  });

  it('as faixas se emendam sem buraco e os textos da caderneta estão lá', () => {
    for (let i = 1; i < MILESTONE_BANDS.length; i++) expect(MILESTONE_BANDS[i].from).toBe(MILESTONE_BANDS[i - 1].to);
    const names = ALL_MILESTONES.map((m) => m.text);
    for (const expected of ['Observa um rosto', 'Sorri quando estimulada', 'Senta-se sem apoio', 'Faz pinça', 'Anda sem apoio', 'Anda para trás']) {
      expect(names).toContain(expected);
    }
    expect(ALL_MILESTONES.every((m) => m.how.length > 20)).toBe(true);
  });
});

describe('faixa atual e progresso', () => {
  it('a idade escolhe a faixa (começo inclusive, fim exclusive) e depois de 18 meses fica a última', () => {
    expect(currentBand(0).id).toBe('0-1');
    expect(currentBand(0.99).id).toBe('0-1');
    expect(currentBand(1).id).toBe('1-2');
    expect(currentBand(3.5).id).toBe('2-4');
    expect(currentBand(11.9).id).toBe('9-12');
    expect(currentBand(12).id).toBe('12-15');
    expect(currentBand(30).id).toBe('15-18');
  });

  it('prematuro usa a idade corrigida', () => {
    const preterm: Baby = { ...baby, gestationalWeeksAtBirth: 32 };
    const term = developmentAgeMonths(baby, '2026-10-01');
    const corrected = developmentAgeMonths(preterm, '2026-10-01');
    expect(term.corrected).toBe(false);
    expect(corrected.corrected).toBe(true);
    expect(corrected.months).toBeLessThan(term.months - 1.5);
    expect(currentBand(term.months).id).toBe('4-6'); // 4 meses completos
    expect(currentBand(corrected.months).id).toBe('2-4');
  });

  it('conta os marcos da faixa, diz se ela já passou e quais estão sem registro', () => {
    const band = MILESTONE_BANDS[0];
    const keys = achievedKeys([rec('n-rosto', '2026-06-02', 1), rec('n-som', '2026-06-03', 2), rec('zzz-desconhecido', '2026-06-03', 3)]);
    expect(bandProgress(band, keys, 0.5)).toMatchObject({ done: 2, total: 4, passed: false });
    const later = bandProgress(band, keys, 3);
    expect(later.passed).toBe(true);
    expect(later.missing).toEqual(['Postura: pernas e braços fletidos, cabeça lateralizada', 'Eleva a cabeça']);
  });

  it('marcos registrados saem na ordem da caderneta e chaves desconhecidas são ignoradas', () => {
    const out = achievedInOrder([rec('9-pinca', '2026-09-01', 1), rec('n-rosto', '2026-06-02', 2), rec('xyz', '2026-06-02', 3)]);
    expect(out.map((m) => m.key)).toEqual(['n-rosto', '9-pinca']);
    expect(out[1].band.title).toBe('De 9 a 12 meses');
  });
});

describe('marcos na Jornada e no PDF', () => {
  it('entram na Jornada do bebê com a idade e levam para a lista de marcos', () => {
    const phases = buildJourney({ owner: baby, today: '2026-10-10', data: emptyReportData(), milestones: [rec('1-sorri', '2026-07-20'), rec('xyz', '2026-07-21', 2)] });
    const ev = phases.flatMap((p) => p.events).find((e) => e.key === 'DEV:1-sorri')!;
    expect(ev).toMatchObject({ title: 'Marco: Sorri quando estimulada', kind: 'RECORD', href: '#/bebe/marcos', age: '7 semanas' });
    expect(phases.flatMap((p) => p.events).some((e) => e.key === 'DEV:xyz')).toBe(false);
  });

  it('PDF: tabela com os marcos marcados, quais faixas concluídas estão sem registro e a fonte', () => {
    const blocks = developmentReportBlocks(baby, [rec('n-rosto', '2026-06-03', 1), rec('1-sorri', '2026-07-10', 2)], '2026-10-01');
    const table = blocks.find((b) => b.kind === 'table') as { rows: string[][] };
    expect(table.rows).toEqual([
      ['Do nascimento a 1 mês', 'Observa um rosto', '03/06/2026'],
      ['De 1 a 2 meses', 'Sorri quando estimulada', '10/07/2026'],
    ]);
    const text = blocks.filter((b) => b.kind === 'paragraph').map((b) => (b as { text: string }).text).join('\n');
    expect(text).toContain('Sem registro no app, em faixas de idade já concluídas');
    expect(text).toContain('Eleva a cabeça'); // da faixa 0 a 1 mês, que já passou
    expect(text).toContain('Pode ser que já tenham acontecido e não foram marcados');
    expect(text).toContain('Caderneta da Criança');
    expect(text).not.toMatch(/atraso/i);
  });

  it('PDF: sem marcos marcados não há seção; relatório do bebê leva a seção junto de Crescimento', () => {
    expect(developmentReportBlocks(baby, [], '2026-10-01')).toEqual([]);
    const request = { baby, start: '2026-09-01', end: '2026-10-01', types: ['GROWTH' as const], includePhotos: false };
    const none = buildReport(request, emptyReportData(), '2026-10-02T10:00');
    expect(none.sections.some((s) => s.title === 'Marcos do desenvolvimento')).toBe(false);
    const withMarks = buildReport(request, { ...emptyReportData(), milestones: [rec('n-rosto', '2026-06-03', 1), { id: 9, babyId: 2, key: 'n-som', achievedDate: '2026-06-04' }] }, '2026-10-02T10:00');
    const section = withMarks.sections.find((s) => s.title === 'Marcos do desenvolvimento')!;
    expect(section).toBeDefined();
    const table = section.blocks.find((b) => b.kind === 'table') as { rows: string[][] };
    expect(table.rows).toHaveLength(1); // o marco de outro bebê não entra
    const mother: Baby = { id: -1, name: 'Ana', birthDate: '2000-01-01', colorIndex: 5, isMother: true };
    const motherDoc = buildReport({ ...request, baby: mother }, { ...emptyReportData(), milestones: [rec('n-rosto', '2026-06-03', 1)] }, '2026-10-02T10:00');
    expect(motherDoc.sections.some((s) => s.title === 'Marcos do desenvolvimento')).toBe(false);
  });
});
