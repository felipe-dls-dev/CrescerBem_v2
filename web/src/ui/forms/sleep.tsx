// Formulário de sono: da hora em que dormiu à hora em que acordou. O sono em andamento usa o cronômetro.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { atTime, dateOf, now, plusMinutes, timeOf } from '../../domain/dates';
import { describeSleep, sleepErrors } from '../../domain/sleep';
import type { Sleep } from '../../domain/types';
import { Loading, showToast } from '../components';
import { DateField, TextField, TimeField } from '../fields';
import { goBack, type FormTarget } from '../router';
import { toastDeleted } from '../undo';
import { FormPage, nz, NeedsBaby, useLoaded } from './common';

export function SleepForm({ target }: { target: FormTarget }) {
  const { loading, value } = useLoaded(target.id, repos.records.getSleep);
  if (loading) return <Loading />;
  return <NeedsBaby>{(babyId) => <SleepBody babyId={babyId} target={target} initial={value} />}</NeedsBaby>;
}

function SleepBody({ babyId, target, initial }: { babyId: number; target: FormTarget; initial?: Sleep }) {
  // Sono novo: termina agora e começou uma hora antes (é só um ponto de partida para ajustar).
  const end0 = initial?.end ?? now();
  const start0 = initial?.start ?? plusMinutes(end0, -60);
  const [startDate, setStartDate] = useState(target.date && !initial ? target.date : dateOf(start0));
  const [startTime, setStartTime] = useState(timeOf(start0));
  const [endDate, setEndDate] = useState(target.date && !initial ? target.date : dateOf(end0));
  const [endTime, setEndTime] = useState(timeOf(end0));
  const [notes, setNotes] = useState(initial?.notes ?? '');

  const start = startDate && startTime ? atTime(startDate, startTime) : null;
  const end = endDate && endTime ? atTime(endDate, endTime) : null;
  const errors = sleepErrors(start, end);

  return (
    <FormPage
      title={initial ? 'Editar sono' : 'Registrar sono'}
      errors={errors}
      onSave={async () => {
        await repos.records.saveSleep({ ...(initial ?? {}), babyId, start: start!, end: end!, notes: nz(notes) });
        showToast(`Sono salvo: ${describeSleep({ babyId, start: start!, end: end! })}.`);
        goBack();
      }}
      onDelete={
        initial
          ? async () => {
              toastDeleted('Sono excluído.', await repos.records.delete('SLEEP', initial.id!));
              goBack();
            }
          : undefined
      }
    >
      <div className="field-row">
        <DateField label="Data em que dormiu" value={startDate} onChange={setStartDate} required />
        <TimeField label="Hora em que dormiu" value={startTime} onChange={setStartTime} required />
      </div>
      <div className="field-row">
        <DateField label="Data em que acordou" value={endDate} onChange={setEndDate} required />
        <TimeField label="Hora em que acordou" value={endTime} onChange={setEndTime} required />
      </div>
      <TextField label="Observação (opcional)" value={notes} onChange={setNotes} multiline />
    </FormPage>
  );
}
