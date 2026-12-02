// Gráficos do relatório em PDF, descritos sem depender de como serão desenhados.
// Os mesmos números e textos da aba Evolução; aqui só viram blocos para o PDF (veja report/pdfReport.ts).
// Só descreve o que foi registrado: nada aqui diagnostica.

import { BabyAge } from './babyAge';
import { Formats } from './formats';
import { POSITION_TEXT, ageAxis, growthChart, positionBand, type CurveBand } from './growthCurves';
import { pregnancyWeight, weeklyGainGrams, weightChange } from './insights';
import { measurementLabel, measurementUnit } from './labels';
import { MEASUREMENT_TYPES, type Baby, type GrowthMeasurement, type LocalDate } from './types';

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
