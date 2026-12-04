// Desenha um ReportDocument em PDF (A4) com jsPDF, no próprio navegador.
// A biblioteca vai empacotada no app (sem CDN) e nada é enviado para fora: o arquivo é gerado
// e baixado direto no aparelho. Mesmo layout do PdfReportWriter do app Android.

import { jsPDF } from 'jspdf';
import { niceTicks } from '../domain/axis';
import { Formats } from '../domain/formats';
import type { ReportBlock, ReportDocument, ReportSection } from '../domain/report';
import type { ChartBlock } from '../domain/reportCharts';

/** Foto já pronta para o PDF (miniatura em JPEG). */
export interface PdfPhoto {
  dataUrl: string;
  width: number;
  height: number;
}

export type PhotoLoader = (photoId: number) => Promise<PdfPhoto | null>;

export const PAGE_WIDTH = 595.28;
export const PAGE_HEIGHT = 841.89;
export const MARGIN = 40;
const FOOTER_HEIGHT = 34;
const SECTION_BAND = 24;
const CELL_PAD = 4;
const THUMB_SIZE = 110;
const PHOTOS_PER_ROW = 4;
const LINE_FACTOR = 1.25;

export type Rgb = [number, number, number];
export const INK: Rgb = [27, 28, 26];
export const MUTED: Rgb = [100, 104, 102];
export const BRAND: Rgb = [47, 111, 106];
export const BRAND_DARK: Rgb = [30, 80, 76];
export const BAND: Rgb = [219, 238, 234];
const HEADER_FILL: Rgb = [234, 240, 238];
const ZEBRA: Rgb = [248, 248, 246];
const RULE: Rgb = [205, 208, 205];
const CURVE_OUTER: Rgb = [226, 238, 235];
const CURVE_INNER: Rgb = [186, 218, 212];
const CHART_HEIGHT = 190;
const CHART_PAD = { left: 38, right: 10, top: 16, bottom: 32 };

/**
 * As fontes padrão do PDF só têm caracteres do alfabeto latino (cobre todo o português).
 * Qualquer outro símbolo (emoji, aspas curvas...) vira um equivalente simples ou "?".
 */
export function toPdfText(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—−]/g, '-')
    .replace(/…/g, '...')
    .replace(/•/g, '-')
    .replace(/[\r\t]/g, ' ')
    .replace(/[^\n -~ -ÿ]/gu, '?');
}

export interface TextStyle {
  size: number;
  bold?: boolean;
  color?: Rgb;
}

/** O desenhista de PDF do relatório; o livro do primeiro ano (bookPdf.ts) o reaproveita (texto, gráficos, rodapé). */
export class Renderer {
  readonly pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  protected y = MARGIN;
  protected pages = 1;
  protected readonly contentWidth = PAGE_WIDTH - 2 * MARGIN;
  protected readonly contentBottom = PAGE_HEIGHT - MARGIN - FOOTER_HEIGHT;

  constructor(
    protected readonly footer: string,
    protected readonly loadPhoto: PhotoLoader | null,
  ) {
    this.pdf.setProperties({ title: 'Relatório de acompanhamento - Crescer Bem', creator: 'Crescer Bem' });
  }

  get pageCount(): number {
    return this.pages;
  }

  protected applyStyle({ size, bold = false, color = INK }: TextStyle) {
    this.pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    this.pdf.setFontSize(size);
    this.pdf.setTextColor(...color);
  }

  protected wrap(text: string, style: TextStyle, width: number): string[] {
    this.applyStyle(style);
    return this.pdf.splitTextToSize(toPdfText(text), width) as string[];
  }

  protected lineHeight(style: TextStyle): number {
    return style.size * LINE_FACTOR;
  }

  protected drawLines(lines: string[], style: TextStyle, x: number, y: number) {
    this.applyStyle(style);
    lines.forEach((line, i) => this.pdf.text(line, x, y + i * this.lineHeight(style), { baseline: 'top' }));
  }

  /** Desenha um parágrafo, quebrando de página linha a linha se for preciso. */
  protected textBlock(text: string, style: TextStyle, x: number, width: number, after: number) {
    const lines = this.wrap(text, style, width);
    const lh = this.lineHeight(style);
    let index = 0;
    while (index < lines.length) {
      this.ensureSpace(lh);
      const fit = Math.max(1, Math.floor((this.contentBottom - this.y) / lh));
      const chunk = lines.slice(index, index + fit);
      this.drawLines(chunk, style, x, this.y);
      this.y += chunk.length * lh;
      index += chunk.length;
    }
    this.y += after;
  }

