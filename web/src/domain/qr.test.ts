import { describe, expect, it } from 'vitest';
import { qrMatrix, qrPath } from './qr';

describe('QR code do link', () => {
  it('gera uma matriz quadrada com os três cantos de posicionamento', async () => {
    const matrix = await qrMatrix('https://exemplo.github.io/CrescerBem_v2/#/pacote?d=zAbCdEf123');
    expect(matrix).not.toBeNull();
    const size = matrix!.length;
    expect(size).toBeGreaterThanOrEqual(21);
    expect((size - 17) % 4).toBe(0); // 17 + 4 × versão
    expect(matrix!.every((row) => row.length === size)).toBe(true);
    // Cada canto de posicionamento começa com um quadrado escuro de 7 × 7 com borda escura.
    for (const [r, c] of [
      [0, 0],
      [0, size - 7],
      [size - 7, 0],
    ]) {
      for (let i = 0; i < 7; i++) {
        expect(matrix![r][c + i]).toBe(true);
        expect(matrix![r + 6][c + i]).toBe(true);
        expect(matrix![r + i][c]).toBe(true);
        expect(matrix![r + i][c + 6]).toBe(true);
      }
      expect(matrix![r + 1][c + 1]).toBe(false); // anel claro por dentro
    }
  });

  it('é determinístico: o mesmo link dá o mesmo desenho', async () => {
    const a = await qrMatrix('abc');
    const b = await qrMatrix('abc');
    expect(a).toEqual(b);
  });

  it('texto grande demais não vira QR (devolve null, sem quebrar)', async () => {
    expect(await qrMatrix('a'.repeat(5000))).toBeNull();
  });

  it('o caminho do SVG tem a margem de 4 módulos e só os módulos escuros', async () => {
    const matrix = (await qrMatrix('abc'))!;
    const { path, size } = qrPath(matrix);
    expect(size).toBe(matrix.length + 8);
    const dark = matrix.flat().filter(Boolean).length;
    expect(path.split('M').length - 1).toBe(dark);
    expect(path.startsWith('M4 4h1v1h-1z')).toBe(true); // o canto de cima e da esquerda é escuro
  });
});
