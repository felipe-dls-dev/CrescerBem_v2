import { describe, expect, it } from 'vitest';
import { buildReport, emptyReportData } from './report';
import { GROWTH_CHART_NOTE, NEEDS_SEX_TEXT, babyGrowthParts, pregnancyWeightParts, type ChartBlock, type ChartPart } from './reportCharts';
import type { Baby, GrowthMeasurement, MeasurementType } from './types';

const girl: Baby = { id: 1, name: 'Bebê Teste', birthDate: '2026-06-01', colorIndex: 0, sex: 'FEMALE' };
const m = (id: number, date: string, type: MeasurementType, value: number, babyId = 1): GrowthMeasurement => ({ id, babyId, date, type, value });

const charts = (parts: ChartPart[]) => parts.filter((p): p is ChartBlock => p.kind === 'chart');
const texts = (parts: ChartPart[]) => parts.flatMap((p) => (p.kind === 'paragraph' ? [p.text] : []));

describe('gráficos do relatório: bebê', () => {
  const history = [m(1, '2026-06-01', 'WEIGHT', 3.1), m(2, '2026-08-01', 'WEIGHT', 5.2), m(3, '2026-11-01', 'WEIGHT', 7.0), m(4, '2026-11-01', 'HEIGHT', 64)];

  it('faz um gráfico por tipo de medida registrada, com as faixas da OMS', () => {
    const parts = babyGrowthParts(girl, history);
    const [weight, height] = charts(parts);
    expect(charts(parts)).toHaveLength(2);
    expect(weight.title).toBe('Peso para a idade');
    expect(weight.points).toHaveLength(3);
    expect(weight.bands).toHaveLength(25);
    expect(weight.xDomain[0]).toBe(0);
    expect(weight.xTicks[0]).toBe(0);
    expect(weight.xTicks[weight.xTicks.length - 1]).toBe(weight.xDomain[1]);
    expect(weight.legend.join(' ')).toContain('percentis 3 a 97');
    expect(height.title).toBe('Altura para a idade');
    expect(height.yDecimals).toBe(0);
  });

  it('escreve a última medida em linguagem neutra e a variação de peso', () => {
    const t = texts(babyGrowthParts(girl, history)).join('\n');
    expect(t).toMatch(/Última medida \(01\/11\/2026\): 7,00 kg aos 5 meses/);
    expect(t).toMatch(/fica perto do percentil \d+/);
    expect(t).toMatch(/o peso variou \+\d+ g por semana/);
    expect(t).not.toMatch(/diagn|doen|problema/i);
    expect(t).toContain(GROWTH_CHART_NOTE);
  });

  it('usa a história inteira e pula tipos sem medidas', () => {
    const parts = babyGrowthParts(girl, [m(1, '2026-06-01', 'HEAD_CIRCUMFERENCE', 34)]);
    expect(charts(parts).map((c) => c.title)).toEqual(['Perímetro cefálico para a idade']);
  });

  it('sem o sexo do bebê pede a informação, em vez de usar a curva errada', () => {
    const parts = babyGrowthParts({ ...girl, sex: null }, history);
    expect(charts(parts)).toHaveLength(0);
    expect(texts(parts)).toEqual([NEEDS_SEX_TEXT]);
  });

  it('sem medidas, ou só depois dos 24 meses, não acrescenta nada', () => {
    expect(babyGrowthParts(girl, [])).toEqual([]);
    expect(babyGrowthParts({ ...girl, sex: null }, [])).toEqual([]);
    expect(babyGrowthParts(girl, [m(1, '2029-01-01', 'WEIGHT', 14)])).toEqual([]);
  });

  it('prematuro: avisa que a idade é corrigida', () => {
    const preterm = { ...girl, gestationalWeeksAtBirth: 32 };
    const parts = babyGrowthParts(preterm, history);
    expect(charts(parts)[0].xLabel).toContain('idade corrigida');
    expect(texts(parts).join('\n')).toContain('menos de 37 semanas (32)');
    expect(texts(babyGrowthParts(girl, history)).join('\n')).not.toContain('idade corrigida');
  });
});

