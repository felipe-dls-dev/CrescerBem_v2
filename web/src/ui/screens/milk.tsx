// Ordenha e estoque de leite (Saúde → Ordenha e estoque, perfil da mãe): anota quando ordenhou, onde guardou e mostra o que
// vence primeiro, com os prazos do Guia Alimentar para Crianças Brasileiras Menores de 2 Anos (Ministério da Saúde). O app só
// calcula a validade com esses prazos: nunca diz que um leite "está bom".

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { atTime, now, timeOf, today } from '../../domain/dates';
import { Formats, plural } from '../../domain/formats';
import { MILK_GUIDE, MILK_SOURCE, describeMilk, milkErrors, milkSideLabel, milkStatus, milkStatusLabel, milkStock, milkStorageLabel, timeLeftText } from '../../domain/milk';
import { MILK_SIDES, MILK_STORAGES, MOTHER_OWNER, type MilkExpression, type MilkSide, type MilkStorage } from '../../domain/types';
import { Card, ConfirmDialog, Dialog, EmptyHint, Loading, Row, Section, showToast } from '../components';
import { useBabyContext } from '../context';
import { ChoiceChips, DateField, TextField, TimeField } from '../fields';
import { Icon } from '../icons';
import { goBack } from '../router';
import { NoBaby } from './shared';

