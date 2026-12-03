// Formulário de fralda: xixi, cocô ou os dois; com cocô, a cor e a consistência (opcionais).
// Com fezes claras, depois de salvar aparece o aviso da Caderneta de Saúde da Criança.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { atTime, dateOf, now, timeOf, today } from '../../domain/dates';
import { PALE_STOOL_NOTICE, STOOL_COLOR_NOTE, describeDiaper, diaperAttention, diaperErrors } from '../../domain/diaper';
import { stoolColorLabel, stoolConsistencyLabel } from '../../domain/labels';
import { Texts } from '../../domain/texts';
import { STOOL_COLORS, STOOL_CONSISTENCIES, type Diaper } from '../../domain/types';
import { Dialog, Loading, showToast } from '../components';
import { ChoiceChips, CheckField, DateField, TextField, TimeField } from '../fields';
import { goBack, type FormTarget } from '../router';
import { toastDeleted } from '../undo';
import { FormPage, nz, NeedsBaby, useLoaded } from './common';

export function DiaperForm({ target }: { target: FormTarget }) {
  const { loading, value } = useLoaded(target.id, repos.records.getDiaper);
  if (loading) return <Loading />;
  return <NeedsBaby>{(babyId) => <DiaperBody babyId={babyId} target={target} initial={value} />}</NeedsBaby>;
}

function DiaperBody({ babyId, target, initial }: { babyId: number; target: FormTarget; initial?: Diaper }) {
  const preset = target.preset;
  const [date, setDate] = useState(initial ? dateOf(initial.dateTime) : (target.date ?? today()));
  const [time, setTime] = useState(initial ? timeOf(initial.dateTime) : timeOf(now()));
  const [pee, setPee] = useState(initial?.pee ?? preset !== 'poop');
  const [poop, setPoop] = useState(initial?.poop ?? (preset === 'poop' || preset === 'both'));
  const [color, setColor] = useState(initial?.stoolColor ?? null);
  const [consistency, setConsistency] = useState(initial?.stoolConsistency ?? null);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [notice, setNotice] = useState<string | null>(null);

  const errors = [...diaperErrors(pee, poop), ...(!date ? ['Informe a data.'] : [])];

  return (
    <>
      <FormPage
        title={initial ? 'Editar fralda' : 'Registrar fralda'}
        errors={errors}
        onSave={async () => {
          const item: Diaper = {
            ...(initial ?? {}),
            babyId,
            dateTime: atTime(date, time || '00:00'),
            pee,
            poop,
            stoolColor: poop ? color : null,
            stoolConsistency: poop ? consistency : null,
            notes: nz(notes),
          };
          await repos.records.saveDiaper(item);
          const attention = diaperAttention(item);
          if (attention) {
            setNotice(attention);
            return;
          }
          showToast(`Fralda salva: ${describeDiaper(item)}.`);
          goBack();
        }}
        onDelete={
          initial
            ? async () => {
                toastDeleted('Fralda excluída.', await repos.records.delete('DIAPER', initial.id!));
                goBack();
              }
            : undefined
        }
      >
        <div className="field-row">
          <DateField label="Data" value={date} onChange={setDate} required />
          <TimeField label="Hora" value={time} onChange={setTime} />
        </div>
        <CheckField label="Xixi" checked={pee} onChange={setPee} />
        <CheckField label="Cocô" checked={poop} onChange={setPoop} />
        {poop && (
          <>
            <ChoiceChips legend="Cor das fezes (opcional)" value={color} onChange={setColor} options={STOOL_COLORS.map((c) => ({ value: c, label: stoolColorLabel[c] }))} allowNone />
            <p className="small-text muted">{STOOL_COLOR_NOTE}</p>
            <ChoiceChips
              legend="Consistência (opcional)"
              value={consistency}
              onChange={setConsistency}
              options={STOOL_CONSISTENCIES.map((c) => ({ value: c, label: stoolConsistencyLabel[c] }))}
              allowNone
            />
          </>
        )}
        <TextField label="Observações (opcional)" value={notes} onChange={setNotes} multiline />
      </FormPage>
      <Dialog
        open={notice !== null}
        onClose={goBack}
        title={Texts.ATTENTION_TITLE}
        actions={
          <button type="button" className="btn" onClick={goBack}>
            Entendi
          </button>
        }
      >
        <p style={{ fontWeight: 600 }}>Registro salvo.</p>
        <p>{notice ?? PALE_STOOL_NOTICE}</p>
        <p>{Texts.ATTENTION_ADVICE}</p>
      </Dialog>
    </>
  );
}
