// Gráficos do relatório em PDF, descritos sem depender de como serão desenhados.
// Os mesmos números e textos da aba Evolução; aqui só viram blocos para o PDF (veja report/pdfReport.ts).
// Só descreve o que foi registrado: nada aqui diagnostica.

import { BabyAge } from './babyAge';
import { Formats } from './formats';
import { POSITION_TEXT, ageAxis, growthChart, positionBand, type CurveBand } from './growthCurves';
import { pregnancyWeight, weeklyGainGrams, weightChange } from './insights';
import { measurementLabel, measurementUnit } from './labels';
import {
  BLOOD_PRESSURE_HIGH,
  FETAL_HEART_RATE_REFERENCE,
  MEASURE_CAPTION,
  measureNote,
  prenatalSeries,
  type MeasurePoint,
} from './prenatal';
import { MEASUREMENT_TYPES, PRENATAL_MEASUREMENT_TYPES, type Baby, type GrowthMeasurement, type LocalDate, type PrenatalMeasurementType } from './types';

export interface ChartBlock {
  kind: 'chart';
  title: string;
  /** Texto dos eixos, ex.: "Idade em meses" e "kg". */
  xLabel: string;
  yLabel: string;
  points: { x: number; y: number }[];
  /** Faixas de referência (curvas da OMS): P3 a P97, P15 a P85 e a mediana. */
  bands?: CurveBand[];
  xDomain: [number, number];
  xTicks: number[];
  /** Casas decimais dos números do eixo vertical. */
  yDecimals: number;
  /** Linhas verticais com rótulo (começo de cada trimestre). */
  marks?: { x: number; label: string }[];
  /** Explicação das faixas, escrita (nada depende só da cor). */
  legend: string[];
  /** Segunda série (pressão mínima). */
  secondary?: { x: number; y: number }[];
  /** Linhas horizontais tracejadas com rótulo. */
  yMarks?: { y: number; label: string }[];
  /** Faixa de referência única (batimentos do bebê). */
  reference?: { min: number; max: number };
}

export type ChartPart = ChartBlock | { kind: 'paragraph'; text: string };

const para = (text: string): ChartPart => ({ kind: 'paragraph', text });

export const GROWTH_CHART_NOTE =
  'Os gráficos mostram todas as medidas registradas desde o nascimento, não só as do período escolhido. Referência educativa dos padrões de crescimento da OMS (de 0 a 24 meses). Cada bebê cresce no seu ritmo: o que importa é a tendência ao longo do tempo, e quem avalia é o pediatra.';

export const NEEDS_SEX_TEXT =
  'As curvas de referência da OMS são diferentes para meninos e meninas. Informe o sexo do bebê no app para incluir os gráficos de crescimento neste relatório.';

/** Peso, altura e perímetro cefálico do bebê sobre as faixas da OMS, com o texto da última medida. */
export function babyGrowthParts(baby: Baby, history: GrowthMeasurement[]): ChartPart[] {
  const sex = baby.sex ?? null;
  if (!sex) return history.length > 0 ? [para(NEEDS_SEX_TEXT)] : [];
  const parts: ChartPart[] = [];
  let corrected = false;
  for (const type of MEASUREMENT_TYPES) {
    const chart = growthChart(baby, sex, type, history);
    if (chart.points.length === 0) continue;
    corrected ||= chart.corrected;
    const decimals = type === 'WEIGHT' ? 2 : 1;
    const unit = measurementUnit[type];
    const axis = ageAxis(Math.max(...chart.points.map((p) => p.x)));
    parts.push({
      kind: 'chart',
      title: `${measurementLabel[type]} para a idade`,
      xLabel: `Idade em meses${chart.corrected ? ' (idade corrigida)' : ''}`,
      yLabel: unit,
      points: chart.points.map((p) => ({ x: p.x, y: p.y })),
      bands: chart.bands,
      xDomain: [0, axis.max],
      xTicks: axis.ticks,
      yDecimals: type === 'WEIGHT' ? 1 : 0,
      legend: ['Faixa clara: percentis 3 a 97, onde está a maioria dos bebês.', 'Faixa escura: percentis 15 a 85.', 'Linha tracejada: mediana.'],
    });
    const last = chart.points[chart.points.length - 1];
    if (last.percentile !== null) {
      const percentile = Math.min(99, Math.max(1, Math.round(last.percentile)));
      parts.push(
        para(
          `Última medida (${Formats.date(last.date)}): ${Formats.decimal(last.y, decimals)} ${unit} aos ${BabyAge.describe(baby.birthDate, last.date)}. ` +
            `Na referência da OMS, fica perto do percentil ${percentile}. ${POSITION_TEXT[positionBand(last.percentile)]}`,
        ),
      );
    }
    const gain = type === 'WEIGHT' ? weeklyGainGrams(chart.points.map((p) => ({ date: p.date, value: p.y }))) : null;
    if (gain) {
      parts.push(para(`Entre ${Formats.date(gain.from)} e ${Formats.date(gain.to)}, o peso variou ${Formats.signed(gain.grams, 0)} g por semana.`));
    }
  }
  if (parts.length === 0) return [];
  if (corrected) parts.push(para(`Como o bebê nasceu com menos de 37 semanas (${baby.gestationalWeeksAtBirth}), as curvas usam a idade corrigida.`));
  parts.push(para(GROWTH_CHART_NOTE));
  return parts;
}

