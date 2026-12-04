import { describe, expect, it } from 'vitest';
import { plusDays } from './dates';
import { UPCOMING_VACCINE_DAYS, buildJourney, type JourneyEvent, type JourneyPhase } from './journey';
import { emptyReportData, type ReportData } from './report';
import type { Baby, Pregnancy, Vaccine } from './types';

const DUE = '2027-03-01';
const START = plusDays(DUE, -280); // 2026-05-25
const mother: Baby = { id: -1, name: 'Ana', birthDate: '2000-01-01', colorIndex: 5, isMother: true };
const active: Pregnancy = { id: 1, status: 'ACTIVE', babiesCount: 1, method: 'LMP', lmp: START, dueDate: DUE };

const ids = (phases: JourneyPhase[]) => phases.map((p) => p.id);
const titles = (phase?: JourneyPhase) => (phase?.events ?? []).map((e) => e.title);
const all = (phases: JourneyPhase[]): JourneyEvent[] => phases.flatMap((p) => p.events);
const phase = (phases: JourneyPhase[], id: string) => phases.find((p) => p.id === id);

describe('jornada da mãe', () => {
  const today = '2026-12-02'; // 27 semanas e 2 dias: 2º trimestre

  it('sem gestação cadastrada não há jornada', () => {
    expect(buildJourney({ owner: mother, today, data: emptyReportData() })).toEqual([]);
  });

  it('gestação em curso: três trimestres, com os marcos nas datas certas e a fase atual marcada', () => {
    const phases = buildJourney({ owner: mother, today, data: emptyReportData(), pregnancy: active });
    expect(ids(phases)).toEqual(['t1', 't2', 't3']);
    expect(phases.filter((p) => p.current).map((p) => p.id)).toEqual(['t2']);
    expect(titles(phase(phases, 't1'))).toEqual(['Começo da gestação']);
    expect(phase(phases, 't1')!.events[0].date).toBe(START);
    expect(phase(phases, 't2')!.events[0]).toMatchObject({ title: 'Começa o 2º trimestre', date: plusDays(START, 98), when: 'PAST' });
    const t3 = phase(phases, 't3')!;
    expect(titles(t3)).toEqual(['Começa o 3º trimestre', 'A gestação chega às 37 semanas', 'Data provável do parto']);
    expect(t3.events.map((e) => e.when)).toEqual(['FUTURE', 'FUTURE', 'FUTURE']);
    expect(t3.events[2].date).toBe(DUE);
  });

  it('o aviso da data provável diz que é estimativa', () => {
    const due = all(buildJourney({ owner: mother, today, data: emptyReportData(), pregnancy: active })).find((e) => e.key === 'G:due')!;
    expect(due.detail).toContain('só uma estimativa');
  });

  it('conta de onde veio a data: menstruação, ultrassom ou data provável', () => {
    const detail = (p: Pregnancy) => all(buildJourney({ owner: mother, today, data: emptyReportData(), pregnancy: p })).find((e) => e.key === 'G:start')!.detail;
    expect(detail(active)).toBe('Primeiro dia da última menstruação.');
    expect(detail({ ...active, method: 'DUE_DATE', lmp: null })).toBe('Data estimada a partir de: data provável do parto.');
    const us = { ...active, method: 'ULTRASOUND' as const, lmp: null, ultrasoundDate: '2026-07-20', ultrasoundWeeks: 8, ultrasoundDays: 3 };
    const events = all(buildJourney({ owner: mother, today, data: emptyReportData(), pregnancy: us }));
    expect(events.find((e) => e.key === 'G:start')!.detail).toBe('Data estimada a partir de: ultrassom.');
    expect(events.find((e) => e.key === 'G:ultrasound')).toMatchObject({ title: 'Ultrassom de datação', detail: '8 semanas e 3 dias no exame.', date: '2026-07-20' });
  });

  it('registros entram na fase certa, com a idade gestacional, e o resto (remédios, sintomas) fica de fora', () => {
    const data: ReportData = {
      ...emptyReportData(),
      measurements: [{ id: 1, babyId: -1, date: '2026-09-15', type: 'WEIGHT', value: 62.4 }],
      appointments: [
        { id: 1, babyId: -1, title: 'Pré-natal', dateTime: '2026-09-20T09:30', status: 'DONE', professional: 'Dra. Lia', place: 'UBS Centro' },
        { id: 2, babyId: -1, title: 'Ultrassom morfológico', dateTime: '2026-12-10T14:00', status: 'SCHEDULED' },
        { id: 3, babyId: -1, title: 'Cancelada', dateTime: '2026-09-22T09:00', status: 'CANCELED' },
        { id: 4, babyId: -1, title: 'Passou e não foi marcada', dateTime: '2026-10-01T09:00', status: 'SCHEDULED' },
      ],
      moments: [{ id: 1, babyId: -1, dateTime: '2026-08-01T20:00', title: 'Primeiro chute', description: 'Senti de manhã.' }],
      medications: [{ id: 1, babyId: -1, name: 'Ácido fólico', scheduledAt: '2026-09-16T08:00', status: 'GIVEN' }] as ReportData['medications'],
      healthEvents: [{ id: 1, babyId: -1, dateTime: '2026-09-16T08:00', symptoms: ['NAUSEA'], intensity: 'MILD', soughtCare: false }] as unknown as ReportData['healthEvents'],
    };
    const phases = buildJourney({ owner: mother, today, data, pregnancy: active });
    expect(titles(phase(phases, 't1'))).toEqual(['Começo da gestação', 'Primeiro chute']);
    expect(phase(phases, 't1')!.events[1].age).toBe('9 semanas e 5 dias de gestação');
    const t2 = phase(phases, 't2')!;
    expect(titles(t2)).toEqual(['Começa o 2º trimestre', 'Peso: 62,400 kg', 'Consulta: Pré-natal']);
    const weight = t2.events.find((e) => e.key === 'GROWTH:1')!;
    expect(weight.age).toBe('16 semanas e 1 dia de gestação');
    expect(t2.events.find((e) => e.key === 'APPOINTMENT:1')).toMatchObject({ detail: 'Dra. Lia · UBS Centro', time: '09:30', record: { type: 'APPOINTMENT', id: 1 } });
    const t3 = phase(phases, 't3')!;
    expect(t3.events.find((e) => e.key === 'APPOINTMENT:2')).toMatchObject({ title: 'Consulta marcada: Ultrassom morfológico', when: 'FUTURE' });
    const text = all(phases).map((e) => e.title).join('|');
    expect(text).not.toMatch(/Cancelada|Passou e não|Ácido|NAUSEA|náusea/);
  });

  it('depois do nascimento: o nascimento de cada bebê aparece e os marcos depois dele saem', () => {
    const born: Baby[] = [{ id: 7, name: 'Luna', birthDate: '2027-02-20', birthTime: '05:40', colorIndex: 0, gestationalWeeksAtBirth: 39 }];
    const pregnancy: Pregnancy = { ...active, status: 'BORN', babyIds: [7], endedAt: '2027-02-20' };
    const data: ReportData = { ...emptyReportData(), moments: [{ id: 1, babyId: -1, dateTime: '2027-03-10T10:00', title: 'Primeiro passeio' }] };
    const phases = buildJourney({ owner: mother, today: '2027-03-15', data, pregnancy, born });
    expect(ids(phases)).toEqual(['t1', 't2', 't3', 'post']);
    expect(phases.find((p) => p.current)!.id).toBe('post');
    const t3 = phase(phases, 't3')!;
    expect(titles(t3)).toEqual(['Começa o 3º trimestre', 'A gestação chega às 37 semanas']);
    const post = phase(phases, 'post')!;
    expect(post.events[0]).toMatchObject({ title: 'Nascimento de Luna', detail: 'Com 39 semanas de gestação.', time: '05:40' });
    expect(titles(post)).toContain('Primeiro passeio');
    expect(all(phases).some((e) => e.key === 'G:due')).toBe(false);
  });

  it('gêmeos: dois nascimentos no perfil da mãe', () => {
    const born: Baby[] = [
      { id: 7, name: 'Luna', birthDate: '2027-02-20', colorIndex: 0 },
      { id: 8, name: 'Sol', birthDate: '2027-02-20', colorIndex: 1 },
    ];
    const pregnancy: Pregnancy = { ...active, status: 'BORN', babiesCount: 2, babyIds: [7, 8], endedAt: '2027-02-20' };
    const post = phase(buildJourney({ owner: mother, today: '2027-03-01', data: emptyReportData(), pregnancy, born }), 'post')!;
    expect(titles(post)).toEqual(['Nascimento de Luna', 'Nascimento de Sol']);
  });

  it('gestação encerrada: mostra o encerramento e não inventa data provável', () => {
    const ended: Pregnancy = { ...active, status: 'ENDED', endedAt: '2026-10-10' };
    const phases = buildJourney({ owner: mother, today, data: emptyReportData(), pregnancy: ended });
    expect(all(phases).map((e) => e.title)).toContain('Acompanhamento da gestação encerrado');
    expect(all(phases).some((e) => e.key === 'G:due' || e.key === 'G:t3')).toBe(false);
  });

  it('depois do primeiro ano do bebê vai para a última fase', () => {
    const born: Baby[] = [{ id: 7, name: 'Luna', birthDate: '2027-02-20', colorIndex: 0 }];
    const pregnancy: Pregnancy = { ...active, status: 'BORN', babyIds: [7], endedAt: '2027-02-20' };
    const data: ReportData = { ...emptyReportData(), moments: [{ id: 1, babyId: -1, dateTime: '2028-05-01T10:00', title: 'Voltei a correr' }] };
    const phases = buildJourney({ owner: mother, today: '2028-05-02', data, pregnancy, born });
    expect(ids(phases).slice(-2)).toEqual(['post', 'later']);
    expect(titles(phase(phases, 'later'))).toEqual(['Voltei a correr']);
  });
});

