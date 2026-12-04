// Desenha o livro do primeiro ano em PDF (A4, para imprimir), no próprio aparelho. Reaproveita o desenhista do relatório (texto,
// gráficos de crescimento, rodapé com a página) e acrescenta capa, capítulos e fotos grandes. As fotos são carregadas uma a uma, com
// um respiro entre elas para a barra de progresso andar e o celular não travar.

import { bookPhotoIds, type BookBlock, type BookChapter, type BookDocument, type BookPhoto } from '../domain/book';
import { Formats } from '../domain/formats';
import { BAND, BRAND, BRAND_DARK, MARGIN, MUTED, Renderer, type PdfPhoto, type PhotoLoader, type RenderedPdf, type TextStyle } from './pdfReport';

/** Chamado a cada foto pronta: quantas já foram e quantas são ao todo. */
export type BookProgress = (done: number, total: number) => void;

const GAP = 10;
const CAPTION = 14;
const COVER_MAX_HEIGHT = 380;
const SINGLE_MAX = { width: 380, height: 300 };
const CELL_HEIGHT = 150;

const breathe = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

class BookRenderer extends Renderer {
  private done = 0;
  private coverCache: PdfPhoto | null = null;

  constructor(
    private readonly book: BookDocument,
    loader: PhotoLoader,
    private readonly total: number,
    private readonly progress: BookProgress | undefined,
  ) {
    super(book.footer, loader);
    this.pdf.setProperties({ title: book.title, creator: 'Crescer Bem' });
  }

  protected override newPage() {
    this.pdf.addPage();
    this.pages += 1;
    this.y = MARGIN;
    this.textBlock(`${this.book.title} · Crescer Bem`, { size: 8, color: MUTED }, MARGIN, this.contentWidth, 8);
  }

  /** Carrega a foto (a da capa só uma vez, mesmo que apareça também no mês dela) e avisa o progresso. */
  private async load(id: number): Promise<PdfPhoto | null> {
    let photo: PdfPhoto | null;
    if (id === this.book.coverPhotoId && this.coverCache) photo = this.coverCache;
    else {
      photo = await this.loadPhoto!(id);
      if (id === this.book.coverPhotoId) this.coverCache = photo;
      this.done += 1;
      this.progress?.(Math.min(this.done, this.total), this.total);
      await breathe();
    }
    return photo;
  }

  /** Desenha a foto dentro da caixa, sem esticar, centrada na horizontal. Devolve a altura usada. */
  private draw(photo: PdfPhoto, id: number, x: number, y: number, boxW: number, boxH: number): number {
    const scale = Math.min(boxW / photo.width, boxH / photo.height);
    const w = photo.width * scale;
    const h = photo.height * scale;
    this.pdf.addImage(photo.dataUrl, 'JPEG', x + (boxW - w) / 2, y, w, h, `photo-${id}`);
    return h;
  }

  async cover() {
    this.y = 110;
    this.textBlock('Crescer Bem', { size: 12, bold: true, color: BRAND }, MARGIN, this.contentWidth, 6);
    this.textBlock(this.book.title, { size: 30, bold: true, color: BRAND_DARK }, MARGIN, this.contentWidth, 6);
    this.textBlock(this.book.subtitle, { size: 14, color: MUTED }, MARGIN, this.contentWidth, 28);
    const id = this.book.coverPhotoId;
    if (id === null || !this.loadPhoto) return;
    const photo = await this.load(id);
    if (photo) this.y += this.draw(photo, id, MARGIN, this.y, this.contentWidth, COVER_MAX_HEIGHT) + 10;
  }

  async chapter(chapter: BookChapter) {
    this.newPage();
    this.pdf.setFillColor(...BAND);
    this.pdf.roundedRect(MARGIN, this.y, this.contentWidth, 28, 4, 4, 'F');
    const style: TextStyle = { size: 16, bold: true, color: BRAND_DARK };
    this.drawLines(this.wrap(chapter.title, style, this.contentWidth - 16), style, MARGIN + 8, this.y + (28 - this.lineHeight(style)) / 2);
    this.y += 36;
    if (chapter.subtitle) this.textBlock(chapter.subtitle, { size: 10, color: MUTED }, MARGIN, this.contentWidth, 8);
    for (const block of chapter.blocks) await this.block(block);
  }

  private async block(block: BookBlock) {
    if (block.kind === 'paragraph') this.textBlock(block.text, { size: 11 }, MARGIN, this.contentWidth, 8);
    else if (block.kind === 'item') {
      this.ensureSpace(34);
      this.textBlock(`${block.date ? `${Formats.date(block.date)} · ` : ''}${block.title}`, { size: 11, bold: true }, MARGIN, this.contentWidth, 1);
      if (block.detail) this.textBlock(block.detail, { size: 10 }, MARGIN + 10, this.contentWidth - 10, 1);
      this.y += 4;
    } else if (block.kind === 'chart') this.chart(block.chart);
    else await this.photoGrid(block.photos);
  }

  private async photoGrid(list: BookPhoto[]) {
    if (!this.loadPhoto) return;
    const columns = list.length === 1 ? 1 : list.length === 2 ? 2 : 3;
    const cellW = columns === 1 ? SINGLE_MAX.width : (this.contentWidth - GAP * (columns - 1)) / columns;
    const cellH = columns === 1 ? SINGLE_MAX.height : CELL_HEIGHT;
    this.y += 4;
    for (let i = 0; i < list.length; i += columns) {
      this.ensureSpace(cellH + CAPTION + GAP);
      const rowTop = this.y;
      let x = columns === 1 ? MARGIN + (this.contentWidth - cellW) / 2 : MARGIN;
      let used = 0;
      for (const p of list.slice(i, i + columns)) {
        const photo = await this.load(p.id);
        if (photo) {
          const h = this.draw(photo, p.id, x, rowTop, cellW, cellH);
          used = Math.max(used, h);
          if (p.caption) {
            this.applyStyle({ size: 9, color: MUTED });
            this.pdf.text(p.caption, x + cellW / 2, rowTop + h + 3, { align: 'center', baseline: 'top' });
          }
        }
        x += cellW + GAP;
      }
      this.y = rowTop + used + CAPTION + GAP;
    }
  }

  closing() {
    this.ensureSpace(60);
    this.y += 16;
    this.textBlock('Este livro foi montado neste aparelho, com o Crescer Bem. Nenhuma foto foi enviada para a internet.', { size: 9, color: MUTED }, MARGIN, this.contentWidth, 0);
  }
}

/**
 * Desenha o livro. [loadPhoto] só é chamado para as fotos do livro, uma por vez; [onProgress] avisa a cada foto pronta.
 * Sem capítulos, o livro sai só com a capa.
 */
export async function renderBookPdf(book: BookDocument, loadPhoto: PhotoLoader, onProgress?: BookProgress): Promise<RenderedPdf> {
  const total = new Set(bookPhotoIds(book)).size;
  const renderer = new BookRenderer(book, loadPhoto, total, onProgress);
  await renderer.cover();
  for (const chapter of book.chapters) await renderer.chapter(chapter);
  renderer.closing();
  renderer.finish();
  return { pdf: renderer.pdf, pageCount: renderer.pageCount };
}
