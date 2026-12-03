// Formulário de atividade (barriga para baixo; mais adiante, exercício do assoalho pélvico): da hora em que
// começou à hora em que terminou. A sessão em andamento usa o cronômetro.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { TUMMY_SLEEP_WARNING, activityErrors, activityLabel, describeActivity } from '../../domain/activity';
import { atTime, dateOf, now, plusMinutes, timeOf } from '../../domain/dates';
import { ACTIVITY_KINDS, type Activity, type ActivityKind } from '../../domain/types';
import { Loading, showToast } from '../components';
import { DateField, TextField, TimeField } from '../fields';
import { goBack, type FormTarget } from '../router';
import { toastDeleted } from '../undo';
import { FormPage, nz, NeedsBaby, useLoaded } from './common';

export function ActivityForm({ target }: { target: FormTarget }) {
  const { loading, value } = useLoaded(target.id, repos.records.getActivity);
  if (loading) return <Loading />;
  return <NeedsBaby>{(babyId) => <ActivityBody babyId={babyId} target={target} initial={value} />}</NeedsBaby>;
}

function ActivityBody({ babyId, target, initial }: { babyId: number; target: FormTarget; initial?: Activity }) {
  const kind: ActivityKind = initial?.kind ?? ACTIVITY_KINDS.find((k) => k === target.preset) ?? 'TUMMY_TIME';
  // Sessão nova: termina agora e começou 5 minutos antes (só um ponto de partida para ajustar).
  const end0 = initial?.end ?? now();
  const start0 = initial?.start ?? plusMinutes(end0, -5);
  const [date, setDate] = useState(target.date && !initial ? target.date : dateOf(start0));
  const [startTime, setStartTime] = useState(timeOf(start0));
  const [endTime, setEndTime] = useState(timeOf(end0));
  const [notes, setNotes] = useState(initial?.notes ?? '');

  const start = date && startTime ? atTime(date, startTime) : null;
  const end = date && endTime ? atTime(date, endTime) : null;
  const errors = activityErrors(start, end);

  return (
    <FormPage
      title={initial ? `Editar: ${activityLabel[kind].toLowerCase()}` : `Registrar: ${activityLabel[kind].toLowerCase()}`}
      errors={errors}
      onSave={async () => {
        await repos.records.saveActivity({ ...(initial ?? {}), babyId, kind, start: start!, end: end!, notes: nz(notes) });
        showToast(`Registro salvo: ${describeActivity({ babyId, kind, start: start!, end: end! })}.`);
        goBack();
      }}
      onDelete={
        initial
          ? async () => {
              toastDeleted('Registro excluído.', await repos.records.delete('ACTIVITY', initial.id!));
              goBack();
            }
          : undefined
      }
    >
      <DateField label="Data" value={date} onChange={setDate} required />
      <div className="field-row">
        <TimeField label="Hora em que começou" value={startTime} onChange={setStartTime} required />
        <TimeField label="Hora em que terminou" value={endTime} onChange={setEndTime} required />
      </div>
      <TextField label="Observação (opcional)" value={notes} onChange={setNotes} multiline />
      {kind === 'TUMMY_TIME' && <p className="small-text muted">{TUMMY_SLEEP_WARNING}</p>}
    </FormPage>
  );
}
