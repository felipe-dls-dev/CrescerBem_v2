import { describe, expect, it } from 'vitest';
import { isTrashExpired, trashDaysLeft, trashDaysLeftText, trashLabel, TRASHABLE_TYPES } from './trash';
import { RECORD_TYPES } from './types';

const DAY = 24 * 60 * 60 * 1000;

describe('texto de cada registro na lixeira', () => {
  const today = '2026-11-20';
  const cases: [Parameters<typeof trashLabel>[0], Record<string, unknown>, string][] = [
    ['MOMENT', { dateTime: '2026-11-01T10:00', title: 'Primeiro sorriso' }, 'Primeiro sorriso (01/11/2026)'],
    ['GROWTH', { date: '2026-11-05', type: 'HEIGHT', value: 52 }, 'Altura: 52,0 cm (05/11/2026)'],
    ['VACCINE', { name: 'BCG', status: 'APPLIED', appliedDate: '2026-09-02' }, 'Vacina: BCG (02/09/2026)'],
    ['APPOINTMENT', { title: 'Pediatra', dateTime: '2026-11-10T09:30', status: 'SCHEDULED' }, 'Pediatra (10/11/2026)'],
    ['HEALTH_EVENT', { dateTime: '2026-11-11T20:00', symptoms: ['COUGH'], intensity: 'MILD' }, 'Tosse (11/11/2026)'],
    ['FEEDING', { dateTime: '2026-11-12T07:00', type: 'FORMULA', firstTime: false }, 'Fórmula (12/11/2026)'],
    ['MEDICATION', { name: 'Remédio Teste', scheduledAt: '2026-11-13T08:00', status: 'SCHEDULED' }, 'Remédio Teste (13/11/2026)'],
  ];
  it.each(cases)('%s', (type, row, expected) => {
    expect(trashLabel(type, row, today)).toBe(expected);
  });

  it('vacina sem nenhuma data ainda tem um texto', () => {
    expect(trashLabel('VACCINE', { name: 'Hepatite B', status: 'SCHEDULED' }, today)).toBe('Vacina: Hepatite B');
  });

  it('todo tipo de registro, menos o bebê e o dono das fotos do álbum da barriga, pode ir para a lixeira', () => {
    expect([...TRASHABLE_TYPES].sort()).toEqual(RECORD_TYPES.filter((t) => t !== 'BABY' && t !== 'BELLY').sort());
  });
});

describe('prazo da lixeira', () => {
  const at = 1_000_000_000_000;
  it('30 dias de prazo', () => {
    expect(isTrashExpired(at, at + 29 * DAY + DAY - 1)).toBe(false);
    expect(isTrashExpired(at, at + 30 * DAY)).toBe(true);
  });
  it('dias que faltam', () => {
    expect(trashDaysLeft(at, at)).toBe(30);
    expect(trashDaysLeft(at, at + 10 * DAY + 5000)).toBe(20);
    expect(trashDaysLeft(at, at + 45 * DAY)).toBe(0);
  });
  it('texto', () => {
    expect(trashDaysLeftText(at, at + 5 * DAY)).toBe('Some em 25 dias');
    expect(trashDaysLeftText(at, at + 29 * DAY + 1000)).toBe('Some amanhã');
    expect(trashDaysLeftText(at, at + 31 * DAY)).toBe('Some hoje');
  });
});
