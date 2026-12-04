// Checklist da maternidade e do enxoval (aba Gestação). A lista fica só neste aparelho.

import { useEffect, useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { CHECKLIST_INTRO } from '../../content/checklist';
import { buildChecklist, checklistTotals, hiddenCount, type ChecklistEntry } from '../../domain/checklist';
import type { ChecklistList } from '../../domain/types';
import { Loading, Section } from '../components';
import { TextField } from '../fields';
import { CheckField } from '../fields';
import { Icon } from '../icons';
import { goBack } from '../router';

const entryKey = (list: ChecklistList, e: ChecklistEntry) => (e.key ? `${list}:${e.key}` : `id:${e.id}`);

export function ChecklistScreen() {
  const state = useLive(() => repos.checklist.list(), []);
  // O toque aparece na hora; o banco confirma logo depois (a lista nova apaga o que estava pendente).
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [drafts, setDrafts] = useState<Partial<Record<ChecklistList, string>>>({});
  useEffect(() => setPending({}), [state.value]);

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Checklist da maternidade</h1>
      </header>
      {state.loading || !state.value ? <Loading /> : <Lists rows={state.value} pending={pending} setPending={setPending} drafts={drafts} setDrafts={setDrafts} />}
    </>
  );
}

function Lists({
  rows,
  pending,
  setPending,
  drafts,
  setDrafts,
}: {
  rows: Parameters<typeof buildChecklist>[0];
  pending: Record<string, boolean>;
  setPending: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  drafts: Partial<Record<ChecklistList, string>>;
  setDrafts: React.Dispatch<React.SetStateAction<Partial<Record<ChecklistList, string>>>>;
}) {
  const groups = buildChecklist(rows).map((g) => {
    const entries = g.entries.map((e) => ({ ...e, done: pending[entryKey(g.list, e)] ?? e.done }));
    return { ...g, entries, done: entries.filter((e) => e.done).length };
  });
  const totals = checklistTotals(groups);
  const firstOpen = groups.find((g) => g.done < g.total)?.list ?? groups[0].list;
  const hidden = hiddenCount(rows);

  const toggle = (list: ChecklistList, e: ChecklistEntry, done: boolean) => {
    setPending((p) => ({ ...p, [entryKey(list, e)]: done }));
    void (e.key ? repos.checklist.setCatalogDone(list, e.key, done) : repos.checklist.setDone(e.id!, done));
  };
  const remove = (list: ChecklistList, e: ChecklistEntry) => void (e.key ? repos.checklist.hideCatalog(list, e.key) : repos.checklist.remove(e.id!));
  const add = async (list: ChecklistList) => {
    const text = drafts[list] ?? '';
    setDrafts((d) => ({ ...d, [list]: '' }));
    await repos.checklist.addCustom(list, text);
  };

  return (
    <>
      <p className="muted">{CHECKLIST_INTRO}</p>
      <div className="card" style={{ gap: 6 }}>
        <p>
          <strong>
            {totals.done} de {totals.total}
          </strong>{' '}
          itens prontos
        </p>
        <progress className="progress" max={Math.max(1, totals.total)} value={totals.done} aria-label={`${totals.done} de ${totals.total} itens do checklist prontos`} />
      </div>

      {groups.map((g) => (
        <Section key={g.list} title={g.title} subtitle={`${g.done} de ${g.total}`} defaultOpen={g.list === firstOpen}>
          {g.hint && (
            <p className="small-text muted" style={{ padding: '0 8px' }}>
              {g.hint}
            </p>
          )}
          {g.entries.length === 0 && (
            <p className="small-text muted" style={{ padding: '0 8px' }}>
              Nenhum item nesta lista. Acrescente os seus abaixo.
            </p>
          )}
          {g.entries.map((e) => (
            <div key={entryKey(g.list, e)} className="check-item">
              <div style={{ flex: 1, minWidth: 0 }}>
                <CheckField label={e.text} checked={e.done} onChange={(done) => toggle(g.list, e, done)} />
                {e.key === 'docs-plano' && (
                  <a className="small-text" href="#/plano-de-parto" style={{ marginLeft: 38 }}>
                    Abrir o plano de parto
                  </a>
                )}
              </div>
              <button type="button" className="icon-btn" aria-label={`Tirar da lista: ${e.text}`} onClick={() => remove(g.list, e)}>
                <Icon name="delete" />
              </button>
            </div>
          ))}
          <form
            className="check-add"
            onSubmit={(ev) => {
              ev.preventDefault();
              void add(g.list);
            }}
          >
            <TextField label={`Novo item: ${g.title}`} value={drafts[g.list] ?? ''} onChange={(v) => setDrafts((d) => ({ ...d, [g.list]: v }))} maxLength={160} />
            <button type="submit" className="btn tonal small" disabled={(drafts[g.list] ?? '').trim() === ''}>
              Adicionar
            </button>
          </form>
        </Section>
      ))}

      {hidden > 0 && (
        <div>
          <button type="button" className="btn outline" onClick={() => void repos.checklist.restoreHidden()}>
            Trazer de volta as sugestões que tirei ({hidden})
          </button>
        </div>
      )}
      <p className="small-text muted">Sugestões comuns, sem valor de regra: confira a lista da sua maternidade e converse com a sua equipe sobre o que levar.</p>
    </>
  );
}
