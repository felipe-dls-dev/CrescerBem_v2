// Dentes de leite: códigos, nomes, idades que só vêm de fonte oficial, primeiro dente e conferência da data. Dados fictícios.

import { describe, expect, it } from 'vitest';
import { TOOTH_CODES, TOTAL_TEETH, appearedAt, byCode, countText, firstTooth, isToothCode, isUpper, toothErrors, toothKind, toothName, typicalAge, validTeeth } from './teeth';
import type { Tooth } from './types';

const t = (code: number, date: string, id = code): Tooth => ({ id, babyId: 1, code, date });

describe('os 20 dentes de leite', () => {
  it('são 20, sem repetir, com os códigos FDI 51-55, 61-65, 71-75 e 81-85', () => {
    expect(TOTAL_TEETH).toBe(20);
    expect(new Set(TOOTH_CODES).size).toBe(20);
    const sorted = [...TOOTH_CODES].sort((a, b) => a - b);
    expect(sorted).toEqual([51, 52, 53, 54, 55, 61, 62, 63, 64, 65, 71, 72, 73, 74, 75, 81, 82, 83, 84, 85]);
  });

  it('só aceita códigos de dente de leite', () => {
    expect(isToothCode(51)).toBe(true);
    expect(isToothCode(85)).toBe(true);
    expect(isToothCode(11)).toBe(false); // dente permanente
    expect(isToothCode(56)).toBe(false);
    expect(isToothCode('51')).toBe(false);
    expect(isToothCode(null)).toBe(false);
  });

  it('o nome diz o tipo, se é de cima ou de baixo e o lado da criança', () => {
    expect(toothName(51)).toBe('Incisivo central superior direito');
    expect(toothName(62)).toBe('Incisivo lateral superior esquerdo');
    expect(toothName(73)).toBe('Canino inferior esquerdo');
    expect(toothName(84)).toBe('Primeiro molar inferior direito');
    expect(toothName(75)).toBe('Segundo molar inferior esquerdo');
    expect(toothName(55)).toBe('Segundo molar superior direito');
    expect(isUpper(65)).toBe(true);
    expect(isUpper(71)).toBe(false);
    expect(toothKind(53)).toBe('CANINE');
  });

  it('todo dente tem nome único', () => {
    expect(new Set(TOOTH_CODES.map(toothName)).size).toBe(20);
  });
});

describe('quando costuma aparecer', () => {
  it('só há idade onde a fonte oficial diz: incisivos e primeiro molar', () => {
    expect(typicalAge(81)).toMatch(/6º e o 8º mês/); // incisivo inferior
    expect(typicalAge(72)).toMatch(/6º e o 8º mês/);
    expect(typicalAge(51)).toMatch(/8º e o 10º mês/); // incisivo superior
    expect(typicalAge(64)).toMatch(/10 e os 12 meses/);
  });

  it('caninos e segundos molares ficam sem idade: o app não inventa', () => {
    for (const code of [53, 63, 73, 83, 55, 65, 75, 85] as const) expect(typicalAge(code)).toBeNull();
  });
});

describe('a data do dente', () => {
  it('é obrigatória, não pode ser futura nem antes do nascimento', () => {
    expect(toothErrors({ date: '' }, '2026-01-01', '2026-12-04')).toHaveLength(1);
    expect(toothErrors({ date: '2026-12-05' }, '2026-01-01', '2026-12-04')[0]).toMatch(/futuro/);
    expect(toothErrors({ date: '2025-12-31' }, '2026-01-01', '2026-12-04')[0]).toMatch(/nascimento/);
    expect(toothErrors({ date: '2026-01-01' }, '2026-01-01', '2026-12-04')).toEqual([]);
    expect(toothErrors({ date: '2026-12-04' }, '2026-01-01', '2026-12-04')).toEqual([]);
  });
});

describe('primeiro dente e contagem', () => {
  it('o primeiro é o de data mais antiga; no empate, o de menor código', () => {
    expect(firstTooth([])).toBeNull();
    expect(firstTooth([t(52, '2026-08-10'), t(81, '2026-07-01'), t(71, '2026-07-01')])!.code).toBe(71);
  });

  it('ignora código desconhecido e junta repetidos pela data mais antiga', () => {
    expect(firstTooth([t(11, '2026-01-01'), t(51, '2026-08-10')])!.code).toBe(51);
    const list = validTeeth([t(51, '2026-08-10', 1), t(51, '2026-08-01', 2), t(11, '2026-01-01', 3)]);
    expect(list).toHaveLength(1);
    expect(list[0].date).toBe('2026-08-01');
    expect(byCode(list).get(51)!.id).toBe(2);
  });

  it('o texto da contagem concorda com o número', () => {
    expect(countText(0)).toBe('Nenhum dente de leite marcado ainda.');
    expect(countText(1)).toBe('1 de 20 dentes de leite.');
    expect(countText(8)).toBe('8 de 20 dentes de leite.');
  });

  it('descreve a idade na data em que o dente apareceu', () => {
    expect(appearedAt('2026-01-10', '2026-07-13')).toBe('com 6 meses e 3 dias');
  });
});
