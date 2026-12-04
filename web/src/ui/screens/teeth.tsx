// Dentes de leite (Hoje → Dentes, perfil do bebê): o desenho da boca e a lista dos 20 dentes, com a data em que cada um apareceu.
// O primeiro dente vai para a Jornada. O app só guarda o que a mãe marcar e não avalia se a criança está no tempo certo.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { today } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import {
  TEETH_DISCLAIMER,
  TEETH_NOTES,
  TOOTH_CODES,
  appearedAt,
  byCode,
  countText,
  firstTooth,
  isUpper,
  toothErrors,
  toothName,
  typicalAge,
  type ToothCode,
} from '../../domain/teeth';
import type { Baby } from '../../domain/types';
import { Card, ConfirmDialog, Dialog, Loading, Row, Section, showToast } from '../components';
import { useBabyContext } from '../context';
import { DateField } from '../fields';
import { Icon } from '../icons';
import { goBack } from '../router';
import { ToothMap } from '../toothMap';
import { NoBaby } from './shared';

export function TeethScreen() {
  const { baby } = useBabyContext();
  const state = useLive(async () => (baby && !baby.isMother ? repos.teeth.list(baby.id!) : null), [baby?.id, baby?.isMother]);
  const [editing, setEditing] = useState<ToothCode | null>(null);
  const [removing, setRemoving] = useState<ToothCode | null>(null);

  if (!baby) return <NoBaby>Cadastre o bebê para marcar os dentes.</NoBaby>;
  if (baby.isMother) return <NoBaby>Os dentes ficam no perfil do bebê. Troque para o perfil do bebê no topo da tela.</NoBaby>;
  if (state.loading || !state.value) return <Loading />;

  const teeth = state.value;
  const marked = byCode(teeth);
  const first = firstTooth(teeth);
  const erupted = new Set(marked.keys());

  const row = (code: ToothCode) => {
    const tooth = marked.get(code);
    const age = typicalAge(code);
    return (
      <div role="listitem" key={code}>
        <Row
          headline={toothName(code)}
          support={
            tooth ? (
              <>
                Apareceu em {Formats.date(tooth.date)}, {appearedAt(baby.birthDate, tooth.date)}.
              </>
            ) : (
              [`Ainda não apareceu.`, age].filter(Boolean).join(' ')
            )
          }
          trail={
            <>
              <button type="button" className="btn tonal small" onClick={() => setEditing(code)}>
                {tooth ? 'Mudar a data' : 'Marcar'}
                <span className="sr-only">: {toothName(code)}</span>
              </button>
              {tooth && (
                <button type="button" className="btn text small" onClick={() => setRemoving(code)}>
                  Desmarcar<span className="sr-only">: {toothName(code)}</span>
                </button>
              )}
            </>
          }
        />
      </div>
    );
  };

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Dentes de leite</h1>
      </header>
      <p className="muted">Marque a data em que cada dentinho de {baby.name} apareceu. Cada criança tem o seu tempo.</p>

      <Card tone={first ? 'primary' : undefined}>
        <h2>{countText(teeth.length)}</h2>
        {first ? (
          <p>
            Primeiro dente: {Formats.date(first.date)}, {appearedAt(baby.birthDate, first.date)}. Ele aparece na Jornada.
          </p>
        ) : (
          <p className="muted">Quando o primeiro dente aparecer, marque aqui. Ele vai para a Jornada.</p>
        )}
        <ToothMap erupted={erupted} onPick={setEditing} />
      </Card>

      <Section title="Dentes de cima" subtitle={`${TOOTH_CODES.filter((c) => isUpper(c) && marked.has(c)).length} de 10`} icon={<Icon name="baby" />} defaultOpen>
        <div role="list">{TOOTH_CODES.filter(isUpper).map(row)}</div>
      </Section>
      <Section title="Dentes de baixo" subtitle={`${TOOTH_CODES.filter((c) => !isUpper(c) && marked.has(c)).length} de 10`} icon={<Icon name="baby" />}>
        <div role="list">{TOOTH_CODES.filter((c) => !isUpper(c)).map(row)}</div>
      </Section>

      <Section title="O que dizem as fontes oficiais" icon={<Icon name="info" />}>
        <ul>
          {TEETH_NOTES.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
        <p className="small-text muted">{TEETH_DISCLAIMER}</p>
      </Section>

      {editing !== null && <ToothDialog code={editing} baby={baby} currentDate={marked.get(editing)?.date ?? null} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={removing !== null}
        title="Desmarcar este dente?"
        message={removing !== null ? `A data do dente “${toothName(removing)}” será apagada. Você pode marcar de novo depois.` : ''}
        confirmLabel="Desmarcar"
        danger
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (removing !== null) await repos.teeth.unmark(baby.id!, removing);
          setRemoving(null);
          showToast('Dente desmarcado.');
        }}
      />
    </>
  );
}

function ToothDialog({ code, baby, currentDate, onClose }: { code: ToothCode; baby: Baby; currentDate: string | null; onClose: () => void }) {
  const [date, setDate] = useState(currentDate ?? today());
  const [problem, setProblem] = useState<string | null>(null);

  const save = async () => {
    const errors = toothErrors({ date }, baby.birthDate, today());
    if (errors.length > 0) return setProblem(errors[0]);
    const ok = await repos.teeth.mark(baby.id!, code, date);
    if (!ok) return setProblem('Confira a data.');
    showToast('Dente marcado.');
    onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={toothName(code)}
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
      <DateField label="Dia em que apareceu" value={date} onChange={setDate} required min={baby.birthDate} max={today()} />
      {typicalAge(code) && <p className="small-text muted">{typicalAge(code)} Cada criança tem o seu tempo.</p>}
      {problem && (
        <p role="alert" style={{ fontWeight: 600 }}>
          {problem}
        </p>
      )}
    </Dialog>
  );
}