describe('gráficos do relatório: peso da mãe na gestação', () => {
  const due = '2027-03-01';
  const weights = [m(1, '2026-09-01', 'WEIGHT', 62, -1), m(2, '2026-11-01', 'WEIGHT', 65.5, -1), m(3, '2026-12-01', 'WEIGHT', 67, -1)];

  it('desenha o peso por semana de gestação, com os trimestres', () => {
    const parts = pregnancyWeightParts(weights, due);
    const [chart] = charts(parts);
    expect(chart.title).toBe('Peso por semana de gestação');
    expect(chart.points).toHaveLength(3);
    expect(chart.points[0].x).toBeGreaterThan(13);
    expect(chart.points[0].x).toBeLessThan(15);
    expect(chart.marks?.map((x) => x.label)).toEqual(['1º tri', '2º tri', '3º tri']);
    expect(chart.bands).toBeUndefined();
    expect(texts(parts).join('\n')).toMatch(/\+5,0 kg em 13 semanas/);
  });

  it('só descreve: quanto ganhar é orientação da equipe de saúde', () => {
    expect(texts(pregnancyWeightParts(weights, due)).join('\n')).toContain('orientação da equipe de saúde');
  });

  it('precisa da data do parto e de pelo menos 2 medidas', () => {
    expect(pregnancyWeightParts(weights, null)).toEqual([]);
    expect(pregnancyWeightParts(weights, undefined)).toEqual([]);
    expect(pregnancyWeightParts(weights.slice(0, 1), due)).toEqual([]);
  });

  it('semana acima de 42 amplia o eixo para o ponto caber', () => {
    const late = [m(1, '2026-12-01', 'WEIGHT', 66, -1), m(2, '2027-03-12', 'WEIGHT', 70, -1)];
    const [chart] = charts(pregnancyWeightParts(late, due));
    expect(chart.points[1].x).toBeGreaterThan(41);
    expect(chart.xDomain[1]).toBeGreaterThanOrEqual(Math.ceil(chart.points[1].x));
  });
});

describe('gráficos dentro do relatório', () => {
  const request = { baby: girl, start: '2026-11-01', end: '2026-11-30', types: ['GROWTH' as const], includePhotos: false };
  const withHistory = () => ({ ...emptyReportData(), growthHistory: [m(1, '2026-06-01', 'WEIGHT', 3.1), m(2, '2026-08-01', 'WEIGHT', 5.2), m(3, '2026-11-10', 'WEIGHT', 7.0), m(9, '2026-11-10', 'WEIGHT', 99, 2)] });

  it('a seção de medidas leva os gráficos com a história toda, não só o período', () => {
    const data = withHistory();
    data.measurements = [data.growthHistory![2]];
    const section = buildReport(request, data, '2026-12-01T10:00').sections.find((s) => s.title === 'Crescimento')!;
    const chart = section.blocks.find((b) => b.kind === 'chart') as ChartBlock;
    expect(chart.points).toHaveLength(3);
    expect(section.blocks.some((b) => b.kind === 'table')).toBe(true);
  });

  it('não mistura medidas de outro bebê', () => {
    const data = withHistory();
    const doc = buildReport(request, data, '2026-12-01T10:00');
    const chart = doc.sections.flatMap((s) => s.blocks).find((b) => b.kind === 'chart') as ChartBlock;
    expect(Math.max(...chart.points.map((p) => p.y))).toBeLessThan(10);
  });

  it('período sem medidas mas com história: avisa o período vazio e ainda mostra a curva', () => {
    const doc = buildReport(request, withHistory(), '2026-12-01T10:00');
    const blocks = doc.sections.find((s) => s.title === 'Crescimento')!.blocks;
    expect(blocks[0]).toMatchObject({ kind: 'paragraph' });
    expect(blocks.some((b) => b.kind === 'chart')).toBe(true);
  });

  it('sem GROWTH escolhido não há gráfico; sem história a seção continua vazia', () => {
    const none = buildReport({ ...request, types: ['MOMENT'] }, withHistory(), '2026-12-01T10:00');
    expect(none.sections.flatMap((s) => s.blocks).some((b) => b.kind === 'chart')).toBe(false);
    const empty = buildReport(request, emptyReportData(), '2026-12-01T10:00').sections.find((s) => s.title === 'Crescimento')!;
    expect(empty.blocks).toHaveLength(1);
  });

  it('relatório da mãe usa o peso da gestação', () => {
    const mother: Baby = { id: -1, name: 'Ana', birthDate: '2000-01-01', colorIndex: 5, isMother: true };
    const data = { ...emptyReportData(), dueDate: '2027-03-01', growthHistory: [m(1, '2026-09-01', 'WEIGHT', 62, -1), m(2, '2026-12-01', 'WEIGHT', 67, -1)] };
    const doc = buildReport({ ...request, baby: mother }, data, '2026-12-01T10:00');
    const chart = doc.sections.flatMap((s) => s.blocks).find((b) => b.kind === 'chart') as ChartBlock;
    expect(chart.title).toBe('Peso por semana de gestação');
  });
});
