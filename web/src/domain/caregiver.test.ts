import { describe, expect, it } from 'vitest';
import {
  CG,
  buildCaregiverPack,
  buildCaregiverReturn,
  checkEntries,
  describeEntry,
  planImport,
  validateCaregiverPack,
  validateCaregiverReturn,
  type CaregiverPack,
  type PackSource,
  type ReturnEntry,
} from './caregiver';
import { encodeText, toBase64Url } from './linkCodec';
import { LONG_LINK_CHARS, PACK_LIMITS, decodePack, encodePack, packUrl } from './pack';
import { newPackId, textHash } from './packFields';
import type { Baby, Feeding, MedicationDose } from './types';

const NOW = '2026-11-19T10:00';
const baby: Baby = { id: 1, name: 'Bebê Teste', birthDate: '2026-08-19', colorIndex: 0 };
const source = (over: Partial<PackSource> = {}): PackSource => ({ baby, feedings: [], sleeps: [], doses: [], allergies: [], contacts: [], now: NOW, ...over });
const b64 = (text: string): string => toBase64Url(new TextEncoder().encode(text));
const choices = { feeds: false, sleeps: false, doses: false, allergies: false, contactIds: [] as number[], note: '' };
const feeding = (id: number, dateTime: string, extra: Partial<Feeding> = {}): Feeding => ({ id, babyId: 1, dateTime, type: 'BREAST_MILK', firstTime: false, ...extra });
const dose = (id: number, name: string, scheduledAt: string, status: MedicationDose['status'] = 'SCHEDULED', extra: Partial<MedicationDose> = {}): MedicationDose => ({ id, babyId: 1, name, scheduledAt, status, ...extra });

describe('montar o pacote da mãe', () => {
  it('só leva o que foi escolhido, e lista ausente é "não compartilhado"', () => {
    const pack = buildCaregiverPack(source({ feedings: [feeding(1, '2026-11-19T08:00')] }), choices, 'abc12345');
    expect(pack).toEqual({ id: 'abc12345', baby: 'Bebê Teste', at: NOW });
    const withFeeds = buildCaregiverPack(source(), { ...choices, feeds: true, allergies: true }, 'abc12345');
    expect(withFeeds.feeds).toEqual([]); // compartilhado, mas sem nada
    expect(withFeeds.allergies).toEqual([]);
    expect(withFeeds.sleeps).toBeUndefined();
  });

  it('mamadas: as 6 mais recentes até agora, com minutos, ml ou alimento', () => {
    const feedings = [
      ...Array.from({ length: 8 }, (_, i) => feeding(i + 1, `2026-11-19T0${i}:00`, { durationMinutes: 10 })),
      feeding(20, '2026-11-19T09:00', { type: 'FORMULA', amountMl: 120 }),
      feeding(21, '2026-11-19T09:30', { type: 'FRUIT', food: 'Banana' }),
      feeding(22, '2026-11-19T23:00'), // depois de agora: não entra
    ];
    const pack = buildCaregiverPack(source({ feedings }), { ...choices, feeds: true }, 'abc12345');
    expect(pack.feeds).toHaveLength(CG.feeds);
    expect(pack.feeds![0]).toEqual({ at: '2026-11-19T09:30', k: 'S', f: 'Banana' });
    expect(pack.feeds![1]).toEqual({ at: '2026-11-19T09:00', k: 'F', ml: 120 });
    expect(pack.feeds![2]).toEqual({ at: '2026-11-19T07:00', k: 'B', m: 10 });
  });

  it('remédios: só os de hoje, sem os pulados, em ordem de hora, e marca os já dados', () => {
    const doses = [
      dose(1, 'Vitamina D', '2026-11-19T20:00'),
      dose(2, 'Paracetamol', '2026-11-19T08:00', 'GIVEN', { dosage: '5 ml' }),
      dose(3, 'Ontem', '2026-11-18T08:00'),
      dose(4, 'Pulada', '2026-11-19T12:00', 'SKIPPED'),
    ];
    const pack = buildCaregiverPack(source({ doses }), { ...choices, doses: true }, 'abc12345');
    expect(pack.doses).toEqual([
      { n: 'Paracetamol', d: '5 ml', at: '2026-11-19T08:00', g: 1 },
      { n: 'Vitamina D', at: '2026-11-19T20:00' },
    ]);
  });

  it('contatos: só os marcados, com o tipo como rótulo; recado é limpo e cortado', () => {
    const contacts = [
      { id: 1, kind: 'PEDIATRICIAN' as const, name: 'Dra. Bia', phone: '(11) 91234-5678' },
      { id: 2, kind: 'OTHER' as const, name: 'Vovó' },
    ];
    const pack = buildCaregiverPack(source({ contacts }), { ...choices, contactIds: [1], note: `  ${'a'.repeat(500)}  ` }, 'abc12345');
    expect(pack.contacts).toEqual([{ l: 'Pediatra', n: 'Dra. Bia', p: '(11) 91234-5678' }]);
    expect(pack.note!.length).toBeLessThanOrEqual(CG.note);
  });
});

