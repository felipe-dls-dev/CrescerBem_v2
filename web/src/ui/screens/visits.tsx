// Visitas e presentes (Hoje → Visitas e presentes): quem visitou, quando, o presente e se já agradeceu, com a lista do que falta
// agradecer. São nomes de pessoas de fora: ficam só neste aparelho e não vão para o PDF, para os links nem para a busca.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { today } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import type { Visit } from '../../domain/types';
import { VISIT_LIMITS, cleanGift, cleanVisitNotes, cleanWho, thanked, thanksText, toThank, visitErrors } from '../../domain/visits';
import { Card, ConfirmDialog, Dialog, EmptyHint, Loading, Row, Section, showToast } from '../components';
import { useBabyContext } from '../context';
import { CheckField, DateField, TextField } from '../fields';
import { Icon } from '../icons';
import { goBack } from '../router';
import { NoBaby } from './shared';

export function VisitsScreen() {
  const { baby } = useBabyContext();
  const state = useLive(async () => (baby ? repos.visits.list(baby.id!) : null), [baby?.id]);
  const [editing, setEditing] = useState<{ visit: Visit | null } | null>(null);
  const [removing, setRemoving] = useState<Visit | null>(null);

  if (!baby) return <NoBaby>Cadastre o bebê ou a gestação para anotar as visitas.</NoBaby>;
  if (state.loading || !state.value) return <Loading />;

  const pending = toThank(state.value);
  const done = thanked(state.value);

  const row = (v: Visit) => (
    <div role="listitem" key={v.id}>
      <Row
        overline={Formats.date(v.date)}
        headline={v.who}
        support={[v.gift ? `Presente: ${v.gift}` : null, v.notes].filter(Boolean).join(' · ') || undefined}
        trail={
          <>
            <button type="button" className="btn tonal small" onClick={() => void repos.visits.setThanked(v.id!, !v.thanked)}>
              {v.thanked ? 'Ainda não agradeci' : 'Já agradeci'}
              <span className="sr-only">: {v.who}</span>
            </button>
            <button type="button" className="btn text small" onClick={() => setEditing({ visit: v })}>
              Editar<span className="sr-only"> {v.who}</span>
            </button>
            <button type="button" className="btn text small" onClick={() => setRemoving(v)}>
              Apagar<span className="sr-only"> {v.who}</span>
            </button>
          </>
        }
      />
    </div>
  );

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Visitas e presentes</h1>
      </header>
      <p className="muted">Anote quem visitou e o que trouxe, para não esquecer de agradecer. Os nomes ficam só neste aparelho e não vão para o PDF nem para os links.</p>
      <div className="btn-row">
        <button type="button" className="btn" onClick={() => setEditing({ visit: null })}>
          <Icon name="add" size={20} />
          Anotar uma visita
        </button>
      </div>

      <Card tone={pending.length > 0 ? 'primary' : undefined}>
        <h2>Falta agradecer</h2>
        <p role="status">{thanksText(pending.length)}</p>
        {pending.length > 0 && <div role="list">{pending.map(row)}</div>}
      </Card>

      <Section title="Já agradecidas" subtitle={`${done.length} visita(s)`} icon={<Icon name="check" />}>
        {done.length === 0 ? <EmptyHint>As visitas que você marcar como agradecidas aparecem aqui.</EmptyHint> : <div role="list">{done.map(row)}</div>}
      </Section>

      {editing && <VisitDialog initial={editing.visit} babyId={baby.id!} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={removing !== null}
        title="Apagar esta visita?"
        message={removing ? `A visita de ${removing.who} será apagada deste aparelho.` : ''}
        confirmLabel="Apagar"
        danger
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (removing) await repos.visits.remove(removing.id!);
          setRemoving(null);
          showToast('Visita apagada.');
        }}
      />
    </>
  );
}

function VisitDialog({ initial, babyId, onClose }: { initial: Visit | null; babyId: number; onClose: () => void }) {
  const [who, setWho] = useState(initial?.who ?? '');
  const [date, setDate] = useState(initial?.date ?? today());
  const [gift, setGift] = useState(initial?.gift ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [thankedFlag, setThanked] = useState(initial?.thanked ?? false);
  const [problem, setProblem] = useState<string | null>(null);

  const save = async () => {
    const errors = visitErrors({ who, date }, today());
    if (errors.length > 0) return setProblem(errors[0]);
    const ok = await repos.visits.save({ ...(initial ?? {}), babyId, date, who: cleanWho(who)!, gift: cleanGift(gift), notes: cleanVisitNotes(notes), thanked: thankedFlag });
    if (!ok) return setProblem('Confira quem visitou e a data.');
    showToast('Visita salva.');
    onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={initial ? 'Editar visita' : 'Anotar uma visita'}
      actions={
        <>
          <button type="button" className="btn text" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn" onClick={() => void save()}>
            Salvar
          </button>
        </>
      }
    >
      <TextField label="Quem visitou" value={who} onChange={setWho} maxLength={VISIT_LIMITS.who} required autoFocus />
      <DateField label="Data da visita" value={date} onChange={setDate} required max={today()} />
      <TextField label="Presente (opcional)" value={gift} onChange={setGift} maxLength={VISIT_LIMITS.gift} />
      <TextField label="Observação (opcional)" value={notes} onChange={setNotes} maxLength={VISIT_LIMITS.notes} />
      <CheckField label="Já agradeci" checked={thankedFlag} onChange={setThanked} />
      {problem && (
        <p role="alert" style={{ fontWeight: 600 }}>
          {problem}
        </p>
      )}
    </Dialog>
  );
}
