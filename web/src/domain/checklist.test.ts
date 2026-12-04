import { describe, expect, it } from 'vitest';
import { CHECKLIST_DEFS } from '../content/checklist';
import { buildChecklist, checklistTotals, hiddenCount } from './checklist';
import { CHECKLIST_LISTS, type ChecklistItem } from './types';

const row = (patch: Partial<ChecklistItem> & Pick<ChecklistItem, 'list'>, id = 1): ChecklistItem => ({ id, done: false, ...patch });

describe('catálogo do checklist', () => {
  it('tem as quatro listas, na ordem, com chaves únicas e textos simples', () => {
    expect(CHECKLIST_DEFS.map((d) => d.list)).toEqual([...CHECKLIST_LISTS]);
    const keys = CHECKLIST_DEFS.flatMap((d) => d.items.map((i) => i.key));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBeGreaterThan(20);
    expect(CHECKLIST_DEFS.every((d) => d.items.every((i) => i.text.length > 5))).toBe(true);
  });
});

describe('montar o checklist', () => {
  it('sem nenhuma linha no banco, mostra todas as sugestões desmarcadas', () => {
    const groups = buildChecklist([]);
    expect(groups).toHaveLength(5); // as quatro listas da maternidade e a da volta ao trabalho
    const total = CHECKLIST_DEFS.reduce((n, d) => n + d.items.length, 0);
    expect(checklistTotals(groups)).toEqual({ done: 0, total });
    expect(groups[0].entries[0]).toMatchObject({ key: 'docs-id', done: false, custom: false });
    expect(groups[0].entries[0].id).toBeUndefined();
  });

  it('o que a mãe marcou, tirou e acrescentou entra na lista certa e nos totais', () => {
    const rows = [
      row({ list: 'DOCUMENTS', key: 'docs-id', done: true }, 1),
      row({ list: 'DOCUMENTS', key: 'docs-sus', hidden: true }, 2),
      row({ list: 'HOME', text: '  Comprar berço  ', done: true }, 3),
      row({ list: 'HOME', text: 'Pintar o quarto' }, 4),
      row({ list: 'MOTHER_BAG', text: '   ' }, 5), // vazio não aparece
    ];
    const [docs, mother, , home] = buildChecklist(rows);
    expect(docs.entries.find((e) => e.key === 'docs-id')).toMatchObject({ id: 1, done: true });
    expect(docs.entries.some((e) => e.key === 'docs-sus')).toBe(false);
    expect(docs.total).toBe(5);
    expect(docs.done).toBe(1);
    expect(mother.entries.some((e) => e.custom)).toBe(false);
    expect(home.entries.slice(-2).map((e) => [e.text, e.done, e.custom])).toEqual([['Comprar berço', true, true], ['Pintar o quarto', false, true]]);
    expect(home.done).toBe(1);
    expect(hiddenCount(rows)).toBe(1);
  });

  it('itens próprios ficam em ordem de criação e chaves desconhecidas do catálogo são ignoradas', () => {
    const rows = [row({ list: 'HOME', text: 'B' }, 9), row({ list: 'HOME', text: 'A' }, 3), row({ list: 'HOME', key: 'nao-existe', done: true }, 4)];
    const home = buildChecklist(rows)[3];
    expect(home.entries.filter((e) => e.custom).map((e) => e.text)).toEqual(['A', 'B']);
    expect(home.entries.some((e) => e.key === 'nao-existe')).toBe(false);
    expect(home.done).toBe(0);
  });
});