describe('conferir o que vem do link', () => {
  const good: CaregiverPack = { id: 'abc12345', baby: 'Bebê', at: NOW, feeds: [{ at: '2026-11-19T08:00', k: 'B', m: 10 }], doses: [{ n: 'Vitamina D', at: '2026-11-19T20:00' }], contacts: [{ l: 'Pediatra', n: 'Dra. Bia', p: '(11) 9123-4567' }], note: 'Olá' };

  it('aceita um pacote bom e devolve só os campos conhecidos', () => {
    expect(validateCaregiverPack({ ...good, extra: 'ignorado' })).toEqual(good);
  });

  it.each([
    ['id fora do formato', { ...good, id: 'A B' }],
    ['data que não existe', { ...good, at: '2026-02-30T10:00' }],
    ['hora impossível', { ...good, at: '2026-11-19T25:00' }],
    ['tipo de mamada desconhecido', { ...good, feeds: [{ at: NOW, k: 'X' }] }],
    ['minutos absurdos', { ...good, feeds: [{ at: NOW, k: 'B', m: 99999 }] }],
    ['lista grande demais', { ...good, feeds: Array.from({ length: 7 }, () => ({ at: NOW, k: 'B' })) }],
    ['telefone com letras e símbolos', { ...good, contacts: [{ l: 'x', n: 'y', p: '<script>' }] }],
    ['texto com caractere de controle', { ...good, note: 'a\u0000b' }],
    ['recado grande demais', { ...good, note: 'a'.repeat(CG.note + 1) }],
    ['não é objeto', 'texto'],
    ['lista não é lista', { ...good, doses: 'x' }],
  ])('recusa: %s', (_, raw) => {
    expect(validateCaregiverPack(raw)).toBeNull();
  });

  it('a devolução confere cada anotação', () => {
    const entries: ReturnEntry[] = [
      { t: 'FEED', at: NOW, k: 'F', ml: 100 },
      { t: 'DIAPER', at: NOW, pee: true, poop: false },
      { t: 'SLEEP', s: '2026-11-19T08:00', e: '2026-11-19T09:00' },
      { t: 'DOSE', at: NOW, n: 'Vitamina D', ds: '2026-11-19T08:00' },
    ];
    const ret = { id: 'abc12345', baby: 'Bebê', at: NOW, who: 'Tia Ana', entries: entries };
    expect(validateCaregiverReturn(ret)).toEqual(ret);
    expect(validateCaregiverReturn({ ...ret, entries: [{ t: 'DIAPER', at: NOW, pee: false, poop: false }] })).toBeNull(); // fralda sem nada
    expect(validateCaregiverReturn({ ...ret, entries: [{ t: 'OUTRO', at: NOW }] })).toBeNull();
    expect(validateCaregiverReturn({ ...ret, entries: Array.from({ length: CG.entries + 1 }, () => entries[1]) })).toBeNull();
    expect(validateCaregiverReturn({ ...ret, who: 'x'.repeat(41) })).toBeNull();
  });
});

