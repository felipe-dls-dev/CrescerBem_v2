// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildReport, emptyReportData, type ReportData } from '../domain/report';
import { renderReportPdf, toPdfText } from './pdfReport';
import { reportFileName } from './reportName';
import { scaleFactor } from './photoLoader';

const baby = { id: 1, name: 'Bebê Teste', birthDate: '2026-09-01', colorIndex: 0 };

function bigData(): ReportData {
  const data = emptyReportData();
  for (let i = 0; i < 120; i++) {
    const day = String((i % 28) + 1).padStart(2, '0');
    data.measurements.push({ id: i + 1, babyId: 1, date: `2026-11-${day}`, type: 'WEIGHT', value: 4 + i / 100, notes: 'Pesagem na consulta de rotina com observações longas para quebrar a linha da tabela' });
    data.moments.push({ id: i + 1, babyId: 1, dateTime: `2026-11-${day}T10:00`, title: `Momento ${i}`, description: 'Descrição '.repeat(30) });
  }
  return data;
}

const request = {
  baby,
  start: '2026-11-01',
  end: '2026-11-30',
  types: ['GROWTH', 'MOMENT', 'VACCINE'] as ('GROWTH' | 'MOMENT' | 'VACCINE')[],
  includePhotos: false,
};

describe('PDF do relatório', () => {
  it('gera um PDF válido com várias páginas, sem rede', async () => {
    const doc = buildReport(request, bigData(), '2026-12-01T10:00');
    const { pdf, pageCount } = await renderReportPdf(doc);
    const bytes = new Uint8Array(pdf.output('arraybuffer'));
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
    expect(pageCount).toBeGreaterThan(3);
    expect(pdf.getNumberOfPages()).toBe(pageCount);
  });

  it('relatório vazio cabe em uma página', async () => {
    const doc = buildReport(request, emptyReportData(), '2026-12-01T10:00');
    const { pageCount } = await renderReportPdf(doc);
    expect(pageCount).toBe(1);
  });

  it('só chama o carregador de fotos para as fotos do relatório', async () => {
    const data = emptyReportData();
    data.moments.push({ id: 7, babyId: 1, dateTime: '2026-11-02T10:00', title: 'Com foto' });
    data.photos['MOMENT:7'] = [11, 12];
    const asked: number[] = [];
    const doc = buildReport({ ...request, includePhotos: true }, data, '2026-12-01T10:00');
    await renderReportPdf(doc, async (id) => {
      asked.push(id);
      return null;
    });
    expect(asked).toEqual([11, 12]);
    const none: number[] = [];
    await renderReportPdf(buildReport({ ...request, includePhotos: false }, data, '2026-12-01T10:00'), async (id) => {
      none.push(id);
      return null;
    });
    expect(none).toEqual([]);
  });

  it('caracteres fora do alfabeto latino viram texto seguro', () => {
    expect(toPdfText('Olá, açaí ª º ° · ok')).toBe('Olá, açaí ª º ° · ok');
    expect(toPdfText('Bebê 😀 “aspas” – traço…')).toBe('Bebê ? "aspas" - traço...');
    expect(toPdfText('variou −120 g')).toBe('variou -120 g');
  });

  it('desenha os gráficos de crescimento (bebê) e o peso da gestação (mãe)', async () => {
    const girl = { ...baby, sex: 'FEMALE' as const };
    const history = [
      { id: 1, babyId: 1, date: '2026-09-01', type: 'WEIGHT' as const, value: 3.2 },
      { id: 2, babyId: 1, date: '2026-10-15', type: 'WEIGHT' as const, value: 4.9 },
      { id: 3, babyId: 1, date: '2026-11-20', type: 'WEIGHT' as const, value: 5.8 },
      { id: 4, babyId: 1, date: '2026-11-20', type: 'HEIGHT' as const, value: 58 },
    ];
    const plain = emptyReportData();
    const withCharts = { ...emptyReportData(), growthHistory: history };
    const only = { ...request, baby: girl, types: ['GROWTH' as const] };
    const a = await renderReportPdf(buildReport(only, plain, '2026-12-01T10:00'));
    const b = await renderReportPdf(buildReport(only, withCharts, '2026-12-01T10:00'));
    expect(b.pdf.output('arraybuffer').byteLength).toBeGreaterThan(a.pdf.output('arraybuffer').byteLength + 1500);
    expect(b.pageCount).toBeLessThanOrEqual(2);

    const mother = { id: -1, name: 'Ana', birthDate: '2000-01-01', colorIndex: 5, isMother: true };
    const weights = [62, 64, 66.5].map((value, i) => ({ id: i + 1, babyId: -1, date: ['2026-09-01', '2026-10-15', '2026-11-20'][i], type: 'WEIGHT' as const, value }));
    const m = await renderReportPdf(buildReport({ ...only, baby: mother }, { ...emptyReportData(), growthHistory: weights, dueDate: '2027-03-01' }, '2026-12-01T10:00'));
    expect(new TextDecoder().decode(new Uint8Array(m.pdf.output('arraybuffer')).slice(0, 5))).toBe('%PDF-');
  });

  it('desenha as medidas do pré-natal da mãe: pressão com duas séries e a faixa dos batimentos', async () => {
    const mother = { id: -1, name: 'Ana', birthDate: '2000-01-01', colorIndex: 5, isMother: true };
    const row = (id: number, date: string, type: 'BLOOD_PRESSURE' | 'FETAL_HEART_RATE' | 'UTERINE_HEIGHT', value: number, value2?: number) => ({ id, babyId: -1, date, type, value, ...(value2 ? { value2 } : {}) });
    const history = [
      row(1, '2026-09-01', 'BLOOD_PRESSURE', 112, 72),
      row(2, '2026-10-15', 'BLOOD_PRESSURE', 118, 76),
      row(3, '2026-11-20', 'BLOOD_PRESSURE', 146, 94),
      row(4, '2026-10-15', 'FETAL_HEART_RATE', 150),
      row(5, '2026-11-20', 'FETAL_HEART_RATE', 138),
      row(6, '2026-11-20', 'UTERINE_HEIGHT', 27),
    ];
    const only = { ...request, baby: mother, types: ['GROWTH' as const] };
    const without = await renderReportPdf(buildReport(only, { ...emptyReportData(), dueDate: '2027-03-01' }, '2026-12-01T10:00'));
    const withCharts = await renderReportPdf(buildReport(only, { ...emptyReportData(), measurements: history, growthHistory: history, dueDate: '2027-03-01' }, '2026-12-01T10:00'));
    expect(withCharts.pdf.output('arraybuffer').byteLength).toBeGreaterThan(without.pdf.output('arraybuffer').byteLength + 2500);
    expect(new TextDecoder().decode(new Uint8Array(withCharts.pdf.output('arraybuffer')).slice(0, 5))).toBe('%PDF-');
  });

  it('gráfico não fica cortado entre páginas', async () => {
    const history = Array.from({ length: 40 }, (_, i) => ({ id: i + 1, babyId: 1, date: '2026-09-01', type: 'WEIGHT' as const, value: 3 + i / 20 }));
    const data = { ...bigData(), growthHistory: history };
    const doc = buildReport({ ...request, baby: { ...baby, sex: 'MALE' as const }, types: ['GROWTH' as const] }, data, '2026-12-01T10:00');
    const { pageCount, pdf } = await renderReportPdf(doc);
    expect(pageCount).toBeGreaterThan(2);
    expect(pdf.getNumberOfPages()).toBe(pageCount);
  });

  it('nome do arquivo sem acentos nem espaços', () => {
    expect(reportFileName('Maria José D’Ávila', '2026-11-01', '2026-11-30')).toBe(
      'crescer-bem-maria-jose-d-avila-2026-11-01-a-2026-11-30.pdf',
    );
    expect(reportFileName('???', '2026-11-01', '2026-11-30')).toBe('crescer-bem-bebe-2026-11-01-a-2026-11-30.pdf');
  });

  it('fator de escala das fotos', () => {
    expect(scaleFactor(800, 600, 1600)).toBe(1);
    expect(scaleFactor(2000, 1500, 1600)).toBeCloseTo(0.8, 4);
    expect(scaleFactor(0, 0, 1600)).toBe(1);
  });
});
