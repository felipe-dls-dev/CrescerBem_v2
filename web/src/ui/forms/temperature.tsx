// Formulário de temperatura: a medida (°C, na axila), a hora e uma observação.
// Depois de salvar, mostra os sinais de atenção (se houver), com o aviso educativo, como no registro de sintomas.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { atTime, dateOf, now, timeOf, today } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import { Plausibility } from '../../domain/plausibility';
import { temperatureError, temperatureSigns } from '../../domain/temperature';
import { Texts } from '../../domain/texts';
import type { Temperature } from '../../domain/types';
import { ConfirmDialog, Dialog, Loading, showToast } from '../components';
import { useBabyContext } from '../context';
import { DateField, TextField, TimeField } from '../fields';
import { goBack, type FormTarget } from '../router';
import { toastDeleted } from '../undo';
import { FormPage, nz, NeedsBaby, useLoaded } from './common';

export function TemperatureForm({ target }: { target: FormTarget }) {
  const { loading, value } = useLoaded(target.id, repos.records.getTemperature);
  if (loading) return <Loading />;
  return <NeedsBaby>{(babyId) => <TemperatureBody babyId={babyId} target={target} initial={value} />}</NeedsBaby>;
}

function TemperatureBody({ babyId, target, initial }: { babyId: number; target: FormTarget; initial?: Temperature }) {
  const { baby } = useBabyContext();
  const [date, setDate] = useState(initial ? dateOf(initial.dateTime) : (target.date ?? today()));
  const [time, setTime] = useState(initial ? timeOf(initial.dateTime) : timeOf(now()));
  const [value, setValue] = useState(initial ? Formats.decimal(initial.celsius, 1) : '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [signs, setSigns] = useState<string[] | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [showError, setShowError] = useState(false);

  const celsius = Formats.parseDecimal(value);
  const error = temperatureError(value);
  const errors = [error, !date && 'Informe a data.'].filter(Boolean) as string[];

  const persist = async () => {
    const item: Temperature = { ...(initial ?? {}), babyId, dateTime: atTime(date, time || '00:00'), celsius: celsius!, notes: nz(notes) };
    await repos.records.saveTemperature(item);
    // Os sinais de atenção usam a idade do bebê; para a mãe valem só os limites de temperatura.
    const found = temperatureSigns(item.celsius, item.dateTime, baby && !baby.isMother ? baby.birthDate : null);
    if (found.length > 0) {
      setSigns(found);
      return;
    }
    showToast(`Temperatura salva: ${Formats.temperature(item.celsius)}.`);
    goBack();
  };

  return (
    <>
      <FormPage
        title={initial ? 'Editar temperatura' : 'Registrar temperatura'}
        errors={errors}
        onSave={() => {
          setShowError(true);
          const w = celsius !== null ? Plausibility.temperatureWarning(celsius) : null;
          if (w) {
            setWarning(w);
            return;
          }
          return persist();
        }}
        onDelete={
          initial
            ? async () => {
                toastDeleted('Temperatura excluída.', await repos.records.delete('TEMPERATURE', initial.id!));
                goBack();
              }
            : undefined
        }
      >
        <div className="field-row">
          <DateField label="Data" value={date} onChange={setDate} required />
          <TimeField label="Hora" value={time} onChange={setTime} />
        </div>
        <TextField
          label="Temperatura (°C)"
          value={value}
          onChange={setValue}
          inputMode="decimal"
          required
          hint="Medida na axila, ex.: 37,8"
          error={showError ? error : null}
          autoFocus={!initial}
        />
        <TextField label="Observação (opcional)" value={notes} onChange={setNotes} multiline />
      </FormPage>
      <ConfirmDialog
        open={warning !== null}
        title="Temperatura fora do comum"
        message={warning}
        confirmLabel="Salvar mesmo assim"
        cancelLabel="Corrigir"
        onCancel={() => setWarning(null)}
        onConfirm={() => {
          setWarning(null);
          void persist();
        }}
      />
      <Dialog
        open={signs !== null}
        onClose={goBack}
        title={Texts.ATTENTION_TITLE}
        actions={
          <button type="button" className="btn" onClick={goBack}>
            Entendi
          </button>
        }
      >
        <p style={{ fontWeight: 600 }}>Registro salvo.</p>
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          {signs?.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <p>{Texts.ATTENTION_ADVICE}</p>
      </Dialog>
    </>
  );
}
