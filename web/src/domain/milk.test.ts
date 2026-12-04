import { describe, expect, it } from 'vitest';
import { EXPIRING_SOON_MINUTES, MILK_GUIDE, MILK_SOURCE, MILK_VALID_MINUTES, describeMilk, expiresAt, expiringSoon, milkErrors, milkStatus, milkStock, timeLeftText } from './milk';
import type { MilkExpression } from './types';

const m = (id: number, dateTime: string, storage: MilkExpression['storage'], ml = 100, extra: Partial<MilkExpression> = {}): MilkExpression => ({ id, babyId: -1, dateTime, side: 'LEFT', ml, storage, ...extra });

describe('prazos do leite ordenhado (Guia Alimentar, versão resumida)', () => {
  it('geladeira: 12 horas; congelador ou freezer: 15 dias; uso imediato não entra no estoque', () => {
    expect(MILK_VALID_MINUTES).toEqual({ FRIDGE: 720, FREEZER: 21600 });
    expect(expiresAt(m(1, '2026-11-19T08:00', 'FRIDGE'))).toBe('2026-11-19T20:00');
    expect(expiresAt(m(2, '2026-11-19T08:00', 'FREEZER'))).toBe('2026-12-04T08:00');
    expect(expiresAt(m(3, '2026-11-19T08:00', 'NOW'))).toBeNull();
    expect(MILK_SOURCE).toMatch(/Ministério da Saúde/);
    expect(MILK_GUIDE.join(' ')).toMatch(/até 15 dias/);
    expect(MILK_GUIDE.join(' ')).toMatch(/até 12 horas/);
    expect(MILK_GUIDE.join(' ')).toMatch(/primeira coleta/);
    expect(MILK_GUIDE.join(' ')).toMatch(/não deve ser fervido nem aquecido no micro-ondas/);
  });

  it('situação: no estoque, vencido, usado, descartado ou de uso imediato', () => {
    const now = '2026-11-19T21:00';
    expect(milkStatus(m(1, '2026-11-19T08:00', 'FRIDGE'), now)).toBe('EXPIRED'); // venceu às 20:00
    expect(milkStatus(m(2, '2026-11-19T12:00', 'FRIDGE'), now)).toBe('AVAILABLE');
    expect(milkStatus(m(3, '2026-11-19T08:00', 'FRIDGE', 100, { usedAt: '2026-11-19T10:00' }), now)).toBe('USED');
    expect(milkStatus(m(4, '2026-11-19T08:00', 'FRIDGE', 100, { discardedAt: '2026-11-19T22:00' }), now)).toBe('DISCARDED');
    expect(milkStatus(m(5, '2026-11-19T08:00', 'NOW'), now)).toBe('IMMEDIATE');
    // Exatamente na hora de vencer já conta como vencido.
    expect(milkStatus(m(6, '2026-11-19T09:00', 'FRIDGE'), '2026-11-19T21:00')).toBe('EXPIRED');
  });

  it('o tempo que falta em palavras', () => {
    expect(timeLeftText(m(1, '2026-11-19T08:00', 'FRIDGE'), '2026-11-19T14:30')).toBe('vence em 5 h 30 min');
    expect(timeLeftText(m(2, '2026-11-19T08:00', 'FREEZER'), '2026-11-20T08:00')).toBe('vence em 14 dias');
    expect(timeLeftText(m(3, '2026-11-19T08:00', 'FRIDGE'), '2026-11-19T22:00')).toBe('venceu há 2 h 00 min');
    expect(timeLeftText(m(4, '2026-11-19T08:00', 'NOW'), '2026-11-19T22:00')).toBe('');
  });

  it('avisa o que vence nas próximas 24 horas', () => {
    const now = '2026-11-19T10:00';
    expect(EXPIRING_SOON_MINUTES).toBe(1440);
    expect(expiringSoon(m(1, '2026-11-19T09:00', 'FRIDGE'), now)).toBe(true);
    expect(expiringSoon(m(2, '2026-11-04T12:00', 'FREEZER'), now)).toBe(true); // vence hoje às 12:00
    expect(expiringSoon(m(3, '2026-11-06T10:00', 'FREEZER'), now)).toBe(false); // vence em 2 dias
    expect(expiringSoon(m(4, '2026-11-18T10:00', 'FRIDGE'), now)).toBe(false); // já venceu
  });
});

describe('estoque', () => {
  it('lista o que vale na ordem de "use primeiro", separa o vencido e soma os ml por lugar', () => {
    const now = '2026-11-19T10:00';
    const list = [
      m(1, '2026-11-19T08:00', 'FRIDGE', 80), // vence 20:00 hoje
      m(2, '2026-11-10T08:00', 'FREEZER', 120), // vence 25/11
      m(3, '2026-11-01T08:00', 'FREEZER', 90), // venceu 16/11
      m(4, '2026-11-15T08:00', 'FREEZER', 60), // vence 30/11
      m(5, '2026-11-19T07:00', 'FRIDGE', 50, { usedAt: '2026-11-19T09:00' }),
      m(6, '2026-11-19T07:30', 'NOW', 70),
    ];
    const stock = milkStock(list, now);
    expect(stock.available.map((e) => e.id)).toEqual([1, 2, 4]);
    expect(stock.expired.map((e) => e.id)).toEqual([3]);
    expect(stock).toMatchObject({ totalMl: 260, fridgeMl: 80, freezerMl: 180 });
    expect(stock.soon.map((e) => e.id)).toEqual([1]);
  });

  it('valida os ml e descreve a linha', () => {
    expect(milkErrors(120)).toEqual([]);
    expect(milkErrors(0)).toHaveLength(1);
    expect(milkErrors(2000)).toHaveLength(1);
    expect(milkErrors(null)).toHaveLength(1);
    expect(milkErrors(10.5)).toHaveLength(1);
    expect(describeMilk(m(1, '2026-11-19T08:30', 'FRIDGE', 120))).toBe('120 ml · Peito esquerdo · Geladeira · 19/11 às 08:30');
  });
});
