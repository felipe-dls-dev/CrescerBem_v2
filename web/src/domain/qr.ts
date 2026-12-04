// QR code de um link, feito no aparelho (biblioteca empacotada no app, sem CDN e sem rede). Serve para passar o link do
// modo babá para o celular de quem vai cuidar: a pessoa aponta a câmera para a tela.

/** Matriz de módulos do QR code (true = escuro), ou null se o texto não couber. A biblioteca só é carregada quando pedida. */
export async function qrMatrix(text: string): Promise<boolean[][] | null> {
  try {
    const { default: qrcode } = await import('qrcode-generator');
    const qr = qrcode(0, 'L');
    qr.addData(text);
    qr.make();
    const size = qr.getModuleCount();
    return Array.from({ length: size }, (_, row) => Array.from({ length: size }, (_, col) => qr.isDark(row, col)));
  } catch {
    return null;
  }
}

/** O caminho (SVG) que desenha só os módulos escuros, em unidades de módulo, com a margem obrigatória de 4 módulos. */
export function qrPath(matrix: boolean[][], quiet = 4): { path: string; size: number } {
  let path = '';
  matrix.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) path += `M${x + quiet} ${y + quiet}h1v1h-1z`;
    }),
  );
  return { path, size: matrix.length + quiet * 2 };
}
