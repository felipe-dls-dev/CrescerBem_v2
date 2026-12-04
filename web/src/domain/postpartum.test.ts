import { describe, expect, it } from 'vitest';
import { ALERT_SIGNS, BABY_BLUES, COMMON_CHANGES, EMOTIONAL_ALERTS, POSTPARTUM_DEPRESSION, POSTPARTUM_SOURCE } from '../content/postpartum';
import { POSTPARTUM_VISITS_NOTE, birthDateOf, isRecentPostpartum, postpartumDay, postpartumVisits } from './postpartum';

describe('conteúdo do pós-parto (caderneta)', () => {
  it('os sinais de alerta são os quatro grupos da seção 6.2, com febre a partir de 37,8 °C', () => {
    expect(ALERT_SIGNS.map((b) => b.title)).toEqual(['Sangramento e infecção', 'Pressão, circulação e respiração', 'Estado geral e neurológico', 'Saúde mental e emocional']);
    expect(ALERT_SIGNS[0].items.join(' ')).toMatch(/37,8 °C/);
    expect(ALERT_SIGNS[1].items.join(' ')).toMatch(/panturrilha/);
    expect(ALERT_SIGNS.flatMap((b) => b.items)).toHaveLength(14);
  });

  it('os sinais emocionais incluem pensamentos de se machucar e violência, e o texto separa baby blues de depressão', () => {
    expect(EMOTIONAL_ALERTS.items).toHaveLength(12);
    expect(EMOTIONAL_ALERTS.items.join(' ')).toMatch(/vontade de se machucar/);
    expect(EMOTIONAL_ALERTS.items.join(' ')).toMatch(/violência/);
    expect(BABY_BLUES).toMatch(/transitório/);
    expect(POSTPARTUM_DEPRESSION).toMatch(/acompanhamento em saúde mental/);
    expect(COMMON_CHANGES.items[0]).toMatch(/cerca de 42 dias/);
    expect(POSTPARTUM_SOURCE).toMatch(/Caderneta Brasileira da Gestante/);
  });

  it('o app não diagnostica: nenhum texto fala "você tem" depressão ou infecção', () => {
    const all = JSON.stringify([ALERT_SIGNS, EMOTIONAL_ALERTS, COMMON_CHANGES, BABY_BLUES, POSTPARTUM_DEPRESSION]);
    expect(all).not.toMatch(/você tem (depress|infec)|você está com (depress|infec)/i);
  });
});

describe('dia do pós-parto e consultas', () => {
  it('o dia do parto é o dia 1; antes do parto ou sem data não há dia', () => {
    expect(postpartumDay('2026-11-19', '2026-11-19')).toBe(1);
    expect(postpartumDay('2026-11-19', '2026-11-25')).toBe(7);
    expect(postpartumDay('2026-11-19', '2026-11-18')).toBeNull();
    expect(postpartumDay(null, '2026-11-19')).toBeNull();
  });

  it('só é pós-parto recente até 60 dias; a data do parto vem da gestação que terminou em nascimento', () => {
    expect(isRecentPostpartum('2026-11-19', '2027-01-17')).toBe(true); // dia 60
    expect(isRecentPostpartum('2026-11-19', '2027-01-18')).toBe(false); // dia 61
    expect(isRecentPostpartum(null, '2026-11-19')).toBe(false);
    expect(birthDateOf({ status: 'BORN', endedAt: '2026-11-19' })).toBe('2026-11-19');
    expect(birthDateOf({ status: 'ACTIVE', endedAt: null })).toBeNull();
    expect(birthDateOf({ status: 'ENDED', endedAt: '2026-11-19' })).toBeNull();
    expect(birthDateOf(undefined)).toBeNull();
  });

  it('as duas consultas sugeridas: primeira semana e cerca de 30 dias depois do parto, agendadas, às 9h', () => {
    const visits = postpartumVisits('2026-11-19');
    expect(visits.map((v) => [v.title, v.dateTime, v.status])).toEqual([
      ['Consulta do pós-parto (primeira semana)', '2026-11-26T09:00', 'SCHEDULED'],
      ['Consulta do pós-parto (cerca de 30 dias)', '2026-12-19T09:00', 'SCHEDULED'],
    ]);
    expect(POSTPARTUM_VISITS_NOTE).toMatch(/pelo menos duas consultas/);
    expect(POSTPARTUM_VISITS_NOTE).toMatch(/em torno de 30 dias/);
  });
});
