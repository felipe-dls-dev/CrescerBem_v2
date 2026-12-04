import { describe, expect, it } from 'vitest';
import { FALLBACK_DAYS, VISIT_CHOICES_MAX, buildVisitSummary, doneVisits, visitChoiceLabel, visitStartDay, visitSummaryFileName, type VisitSummaryInput } from './visitSummary';
import type { Appointment, Baby, Feeding, GrowthMeasurement, HealthEvent, MedicationDose, Vaccine } from './types';
import type { ReportBlock, ReportDocument } from './report';

const TODAY = '2026-11-19';
const NOW = '2026-11-19T10:00';
const baby: Baby = { id: 1, name: 'Bebê Teste', birthDate: '2026-08-19', colorIndex: 0 };
const mother: Baby = { id: -1, name: 'Mãe Teste', birthDate: '2000-01-01', colorIndex: 5, isMother: true };
const visit = (id: number, dateTime: string, extra: Partial<Appointment> = {}): Appointment => ({ id, babyId: 1, title: 'Pediatra', dateTime, status: 'DONE', ...extra });
const weight = (id: number, date: string, value: number): GrowthMeasurement => ({ id, babyId: 1, date, type: 'WEIGHT', value });

const empty = (over: Partial<VisitSummaryInput> = {}): VisitSummaryInput => ({
  baby,
  since: null,
  appointments: [],
  measurements: [],
  vaccines: [],
  healthEvents: [],
  feedings: [],
  medications: [],
  sleeps: [],
  diapers: [],
  temperatures: [],
  milestones: [],
  allergies: [],
  questions: [],
  today: TODAY,
  now: NOW,
  ...over,
});

const section = (doc: ReportDocument, title: string) => doc.sections.find((s) => s.title === title);
const text = (blocks: ReportBlock[] | undefined): string =>
  (blocks ?? [])
    .map((b) => (b.kind === 'paragraph' ? b.text : b.kind === 'table' ? [b.headers.join('|'), ...b.rows.map((r) => r.join('|'))].join('\n') : ''))
    .join('\n');

describe('escolha da consulta de partida', () => {
  it('só as realizadas até hoje, a mais recente primeiro, no máximo 6', () => {
    const list = [
      visit(1, '2026-05-01T09:00'),
      visit(2, '2026-11-10T09:00'),
      visit(3, '2026-11-25T09:00'), // futura, mesmo "realizada": não conta
      visit(4, '2026-11-12T09:00', { status: 'SCHEDULED' }),
      visit(5, '2026-10-01T09:00', { status: 'CANCELED' }),
      ...[6, 7, 8, 9, 10, 11].map((n) => visit(n, `2026-0${n - 5}-01T09:00`)),
    ];
    const done = doneVisits(list, TODAY);
    expect(done).toHaveLength(VISIT_CHOICES_MAX);
    expect(done[0].id).toBe(2);
    expect(done.every((a) => a.status === 'DONE' && a.dateTime.slice(0, 10) <= TODAY)).toBe(true);
    expect(done.map((a) => a.dateTime)).toEqual([...done.map((a) => a.dateTime)].sort().reverse());
  });

  it('o período começa no dia da consulta; sem consulta, 30 dias atrás', () => {
    expect(visitStartDay(visit(1, '2026-11-10T09:00'), TODAY)).toBe('2026-11-10');
    expect(visitStartDay(null, TODAY)).toBe('2026-10-21');
    expect(FALLBACK_DAYS).toBe(30);
  });

  it('o texto da opção traz a data e o título', () => {
    expect(visitChoiceLabel(visit(1, '2026-11-10T09:00', { title: 'Dermatologista' }))).toBe('10/11/2026 - Dermatologista');
  });
});

