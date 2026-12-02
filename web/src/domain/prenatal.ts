// Medidas das consultas de pré-natal (pressão arterial, altura uterina e batimentos do bebê).
//
// O app só mostra o que foi registrado. Os únicos números de referência são os que o Ministério da Saúde
// publica, com a fonte dita no texto. Nada aqui diagnostica: quem avalia é a equipe de saúde.
//
// Fontes (lidas nos documentos oficiais; os textos aguardam revisão do profissional de saúde):
//  - Caderneta Brasileira da Gestante, Ministério da Saúde, 2026 (CB26): p. 28, sinais de alerta ("pressão mais
//    alta que o habitual ou mais alta que 140 x 90 mmHg"); p. 41, "pressão alta: 14 por 9 ou mais (≥ 140 × 90 mmHg,
//    em duas medidas)" e "pressão muito alta: 16 por 11 ou mais (≥ 160 × 110 mmHg): situação de urgência".
//  - Cadernos de Atenção Básica nº 32, Atenção ao pré-natal de baixo risco, Ministério da Saúde, 2012 (CAB32):
//    seção 5.9.2, "é considerada normal a frequência cardíaca fetal entre 120 a 160 batimentos por minuto".

import { daysBetween } from './dates';
import { Gestation } from './gestation';
import type { GrowthMeasurement, LocalDate, PrenatalMeasurementType } from './types';

export const BLOOD_PRESSURE_HIGH = { systolic: 140, diastolic: 90 } as const;
export const BLOOD_PRESSURE_URGENT = { systolic: 160, diastolic: 110 } as const;
export const FETAL_HEART_RATE_REFERENCE = { min: 120, max: 160 } as const;

export type PressureLevel = 'NORMAL' | 'HIGH' | 'URGENT';

/** Em que faixa do Ministério da Saúde a pressão registrada cai. A máxima OU a mínima já bastam. */
export function pressureLevel(systolic: number, diastolic?: number | null): PressureLevel {
  const low = diastolic ?? 0;
  if (systolic >= BLOOD_PRESSURE_URGENT.systolic || low >= BLOOD_PRESSURE_URGENT.diastolic) return 'URGENT';
  if (systolic >= BLOOD_PRESSURE_HIGH.systolic || low >= BLOOD_PRESSURE_HIGH.diastolic) return 'HIGH';
  return 'NORMAL';
}

export const PRESSURE_ALERT_TITLE = 'Pressão alta na gestação';

/** Frases do aviso depois de registrar uma pressão alta. Vazio quando não há o que avisar. */
export function pressureAlert(systolic: number, diastolic?: number | null): string[] {
  const level = pressureLevel(systolic, diastolic);
  if (level === 'URGENT') {
    return [
      'Pressão de 16 por 11 (160 × 110 mmHg) ou mais é uma situação de urgência na gestação.',
      'Procure atendimento imediato, na maternidade ou no serviço de urgência mais próximo.',
      PRESSURE_WARNING_SIGNS,
    ];
  }
  if (level === 'HIGH') {
    return [
      'Pressão de 14 por 9 (140 × 90 mmHg) ou mais é considerada alta na gestação.',
      'Repita a medida depois de alguns minutos de repouso. Se continuar assim, a Caderneta Brasileira da Gestante (Ministério da Saúde, 2026) orienta buscar atendimento imediatamente.',
      PRESSURE_WARNING_SIGNS,
    ];
  }
  return [];
}

const PRESSURE_WARNING_SIGNS =
  'Procure atendimento na hora se também tiver dor de cabeça forte, alterações na visão, dor forte na região do estômago ou inchaço repentino no rosto, nas mãos ou nas pernas. Em emergência, ligue 192 (SAMU).';

/** Frase curta para a tela e o PDF sobre a última medida; null quando não há nada a dizer. */
export function measureNote(type: PrenatalMeasurementType, last: { value: number; value2?: number | null }): string | null {
  switch (type) {
    case 'BLOOD_PRESSURE': {
      const level = pressureLevel(last.value, last.value2);
      if (level === 'URGENT') return 'A última pressão registrada está em 160 × 110 mmHg ou mais, que o Ministério da Saúde trata como urgência: procure atendimento imediato.';
      if (level === 'HIGH') return 'A última pressão registrada está em 140 × 90 mmHg ou mais, que a Caderneta Brasileira da Gestante (Ministério da Saúde, 2026) considera alta na gestação: repita a medida em repouso e, se continuar assim, procure atendimento imediatamente.';
      return null;
    }
    case 'FETAL_HEART_RATE': {
      const inside = last.value >= FETAL_HEART_RATE_REFERENCE.min && last.value <= FETAL_HEART_RATE_REFERENCE.max;
      return inside
        ? 'O último valor está entre 120 e 160 batimentos por minuto, a faixa que o Ministério da Saúde considera normal na gestação (Cadernos de Atenção Básica nº 32). Quem avalia é a sua equipe.'
        : 'O último valor está fora da faixa de 120 a 160 batimentos por minuto que o Ministério da Saúde considera normal na gestação (Cadernos de Atenção Básica nº 32). Converse com a sua equipe de saúde.';
    }
    case 'UTERINE_HEIGHT':
      return null;
  }
}

/** Explicação que acompanha o gráfico de cada medida (sempre o mesmo texto, sem números inventados). */
export const MEASURE_CAPTION: Record<PrenatalMeasurementType, string> = {
  BLOOD_PRESSURE: 'As linhas tracejadas marcam 140 e 90 mmHg, os valores a partir dos quais a Caderneta Brasileira da Gestante considera a pressão alta.',
  UTERINE_HEIGHT: 'A altura uterina é medida pela equipe na consulta e comparada com uma curva própria da caderneta da gestante. O app mostra só os valores registrados: quem avalia é a sua equipe.',
  FETAL_HEART_RATE: 'A faixa clara marca de 120 a 160 batimentos por minuto, que o Ministério da Saúde considera normal na gestação.',
};

export interface MeasurePoint {
  /** Semanas de gestação (com fração) ou, sem gestação, semanas desde a primeira medida. */
  x: number;
  y: number;
  /** Pressão mínima. */
  y2?: number;
  date: LocalDate;
}

/** Pontos de uma medida do pré-natal em ordem de data. Com a data do parto, só os dentro da gestação. */
export function prenatalSeries(measurements: GrowthMeasurement[], type: PrenatalMeasurementType, due?: LocalDate | null): MeasurePoint[] {
  const own = measurements.filter((m) => m.type === type).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  if (own.length === 0) return [];
  const first = own[0].date;
  return own
    .map((m) => ({
      x: due ? Gestation.ageDays(due, m.date) / 7 : daysBetween(first, m.date) / 7,
      y: m.value,
      ...(m.value2 != null ? { y2: m.value2 } : {}),
      date: m.date,
    }))
    .filter((p) => !due || (p.x >= 0 && p.x <= 45));
}
