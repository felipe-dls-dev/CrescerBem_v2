// Checklist da maternidade e do enxoval: junta as sugestões do catálogo com o que a mãe marcou, tirou ou acrescentou.

import { CHECKLIST_DEFS } from '../content/checklist';
import type { ChecklistItem, ChecklistList } from './types';

export interface ChecklistEntry {
  /** Linha no banco: ausente numa sugestão que ainda não foi tocada. */
  id?: number;
  /** Sugestão do catálogo. */
  key?: string;
  text: string;
  done: boolean;
  custom: boolean;
}

export interface ChecklistGroup {
  list: ChecklistList;
  title: string;
  hint?: string;
  entries: ChecklistEntry[];
  done: number;
  total: number;
}

/** As quatro listas, na ordem do catálogo: sugestões (menos as tiradas) e depois os itens da mãe. */
export function buildChecklist(rows: ChecklistItem[]): ChecklistGroup[] {
  return CHECKLIST_DEFS.map((def) => {
    const own = rows.filter((r) => r.list === def.list);
    const byKey = new Map(own.filter((r) => r.key).map((r) => [r.key!, r]));
    const suggestions: ChecklistEntry[] = def.items.flatMap((item) => {
      const row = byKey.get(item.key);
      if (row?.hidden) return [];
      return [{ id: row?.id, key: item.key, text: item.text, done: row?.done ?? false, custom: false }];
    });
    const custom: ChecklistEntry[] = own
      .filter((r) => !r.key && r.text && r.text.trim() !== '')
      .sort((a, b) => (a.id ?? 0) - (b.id ?? 0))
      .map((r) => ({ id: r.id, text: r.text!.trim(), done: r.done, custom: true }));
    const entries = [...suggestions, ...custom];
    return { list: def.list, title: def.title, hint: def.hint, entries, done: entries.filter((e) => e.done).length, total: entries.length };
  });
}

export function checklistTotals(groups: ChecklistGroup[]): { done: number; total: number } {
  return { done: groups.reduce((n, g) => n + g.done, 0), total: groups.reduce((n, g) => n + g.total, 0) };
}

/** Sugestões que a mãe tirou da lista e que ainda dá para trazer de volta. */
export const hiddenCount = (rows: ChecklistItem[]): number => rows.filter((r) => r.key && r.hidden).length;