describe('resumo desde a última consulta', () => {
  it('conta só o que veio depois da consulta (hora e dia) e até agora', () => {
    const since = visit(1, '2026-11-10T09:00', { professional: 'Dra. Bia', reason: 'Rotina', guidance: 'Vitamina D todo dia' });
    const events: HealthEvent[] = [
      { id: 1, babyId: 1, dateTime: '2026-11-10T08:00', symptoms: ['COUGH'], intensity: 'MILD', soughtCare: false }, // antes da consulta
      { id: 2, babyId: 1, dateTime: '2026-11-12T20:00', symptoms: ['COUGH', 'RUNNY_NOSE'], intensity: 'MODERATE', temperatureCelsius: 38.2, soughtCare: false },
      { id: 3, babyId: 1, dateTime: '2026-11-19T18:00', symptoms: ['COUGH'], intensity: 'MILD', soughtCare: false }, // depois de agora
    ];
    const doc = buildVisitSummary(empty({ since, healthEvents: events }));
    expect(doc.title).toBe('Resumo desde a última consulta');
    expect(doc.headerLines.join('\n')).toContain('Desde a consulta de 10/11/2026 até hoje (19/11/2026), 9 dias.');
    const last = text(section(doc, 'Na última consulta')?.blocks);
    expect(last).toContain('Pediatra, em 10/11/2026 09:00, com Dra. Bia');
    expect(last).toContain('Orientações anotadas: Vitamina D todo dia');
    const sick = text(section(doc, 'Sintomas e temperatura')?.blocks);
    expect(sick).toContain('1 ocorrência anotada');
    expect(sick).toContain('12/11');
    expect(sick).toContain('38,2 °C');
    expect(sick).not.toContain('10/11|');
  });

  it('medidas: compara a última até o dia da consulta com a última de agora e dá o ganho por semana', () => {
    const since = visit(1, '2026-11-05T09:00');
    const doc = buildVisitSummary(
      empty({
        since,
        measurements: [weight(1, '2026-10-01', 4.0), weight(2, '2026-11-05', 5.0), weight(3, '2026-11-12', 5.35), weight(4, '2026-11-19', 5.7)],
      }),
    );
    const table = section(doc, 'Medidas')!.blocks[0];
    expect(table.kind).toBe('table');
    if (table.kind !== 'table') return;
    expect(table.rows).toEqual([['Peso', '5,000 kg (05/11)', '5,700 kg (19/11)', '+700 g']]);
    expect(text(section(doc, 'Medidas')?.blocks)).toContain('Peso: média de +350 g por semana, entre 05/11 e 19/11.');
  });

  it('medidas: o que foi medido no próprio dia da consulta é "da consulta", não novo', () => {
    const since = visit(1, '2026-11-05T09:00');
    const doc = buildVisitSummary(empty({ since, measurements: [weight(1, '2026-11-05', 5.0)] }));
    expect(text(section(doc, 'Medidas')?.blocks)).toBe('Nenhuma medida anotada depois da consulta.');
  });

  it('pressão e batimentos não ganham "diferença"', () => {
    const since = visit(1, '2026-11-05T09:00');
    const doc = buildVisitSummary(
      empty({
        baby: mother,
        since,
        measurements: [
          { id: 1, babyId: -1, date: '2026-11-05', type: 'BLOOD_PRESSURE', value: 110, value2: 70 },
          { id: 2, babyId: -1, date: '2026-11-15', type: 'BLOOD_PRESSURE', value: 120, value2: 80 },
        ],
      }),
    );
    const table = section(doc, 'Medidas')!.blocks[0];
    if (table.kind !== 'table') throw new Error('esperava tabela');
    expect(table.rows).toEqual([['Pressão arterial', '110/70 mmHg (05/11)', '120/80 mmHg (15/11)', '-']]);
  });

  it('sem consulta feita: cobre os últimos 30 dias e avisa', () => {
    const doc = buildVisitSummary(empty({ measurements: [weight(1, '2026-10-25', 5.0), weight(2, '2026-11-15', 5.4)] }));
    expect(doc.title).toBe('Resumo dos últimos 30 dias');
    expect(text(section(doc, 'Período')?.blocks)).toContain('Nenhuma consulta realizada');
    const table = section(doc, 'Medidas')!.blocks[0];
    if (table.kind !== 'table') throw new Error('esperava tabela');
    expect(table.headers[1]).toBe('Antes');
    expect(table.rows[0]).toEqual(['Peso', '5,000 kg (25/10)', '5,400 kg (15/11)', '+400 g']);
    expect(section(doc, 'Na última consulta')).toBeUndefined();
  });

  it('alimentação: médias só entre os dias com registro e alimentos novos; não aparece para a mãe', () => {
    const since = visit(1, '2026-11-10T09:00');
    const feeding = (id: number, dateTime: string, extra: Partial<Feeding>): Feeding => ({ id, babyId: 1, dateTime, type: 'BREAST_MILK', firstTime: false, ...extra });
    const feedings = [
      feeding(1, '2026-11-11T08:00', { durationMinutes: 10 }),
      feeding(2, '2026-11-11T12:00', { durationMinutes: 20 }),
      feeding(3, '2026-11-13T08:00', { durationMinutes: 15 }),
      feeding(4, '2026-11-13T12:00', { type: 'FRUIT', food: 'Maçã', firstTime: true }),
      feeding(5, '2026-11-05T12:00', { type: 'FRUIT', food: 'Banana', firstTime: true }), // antes
    ];
    const text1 = text(section(buildVisitSummary(empty({ since, feedings })), 'Alimentação')?.blocks);
    expect(text1).toContain('Mamadas no peito: 1,5 por dia');
    expect(text1).toContain('Alimentos novos anotados: Maçã');
    expect(text1).not.toContain('Banana');
    expect(text1).toContain('em 2 dias com registro');
    expect(section(buildVisitSummary(empty({ baby: mother, since, feedings })), 'Alimentação')).toBeUndefined();
  });

  it('sono e fraldas: médias por dia com registro; cocô claro é só contado', () => {
    const since = visit(1, '2026-11-10T09:00');
    const doc = buildVisitSummary(
      empty({
        since,
        sleeps: [
          { id: 1, babyId: 1, start: '2026-11-11T13:00', end: '2026-11-11T15:00' },
          { id: 2, babyId: 1, start: '2026-11-11T21:00', end: '2026-11-12T05:00' },
          { id: 3, babyId: 1, start: '2026-11-13T13:00', end: '2026-11-13T14:00' },
        ],
        diapers: [
          { id: 1, babyId: 1, dateTime: '2026-11-11T08:00', pee: true, poop: false },
          { id: 2, babyId: 1, dateTime: '2026-11-11T12:00', pee: true, poop: true, stoolColor: 'PALE' },
          { id: 3, babyId: 1, dateTime: '2026-11-13T08:00', pee: true, poop: false },
        ],
      }),
    );
    expect(text(section(doc, 'Sono')?.blocks)).toContain('Média de 5 h 30 min de sono por dia');
    expect(text(section(doc, 'Sono')?.blocks)).toContain('em 2 dias com registro');
    const diapers = text(section(doc, 'Fraldas')?.blocks);
    expect(diapers).toContain('Média de 1,5 trocas por dia');
    expect(diapers).toContain('anotado 1 vez');
  });

  it('remédios: dadas, puladas, sem registro e agendadas por remédio', () => {
    const since = visit(1, '2026-11-10T09:00');
    const dose = (id: number, at: string, status: MedicationDose['status']): MedicationDose => ({ id, babyId: 1, name: 'Vitamina D', scheduledAt: at, status });
    const doc = buildVisitSummary(
      empty({
        since,
        medications: [
          dose(1, '2026-11-11T08:00', 'GIVEN'),
          dose(2, '2026-11-12T08:00', 'GIVEN'),
          dose(3, '2026-11-13T08:00', 'SKIPPED'),
          dose(4, '2026-11-14T08:00', 'SCHEDULED'), // já passou, sem registro
          dose(5, '2026-11-19T20:00', 'SCHEDULED'), // ainda vai
          dose(6, '2026-11-09T08:00', 'GIVEN'), // antes da consulta
        ],
      }),
    );
    const table = section(doc, 'Remédios')!.blocks[0];
    if (table.kind !== 'table') throw new Error('esperava tabela');
    expect(table.rows).toEqual([['Vitamina D', '2', '1', '1', '1']]);
  });

  it('vacinas: as aplicadas depois da consulta e a situação do calendário hoje', () => {
    const since = visit(1, '2026-11-10T09:00');
    const vaccine = (id: number, extra: Partial<Vaccine>): Vaccine => ({ id, babyId: 1, name: 'Pentavalente', status: 'SCHEDULED', ...extra });
    const doc = buildVisitSummary(
      empty({
        since,
        vaccines: [
          vaccine(1, { name: 'BCG', status: 'APPLIED', appliedDate: '2026-08-20' }),
          vaccine(2, { name: 'Rotavírus', dose: '1ª dose', status: 'APPLIED', appliedDate: '2026-11-15' }),
          vaccine(3, { status: 'SCHEDULED', scheduledDate: '2026-12-20' }),
        ],
      }),
    );
    const blocks = section(doc, 'Vacinas')!.blocks;
    const table = blocks[0];
    if (table.kind !== 'table') throw new Error('esperava tabela');
    expect(table.rows).toEqual([['Rotavírus (1ª dose)', '15/11/2026']]);
    expect(text(blocks)).toContain('2 aplicadas, 0 em atraso e 1 ainda por aplicar');
  });

  it('marcos novos, alergias, perguntas em aberto e respondidas, próxima consulta', () => {
    const since = visit(1, '2026-11-10T09:00');
    const doc = buildVisitSummary(
      empty({
        since,
        milestones: [{ id: 1, babyId: 1, key: 'nope', achievedDate: '2026-11-12' }],
        allergies: [{ id: 1, babyId: 1, kind: 'FOOD', name: 'Ovo' }],
        questions: [
          { id: 1, babyId: 1, text: 'Posso dar suco?', createdAt: '2026-11-11T10:00' },
          { id: 2, babyId: 1, text: 'Quando introduzir a papa?', createdAt: '2026-11-01T10:00', answer: 'Aos 6 meses', answeredAt: '2026-11-12T09:00' },
          { id: 3, babyId: 1, text: 'Antiga', createdAt: '2026-10-01T10:00', answer: 'Sim', answeredAt: '2026-10-02T09:00' },
        ],
        appointments: [since, visit(2, '2026-12-01T14:30', { status: 'SCHEDULED', title: 'Retorno', professional: 'Dra. Bia' })],
      }),
    );
    expect(text(section(doc, 'Alergias anotadas')?.blocks)).toContain('Ovo');
    expect(text(section(doc, 'Perguntas para a próxima consulta')?.blocks)).toBe('- Posso dar suco?');
    const answered = text(section(doc, 'Perguntas respondidas no período')?.blocks);
    expect(answered).toContain('Aos 6 meses');
    expect(answered).not.toContain('Antiga');
    expect(text(section(doc, 'Próxima consulta agendada')?.blocks)).toBe('Retorno, em 01/12/2026 14:30, com Dra. Bia.');
    // chave de marco desconhecida não quebra nem aparece
    expect(section(doc, 'Marcos novos')).toBeUndefined();
  });

  it('perfil da mãe: cabeçalho sem idade do bebê e sem seções do bebê', () => {
    const doc = buildVisitSummary(empty({ baby: mother, since: visit(1, '2026-11-10T09:00') }));
    expect(doc.headerLines[0]).toBe('Mãe: Mãe Teste');
    expect(doc.headerLines.join('\n')).not.toContain('Nascimento');
    for (const title of ['Alimentação', 'Fraldas', 'Marcos novos']) expect(section(doc, title)).toBeUndefined();
  });

  it('sem nada anotado ainda monta um resumo útil (frases de "nada anotado" nas seções centrais)', () => {
    const doc = buildVisitSummary(empty({ since: visit(1, '2026-11-10T09:00') }));
    expect(text(section(doc, 'Medidas')?.blocks)).toBe('Nenhuma medida anotada depois da consulta.');
    expect(text(section(doc, 'Sintomas e temperatura')?.blocks)).toContain('Nenhum sintoma nem temperatura');
    expect(text(section(doc, 'Remédios')?.blocks)).toBe('Nenhum remédio anotado depois da consulta.');
    expect(text(section(doc, 'Perguntas para a próxima consulta')?.blocks)).toBe('Nenhuma pergunta anotada.');
    expect(doc.footer).toContain('Não substitui documentos médicos');
  });

  it('lista de sintomas longa mostra as 10 mais recentes e diz quantas há', () => {
    const since = visit(1, '2026-11-01T09:00');
    const events: HealthEvent[] = Array.from({ length: 13 }, (_, i) => ({ id: i + 1, babyId: 1, dateTime: `2026-11-${String(i + 2).padStart(2, '0')}T08:00`, symptoms: ['COUGH'], intensity: 'MILD', soughtCare: false }));
    const blocks = section(buildVisitSummary(empty({ since, healthEvents: events })), 'Sintomas e temperatura')!.blocks;
    const table = blocks.find((b) => b.kind === 'table');
    if (!table || table.kind !== 'table') throw new Error('esperava tabela');
    expect(table.rows).toHaveLength(10);
    expect(table.rows[0][0]).toBe('14/11');
    expect(text(blocks)).toContain('Mostrando as 10 mais recentes de 13.');
  });
});

describe('nome do arquivo', () => {
  it('sem acento, minúsculo e com a data', () => {
    expect(visitSummaryFileName('Bebê da Ana!', TODAY)).toBe('resumo-consulta-bebe-da-ana-2026-11-19.pdf');
    expect(visitSummaryFileName('???', TODAY)).toBe('resumo-consulta-perfil-2026-11-19.pdf');
  });
});
