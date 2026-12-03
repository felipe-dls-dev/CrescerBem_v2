// Curva de temperatura do dia (SVG, sem biblioteca): as medidas ligadas por uma linha e as doses já dadas marcadas
// embaixo. Só desenha o que foi registrado. O gráfico tem texto equivalente logo abaixo na tela (a lista de medidas).

import { AttentionSigns } from '../domain/attentionSigns';
import { Formats } from '../domain/formats';
import { clockOf, type DoseMark, type TempPoint } from '../domain/temperature';

const W = 320;
const H = 190;
const PAD = { l: 40, r: 12, t: 14, b: 44 };
const DAY = 24 * 60;

export function TemperatureDayChart({ points, doses, description }: { points: TempPoint[]; doses: DoseMark[]; description: string }) {
  const values = points.map((p) => p.celsius);
  // O eixo sempre mostra de 35 a 40 °C e se amplia se houver valor fora disso.
  const min = Math.floor(Math.min(35, ...values));
  const max = Math.ceil(Math.max(40, ...values));
  const x = (minutes: number) => PAD.l + (minutes / DAY) * (W - PAD.l - PAD.r);
  const y = (celsius: number) => PAD.t + (1 - (celsius - min) / (max - min)) * (H - PAD.t - PAD.b);
  const ticks: number[] = [];
  for (let t = min; t <= max; t++) ticks.push(t);
  const fever = AttentionSigns.FEVER_CELSIUS;
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.minutes).toFixed(1)},${y(p.celsius).toFixed(1)}`).join(' ');

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={description}>
      {ticks.map((t) => (
        <g key={t}>
          <line className="grid" x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} />
          <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end">
            {t}
          </text>
        </g>
      ))}
      {fever >= min && fever <= max && (
        <g>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(fever)} y2={y(fever)} stroke="currentColor" strokeDasharray="4 3" strokeWidth="1" opacity="0.7" />
          <text x={W - PAD.r} y={y(fever) - 3} textAnchor="end" fontSize="9">
            {Formats.decimal(fever, 1)}
          </text>
        </g>
      )}
      {[0, 6, 12, 18, 24].map((h) => (
        <text key={h} x={x(h * 60)} y={H - 24} textAnchor={h === 0 ? 'start' : h === 24 ? 'end' : 'middle'}>
          {h}h
        </text>
      ))}
      {points.length > 1 && <path className="line" d={path} />}
      {points.map((p, i) => (
        <circle key={`${p.minutes}-${i}`} className="pt" cx={x(p.minutes)} cy={y(p.celsius)} r="3.5" />
      ))}
      {doses.map((d, i) => (
        <g key={`${d.minutes}-${i}`}>
          <path d={`M${x(d.minutes) - 5},${H - 8} L${x(d.minutes) + 5},${H - 8} L${x(d.minutes)},${H - 18} Z`} fill="currentColor" />
        </g>
      ))}
      {doses.length > 0 && (
        <text x={PAD.l} y={H - 1} fontSize="9">
          ▲ remédio dado ({doses.map((d) => clockOf(d.minutes)).join(', ')})
        </text>
      )}
    </svg>
  );
}