describe('o link de ida e volta', () => {
  it('ida e volta mantêm o conteúdo, e o endereço usa #/pacote', async () => {
    const pack = buildCaregiverPack(source({ allergies: [{ id: 1, babyId: 1, kind: 'FOOD', name: 'Ovo', reaction: 'manchas' }] }), { ...choices, allergies: true, note: 'Tchau' }, newPackId());
    const text = await encodePack('caregiver', pack);
    expect(text).toMatch(/^[zj][A-Za-z0-9_-]+$/);
    expect(await decodePack(text)).toEqual({ kind: 'caregiver', data: pack });
    expect(packUrl('https://exemplo.github.io/CrescerBem_v2/#/hoje', text)).toBe(`https://exemplo.github.io/CrescerBem_v2/#/pacote?d=${text}`);

    const ret = buildCaregiverReturn(pack, [{ t: 'DIAPER', at: NOW, pee: true, poop: true }], '  Tia Ana ', '', NOW);
    expect(ret).toEqual({ id: pack.id, baby: 'Bebê Teste', who: 'Tia Ana', at: NOW, entries: [{ t: 'DIAPER', at: NOW, pee: true, poop: true }] });
    expect(await decodePack(await encodePack('caregiver-return', ret))).toEqual({ kind: 'caregiver-return', data: ret });
  });

  it('um pacote cheio cabe num link curto o bastante', async () => {
    const feedings = Array.from({ length: 10 }, (_, i) => feeding(i + 1, `2026-11-19T0${i % 10}:00`, { durationMinutes: 12 }));
    const doses = Array.from({ length: 12 }, (_, i) => dose(i + 1, `Remédio número ${i}`, `2026-11-19T${String(10 + i).padStart(2, '0')}:00`, 'SCHEDULED', { dosage: '5 ml duas vezes' }));
    const allergies = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, babyId: 1, kind: 'FOOD' as const, name: `Alimento número ${i}`, reaction: 'manchas na pele e coceira forte' }));
    const contacts = Array.from({ length: 6 }, (_, i) => ({ id: i + 1, kind: 'OTHER' as const, name: `Contato ${i}`, phone: '(11) 91234-5678' }));
    const pack = buildCaregiverPack(source({ feedings, doses, allergies, contacts }), { feeds: true, sleeps: true, doses: true, allergies: true, contactIds: [1, 2, 3, 4, 5, 6], note: 'x'.repeat(400) }, newPackId());
    const text = await encodePack('caregiver', pack);
    expect(text.length).toBeLessThan(LONG_LINK_CHARS);
  });

  it.each([
    ['vazio', ''],
    ['lixo', '!!!'],
    ['base64 inválido', 'zAAAA'],
    ['JSON que não é pacote', 'j' + b64('{"a":1}')],
    ['versão desconhecida', 'j' + b64(JSON.stringify({ v: 2, k: 'caregiver', p: {} }))],
    ['tipo desconhecido', 'j' + b64(JSON.stringify({ v: 1, k: 'outro', p: {} }))],
    ['conteúdo inválido', 'j' + b64(JSON.stringify({ v: 1, k: 'caregiver', p: { id: 'x' } }))],
  ])('recusa link %s', async (_, text) => {
    expect(await decodePack(text)).toBeNull();
  });

  it('recusa texto grande demais antes de abrir', async () => {
    expect(await decodePack('j' + 'A'.repeat(PACK_LIMITS.payload + 1))).toBeNull();
  });

  it('recusa conteúdo que fica grande demais depois de descompactar', async () => {
    const big = JSON.stringify({ v: 1, k: 'caregiver', p: { pad: 'a'.repeat(PACK_LIMITS.json + 10) } });
    const text = await encodeText(big, 10_000_000);
    expect(text.length).toBeLessThan(PACK_LIMITS.payload); // pequeno no link, enorme aberto
    expect(await decodePack(text)).toBeNull();
  });

  it('códigos de pacote são curtos, diferentes e do formato esperado; o resumo reconhece o mesmo texto', () => {
    const ids = new Set(Array.from({ length: 50 }, () => newPackId()));
    expect(ids.size).toBe(50);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]{8}$/);
    expect(textHash('abc')).toBe(textHash('abc'));
    expect(textHash('abc')).not.toBe(textHash('abd'));
  });
});