/** Peso da mãe por semana de gestação. Precisa da data provável do parto e de pelo menos 2 medidas. */
export function pregnancyWeightParts(history: GrowthMeasurement[], dueDate: LocalDate | null | undefined): ChartPart[] {
  if (!dueDate) return [];
  const points = pregnancyWeight(history, dueDate);
  if (points.length < 2) return [];
  const change = weightChange(points);
  const parts: ChartPart[] = [
    {
      kind: 'chart',
      title: 'Peso por semana de gestação',
      xLabel: 'Semanas de gestação',
      yLabel: 'kg',
      points: points.map((p) => ({ x: p.x, y: p.y })),
      xDomain: [0, Math.max(42, Math.ceil(points[points.length - 1].x))],
      xTicks: [0, 10, 20, 30, 40],
      yDecimals: 0,
      marks: [
        { x: 0, label: '1º tri' },
        { x: 14, label: '2º tri' },
        { x: 28, label: '3º tri' },
      ],
      legend: [],
    },
  ];
  if (change) {
    parts.push(
      para(
        `De ${Formats.date(points[0].date)} a ${Formats.date(points[points.length - 1].date)}: ${Formats.signed(change.kg, 1)} kg em ${Formats.decimal(change.weeks, 0)} semanas.`,
      ),
    );
  }
  parts.push(
    para(
      'O gráfico mostra todas as medidas de peso registradas na gestação, não só as do período escolhido. O app só mostra os números registrados. Quanto ganhar de peso é uma orientação da equipe de saúde, que conhece o caso.',
    ),
  );
  return parts;
}

// ---------------------------------------------------------------------------
// Medidas do pré-natal: pressão arterial, altura uterina e batimentos do bebê
// ---------------------------------------------------------------------------

const MEASURE_TITLE: Record<PrenatalMeasurementType, string> = {
  BLOOD_PRESSURE: 'Pressão arterial',
  UTERINE_HEIGHT: 'Altura uterina',
  FETAL_HEART_RATE: 'Batimentos do bebê',
};

/** Gráfico de uma medida do pré-natal: serve à tela (Evolução) e ao PDF. [gestational]: eixo em semanas de gestação. */
export function prenatalChartSpec(type: PrenatalMeasurementType, series: MeasurePoint[], gestational: boolean): Omit<ChartBlock, 'kind'> {
  const maxX = Math.max(...series.map((p) => p.x));
  const axisMax = gestational ? Math.max(42, Math.ceil(maxX)) : Math.max(4, Math.ceil(maxX));
  const legend: string[] = [];
  if (type === 'BLOOD_PRESSURE') legend.push('Linha cheia e círculos: pressão máxima. Linha tracejada e quadrados: pressão mínima.');
  legend.push(MEASURE_CAPTION[type]);
  return {
    title: `${MEASURE_TITLE[type]} ${gestational ? 'por semana de gestação' : 'ao longo do tempo'}`,
    xLabel: gestational ? 'Semanas de gestação' : 'Semanas desde a primeira medida',
    yLabel: measurementUnit[type],
    points: series.map((p) => ({ x: p.x, y: p.y })),
    secondary: type === 'BLOOD_PRESSURE' ? series.filter((p) => p.y2 !== undefined).map((p) => ({ x: p.x, y: p.y2! })) : undefined,
    yMarks:
      type === 'BLOOD_PRESSURE'
        ? [
            { y: BLOOD_PRESSURE_HIGH.systolic, label: String(BLOOD_PRESSURE_HIGH.systolic) },
            { y: BLOOD_PRESSURE_HIGH.diastolic, label: String(BLOOD_PRESSURE_HIGH.diastolic) },
          ]
        : undefined,
    reference: type === 'FETAL_HEART_RATE' ? { min: FETAL_HEART_RATE_REFERENCE.min, max: FETAL_HEART_RATE_REFERENCE.max } : undefined,
    xDomain: [0, axisMax],
    xTicks: gestational ? [0, 10, 20, 30, 40] : [...new Set([0, Math.round(axisMax / 2), axisMax])],
    yDecimals: 0,
    marks: gestational
      ? [
          { x: 0, label: '1º tri' },
          { x: 14, label: '2º tri' },
          { x: 28, label: '3º tri' },
        ]
      : undefined,
    legend,
  };
}

/** Texto de cada medida do pré-natal no PDF: gráfico (2 ou mais medidas) e as frases da última. */
export function pregnancyMeasureParts(history: GrowthMeasurement[], dueDate: LocalDate | null | undefined): ChartPart[] {
  const parts: ChartPart[] = [];
  for (const type of PRENATAL_MEASUREMENT_TYPES) {
    const series = prenatalSeries(history, type, dueDate);
    if (series.length === 0) continue;
    if (series.length >= 2) parts.push({ kind: 'chart', ...prenatalChartSpec(type, series, !!dueDate) });
    const last = series[series.length - 1];
    const note = measureNote(type, { value: last.y, value2: last.y2 });
    if (note) parts.push(para(note));
  }
  return parts;
}