describe('jornada do bebê', () => {
  const birth = '2026-07-04';
  const baby: Baby = { id: 1, name: 'Luna', birthDate: birth, birthTime: '05:40', colorIndex: 0, gestationalWeeksAtBirth: 39, sex: 'FEMALE' };
  const pregnancy: Pregnancy = { ...active, status: 'BORN', babyIds: [1], endedAt: birth, dueDate: '2026-07-10' };
  const vaccine = (id: number, patch: Partial<Vaccine>): Vaccine => ({ id, babyId: 1, name: `Vacina ${id}`, status: 'SCHEDULED', ...patch });

  it('começa no nascimento quando não há gestação cadastrada', () => {
    const phases = buildJourney({ owner: baby, today: '2026-07-10', data: emptyReportData() });
    expect(ids(phases)).toEqual(['m0']);
    expect(phases[0].title).toBe('Nascimento e 1º mês');
    expect(phases[0].events[0]).toMatchObject({ title: 'Luna nasceu', detail: 'Com 39 semanas de gestação.', time: '05:40', when: 'PAST' });
    expect(phases[0].current).toBe(true);
  });

  it('com gestação: a gestação vem antes e só vai até o nascimento', () => {
    const phases = buildJourney({ owner: baby, today: '2026-07-10', data: emptyReportData(), pregnancy });
    expect(ids(phases)).toEqual(['gestation', 'm0']);
    expect(titles(phase(phases, 'gestation'))).not.toContain('Data provável do parto');
    expect(phases[0].subtitle).toBe('03/10/2025 a 03/07/2026');
    expect(titles(phases[0])).toEqual(['Começo da gestação', 'Começa o 2º trimestre', 'Começa o 3º trimestre', 'A gestação chega às 37 semanas']);
  });

  it('agrupa por mês de vida, com a idade em cada registro', () => {
    const data: ReportData = {
      ...emptyReportData(),
      measurements: [
        { id: 1, babyId: 1, date: '2026-07-04', type: 'WEIGHT', value: 3.2 },
        { id: 2, babyId: 1, date: '2026-09-10', type: 'WEIGHT', value: 5.1 },
      ],
      moments: [{ id: 1, babyId: 1, dateTime: '2026-07-08T18:00', title: 'Primeiro sorriso' }],
      feedings: [
        { id: 1, babyId: 1, dateTime: '2026-11-06T12:00', type: 'FRUIT', food: 'Banana', firstTime: true },
        { id: 2, babyId: 1, dateTime: '2026-11-08T12:00', type: 'FRUIT', food: 'banana', firstTime: false },
        { id: 3, babyId: 1, dateTime: '2026-11-07T12:00', type: 'FORMULA', amountMl: 90, firstTime: false },
      ] as ReportData['feedings'],
      vaccines: [vaccine(1, { status: 'APPLIED', appliedDate: '2026-07-05', place: 'UBS' })],
    };
    const phases = buildJourney({ owner: baby, today: '2026-11-10', data });
    expect(ids(phases)).toEqual(['m0', 'm2', 'm4']);
    const m0 = phases[0];
    expect(titles(m0)).toEqual(['Luna nasceu', 'Peso: 3,200 kg', 'Vacina aplicada: Vacina 1', 'Primeiro sorriso']);
    expect(m0.events.find((e) => e.key === 'GROWTH:1')!.age).toBe('dia do nascimento');
    expect(m0.events.find((e) => e.key === 'MOMENT:1')!.age).toBe('4 dias');
    expect(m0.events.find((e) => e.key === 'VACCINE:1')!.detail).toBe('UBS');
    expect(phase(phases, 'm2')!.title).toBe('3º mês');
    expect(phase(phases, 'm2')!.events[0].age).toBe('2 meses e 6 dias');
    const m4 = phase(phases, 'm4')!;
    expect(m4.current).toBe(true);
    // Só a primeira vez de cada alimento; mamadeira não vira marco.
    expect(titles(m4)).toEqual(['Primeira vez: Banana']);
    expect(m4.events[0].date).toBe('2026-11-06');
  });

  it('a fase atual aparece mesmo vazia', () => {
    const phases = buildJourney({ owner: baby, today: '2026-10-20', data: emptyReportData() });
    expect(ids(phases)).toEqual(['m0', 'm3']);
    expect(phase(phases, 'm3')!.events).toEqual([]);
    expect(phase(phases, 'm3')!.current).toBe(true);
  });

  it('vacinas: aplicadas contam; só as próximas semanas aparecem como previstas; atrasadas ficam de fora', () => {
    const today = '2026-09-01';
    const data: ReportData = {
      ...emptyReportData(),
      vaccines: [
        vaccine(1, { status: 'APPLIED', appliedDate: '2026-08-01' }),
        vaccine(2, { scheduledDate: plusDays(today, 10) }),
        vaccine(3, { scheduledDate: plusDays(today, UPCOMING_VACCINE_DAYS) }),
        vaccine(4, { scheduledDate: plusDays(today, UPCOMING_VACCINE_DAYS + 1) }),
        vaccine(5, { scheduledDate: plusDays(today, -40) }),
        vaccine(6, { status: 'NOT_APPLICABLE', scheduledDate: plusDays(today, 5) }),
        vaccine(7, { scheduledDate: null }),
      ],
    };
    const events = all(buildJourney({ owner: baby, today, data })).filter((e) => e.record?.type === 'VACCINE');
    expect(events.map((e) => [e.record!.id, e.title.split(':')[0], e.when])).toEqual([
      [1, 'Vacina aplicada', 'PAST'],
      [2, 'Vacina prevista', 'FUTURE'],
      [3, 'Vacina prevista', 'FUTURE'],
    ]);
  });

  it('consultas feitas e marcadas entram; canceladas e esquecidas não', () => {
    const data: ReportData = {
      ...emptyReportData(),
      appointments: [
        { id: 1, babyId: 1, title: 'Pediatra', dateTime: '2026-08-04T10:00', status: 'DONE' },
        { id: 2, babyId: 1, title: 'Retorno', dateTime: '2026-09-20T10:00', status: 'SCHEDULED' },
        { id: 3, babyId: 1, title: 'Cancelada', dateTime: '2026-08-10T10:00', status: 'CANCELED' },
        { id: 4, babyId: 1, title: 'Esquecida', dateTime: '2026-08-12T10:00', status: 'SCHEDULED' },
      ],
    };
    const titlesOut = all(buildJourney({ owner: baby, today: '2026-09-01', data })).map((e) => e.title);
    expect(titlesOut).toContain('Consulta: Pediatra');
    expect(titlesOut).toContain('Consulta marcada: Retorno');
    expect(titlesOut.join('|')).not.toMatch(/Cancelada|Esquecida/);
  });

  it('exames já feitos aparecem com o nome e o dia, sem o resultado; os ainda não feitos ficam de fora', () => {
    const data: ReportData = {
      ...emptyReportData(),
      exams: [
        { id: 1, babyId: 1, name: 'Hemograma', period: 'T1', requestedDate: '2026-07-01', doneDate: '2026-07-05', result: 'Resultado reservado' },
        { id: 2, babyId: 1, name: 'Glicemia de jejum', period: 'T1', requestedDate: '2026-07-01' },
      ],
    };
    const events = all(buildJourney({ owner: baby, today: '2026-09-01', data })).filter((e) => e.key.startsWith('EXAM'));
    expect(events.map((e) => [e.key, e.date, e.title, e.detail ?? null])).toEqual([['EXAM:1', '2026-07-05', 'Exame: Hemograma', null]]);
    expect(JSON.stringify(events)).not.toContain('reservado');
  });

  it('o primeiro dente aparece na Jornada, só ele', () => {
    const data: ReportData = {
      ...emptyReportData(),
      teeth: [
        { id: 1, babyId: 1, code: 52, date: '2026-08-20' },
        { id: 2, babyId: 1, code: 81, date: '2026-08-02' },
      ],
    };
    const events = all(buildJourney({ owner: baby, today: '2026-09-01', data })).filter((e) => e.key.startsWith('TOOTH'));
    expect(events.map((e) => [e.key, e.date, e.title, e.detail])).toEqual([['TOOTH:first', '2026-08-02', 'Primeiro dente', 'Incisivo central inferior direito']]);
  });

  it('marca hoje e futuro', () => {
    const data: ReportData = { ...emptyReportData(), moments: [{ id: 1, babyId: 1, dateTime: '2026-09-01T08:00', title: 'Hoje' }] };
    const events = all(buildJourney({ owner: baby, today: '2026-09-01', data }));
    expect(events.find((e) => e.key === 'MOMENT:1')!.when).toBe('TODAY');
  });

  it('depois de 12 meses os registros vão para "Depois do primeiro ano"', () => {
    const data: ReportData = { ...emptyReportData(), moments: [{ id: 1, babyId: 1, dateTime: '2027-09-01T08:00', title: 'Primeiros passos' }] };
    const phases = buildJourney({ owner: baby, today: '2027-09-02', data });
    expect(ids(phases)).toEqual(['m0', 'later']);
    expect(phase(phases, 'later')!.current).toBe(true);
    expect(titles(phase(phases, 'later'))).toEqual(['Primeiros passos']);
  });

  it('texto longo de momento é encurtado', () => {
    const data: ReportData = { ...emptyReportData(), moments: [{ id: 1, babyId: 1, dateTime: '2026-07-06T08:00', title: 'Longo', description: 'a'.repeat(400) }] };
    const moment = all(buildJourney({ owner: baby, today: '2026-07-10', data })).find((e) => e.key === 'MOMENT:1')!;
    expect(moment.detail!.length).toBeLessThanOrEqual(160);
    expect(moment.detail!.endsWith('…')).toBe(true);
  });
});
