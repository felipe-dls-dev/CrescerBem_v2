import { describe, expect, it } from 'vitest';
import { bodyMeasureWarnings, EMPTY_BODY_TEXTS, NOTHING_MEASURED, readBodyMeasures, savedMeasuresMessage } from './bodyMeasures';

const texts = (over: Partial<typeof EMPTY_BODY_TEXTS>) => ({ ...EMPTY_BODY_TEXTS, ...over });

describe('peso, altura e perímetro cefálico no mesmo momento', () => {
  it('lê os três campos, aceitando vírgula e ponto, sempre na ordem peso, altura, perímetro', () => {
    const { entries, problems } = readBodyMeasures(texts({ HEAD_CIRCUMFERENCE: '36.0', WEIGHT: '4,250', HEIGHT: ' 54,5 ' }));
    expect(problems).toEqual([]);
    expect(entries).toEqual([
      { type: 'WEIGHT', value: 4.25 },
      { type: 'HEIGHT', value: 54.5 },
      { type: 'HEAD_CIRCUMFERENCE', value: 36 },
    ]);
  });

  it('campo vazio é ignorado: dá para registrar só uma ou duas medidas', () => {
    expect(readBodyMeasures(texts({ HEIGHT: '54,5' })).entries).toEqual([{ type: 'HEIGHT', value: 54.5 }]);
    expect(readBodyMeasures(texts({ WEIGHT: '4,2', HEAD_CIRCUMFERENCE: '36' })).entries.map((e) => e.type)).toEqual(['WEIGHT', 'HEAD_CIRCUMFERENCE']);
  });

  it('tudo vazio pede pelo menos uma medida', () => {
    expect(readBodyMeasures(EMPTY_BODY_TEXTS)).toEqual({ entries: [], problems: [NOTHING_MEASURED] });
    expect(readBodyMeasures(texts({ WEIGHT: '   ' })).problems).toEqual([NOTHING_MEASURED]);
  });

  it('número inválido ou zero vira problema apontando a medida, e as demais continuam lidas', () => {
    const { entries, problems } = readBodyMeasures(texts({ WEIGHT: 'abc', HEIGHT: '0', HEAD_CIRCUMFERENCE: '36' }));
    expect(entries).toEqual([{ type: 'HEAD_CIRCUMFERENCE', value: 36 }]);
    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatch(/^Peso: informe só números/);
    expect(problems[1]).toMatch(/^Altura: o valor precisa ser maior que zero/);
    // Com problema, não aparece também o "preencha pelo menos uma".
    expect(problems).not.toContain(NOTHING_MEASURED);
  });

  it('negativo também é recusado', () => {
    expect(readBodyMeasures(texts({ WEIGHT: '-3' })).problems[0]).toMatch(/^Peso: o valor precisa ser maior que zero/);
  });

  it('avisos de valor improvável, um por medida, sem bloquear', () => {
    expect(bodyMeasureWarnings(readBodyMeasures(texts({ WEIGHT: '4,25', HEIGHT: '54,5', HEAD_CIRCUMFERENCE: '36' })).entries)).toEqual([]);
    const warnings = bodyMeasureWarnings(readBodyMeasures(texts({ WEIGHT: '3450', HEIGHT: '5', HEAD_CIRCUMFERENCE: '36' })).entries);
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toContain('quilos');
  });

  it('mensagem de salvo no singular e no plural', () => {
    expect(savedMeasuresMessage(1)).toBe('Medida salva.');
    expect(savedMeasuresMessage(3)).toBe('3 medidas salvas.');
  });
});
