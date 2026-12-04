// Desenha a colagem (álbum da barriga e mesversário) num canvas, no aparelho. Nada sai do aparelho: a imagem só é gerada para a mãe
// baixar ou compartilhar. A imagem é redesenhada do zero, então os metadados das fotos (como a localização) não vão junto.

import { coverCrop, fitCell, gridLayout, type GridOptions } from '../domain/collage';

export interface CollageItem {
  blob: Blob;
  /** Legenda sob o quadro (por exemplo, "12ª semana"). */
  label: string;
}

export interface CollageOptions {
  title: string;
  subtitle?: string;
  columns: number;
  /** Lado do quadro antes de reduzir para caber no limite (padrão 480). */
  cell?: number;
}

const PAPER = '#faf8f4';
const INK = '#1b1c1a';
const MUTED = '#45474a';
const FRAME = '#cfede8';
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Quebra o texto em linhas que cabem em [maxWidth] (uma palavra maior que a linha fica sozinha). */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export async function drawCollage(items: CollageItem[], options: CollageOptions): Promise<Blob> {
  const grid: GridOptions = fitCell(items.length, { columns: options.columns, cell: options.cell ?? 480, gap: 24, padding: 48, header: options.subtitle ? 150 : 110, caption: 64 });
  const { width, height, cells } = gridLayout(items.length, grid);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível montar a imagem.');

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK;
  ctx.font = `600 52px ${FONT}`;
  ctx.fillText(options.title, grid.padding, grid.padding + 52, width - grid.padding * 2);
  if (options.subtitle) {
    ctx.fillStyle = MUTED;
    ctx.font = `32px ${FONT}`;
    ctx.fillText(options.subtitle, grid.padding, grid.padding + 100, width - grid.padding * 2);
  }

  for (let i = 0; i < items.length; i++) {
    const cell = cells[i];
    ctx.fillStyle = FRAME;
    ctx.fillRect(cell.x - 6, cell.y - 6, cell.w + 12, cell.h + 12);
    const bitmap = await createImageBitmap(items[i].blob);
    try {
      const crop = coverCrop(bitmap.width, bitmap.height, cell.w, cell.h);
      ctx.drawImage(bitmap, crop.sx, crop.sy, crop.sw, crop.sh, cell.x, cell.y, cell.w, cell.h);
    } finally {
      bitmap.close();
    }
    ctx.fillStyle = INK;
    ctx.font = `28px ${FONT}`;
    ctx.textAlign = 'center';
    const lines = wrap(ctx, items[i].label, cell.w);
    lines.slice(0, 2).forEach((line, n) => ctx.fillText(line, cell.x + cell.w / 2, cell.y + cell.h + 40 + n * 30, cell.w));
    ctx.textAlign = 'start';
  }

  const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  if (!out) throw new Error('Não foi possível montar a imagem.');
  return out;
}
