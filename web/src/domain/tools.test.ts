// Ferramentas de Hoje que podem ser escondidas: lista guardada, perfis e o que nunca se esconde. Dados fictícios.

import { describe, expect, it } from 'vitest';
import { TODAY_TOOLS, parseHiddenTools, serializeHiddenTools, toolsFor } from './tools';

describe('lista de ferramentas escondidas', () => {
  it('ida e volta, na ordem do catálogo', () => {
    const hidden = parseHiddenTools('dentes,busca');
    expect([...hidden].sort()).toEqual(['busca', 'dentes']);
    expect(serializeHiddenTools(hidden)).toBe('busca,dentes');
  });

  it('ignora o que o app não conhece, repetidos e espaços; o cartão de emergência nunca entra', () => {
    expect([...parseHiddenTools(' dentes , ,coisa-estranha,dentes,emergencia ')]).toEqual(['dentes']);
    expect(parseHiddenTools(null).size).toBe(0);
    expect(parseHiddenTools('').size).toBe(0);
    expect(TODAY_TOOLS.some((t) => t.id === 'emergencia')).toBe(false);
  });

  it('o catálogo não repete id nem rótulo', () => {
    expect(new Set(TODAY_TOOLS.map((t) => t.id)).size).toBe(TODAY_TOOLS.length);
    expect(new Set(TODAY_TOOLS.map((t) => t.label)).size).toBe(TODAY_TOOLS.length);
  });
});

describe('por perfil', () => {
  it('o bebê vê as suas e as comuns; a mãe vê as dela e as comuns', () => {
    const baby = toolsFor(false).map((t) => t.id);
    const mother = toolsFor(true).map((t) => t.id);
    expect(baby).toEqual(expect.arrayContaining(['cartas', 'dentes', 'livro', 'busca', 'visitas']));
    expect(baby).not.toContain('pos-parto');
    expect(mother).toEqual(expect.arrayContaining(['pos-parto', 'meu-sono', 'busca', 'visitas']));
    expect(mother).not.toContain('dentes');
  });
});
