// Brincadeiras por idade: as faixas cobrem de 0 a 36 meses sem buraco nem sobreposição, e a ideia do dia é estável. Dados fictícios.

import { describe, expect, it } from 'vitest';
import { STIMULATION_BANDS, STIMULATION_SOURCE } from '../content/stimulation';
import { bandFor, bandForMonths, dailyIdea, playItems } from './stimulation';

describe('as faixas da caderneta', () => {
  it('começam no nascimento, terminam aos 3 anos e emendam sem buraco nem sobreposição', () => {
    expect(STIMULATION_BANDS[0].from).toBe(0);
    expect(STIMULATION_BANDS[STIMULATION_BANDS.length - 1].to).toBe(36);
    for (let i = 1; i < STIMULATION_BANDS.length; i++) expect(STIMULATION_BANDS[i].from).toBe(STIMULATION_BANDS[i - 1].to);
  });

  it('toda faixa tem ao menos uma brincadeira para a ideia do dia, texto e id únicos', () => {
    expect(new Set(STIMULATION_BANDS.map((b) => b.id)).size).toBe(STIMULATION_BANDS.length);
    for (const band of STIMULATION_BANDS) {
      expect(playItems(band).length, band.title).toBeGreaterThan(0);
      for (const item of band.items) expect(item.text.trim().length).toBeGreaterThan(10);
    }
  });

  it('a brincadeira com objetos pequenos mantém o aviso de segurança da fonte', () => {
    const band = STIMULATION_BANDS.find((b) => b.id === 'm9')!;
    const item = band.items.find((i) => /tampinhas/.test(i.text))!;
    expect(item.text).toMatch(/sempre com um adulto por perto/);
    expect(item.text).toMatch(/Muito cuidado/);
  });

  it('cita a fonte com a edição e as páginas', () => {
    expect(STIMULATION_SOURCE).toMatch(/12ª edição, 2018/);
    expect(STIMULATION_SOURCE).toMatch(/páginas 19 a 22/);
  });
});

describe('qual faixa vale para a idade', () => {
  it('usa os meses completos', () => {
    expect(bandForMonths(0)!.id).toBe('m0');
    expect(bandForMonths(1)!.id).toBe('m0');
    expect(bandForMonths(2)!.id).toBe('m2');
    expect(bandForMonths(5)!.id).toBe('m4');
    expect(bandForMonths(6)!.id).toBe('m6');
    expect(bandForMonths(11)!.id).toBe('m9');
    expect(bandForMonths(12)!.id).toBe('m12');
    expect(bandForMonths(35)!.id).toBe('m30');
  });

  it('antes do nascimento ou depois dos 3 anos não há faixa', () => {
    expect(bandForMonths(-1)).toBeNull();
    expect(bandForMonths(36)).toBeNull();
    expect(bandForMonths(Number.NaN)).toBeNull();
    expect(bandFor('2026-12-10', '2026-12-04')!.id).toBe('m0'); // BabyAge.months devolve 0 antes de nascer
  });

  it('conta a idade pela data de nascimento', () => {
    expect(bandFor('2026-01-01', '2026-07-01')!.id).toBe('m6');
    expect(bandFor('2026-01-01', '2026-06-30')!.id).toBe('m4');
  });
});

describe('ideia do dia', () => {
  it('é a mesma durante o dia e muda no dia seguinte, dando a volta pelas brincadeiras da faixa', () => {
    const a = dailyIdea('2026-06-01', '2026-08-01')!; // 2 meses
    const b = dailyIdea('2026-06-01', '2026-08-01')!;
    expect(a.item.text).toBe(b.item.text);
    expect(a.band.id).toBe('m2');
    const plays = playItems(a.band);
    const seen = new Set<string>();
    for (let d = 0; d < plays.length; d++) {
      const day = `2026-08-${String(1 + d).padStart(2, '0')}`;
      seen.add(dailyIdea('2026-06-01', day)!.item.text);
    }
    expect(seen.size).toBe(plays.length);
  });

  it('só sugere brincadeira, não orientação de cuidado', () => {
    for (let d = 0; d < 400; d += 7) {
      const idea = dailyIdea('2026-01-01', new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10));
      if (idea) expect(idea.item.play).toBe(true);
    }
  });

  it('depois dos 3 anos não há ideia do dia', () => {
    expect(dailyIdea('2020-01-01', '2026-12-04')).toBeNull();
  });
});