describe('importar a devolução', () => {
  const doses = [dose(1, 'Vitamina D', '2026-11-19T08:00'), dose(2, 'Vitamina D', '2026-11-19T20:00'), dose(3, 'Paracetamol', '2026-11-19T08:00', 'GIVEN')];

  it('vira registros do bebê, com "Anotado por" nas observações', () => {
    const entries: ReturnEntry[] = [
      { t: 'FEED', at: '2026-11-19T09:00', k: 'B', m: 12 },
      { t: 'FEED', at: '2026-11-19T10:00', k: 'F', ml: 90 },
      { t: 'FEED', at: '2026-11-19T11:00', k: 'S', f: 'Banana' },
      { t: 'FEED', at: '2026-11-19T11:30', k: 'W', ml: 30 },
      { t: 'DIAPER', at: '2026-11-19T09:30', pee: true, poop: true },
      { t: 'SLEEP', s: '2026-11-19T13:00', e: '2026-11-19T14:30' },
    ];
    const plan = planImport(entries, 7, [], 'Tia Ana');
    expect(plan.feedings.map((f) => [f.type, f.durationMinutes, f.amountMl, f.food])).toEqual([
      ['BREAST_MILK', 12, undefined, undefined],
      ['FORMULA', undefined, 90, undefined],
      ['SOLID_MEAL', undefined, undefined, 'Banana'],
      ['WATER', undefined, 30, undefined],
    ]);
    expect(plan.feedings.every((f) => f.babyId === 7 && f.notes === 'Anotado por Tia Ana (modo babá)')).toBe(true);
    expect(plan.diapers).toEqual([{ babyId: 7, dateTime: '2026-11-19T09:30', pee: true, poop: true, notes: 'Anotado por Tia Ana (modo babá)' }]);
    expect(plan.sleeps).toEqual([{ babyId: 7, start: '2026-11-19T13:00', end: '2026-11-19T14:30', notes: 'Anotado por Tia Ana (modo babá)' }]);
  });

  it('remédio dado: marca a dose agendada correspondente (uma vez cada); sem correspondência cria uma dose dada', () => {
    const entries: ReturnEntry[] = [
      { t: 'DOSE', at: '2026-11-19T08:10', n: 'vitamina d', ds: '2026-11-19T08:00' },
      { t: 'DOSE', at: '2026-11-19T08:12', n: 'Vitamina D', ds: '2026-11-19T08:00' }, // a mesma dose de novo: não marca duas vezes
      { t: 'DOSE', at: '2026-11-19T09:00', n: 'Remédio novo' },
    ];
    const plan = planImport(entries, 7, doses, undefined);
    expect(plan.doseUpdates).toHaveLength(1);
    expect(plan.doseUpdates[0]).toMatchObject({ id: 1, status: 'GIVEN', givenAt: '2026-11-19T08:10' });
    expect(plan.newDoses.map((d) => [d.name, d.status, d.givenAt])).toEqual([
      ['Vitamina D', 'GIVEN', '2026-11-19T08:12'],
      ['Remédio novo', 'GIVEN', '2026-11-19T09:00'],
    ]);
    expect(plan.newDoses[0].notes).toBe('Anotado por quem cuidou (modo babá)');
  });

  it('não importa data no futuro nem sono impossível', () => {
    const items = checkEntries(
      [
        { t: 'FEED', at: '2026-11-19T09:00', k: 'B' },
        { t: 'FEED', at: '2026-11-25T09:00', k: 'B' },
        { t: 'SLEEP', s: '2026-11-19T09:00', e: '2026-11-19T08:00' },
        { t: 'SLEEP', s: '2026-11-18T08:00', e: '2026-11-19T09:00' },
      ],
      NOW,
    );
    expect(items.map((i) => i.problem === null)).toEqual([true, false, false, false]);
    expect(items[1].problem).toContain('futuro');
  });

  it('descreve cada anotação em palavras', () => {
    expect(describeEntry({ t: 'FEED', at: NOW, k: 'B', m: 10 })).toBe('Mamou no peito · 10 min');
    expect(describeEntry({ t: 'FEED', at: NOW, k: 'S', f: 'Banana' })).toBe('Comida · Banana');
    expect(describeEntry({ t: 'DIAPER', at: NOW, pee: true, poop: false })).toBe('Fralda: xixi');
    expect(describeEntry({ t: 'SLEEP', s: '2026-11-19T13:00', e: '2026-11-19T14:30' })).toBe('Dormiu das 13:00 às 14:30');
    expect(describeEntry({ t: 'DOSE', at: NOW, n: 'Vitamina D' })).toBe('Remédio dado: Vitamina D');
  });
});