  protected hr(y = this.y) {
    this.pdf.setDrawColor(...RULE);
    this.pdf.setLineWidth(0.6);
    this.pdf.line(MARGIN, y, PAGE_WIDTH - MARGIN, y);
  }

  protected ensureSpace(height: number) {
    if (this.y + height > this.contentBottom) this.newPage();
  }

  protected newPage() {
    this.pdf.addPage();
    this.pages += 1;
    this.y = MARGIN;
    this.textBlock('Crescer Bem · Relatório de acompanhamento', { size: 8, color: MUTED }, MARGIN, this.contentWidth, 8);
  }

  header(document: ReportDocument) {
    this.textBlock('Crescer Bem', { size: 11, bold: true, color: BRAND }, MARGIN, this.contentWidth, 2);
    this.textBlock(document.title, { size: 20, bold: true }, MARGIN, this.contentWidth, 8);
    document.headerLines.forEach((line) => this.textBlock(line, { size: 10 }, MARGIN, this.contentWidth, 1));
    this.y += 6;
    this.hr();
    this.y += 12;
  }

  async section(section: ReportSection) {
    // Evita título de seção sozinho no pé da página.
    this.ensureSpace(SECTION_BAND + 40);
    this.pdf.setFillColor(...BAND);
    this.pdf.roundedRect(MARGIN, this.y, this.contentWidth, SECTION_BAND, 4, 4, 'F');
    const style: TextStyle = { size: 13, bold: true, color: BRAND_DARK };
    const lines = this.wrap(section.title, style, this.contentWidth - 16);
    this.drawLines(lines, style, MARGIN + 8, this.y + (SECTION_BAND - this.lineHeight(style)) / 2);
    this.y += SECTION_BAND + 8;
    for (const block of section.blocks) {
      if (block.kind === 'paragraph') this.textBlock(block.text, { size: 10 }, MARGIN, this.contentWidth, 6);
      else if (block.kind === 'table') this.table(block);
      else if (block.kind === 'chart') this.chart(block);
      else await this.entry(block);
    }
    this.y += 10;
  }

  private async entry(entry: Extract<ReportBlock, { kind: 'entry' }>) {
    this.ensureSpace(30);
    this.textBlock(entry.heading, { size: 10.5, bold: true }, MARGIN, this.contentWidth, 2);
    entry.lines.forEach((l) => this.textBlock(l, { size: 10 }, MARGIN + 10, this.contentWidth - 10, 1));
    if (entry.photos.length > 0) await this.photos(entry.photos);
    this.y += 4;
    this.hr();
    this.y += 8;
  }

  private async photos(ids: number[]) {
    if (!this.loadPhoto) return;
    this.y += 4;
    for (let i = 0; i < ids.length; i += PHOTOS_PER_ROW) {
      this.ensureSpace(THUMB_SIZE + 6);
      let x = MARGIN + 10;
      for (const id of ids.slice(i, i + PHOTOS_PER_ROW)) {
        const photo = await this.loadPhoto(id);
        if (photo) {
          const scale = Math.min(THUMB_SIZE / photo.width, THUMB_SIZE / photo.height);
          this.pdf.addImage(photo.dataUrl, 'JPEG', x, this.y, photo.width * scale, photo.height * scale);
        }
        x += THUMB_SIZE + 8;
      }
      this.y += THUMB_SIZE + 6;
    }
  }

  private polygon(points: [number, number][], fill: Rgb) {
    if (points.length < 3) return;
    this.pdf.setFillColor(...fill);
    this.pdf.lines(this.steps(points), points[0][0], points[0][1], [1, 1], 'F', true);
  }

  private polyline(points: [number, number][]) {
    if (points.length < 2) return;
    this.pdf.lines(this.steps(points), points[0][0], points[0][1], [1, 1], 'S', false);
  }

  /** jsPDF desenha segmentos relativos ao ponto anterior. */
  private steps(points: [number, number][]): [number, number][] {
    return points.slice(1).map((p, i) => [p[0] - points[i][0], p[1] - points[i][1]]);
  }

