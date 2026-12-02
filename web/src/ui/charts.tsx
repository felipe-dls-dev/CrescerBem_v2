// Gráficos dos relatórios de evolução: SVG simples, sem biblioteca.
//
// Acessibilidade: cada gráfico fica numa <figure> com título, descrição em texto (role="img") e uma
// tabela com os mesmos dados dentro de "Ver os dados em tabela". Nada depende só da cor: a mediana é
// tracejada, as faixas têm legenda escrita e as barras mostram o valor.

import type { ReactNode } from 'react';
import { niceTicks } from '../domain/axis';
import type { CurveBand } from '../domain/growthCurves';

export interface ChartTable {
  headers: string[];
  rows: (string | number)[][];
}

export function ChartFigure({ title, subtitle, children, table, note }: { title: string; subtitle?: string; children: ReactNode; table: ChartTable; note?: ReactNode }) {
  return (
    <figure className="chart-figure">
      <figcaption>
        <h3>{title}</h3>
        {subtitle && <p className="small-text muted">{subtitle}</p>}
      </figcaption>
      {children}
      {note && <p className="small-text muted">{note}</p>}
      <details className="chart-data">
        <summary>Ver os dados em tabela</summary>
        <div className="table-wrap">
          <table>
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr>
                {table.headers.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (j === 0 ? <th key={j} scope="row">{cell}</th> : <td key={j}>{cell}</td>))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

const W = 340;
const H = 200;
const PAD = { l: 46, r: 14, t: 18, b: 30 };

export interface SeriesPoint {
  x: number;
  y: number;
}

export interface SeriesChartProps {
  description: string;
  points: SeriesPoint[];
  /** Faixas de referência (curvas da OMS): P3 a P97 (clara), P15 a P85 (escura) e a mediana (tracejada). */
  bands?: CurveBand[];
  xDomain: [number, number];
  xTicks: number[];
  xFormat: (x: number) => string;
  yFormat: (y: number) => string;
  /** Linhas verticais com rótulo (ex.: começo de cada trimestre). */
  xMarks?: { x: number; label: string }[];
  /** Segunda série (ex.: pressão mínima): linha tracejada com quadradinhos, para não depender só da posição. */
  secondary?: SeriesPoint[];
  /** Linhas horizontais tracejadas com rótulo (ex.: 140 e 90 mmHg). */
  yMarks?: { y: number; label: string }[];
  /** Faixa de referência única (ex.: 120 a 160 batimentos por minuto). */
  reference?: { min: number; max: number };
  /** Os números do eixo vertical são inteiros: as marcas também. */
  yWhole?: boolean;
}

export function SeriesChart({ description, points, bands, xDomain, xTicks, xFormat, yFormat, xMarks, secondary, yMarks, reference, yWhole }: SeriesChartProps) {
  const [x0, x1] = xDomain;
  const inView = bands?.filter((b) => b.x >= x0 && b.x <= x1) ?? [];
  const ys = [
    ...points.map((p) => p.y),
    ...(secondary ?? []).map((p) => p.y),
    ...inView.flatMap((b) => [b.p3, b.p97]),
    ...(yMarks ?? []).map((m) => m.y),
    ...(reference ? [reference.min, reference.max] : []),
  ];
  const ticks = niceTicks(Math.min(...ys), Math.max(...ys), 4, yWhole);
  const y0 = ticks[0];
  const y1 = ticks[ticks.length - 1];
  const sx = (x: number) => PAD.l + ((x - x0) / (x1 - x0)) * (W - PAD.l - PAD.r);
  const sy = (y: number) => PAD.t + (1 - (y - y0) / (y1 - y0)) * (H - PAD.t - PAD.b);
  const band = (hi: (b: CurveBand) => number, lo: (b: CurveBand) => number) =>
    inView.length < 2
      ? ''
      : `M${inView.map((b) => `${sx(b.x).toFixed(1)},${sy(hi(b)).toFixed(1)}`).join(' L')} L${[...inView]
          .reverse()
          .map((b) => `${sx(b.x).toFixed(1)},${sy(lo(b)).toFixed(1)}`)
          .join(' L')} Z`;
  const line = (pick: (b: CurveBand) => number) => inView.map((b, i) => `${i === 0 ? 'M' : 'L'}${sx(b.x).toFixed(1)},${sy(pick(b)).toFixed(1)}`).join(' ');
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');
  const path2 = (secondary ?? []).map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={description}>
      {ticks.map((v) => (
        <g key={v}>
          <line className="grid" x1={PAD.l} x2={W - PAD.r} y1={sy(v)} y2={sy(v)} />
          <text x={PAD.l - 6} y={sy(v) + 4} textAnchor="end">
            {yFormat(v)}
          </text>
        </g>
      ))}
      {reference && <rect className="band-outer" x={PAD.l} y={sy(reference.max)} width={W - PAD.l - PAD.r} height={sy(reference.min) - sy(reference.max)} />}
      {yMarks?.map((m) => (
        <g key={m.y}>
          <line className="mark" x1={PAD.l} x2={W - PAD.r} y1={sy(m.y)} y2={sy(m.y)} />
          <text x={W - PAD.r - 2} y={sy(m.y) - 3} textAnchor="end">
            {m.label}
          </text>
        </g>
      ))}
      {xMarks?.map((m) => (
        <g key={m.x}>
          <line className="mark" x1={sx(m.x)} x2={sx(m.x)} y1={PAD.t} y2={H - PAD.b} />
          <text x={sx(m.x) + 3} y={PAD.t + 9}>
            {m.label}
          </text>
        </g>
      ))}
      {inView.length > 1 && (
        <>
          <path className="band-outer" d={band((b) => b.p97, (b) => b.p3)} />
          <path className="band-inner" d={band((b) => b.p85, (b) => b.p15)} />
          <path className="mid-line" d={line((b) => b.p50)} />
        </>
      )}
      {secondary && secondary.length > 1 && <path className="line secondary" d={path2} />}
      {secondary?.map((p, i) => (
        <rect key={`s${i}`} className="pt2" x={sx(p.x) - 3.5} y={sy(p.y) - 3.5} width="7" height="7" />
      ))}
      {points.length > 1 && <path className="line" d={path} />}
      {points.map((p, i) => (
        <circle key={i} className="pt" cx={sx(p.x)} cy={sy(p.y)} r="4" />
      ))}
      {xTicks.map((x) => (
        <text key={x} x={sx(x)} y={H - 10} textAnchor="middle">
          {xFormat(x)}
        </text>
      ))}
    </svg>
  );
}

export interface Bar {
  label: string;
  value: number;
}

/** Marcas inteiras (0, 1, 2...) para gráficos de contagem. */
function integerTicks(max: number): number[] {
  const step = Math.max(1, Math.ceil(max / 3));
  const ticks = [0];
  while (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
}

/** [integer]: gráfico de contagem (eixo só com números inteiros). Use false para valores como ml. */
export function BarChart({ description, bars, yFormat = (v) => String(Math.round(v)), showValues = true, labelEvery = 1, integer = true }: { description: string; bars: Bar[]; yFormat?: (v: number) => string; showValues?: boolean; labelEvery?: number; integer?: boolean }) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  const ticks = integer ? integerTicks(max) : niceTicks(0, max, 3);
  const top = ticks[ticks.length - 1];
  const bw = (W - PAD.l - PAD.r) / bars.length;
  const sy = (v: number) => PAD.t + (1 - v / top) * (H - PAD.t - PAD.b);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={description}>
      {ticks.map((v) => (
        <g key={v}>
          <line className="grid" x1={PAD.l} x2={W - PAD.r} y1={sy(v)} y2={sy(v)} />
          <text x={PAD.l - 6} y={sy(v) + 4} textAnchor="end">
            {yFormat(v)}
          </text>
        </g>
      ))}
      {bars.map((b, i) => {
        const x = PAD.l + i * bw + bw * 0.15;
        const w = bw * 0.7;
        const h = H - PAD.b - sy(b.value);
        return (
          <g key={i}>
            {b.value > 0 && <rect className="bar" x={x} y={sy(b.value)} width={w} height={h} rx="2" />}
            {showValues && b.value > 0 && bars.length <= 14 && (
              <text x={x + w / 2} y={sy(b.value) - 4} textAnchor="middle">
                {yFormat(b.value)}
              </text>
            )}
            {i % labelEvery === 0 && (
              <text x={x + w / 2} y={H - 10} textAnchor="middle">
                {b.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** Barra de progresso com texto: "4 de 7". O número fica escrito, a cor só reforça. */
export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  return <progress className="progress" max={max} value={Math.min(value, max)} aria-label={label} />;
}