export function MilkScreen() {
  const { baby } = useBabyContext();
  const state = useLive(async () => ({ mother: (await repos.mother.get()) ?? null, list: await repos.milk.list(MOTHER_OWNER) }), []);
  const [editing, setEditing] = useState<{ item: MilkExpression | null } | null>(null);
  const [removing, setRemoving] = useState<MilkExpression | null>(null);

  if (state.loading || !state.value) return <Loading />;
  const { mother, list } = state.value;
  if (!mother) return <NoBaby>A ordenha e o estoque de leite são do seu perfil. Cadastre a gestação para usar.</NoBaby>;
  if (!baby?.isMother) return <NoBaby>A ordenha e o estoque de leite são do seu perfil. Troque para o seu perfil (a mãe) no topo da tela.</NoBaby>;

  const at = now();
  const stock = milkStock(list, at);
  const history = list.filter((e) => ['USED', 'DISCARDED', 'IMMEDIATE'].includes(milkStatus(e, at)));

  const actions = (e: MilkExpression) => (
    <>
      <button type="button" className="btn tonal small" onClick={async () => { await repos.milk.markUsed(e.id!); showToast('Baixa dada no estoque.'); }}>
        Usei<span className="sr-only"> {describeMilk(e)}</span>
      </button>
      <button type="button" className="btn text small" onClick={async () => { await repos.milk.markDiscarded(e.id!); showToast('Marcado como descartado.'); }}>
        Descartei<span className="sr-only"> {describeMilk(e)}</span>
      </button>
      <button type="button" className="btn text small" onClick={() => setEditing({ item: e })}>
        Editar<span className="sr-only"> {describeMilk(e)}</span>
      </button>
    </>
  );

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Ordenha e estoque</h1>
      </header>
      <p className="muted">Anote quando ordenhou e onde guardou. O app calcula até quando vale com os prazos do Ministério da Saúde e mostra o que usar primeiro. Ele não diz se um leite está bom: na dúvida, descarte.</p>

      <div className="btn-row">
        <button type="button" className="btn" onClick={() => setEditing({ item: null })}>
          <Icon name="add" size={20} />
          Anotar ordenha
        </button>
      </div>

      <Card tone="primary">
        <h2>No estoque</h2>
        <p>
          <strong>{stock.totalMl} ml</strong> em {plural(stock.available.length, 'frasco ou ordenha', 'frascos ou ordenhas')}.
        </p>
        <p className="small-text">
          Geladeira: {stock.fridgeMl} ml · Congelador ou freezer: {stock.freezerMl} ml
        </p>
        {stock.soon.length > 0 && (
          <p role="status" style={{ fontWeight: 600 }}>
            {plural(stock.soon.length, 'ordenha vence', 'ordenhas vencem')} nas próximas 24 horas: use primeiro.
          </p>
        )}
      </Card>

      {stock.expired.length > 0 && (
        <Card tone="warn">
          <h2>Venceram</h2>
          <p className="small-text">Segundo o guia, se o leite ultrapassar os prazos de armazenamento, deve ser descartado.</p>
          <div role="list">
            {stock.expired.map((e) => (
              <div role="listitem" key={e.id}>
                <Row headline={describeMilk(e)} support={timeLeftText(e, at)} trail={<button type="button" className="btn small" onClick={async () => { await repos.milk.markDiscarded(e.id!); showToast('Marcado como descartado.'); }}>Descartei<span className="sr-only"> {describeMilk(e)}</span></button>} />
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card>
        <h2>Use primeiro</h2>
        {stock.available.length === 0 ? (
          <EmptyHint>Nada no estoque. Toque em “Anotar ordenha” depois de ordenhar.</EmptyHint>
        ) : (
          <div role="list">
            {stock.available.map((e, i) => (
              <div role="listitem" key={e.id}>
                <Row overline={i === 0 ? 'Use primeiro' : undefined} headline={describeMilk(e)} support={`${timeLeftText(e, at)}${e.notes ? ` · ${e.notes}` : ''}`} />
                <div className="btn-row" style={{ padding: '0 8px 8px' }}>
                  {actions(e)}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Section title="Como guardar e oferecer" subtitle="O que diz o Guia Alimentar" icon={<Icon name="food" />}>
        <div className="pad">
          <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8 }}>
            {MILK_GUIDE.map((t) => (
              <li key={t} style={{ overflowWrap: 'anywhere' }}>
                {t}
              </li>
            ))}
          </ul>
          <p className="small-text muted">Fonte: {MILK_SOURCE}.</p>
        </div>
      </Section>

      <Section title="Histórico" subtitle={`${history.length} usada(s), descartada(s) ou de uso imediato`} icon={<Icon name="report" />}>
        {history.length === 0 ? (
          <EmptyHint>O que você usar ou descartar aparece aqui.</EmptyHint>
        ) : (
          <div role="list">
            {history.map((e) => (
              <div role="listitem" key={e.id}>
                <Row
                  overline={milkStatusLabel[milkStatus(e, at)]}
                  headline={describeMilk(e)}
                  trail={
                    <>
                      <button type="button" className="btn text small" onClick={() => void repos.milk.reopen(e.id!)}>
                        Voltar ao estoque<span className="sr-only"> {describeMilk(e)}</span>
                      </button>
                      <button type="button" className="btn text small" onClick={() => setRemoving(e)}>
                        Apagar<span className="sr-only"> {describeMilk(e)}</span>
                      </button>
                    </>
                  }
                />
              </div>
            ))}
          </div>
        )}
      </Section>

      {editing && <MilkDialog initial={editing.item} onClose={() => setEditing(null)} onDelete={editing.item ? () => { setRemoving(editing.item); setEditing(null); } : undefined} />}

      <ConfirmDialog
        open={removing !== null}
        title="Apagar esta ordenha?"
        message={removing ? `${describeMilk(removing)} será apagada deste aparelho.` : ''}
        confirmLabel="Apagar"
        danger
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (removing) await repos.milk.remove(removing.id!);
          setRemoving(null);
          showToast('Ordenha apagada.');
        }}
      />
    </>
  );
}

function MilkDialog({ initial, onClose, onDelete }: { initial: MilkExpression | null; onClose: () => void; onDelete?: () => void }) {
  const [ml, setMl] = useState(initial ? String(initial.ml) : '');
  const [side, setSide] = useState<MilkSide>(initial?.side ?? 'BOTH');
  const [storage, setStorage] = useState<MilkStorage>(initial?.storage ?? 'FRIDGE');
  const [date, setDate] = useState(initial ? initial.dateTime.slice(0, 10) : today());
  const [time, setTime] = useState(initial ? timeOf(initial.dateTime) : timeOf(now()));
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [problem, setProblem] = useState<string | null>(null);

  const save = async () => {
    const value = Formats.parseInt(ml);
    const errors = milkErrors(value);
    if (errors.length > 0) return setProblem(errors[0]);
    if (!date) return setProblem('Informe a data.');
    if (date > today()) return setProblem('A data não pode estar no futuro.');
    const ok = await repos.milk.save({ ...(initial ?? {}), babyId: MOTHER_OWNER, dateTime: atTime(date, time || '00:00'), side, ml: value as number, storage, notes: notes.trim() || null });
    if (!ok) return setProblem('Confira os ml.');
    showToast('Ordenha salva.');
    onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={initial ? 'Editar ordenha' : 'Anotar ordenha'}
      actions={
        <>
          {onDelete && (
            <button type="button" className="btn text" onClick={onDelete}>
              Apagar
            </button>
          )}
          <button type="button" className="btn text" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn" onClick={() => void save()}>
            Salvar
          </button>
        </>
      }
    >
      <TextField label="Quantos ml" value={ml} onChange={setMl} inputMode="numeric" maxLength={4} required autoFocus />
      <ChoiceChips legend="Lado" value={side} onChange={(v) => v && setSide(v)} options={MILK_SIDES.map((s) => ({ value: s, label: milkSideLabel[s] }))} />
      <ChoiceChips legend="Onde guardou" value={storage} onChange={(v) => v && setStorage(v)} options={MILK_STORAGES.map((s) => ({ value: s, label: milkStorageLabel[s] }))} />
      <div className="field-row">
        <DateField label="Data da ordenha" value={date} onChange={setDate} required max={today()} />
        <TimeField label="Hora" value={time} onChange={setTime} />
      </div>
      <TextField label="Observação (opcional)" value={notes} onChange={setNotes} maxLength={200} />
      {storage === 'NOW' && <p className="small-text muted">Uso imediato não entra no estoque: fica só no histórico.</p>}
      {problem && (
        <p role="alert" style={{ fontWeight: 600 }}>
          {problem}
        </p>
      )}
    </Dialog>
  );
}