  /**
   * Gráfico de linhas em vetor (nítido e leve), com as faixas de referência da OMS quando houver.
   * Tudo o que o gráfico mostra também está escrito: tabela de medidas, legenda e texto da última medida.
   */
  protected chart(block: ChartBlock) {
    this.ensureSpace(CHART_HEIGHT + 34);
    this.textBlock(`${block.title} (${block.yLabel})`, { size: 10.5, bold: true }, MARGIN, this.contentWidth, 2);
    const top = this.y;
    const left = MARGIN + CHART_PAD.left;
    const right = MARGIN + this.contentWidth - CHART_PAD.right;
    const plotTop = top + CHART_PAD.top;
    const plotBottom = top + CHART_HEIGHT - CHART_PAD.bottom;
    const [x0, x1] = block.xDomain;
    const inView = (block.bands ?? []).filter((b) => b.x >= x0 && b.x <= x1);
    const ys = [
      ...block.points.map((p) => p.y),
      ...(block.secondary ?? []).map((p) => p.y),
      ...inView.flatMap((b) => [b.p3, b.p97]),
      ...(block.yMarks ?? []).map((m) => m.y),
      ...(block.reference ? [block.reference.min, block.reference.max] : []),
    ];
    const ticks = niceTicks(Math.min(...ys), Math.max(...ys), 4, block.yDecimals === 0);
    const y0 = ticks[0];
    const y1 = ticks[ticks.length - 1];
    const sx = (x: number) => left + ((x - x0) / (x1 - x0)) * (right - left);
    const sy = (y: number) => plotTop + (1 - (y - y0) / (y1 - y0)) * (plotBottom - plotTop);
    const along = (pick: (b: (typeof inView)[number]) => number): [number, number][] => inView.map((b) => [sx(b.x), sy(pick(b))]);

    // Faixa de referência única (batimentos do bebê).
    if (block.reference) {
      this.pdf.setFillColor(...CURVE_OUTER);
      this.pdf.rect(left, sy(block.reference.max), right - left, sy(block.reference.min) - sy(block.reference.max), 'F');
    }
    // Faixas de referência: clara (P3 a P97), escura (P15 a P85) e a mediana tracejada.
    if (inView.length > 1) {
      this.polygon([...along((b) => b.p97), ...along((b) => b.p3).reverse()], CURVE_OUTER);
      this.polygon([...along((b) => b.p85), ...along((b) => b.p15).reverse()], CURVE_INNER);
    }

    // Grade e números do eixo vertical.
    const axis: TextStyle = { size: 8, color: MUTED };
    this.applyStyle(axis);
    this.pdf.setDrawColor(...RULE);
    this.pdf.setLineWidth(0.4);
    for (const v of ticks) {
      this.pdf.line(left, sy(v), right, sy(v));
      this.pdf.text(toPdfText(Formats.decimal(v, block.yDecimals)), left - 4, sy(v), { align: 'right', baseline: 'middle' });
    }
    this.pdf.setDrawColor(...MUTED);
    this.pdf.setLineWidth(0.8);
    this.pdf.line(left, plotTop, left, plotBottom);
    this.pdf.line(left, plotBottom, right, plotBottom);

    // Eixo horizontal e começo de cada trimestre.
    for (const x of block.xTicks) {
      this.pdf.line(sx(x), plotBottom, sx(x), plotBottom + 3);
      this.pdf.text(String(x), sx(x), plotBottom + 5, { align: 'center', baseline: 'top' });
    }
    this.pdf.text(toPdfText(block.xLabel), (left + right) / 2, plotBottom + 17, { align: 'center', baseline: 'top' });
    this.pdf.setLineWidth(0.5);
    this.pdf.setLineDashPattern([2, 2], 0);
    for (const m of block.marks ?? []) {
      this.pdf.line(sx(m.x), plotTop, sx(m.x), plotBottom);
      this.pdf.text(toPdfText(m.label), sx(m.x) + 3, plotTop + 2, { baseline: 'top' });
    }
    for (const m of block.yMarks ?? []) {
      this.pdf.line(left, sy(m.y), right, sy(m.y));
      this.pdf.text(toPdfText(m.label), right - 2, sy(m.y) - 2, { align: 'right', baseline: 'bottom' });
    }
    this.pdf.setLineDashPattern([], 0);

    if (inView.length > 1) {
      this.pdf.setDrawColor(...BRAND_DARK);
      this.pdf.setLineWidth(0.9);
      this.pdf.setLineDashPattern([4, 3], 0);
      this.polyline(along((b) => b.p50));
      this.pdf.setLineDashPattern([], 0);
    }

    // Segunda série (pressão mínima): tracejada, com quadrados.
    const squares = (block.secondary ?? []).map((p): [number, number] => [sx(p.x), sy(p.y)]);
    if (squares.length > 0) {
      this.pdf.setDrawColor(...BRAND);
      this.pdf.setLineWidth(1.2);
      this.pdf.setLineDashPattern([4, 3], 0);
      this.polyline(squares);
      this.pdf.setLineDashPattern([], 0);
      for (const [x, y] of squares) {
        this.pdf.setFillColor(255, 255, 255);
        this.pdf.rect(x - 3.3, y - 3.3, 6.6, 6.6, 'F');
        this.pdf.setDrawColor(...BRAND_DARK);
        this.pdf.setLineWidth(1.2);
        this.pdf.rect(x - 2.6, y - 2.6, 5.2, 5.2, 'S');
      }
    }

    // Medidas registradas.
    const dots = block.points.map((p): [number, number] => [sx(p.x), sy(p.y)]);
    this.pdf.setDrawColor(...BRAND);
    this.pdf.setLineWidth(1.6);
    this.polyline(dots);
    for (const [x, y] of dots) {
      this.pdf.setFillColor(255, 255, 255);
      this.pdf.circle(x, y, 3.6, 'F');
      this.pdf.setFillColor(...BRAND_DARK);
      this.pdf.circle(x, y, 2.6, 'F');
    }

    this.y = top + CHART_HEIGHT;
    if (block.legend.length > 0) this.textBlock(block.legend.join('  ·  '), axis, MARGIN, this.contentWidth, 4);
    this.y += 6;
  }

