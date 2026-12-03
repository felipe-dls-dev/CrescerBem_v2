import { describe, expect, it } from 'vitest';
import { allergyWarning, cleanAllergy, describeAllergy, hasAllergy, matchAllergies, normalizeText, sortedAllergies, ALLERGY_NAME_MAX } from './allergy';
import type { Allergy } from './types';

const allergy = (id: number, name: string, kind: Allergy['kind'] = 'MEDICATION', reaction?: string): Allergy => ({ id, babyId: 1, kind, name, reaction });

describe('alergias', () => {
  it('normaliza o texto: sem acento, minúsculas e sem espaços sobrando', () => {
    expect(normalizeText('  Penicilína   V ')).toBe('penicilina v');
    expect(normalizeText('ÁGUA de côco')).toBe('agua de coco');
  });

  it('limpa a entrada: nome vazio não vale, tamanho máximo, reação opcional', () => {
    expect(cleanAllergy({ kind: 'FOOD', name: '   ' })).toBeNull();
    expect(cleanAllergy({ kind: 'FOOD', name: '  Leite   de vaca ', reaction: '  manchas  na pele ' })).toEqual({ kind: 'FOOD', name: 'Leite de vaca', reaction: 'manchas na pele' });
    expect(cleanAllergy({ kind: 'OTHER', name: 'Látex', reaction: '   ' })?.reaction).toBeNull();
    expect(cleanAllergy({ kind: 'OTHER', name: 'x'.repeat(200) })?.name).toHaveLength(ALLERGY_NAME_MAX);
  });

  it('repetida: mesmo tipo e nome, sem diferença de maiúsculas ou acentos', () => {
    const list = [allergy(1, 'Penicilina'), allergy(2, 'Ovo', 'FOOD')];
    expect(hasAllergy(list, { kind: 'MEDICATION', name: 'PENICILINA' })).toBe(true);
    expect(hasAllergy(list, { kind: 'FOOD', name: 'penicilina' })).toBe(false); // outro tipo
    expect(hasAllergy(list, { kind: 'MEDICATION', name: 'Penicilina' }, 1)).toBe(false); // o próprio item
    expect(hasAllergy([allergy(3, 'Côco', 'FOOD')], { kind: 'FOOD', name: 'coco' })).toBe(true);
  });

  it('casa o nome digitado com a alergia anotada, nos dois sentidos, e só no tipo certo (ou "Outra")', () => {
    const list = [allergy(1, 'Penicilina'), allergy(2, 'Ovo', 'FOOD'), allergy(3, 'Látex', 'OTHER'), allergy(4, 'Dipirona')];
    expect(matchAllergies(list, 'Penicilina V 500 mg', 'MEDICATION').map((a) => a.id)).toEqual([1]);
    expect(matchAllergies(list, 'PENICILINA', 'MEDICATION').map((a) => a.id)).toEqual([1]);
    expect(matchAllergies(list, 'penici', 'MEDICATION').map((a) => a.id)).toEqual([1]); // digitou só o começo
    expect(matchAllergies(list, 'Papinha de ovo', 'FOOD').map((a) => a.id)).toEqual([2]);
    expect(matchAllergies(list, 'ovo', 'MEDICATION')).toEqual([]); // alimento não avisa em remédio
    expect(matchAllergies(list, 'luvas de látex', 'FOOD').map((a) => a.id)).toEqual([3]); // "Outra" vale para os dois
    expect(matchAllergies(list, 'Paracetamol', 'MEDICATION')).toEqual([]);
  });

  it('texto curto demais não casa (evita falso aviso)', () => {
    expect(matchAllergies([allergy(1, 'Ovo', 'FOOD')], 'ov', 'FOOD')).toEqual([]);
    expect(matchAllergies([allergy(1, 'Ovo', 'FOOD')], '', 'FOOD')).toEqual([]);
    expect(matchAllergies([allergy(1, 'Ov', 'FOOD')], 'ovo de codorna', 'FOOD')).toEqual([]); // nome anotado com 2 letras
  });

  it('o aviso repete o que foi anotado e manda conferir com o profissional, sem dizer o que fazer', () => {
    const w = allergyWarning([allergy(1, 'Penicilina')], false);
    expect(w).toContain('Foi anotada alergia a Penicilina');
    expect(w).toContain('Confira com o pediatra ou o profissional de saúde antes de usar');
    expect(allergyWarning([allergy(1, 'Penicilina')], true)).toContain('Você anotou alergia a Penicilina');
    expect(allergyWarning([allergy(2, 'Ovo', 'FOOD')], false)).toContain('antes de oferecer');
    expect(w).not.toMatch(/não use|pare de|proibid|perigo/i);
  });

  it('texto da lista e ordem por nome', () => {
    expect(describeAllergy(allergy(1, 'Penicilina', 'MEDICATION', 'manchas'))).toBe('Remédio · reação: manchas');
    expect(describeAllergy(allergy(1, 'Ovo', 'FOOD'))).toBe('Alimento');
    expect(sortedAllergies([allergy(1, 'Ovo', 'FOOD'), allergy(2, 'Ácaro', 'OTHER'), allergy(3, 'Dipirona')]).map((a) => a.name)).toEqual(['Ácaro', 'Dipirona', 'Ovo']);
  });
});
