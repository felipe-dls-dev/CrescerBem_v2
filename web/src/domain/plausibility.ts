// Avisos para valores pouco prováveis (ex.: peso digitado em gramas).
// Nunca bloqueiam o registro: o app pede confirmação e respeita a decisão do responsável.

import type { MeasurementType } from './types';

type Range = readonly [number, number];

const inRange = (value: number, [min, max]: Range) => value >= min && value <= max;

export const Plausibility = {
  weightRangeKg: [0.5, 30.0] as Range,
  heightRangeCm: [30.0, 130.0] as Range,
  headRangeCm: [25.0, 60.0] as Range,
  temperatureRangeCelsius: [34.0, 43.0] as Range,
  // Só para pegar erro de digitação nas medidas do pré-natal; não dizem o que é normal.
  systolicRangeMmHg: [70, 260] as Range,
  diastolicRangeMmHg: [40, 160] as Range,
  uterineHeightRangeCm: [5, 50] as Range,
  fetalHeartRateRangeBpm: [60, 220] as Range,

  measurementWarning(type: MeasurementType, value: number, value2?: number | null): string | null {
    switch (type) {
      case 'WEIGHT':
        return inRange(value, Plausibility.weightRangeKg)
          ? null
          : 'Peso fora do comum para bebês (entre 0,5 e 30 kg). Confira se o valor está em quilos, por exemplo 3,450.';
      case 'HEIGHT':
        return inRange(value, Plausibility.heightRangeCm)
          ? null
          : 'Altura fora do comum para bebês (entre 30 e 130 cm). Confira se o valor está em centímetros.';
      case 'HEAD_CIRCUMFERENCE':
        return inRange(value, Plausibility.headRangeCm)
          ? null
          : 'Perímetro cefálico fora do comum (entre 25 e 60 cm). Confira se o valor está em centímetros.';
      case 'BLOOD_PRESSURE':
        if (value < 40) return 'Parece que a pressão está em cmHg (por exemplo, 12 por 8). Digite em mmHg: 12 por 8 é 120 por 80.';
        return inRange(value, Plausibility.systolicRangeMmHg) && (value2 == null || inRange(value2, Plausibility.diastolicRangeMmHg))
          ? null
          : 'Pressão fora do comum. Confira os números digitados (em mmHg, por exemplo 120 e 80).';
      case 'UTERINE_HEIGHT':
        return inRange(value, Plausibility.uterineHeightRangeCm)
          ? null
          : 'Altura uterina fora do comum (entre 5 e 50 cm). Confira se o valor está em centímetros.';
      case 'FETAL_HEART_RATE':
        return inRange(value, Plausibility.fetalHeartRateRangeBpm)
          ? null
          : 'Batimentos do bebê fora do comum (entre 60 e 220 por minuto). Confira o valor digitado.';
    }
  },

  temperatureWarning(value: number): string | null {
    return inRange(value, Plausibility.temperatureRangeCelsius)
      ? null
      : 'Temperatura incomum. Confira o valor digitado.';
  },
};
