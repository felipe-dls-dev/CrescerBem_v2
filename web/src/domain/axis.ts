// Escala dos eixos dos gráficos (tela e PDF usam a mesma).

/**
 * Escala "agradável" para o eixo Y: de [lo] a [hi] em [n] marcas redondas.
 * [whole]: os rótulos são números inteiros, então o passo também é (nada de 22,5 aparecer como 23).
 */
export function niceTicks(lo: number, hi: number, n = 4, whole = false): number[] {
  if (hi === lo) {
    lo -= 1;
    hi += 1;
  }
  const raw = (hi - lo) / n;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const candidates = whole ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10];
  const found = candidates.map((m) => m * pow).find((s) => s >= raw) ?? raw;
  const step = whole ? Math.max(1, Math.round(found)) : found;
  const start = Math.floor(lo / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= hi + step * 0.999; v += step) ticks.push(Math.round(v / step) * step);
  return ticks;
}
