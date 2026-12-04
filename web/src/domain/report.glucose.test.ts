import { describe, expect, it } from 'vitest';
import { buildReport, emptyReportData } from './report';
import type { Baby, GlucoseReading } from './types';

const mother: Baby = { id: -1, name: 'Mãe Teste', birthDate: '2000-01-01', colorIndex: 5, isMother: true };
const baby: Baby = { id: 1, name: 'Bebê Teste', birthDate: '2026-08-19', colorIndex: 0 };
const reading = (id: number, dateTime: string, mgdl: number, moment: GlucoseReading['moment'], babyId = -1): GlucoseReading => ({ id, babyId, dateTime, mgdl, moment });
const request = (b: Baby) => ({ baby: b, start: '2026-11-01', end: '2026-11-30', types: [], includePhotos: false });

describe('glicemia no relatório', () => {
  const data = {
    ...emptyReportData(),
    glucose: [reading(2, '2026-11-12T10:00', 150, 'AFTER_1H'), reading(1, '2026-11-12T07:00', 100, 'FASTING'), reading(3, '2026-10-01T07:00', 80, 'FASTING'), reading(4, '2026-11-13T07:00', 90, 'FASTING', 1)],
    glucoseTargets: [{ moment: 'FASTING' as const, maxMgdl: 95 }],
  };

  it('a mãe leva as medidas do período, em ordem, com a meta que ela anotou e "(acima)" quando passou', () => {
    const doc = buildReport(request(mother), data, '2026-12-01T10:00');
    const section = doc.sections.find((s) => s.title === 'Glicemia em casa')!;
    const table = section.blocks[0];
    if (table.kind !== 'table') throw new Error('esperava tabela');
    expect(table.rows).toEqual([
      ['12/11/2026 07:00', '100', 'Em jejum', '95 (acima)', ''],
      ['12/11/2026 10:00', '150', '1 hora depois da refeição', '-', ''], // sem meta para esse momento: não se compara
    ]);
    expect(JSON.stringify(section.blocks)).toContain('não traz metas padrão');
  });

  it('o bebê nunca leva glicemia, e sem medidas no período a seção não aparece', () => {
    expect(buildReport(request(baby), data, '2026-12-01T10:00').sections.map((s) => s.title)).not.toContain('Glicemia em casa');
    expect(buildReport(request(mother), emptyReportData(), '2026-12-01T10:00').sections.map((s) => s.title)).not.toContain('Glicemia em casa');
  });
});
