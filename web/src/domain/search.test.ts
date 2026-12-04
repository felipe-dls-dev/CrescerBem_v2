import { describe, expect, it } from 'vitest';
import { MIN_QUERY_LENGTH, SEARCH_LIMIT, buildSearchEntries, queryWords, searchEntries, type SearchData } from './search';
import type { Feeding, HealthEvent, MedicationDose, Moment } from './types';

const empty = (): SearchData => ({
  growth: [],
  vaccines: [],
  appointments: [],
  healthEvents: [],
  feedings: [],
  medications: [],
  moments: [],
  sleeps: [],
  diapers: [],
  temperatures: [],
  activities: [],
  questions: [],
  allergies: [],
  contacts: [],
  routineItems: [],
  exams: [],
});
const TODAY = '2026-11-19';
const med = (id: number, name: string, scheduledAt: string, notes?: string): MedicationDose => ({ id, babyId: 1, name, scheduledAt, status: 'SCHEDULED', notes });
const moment = (id: number, title: string, dateTime: string, description?: string): Moment => ({ id, babyId: 1, title, dateTime, description });
const feeding = (id: number, dateTime: string, over: Partial<Feeding> = {}): Feeding => ({ id, babyId: 1, dateTime, type: 'FRUIT', firstTime: false, ...over });
const event = (id: number, dateTime: string, over: Partial<HealthEvent> = {}): HealthEvent => ({ id, babyId: 1, dateTime, symptoms: ['COUGH'], intensity: 'MILD', soughtCare: false, ...over });

function sample(): SearchData {
  return {
    ...empty(),
    medications: [med(1, 'Paracetamol', '2026-11-10T08:00', 'gotas depois do banho'), med(2, 'Vitamina D', '2026-11-12T08:00')],
    moments: [moment(1, 'Primeiro sorriso', '2026-11-05T10:00', 'Sorriu para a vovó Zélia'), moment(2, 'Passeio no parque', '2026-11-15T16:00')],
    feedings: [feeding(1, '2026-11-18T12:00', { food: 'Maçã', reaction: 'vermelhidão ao redor da boca' })],
    healthEvents: [event(1, '2026-11-17T20:00', { otherSymptom: 'Tosse seca', actionsTaken: 'Nebulização com soro' })],
    questions: [{ id: 1, babyId: 1, text: 'Posso dar água?', createdAt: '2026-11-16T09:00', answer: 'Só depois dos 6 meses', answeredAt: '2026-11-18T10:00' }],
    allergies: [{ id: 1, babyId: 1, kind: 'MEDICATION', name: 'Penicilina', reaction: 'manchas' }],
    contacts: [{ id: 1, kind: 'PEDIATRICIAN', name: 'Dra. Bia Álvares', phone: '(11) 91234-5678', address: 'Rua das Flores, 10' }],
    routineItems: [{ id: 1, babyId: 1, text: 'Banho de sol', order: 1, active: true }],
  };
}

const find = (query: string) => searchEntries(buildSearchEntries(sample(), TODAY), query);

describe('busca nos registros', () => {
  it('acha em vários tipos, sem diferença de acento ou de maiúsculas', () => {
    expect(find('paracetamol').results.map((r) => r.kind)).toEqual(['MEDICATION']);
    expect(find('PARACETAMOL').total).toBe(1);
    expect(find('vovo zelia').results.map((r) => r.kind)).toEqual(['MOMENT']); // "vovó Zélia" no texto
    expect(find('maca').results[0]).toMatchObject({ kind: 'FEEDING' });
    expect(find('bia alvares').results[0]).toMatchObject({ kind: 'CONTACT' });
    expect(find('banho').results.map((r) => r.kind).sort()).toEqual(['MEDICATION', 'ROUTINE']); // a nota do remédio e o hábito
  });

  it('procura em notas, reação, ações, respostas e contatos (telefone e endereço)', () => {
    expect(find('nebulizacao').results[0]).toMatchObject({ kind: 'HEALTH_EVENT' });
    expect(find('vermelhidao').results[0]).toMatchObject({ kind: 'FEEDING' });
    expect(find('6 meses').results[0]).toMatchObject({ kind: 'QUESTION' });
    expect(find('91234').results[0]).toMatchObject({ kind: 'CONTACT' });
    expect(find('rua das flores').results[0]).toMatchObject({ kind: 'CONTACT' });
    expect(find('penicilina').results[0]).toMatchObject({ kind: 'ALLERGY' });
  });

  it('com mais de uma palavra, todas precisam aparecer', () => {
    expect(find('sorriso vovo').total).toBe(1);
    expect(find('sorriso parque').total).toBe(0);
  });

  it('busca curta demais não procura nada', () => {
    expect(queryWords('a')).toEqual([]);
    expect(queryWords('  ')).toEqual([]);
    expect(queryWords('ab')).toEqual(['ab']);
    expect(MIN_QUERY_LENGTH).toBe(2);
    expect(find('a')).toEqual({ results: [], total: 0 });
  });

  it('os mais recentes primeiro; alergias, contatos e hábitos (sem data) no fim', () => {
    const data = { ...sample(), moments: [moment(1, 'Banho com a vovó', '2026-11-05T10:00'), moment(2, 'Banho na banheira nova', '2026-11-15T16:00')] };
    const kinds = searchEntries(buildSearchEntries(data, TODAY), 'banho').results.map((r) => `${r.kind}:${r.id}`);
    expect(kinds.slice(0, 3)).toEqual(['MOMENT:2', 'MEDICATION:1', 'MOMENT:1']);
    expect(kinds[kinds.length - 1]).toBe('ROUTINE:1'); // sem data, no fim
  });

  it('limita os resultados mostrados, mas diz quantos achou', () => {
    const data = { ...empty(), moments: Array.from({ length: 150 }, (_, i) => moment(i + 1, `Passeio ${i}`, '2026-11-05T10:00')) };
    const { results, total } = searchEntries(buildSearchEntries(data, TODAY), 'passeio');
    expect(total).toBe(150);
    expect(results).toHaveLength(SEARCH_LIMIT);
  });

  it('um ano de registros (10 mil) é pesquisado em tempo razoável', () => {
    const data = { ...empty(), moments: Array.from({ length: 10_000 }, (_, i) => moment(i + 1, `Registro número ${i} com texto de exemplo`, '2026-11-05T10:00', 'descrição qualquer para o teste')) };
    const entries = buildSearchEntries(data, TODAY);
    const start = performance.now();
    const { total } = searchEntries(entries, 'numero 9999 exemplo');
    expect(total).toBe(1);
    expect(performance.now() - start).toBeLessThan(1500);
  });
});
