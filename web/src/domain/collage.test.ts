// Montagem de imagens: grade, redução do quadro e recorte "cover". Dados fictícios.

import { describe, expect, it } from 'vitest';
import { MAX_COLLAGE_SIDE, coverCrop, fitCell, gridLayout, type GridOptions } from './collage';

const base: GridOptions = { columns: 3, cell: 300, gap: 10, padding: 20, header: 60, caption: 40 };

describe('grade', () => {
  it('põe os quadros da esquerda para a direita e de cima para baixo', () => {
    const { cells, width, height } = gridLayout(5, base);
    expect(cells).toHaveLength(5);
    expect(cells[0]).toEqual({ x: 20, y: 80, w: 300, h: 300 });
    expect(cells[1].x).toBe(330);
    expect(cells[2].x).toBe(640);
    expect(cells[3]).toMatchObject({ x: 20, y: 80 + 340 + 10 }); // 2ª linha: 300 de quadro + 40 de legenda + 10 de espaço
    expect(width).toBe(20 * 2 + 3 * 300 + 2 * 10);
    expect(height).toBe(20 * 2 + 60 + 2 * 340 + 10);
  });

  it('com menos quadros que colunas, a imagem fica só do tamanho necessário', () => {
    const { width, cells } = gridLayout(2, base);
    expect(width).toBe(20 * 2 + 2 * 300 + 10);
    expect(cells).toHaveLength(2);
  });

  it('sem quadros devolve uma imagem vazia mas válida', () => {
    const { cells, width, height } = gridLayout(0, base);
    expect(cells).toEqual([]);
    expect(width).toBeGreaterThan(0);
    expect(height).toBeGreaterThan(0);
  });

  it('nenhum quadro invade o outro nem sai da imagem', () => {
    const { cells, width, height } = gridLayout(17, { ...base, columns: 4 });
    for (const c of cells) {
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.x + c.w).toBeLessThanOrEqual(width);
      expect(c.y + c.h + base.caption).toBeLessThanOrEqual(height);
    }
    for (let i = 0; i < cells.length; i++) {
      for (let j = i + 1; j < cells.length; j++) {
        const a = cells[i];
        const b = cells[j];
        const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h + base.caption && b.y < a.y + a.h + base.caption;
        expect(overlap, `${i} x ${j}`).toBe(false);
      }
    }
  });

  it('coluna zero ou negativa vira uma coluna', () => {
    expect(gridLayout(3, { ...base, columns: 0 }).cells.every((c) => c.x === 20)).toBe(true);
  });
});

describe('limite de tamanho', () => {
  it('reduz o quadro até a imagem caber no limite e não mexe quando já cabe', () => {
    expect(fitCell(6, base).cell).toBe(300);
    const big = fitCell(60, { ...base, columns: 6, cell: 800 });
    const { width, height } = gridLayout(60, big);
    expect(big.cell).toBeLessThan(800);
    expect(width).toBeLessThanOrEqual(MAX_COLLAGE_SIDE);
    expect(height).toBeLessThanOrEqual(MAX_COLLAGE_SIDE);
  });
});

describe('recorte cover', () => {
  it('foto larga: corta dos lados, centrada, sem esticar', () => {
    const c = coverCrop(2000, 1000, 100, 100);
    expect(c).toEqual({ sx: 500, sy: 0, sw: 1000, sh: 1000 });
  });

  it('foto alta: corta em cima e embaixo', () => {
    const c = coverCrop(1000, 2000, 100, 100);
    expect(c).toEqual({ sx: 0, sy: 500, sw: 1000, sh: 1000 });
  });

  it('mesma proporção: usa a foto inteira', () => {
    expect(coverCrop(800, 600, 400, 300)).toEqual({ sx: 0, sy: 0, sw: 800, sh: 600 });
  });

  it('medida inválida não gera NaN nem negativo', () => {
    const c = coverCrop(0, 0, 100, 100);
    expect(Object.values(c).every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
  });
});