  private table(block: Extract<ReportBlock, { kind: 'table' }>) {
    const totalWeight = block.weights.reduce((a, b) => a + b, 0);
    const widths = block.weights.map((w) => (w / totalWeight) * this.contentWidth);
    const cellStyle: TextStyle = { size: 9 };
    const headStyle: TextStyle = { size: 9, bold: true };
    const lh = this.lineHeight(cellStyle);

    const drawRow = (cells: string[], style: TextStyle, fill: Rgb | null) => {
      const wrapped = cells.map((c, i) => this.wrap(c, style, widths[i] - 2 * CELL_PAD));
      const height = Math.max(...wrapped.map((l) => l.length)) * lh + 2 * CELL_PAD;
      return { wrapped, height, style, fill };
    };
    const paint = (row: ReturnType<typeof drawRow>) => {
      if (row.fill) {
        this.pdf.setFillColor(...row.fill);
        this.pdf.rect(MARGIN, this.y, this.contentWidth, row.height, 'F');
      }
      let x = MARGIN;
      row.wrapped.forEach((lines, i) => {
        this.drawLines(lines, row.style, x + CELL_PAD, this.y + CELL_PAD);
        x += widths[i];
      });
      this.y += row.height;
      this.hr();
    };

    const header = drawRow(block.headers, headStyle, HEADER_FILL);
    this.ensureSpace(header.height + 30);
    paint(header);
    block.rows.forEach((cells, index) => {
      const row = drawRow(cells, cellStyle, index % 2 === 1 ? ZEBRA : null);
      if (this.y + row.height > this.contentBottom) {
        this.newPage();
        paint(drawRow(block.headers, headStyle, HEADER_FILL));
      }
      paint(row);
    });
    this.y += 8;
  }

  /** Rodapé com o aviso e o número da página, em todas as páginas. */
  finish() {
    const total = this.pages;
    const style: TextStyle = { size: 8, color: MUTED };
    for (let page = 1; page <= total; page++) {
      this.pdf.setPage(page);
      const footerTop = PAGE_HEIGHT - MARGIN - FOOTER_HEIGHT + 10;
      this.hr(footerTop);
      const label = `Página ${page} de ${total}`;
      this.applyStyle(style);
      const labelWidth = this.pdf.getTextWidth(label);
      const lines = this.wrap(this.footer, style, this.contentWidth - labelWidth - 16);
      this.drawLines(lines, style, MARGIN, footerTop + 6);
      this.pdf.text(label, PAGE_WIDTH - MARGIN - labelWidth, footerTop + 6, { baseline: 'top' });
    }
  }
}

export interface RenderedPdf {
  pdf: jsPDF;
  pageCount: number;
}

/** Desenha o documento. [loadPhoto] só é chamado para as fotos presentes no relatório. */
export async function renderReportPdf(document: ReportDocument, loadPhoto: PhotoLoader | null = null): Promise<RenderedPdf> {
  const renderer = new Renderer(document.footer, loadPhoto);
  renderer.header(document);
  for (const section of document.sections) await renderer.section(section);
  renderer.finish();
  return { pdf: renderer.pdf, pageCount: renderer.pageCount };
}
