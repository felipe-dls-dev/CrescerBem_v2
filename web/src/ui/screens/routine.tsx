// Tela da rotina diária: montar a lista de hábitos (acrescentar, renomear, mudar a ordem, esconder, apagar)
// e ver os últimos 7 dias. Texto livre da mãe; o app não sugere nada clínico.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { dayOfWeek, plusDays, today } from '../../domain/dates';
import { Formats, WEEKDAY_NAMES } from '../../domain/formats';
import { ROUTINE_ITEMS_MAX, ROUTINE_SUGGESTIONS, ROUTINE_TEXT_MAX, hasRoutineItem, routineWeek } from '../../domain/routine';
import type { RoutineItem } from '../../domain/types';
import { Card, ConfirmDialog, Dialog, Loading, Section, showToast } from '../components';
import { useBabyContext } from '../context';
import { TextField } from '../fields';
import { Icon } from '../icons';
import { goBack } from '../router';
import { NoBaby } from './shared';

export function RoutineScreen() {
  const { baby } = useBabyContext();
  const day = today();
  const state = useLive(async () => {
    if (!baby) return null;
    const items = await repos.routine.items(baby.id!);
    const checks = await repos.routine.checks(baby.id!, plusDays(day, -6), day);
    return { items, checks };
  }, [baby?.id, day]);
  const [text, setText] = useState('');
  const [renaming, setRenaming] = useState<{ item: RoutineItem; text: string } | null>(null);
  const [removing, setRemoving] = useState<RoutineItem | null>(null);

  if (!baby) return <NoBaby>Cadastre o perfil para montar a rotina.</NoBaby>;
  if (state.loading || !state.value) return <Loading />;
  const { items, checks } = state.value;
  const suggestions = (baby.isMother ? ROUTINE_SUGGESTIONS.mother : ROUTINE_SUGGESTIONS.baby).filter((s) => !hasRoutineItem(items, s));
  const full = items.length >= ROUTINE_ITEMS_MAX;

  const add = async (value: string) => {
    const id = await repos.routine.add(baby.id!, value);
    if (id === null) {
      showToast(full ? `A lista aceita até ${ROUTINE_ITEMS_MAX} hábitos.` : 'Digite um hábito que ainda não está na lista.');
      return;
    }
    setText('');
  };

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Rotina do dia</h1>
      </header>
      <p className="small-text">
        Escolha os hábitos que {baby.isMother ? 'você quer acompanhar' : `fazem parte do dia de ${baby.name}`}. Eles aparecem em Hoje para marcar. Remédios e vitaminas continuam em
        Saúde → Medicações, com horário.
      </p>

      <Card>
        <h2>Novo hábito</h2>
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            void add(text);
          }}
        >
          <TextField label="Hábito" value={text} onChange={setText} maxLength={ROUTINE_TEXT_MAX} hint={`Até ${ROUTINE_TEXT_MAX} letras.`} />
          <div className="btn-row">
            <button type="submit" className="btn" disabled={full}>
              Adicionar
            </button>
          </div>
        </form>
        {suggestions.length > 0 && !full && (
          <div role="group" aria-label="Ideias para começar">
            <p className="small-text muted">Ideias para começar:</p>
            <div className="btn-row">
              {suggestions.map((s) => (
                <button key={s} type="button" className="btn tonal small" onClick={() => void add(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
      </Card>

      {items.length === 0 ? (
        <p className="empty">Nenhum hábito ainda.</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>
          {items.map((item, index) => (
            <li key={item.id}>
              <Card>
                <p style={{ overflowWrap: 'anywhere', fontWeight: 600 }}>
                  {item.text}
                  {!item.active && <span className="muted"> (escondido)</span>}
                </p>
                <div className="btn-row">
                  <button type="button" className="btn tonal small" disabled={index === 0} aria-label={`Subir ${item.text}`} onClick={() => void repos.routine.move(item.id!, -1)}>
                    Subir
                  </button>
                  <button
                    type="button"
                    className="btn tonal small"
                    disabled={index === items.length - 1}
                    aria-label={`Descer ${item.text}`}
                    onClick={() => void repos.routine.move(item.id!, 1)}
                  >
                    Descer
                  </button>
                  <button type="button" className="btn tonal small" aria-label={`Renomear ${item.text}`} onClick={() => setRenaming({ item, text: item.text })}>
                    Renomear
                  </button>
                  <button
                    type="button"
                    className="btn tonal small"
                    aria-label={`${item.active ? 'Esconder' : 'Mostrar'} ${item.text}`}
                    onClick={() => void repos.routine.setActive(item.id!, !item.active)}
                  >
                    {item.active ? 'Esconder' : 'Mostrar'}
                  </button>
                  <button type="button" className="btn danger-outline small" aria-label={`Apagar ${item.text}`} onClick={() => setRemoving(item)}>
                    Apagar
                  </button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {items.length > 0 && (
        <Section title="Últimos 7 dias" subtitle="O que foi marcado em cada dia" icon={<Icon name="calendar" />} defaultOpen>
          <div style={{ overflowX: 'auto', padding: '0 8px 8px' }}>
            <table className="routine-week">
              <caption className="sr-only">Hábitos marcados nos últimos 7 dias</caption>
              <thead>
                <tr>
                  <th scope="col">Hábito</th>
                  {routineWeek(items, checks, day, 7)[0].days.map((d) => (
                    <th scope="col" key={d.date}>
                      <span className="sr-only">{Formats.longDate(d.date)}</span>
                      <span aria-hidden="true">{WEEKDAY_NAMES[dayOfWeek(d.date)].slice(0, 3)}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {routineWeek(items, checks, day, 7).map((row) => (
                  <tr key={row.item.id}>
                    <th scope="row">{row.item.text}</th>
                    {row.days.map((d) => (
                      <td key={d.date}>
                        <span aria-hidden="true">{d.done ? '✓' : '–'}</span>
                        <span className="sr-only">{d.done ? 'feito' : 'não feito'}</span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      <Dialog
        open={renaming !== null}
        onClose={() => setRenaming(null)}
        title="Renomear hábito"
        actions={
          <>
            <button type="button" className="btn text" onClick={() => setRenaming(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn"
              onClick={async () => {
                const ok = renaming ? await repos.routine.rename(renaming.item.id!, renaming.text) : false;
                if (ok) setRenaming(null);
                else showToast('Digite um nome que ainda não está na lista.');
              }}
            >
              Salvar
            </button>
          </>
        }
      >
        <TextField label="Hábito" value={renaming?.text ?? ''} onChange={(v) => setRenaming((r) => (r ? { ...r, text: v } : r))} maxLength={ROUTINE_TEXT_MAX} autoFocus />
      </Dialog>
      <ConfirmDialog
        open={removing !== null}
        title="Apagar este hábito?"
        message={removing ? `“${removing.text}” e todo o histórico dele serão apagados deste aparelho. Se quiser só tirar de Hoje, use Esconder.` : null}
        confirmLabel="Apagar"
        danger
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          const target = removing;
          setRemoving(null);
          if (target) await repos.routine.remove(target.id!);
          showToast('Hábito apagado.');
        }}
      />
    </>
  );
}
