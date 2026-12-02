// Medidas das consultas de pré-natal na aba Evolução: pressão arterial, altura uterina e batimentos do bebê.
// Só mostra o que foi registrado. Os únicos números de referência são os do Ministério da Saúde (veja domain/prenatal.ts).

import { Formats } from '../../domain/formats';
import { measurementLabel, measurementUnit } from '../../domain/labels';
import { measureNote, prenatalSeries, type MeasurePoint } from '../../domain/prenatal';
import { prenatalChartSpec } from '../../domain/reportCharts';
import type { ReportData } from '../../domain/report';
import { PRENATAL_MEASUREMENT_TYPES, type Pregnancy, type PrenatalMeasurementType } from '../../domain/types';
import { Card, EmptyHint } from '../components';
import { ChartFigure, SeriesChart } from '../charts';

const fmt = (n: number, d = 1) => Formats.decimal(n, d);
const valueText = (type: PrenatalMeasurementType, p: MeasurePoint) => Formats.measurement(type, p.y, p.y2);

export function PrenatalMeasuresSection({ data, pregnancy }: { data: ReportData; pregnancy?: Pregnancy }) {
  const due = pregnancy?.dueDate;
  const items = PRENATAL_MEASUREMENT_TYPES.map((type) => ({ type, series: prenatalSeries(data.measurements, type, due) })).filter((i) => i.series.length > 0);
  return (
    <Card>
      <h2>Medidas das consultas</h2>
      {items.length === 0 ? (
        <EmptyHint>Registre a pressão arterial, a altura uterina ou os batimentos do bebê (Registrar, Medida) para ver a evolução aqui.</EmptyHint>
      ) : (
        items.map(({ type, series }) => <Measure key={type} type={type} series={series} gestational={!!due} />)
      )}
      <p className="small-text muted">O app só mostra os números que você registrou. Quem interpreta as medidas das consultas é a sua equipe de saúde.</p>
    </Card>
  );
}

function Measure({ type, series, gestational }: { type: PrenatalMeasurementType; series: MeasurePoint[]; gestational: boolean }) {
  const last = series[series.length - 1];
  const note = measureNote(type, { value: last.y, value2: last.y2 });
  const label = measurementLabel[type];
  const lastLine = (
    <p>
      <strong>
        Último registro ({Formats.date(last.date)}): {valueText(type, last)}
      </strong>
    </p>
  );
  if (series.length < 2) {
    return (
      <>
        <h3>{label}</h3>
        {lastLine}
        <EmptyHint>Registre pelo menos 2 medidas para ver o gráfico.</EmptyHint>
        {note && <p className="small-text">{note}</p>}
      </>
    );
  }
  const spec = prenatalChartSpec(type, series, gestational);
  const unit = measurementUnit[type];
  return (
    <>
      <ChartFigure
        title={spec.title}
        subtitle={`Eixo horizontal: ${spec.xLabel.toLowerCase()}. Eixo vertical: ${unit}.`}
        table={{
          headers: ['Data', gestational ? 'Semana de gestação' : 'Semanas desde a primeira medida', `${label} (${unit})`],
          rows: series.map((p) => [Formats.date(p.date), fmt(p.x, 1), type === 'BLOOD_PRESSURE' ? `${fmt(p.y, 0)}/${p.y2 !== undefined ? fmt(p.y2, 0) : '?'}` : fmt(p.y, 0)]),
        }}
      >
        <SeriesChart
          description={`Gráfico de linha de ${label.toLowerCase()}, com ${series.length} medidas, de ${valueText(type, series[0])} a ${valueText(type, last)}.`}
          points={spec.points}
          secondary={spec.secondary}
          yMarks={spec.yMarks}
          reference={spec.reference}
          xDomain={spec.xDomain}
          xTicks={spec.xTicks}
          xFormat={(x) => String(x)}
          yFormat={(y) => fmt(y, spec.yDecimals)}
          yWhole={spec.yDecimals === 0}
          xMarks={spec.marks}
        />
        <p className="legend">
          {spec.legend.map((l) => (
            <span key={l}>{l}</span>
          ))}
        </p>
      </ChartFigure>
      {lastLine}
      {note && <p className="small-text">{note}</p>}
    </>
  );
}
