// Montagem de imagens (álbum da barriga e mesversário): só a conta de onde cada foto vai e de que parte dela aparece. O desenho em
// si (canvas) fica em ui/collageCanvas.ts, porque o canvas só existe no navegador.

export interface Cell {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GridOptions {
  /** Colunas da grade (pelo menos 1). */
  columns: number;
  /** Lado de cada quadro, em pixels. */
  cell: number;
  /** Espaço entre os quadros. */
  gap: number;
  /** Margem em volta de tudo. */
  padding: number;
  /** Altura reservada para o título no topo (0 se não houver). */
  header: number;
  /** Altura da legenda sob cada quadro (0 se não houver). */
  caption: number;
}

/** O maior lado que a imagem final pode ter: acima disso alguns celulares travam ou recusam o canvas. */
export const MAX_COLLAGE_SIDE = 4096;

export interface GridLayout {
  width: number;
  height: number;
  cells: Cell[];
}

/** Grade de [count] quadros quadrados, da esquerda para a direita e de cima para baixo. */
export function gridLayout(count: number, o: GridOptions): GridLayout {
  const columns = Math.max(1, Math.floor(o.columns));
  const n = Math.max(0, Math.floor(count));
  const rows = Math.ceil(n / columns);
  const usedColumns = Math.min(columns, Math.max(n, 1));
  const width = o.padding * 2 + usedColumns * o.cell + (usedColumns - 1) * o.gap;
  const rowHeight = o.cell + o.caption;
  const height = o.padding * 2 + o.header + rows * rowHeight + Math.max(0, rows - 1) * o.gap;
  const cells: Cell[] = [];
  for (let i = 0; i < n; i++) {
    const col = i % columns;
    const row = Math.floor(i / columns);
    cells.push({ x: o.padding + col * (o.cell + o.gap), y: o.padding + o.header + row * (rowHeight + o.gap), w: o.cell, h: o.cell });
  }
  return { width, height, cells };
}

/** Reduz o lado do quadro, se preciso, para a imagem final não passar de [MAX_COLLAGE_SIDE]. */
export function fitCell(count: number, o: GridOptions): GridOptions {
  let cell = o.cell;
  while (cell > 64) {
    const { width, height } = gridLayout(count, { ...o, cell });
    if (width <= MAX_COLLAGE_SIDE && height <= MAX_COLLAGE_SIDE) break;
    cell = Math.floor(cell * 0.9);
  }
  return { ...o, cell };
}

export interface Crop {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/** Que parte da foto preencher um quadro [dw]x[dh] sem esticar (como "object-fit: cover"), centrada. */
export function coverCrop(sw: number, sh: number, dw: number, dh: number): Crop {
  if (sw <= 0 || sh <= 0 || dw <= 0 || dh <= 0) return { sx: 0, sy: 0, sw: Math.max(sw, 0), sh: Math.max(sh, 0) };
  const target = dw / dh;
  const source = sw / sh;
  if (source > target) {
    const cropW = sh * target;
    return { sx: (sw - cropW) / 2, sy: 0, sw: cropW, sh };
  }
  const cropH = sw / target;
  return { sx: 0, sy: (sh - cropH) / 2, sw, sh: cropH };
}
