// Desenha o cartão do mesversário (foto do mês com moldura, nome e idade) num canvas, no aparelho. A imagem é redesenhada do zero:
// os metadados da foto (como a localização) não vão junto. Peso e altura só entram se a mãe pedir.

import { coverCrop } from '../domain/collage';
import { monthTitle } from '../domain/monthiversary';

export type FrameStyle = 'SOFT' | 'BOLD' | 'STARS';

export const FRAME_STYLES: { id: FrameStyle; label: string }[] = [
  { id: 'SOFT', label: 'Suave' },
  { id: 'BOLD', label: 'Colorido' },
  { id: 'STARS', label: 'Estrelas' },
];

export interface MonthCardOptions {
  name: string;
  months: number;
  style: FrameStyle;
  /** Texto já formatado, por exemplo "5,2 kg". Vazio ou ausente: não aparece. */
  weight?: string | null;
  height?: string | null;
}

const W = 1080;
const H = 1350;
const PHOTO = 936;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const THEME: Record<FrameStyle, { bg: string; frame: string; ink: string; accent: string }> = {
  SOFT: { bg: '#faf8f4', frame: '#cfede8', ink: '#1b1c1a', accent: '#2f6f6a' },
  BOLD: { bg: '#2f6f6a', frame: '#ffffff', ink: '#ffffff', accent: '#cfede8' },
  STARS: { bg: '#fff1d6', frame: '#ffffff', ink: '#4a3000', accent: '#9a5a00' },
};

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, outer: number) {
  const inner = outer * 0.45;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const x = cx + radius * Math.cos(angle);
    const y = cy + radius * Math.sin(angle);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

export async function drawMonthCard(photo: Blob, o: MonthCardOptions): Promise<Blob> {
  const theme = THEME[o.style];
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível montar a imagem.');

  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, W, H);

  if (o.style === 'STARS') {
    ctx.fillStyle = theme.accent;
    const spots = [[60, 70, 22], [1020, 60, 30], [540, 34, 16], [40, 560, 18], [1040, 620, 24], [1010, 1000, 20], [50, 1010, 26]] as const;
    for (const [x, y, r] of spots) star(ctx, x, y, r);
  }

  const x = (W - PHOTO) / 2;
  const y = 72;
  ctx.fillStyle = theme.frame;
  roundedRect(ctx, x - 16, y - 16, PHOTO + 32, PHOTO + 32, o.style === 'SOFT' ? 40 : 24);
  ctx.fill();

  const bitmap = await createImageBitmap(photo);
  try {
    const crop = coverCrop(bitmap.width, bitmap.height, PHOTO, PHOTO);
    ctx.save();
    roundedRect(ctx, x, y, PHOTO, PHOTO, o.style === 'SOFT' ? 28 : 12);
    ctx.clip();
    ctx.drawImage(bitmap, crop.sx, crop.sy, crop.sw, crop.sh, x, y, PHOTO, PHOTO);
    ctx.restore();
  } finally {
    bitmap.close();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = theme.ink;
  ctx.font = `700 72px ${FONT}`;
  ctx.fillText(monthTitle(o.months), W / 2, y + PHOTO + 118, W - 120);
  ctx.font = `600 44px ${FONT}`;
  ctx.fillText(o.name, W / 2, y + PHOTO + 178, W - 120);
  const measures = [o.weight, o.height].filter((v): v is string => !!v && v.trim() !== '').join('  ·  ');
  if (measures) {
    ctx.font = `36px ${FONT}`;
    ctx.fillText(measures, W / 2, y + PHOTO + 232, W - 120);
  }

  const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  if (!out) throw new Error('Não foi possível montar a imagem.');
  return out;
}
