import { useState } from 'react';
import { repos } from '../../data/repo';
import { bodyMeasureWarnings, EMPTY_BODY_TEXTS, readBodyMeasures, savedMeasuresMessage, type BodyMeasureTexts } from '../../domain/bodyMeasures';
import { atTime, dateOf, now, timeOf, today } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import { appointmentStatusLabel, measurementDecimals, measurementLabel, measurementUnit } from '../../domain/labels';
import { Plausibility } from '../../domain/plausibility';
import { PRESSURE_ALERT_TITLE, pressureAlert } from '../../domain/prenatal';
import { Texts } from '../../domain/texts';
import {
  ALL_MEASUREMENT_TYPES,
  APPOINTMENT_STATUSES,
  MEASUREMENT_TYPES,
  PRENATAL_MEASUREMENT_TYPES,
  type Appointment,
  type AppointmentStatus,
  type GrowthMeasurement,
  type MeasurementType,
  type Moment,
  type Vaccine,
  type VaccineStatus,
} from '../../domain/types';
import { Card, ConfirmDialog, Dialog, Loading, showToast } from '../components';
import { toastDeleted } from '../undo';
import { useLive } from '../../data/live';
import { openQuestions } from '../../domain/questions';
import { ChoiceChips, DateField, TextField, TimeField } from '../fields';
import { PhotoAttachments, usePhotoDraft } from '../photos';
import { goBack, type FormTarget } from '../router';
import { useBabyContext } from '../context';
import { VisitSummaryDetails } from '../visitSummary';
import { FormPage, nz, NeedsBaby, useLoaded } from './common';

// ---------------------------------------------------------------------------
// Momento
// ---------------------------------------------------------------------------

export function MomentForm({ target }: { target: FormTarget }) {
  const { loading, value } = useLoaded(target.id, repos.records.getMoment);
  if (loading) return <Loading />;
  return <NeedsBaby>{(babyId) => <MomentBody babyId={babyId} target={target} initial={value} />}</NeedsBaby>;
}

function MomentBody({ babyId, target, initial }: { babyId: number; target: FormTarget; initial?: Moment }) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [date, setDate] = useState(initial ? dateOf(initial.dateTime) : (target.date ?? today()));
  const [time, setTime] = useState(initial ? timeOf(initial.dateTime) : timeOf(now()));
  const [description, setDescription] = useState(initial?.description ?? '');
  const photos = usePhotoDraft('MOMENT', initial?.id);

  const errors = [!title.trim() && 'Dê um título ao momento.', !date && 'Informe a data.'].filter(Boolean) as string[];

  return (
    <FormPage
      title={initial ? 'Editar momento' : 'Novo momento'}
      errors={errors}
      onSave={async () => {
        const id = await repos.records.saveMoment({
          ...(initial ?? {}),
          babyId,
          title: title.trim(),
          dateTime: atTime(date, time || '00:00'),
          description: nz(description),
        });
        await photos.commit(babyId, id);
        showToast('Momento salvo.');
        goBack();
      }}
      onDelete={
        initial
          ? async () => {
              toastDeleted('Momento excluído.', await repos.records.delete('MOMENT', initial.id!));
              goBack();
            }
          : undefined
      }
    >
      <TextField label="Título" value={title} onChange={setTitle} required placeholder="Ex.: Primeiro sorriso" autoFocus={!initial} />
      <div className="field-row">
        <DateField label="Data" value={date} onChange={setDate} required />
        <TimeField label="Hora" value={time} onChange={setTime} />
      </div>
      <TextField label="Descrição (opcional)" value={description} onChange={setDescription} multiline />
      <PhotoAttachments draft={photos} media label="Fotos, áudios e vídeos" hint="Opcional. Ficam só neste aparelho." />
    </FormPage>
  );
}

// ---------------------------------------------------------------------------
// Medida (peso, altura, perímetro cefálico)
// ---------------------------------------------------------------------------

const PLACES = ['Posto de saúde', 'Consultório', 'Farmácia'];
const option = (t: MeasurementType) => ({ value: t, label: measurementLabel[t] });
/** Para o bebê: peso, altura e perímetro cefálico. */
const BABY_MEASUREMENT_OPTIONS = (['WEIGHT', 'HEIGHT', 'HEAD_CIRCUMFERENCE'] as const).map(option);
/** Para a mãe: peso e altura (perímetro cefálico é medida de bebê) mais as medidas do pré-natal. */
const MOTHER_MEASUREMENT_OPTIONS = [...(['WEIGHT', 'HEIGHT'] as const), ...PRENATAL_MEASUREMENT_TYPES].map(option);
const MEASUREMENT_HINT: Record<MeasurementType, string> = {
  WEIGHT: 'Em quilos, ex.: 4,250',
  HEIGHT: 'Em centímetros, ex.: 54,5',
  HEAD_CIRCUMFERENCE: 'Em centímetros, ex.: 36,0',
  BLOOD_PRESSURE: 'Em mmHg: a máxima é o primeiro número, ex.: 120',
  UTERINE_HEIGHT: 'Em centímetros, medida pela equipe na consulta, ex.: 26',
  FETAL_HEART_RATE: 'Batimentos por minuto, ouvidos na consulta, ex.: 140',
};
const isPrenatal = (t: MeasurementType) => (PRENATAL_MEASUREMENT_TYPES as readonly string[]).includes(t);

export function GrowthForm({ target }: { target: FormTarget }) {
  const { loading, value } = useLoaded(target.id, repos.records.getGrowth);
  if (loading) return <Loading />;
  return <NeedsBaby>{(babyId) => <GrowthBody babyId={babyId} target={target} initial={value} />}</NeedsBaby>;
}

/**
 * Medida nova do bebê: peso, altura e perímetro cefálico no mesmo formulário (a mãe preenche o que mediu).
 * Editar uma medida, e as medidas da mãe, seguem pelo formulário de uma medida só.
 */
function GrowthBody({ babyId, target, initial }: { babyId: number; target: FormTarget; initial?: GrowthMeasurement }) {
  const { baby } = useBabyContext();
  if (!initial && baby && !baby.isMother) return <BodyMeasuresBody babyId={babyId} target={target} />;
  return <SingleMeasureBody babyId={babyId} target={target} initial={initial} />;
}

function BodyMeasuresBody({ babyId, target }: { babyId: number; target: FormTarget }) {
  // Se a tela abre direto (ex.: atalho do ícone), o cursor já fica no campo da medida pedida. Ao navegar dentro
  // do app o foco vai para o conteúdo da tela (leitores de tela), como em todos os formulários. Os outros campos são opcionais.
  const first = MEASUREMENT_TYPES.find((t) => t === target.preset) ?? 'WEIGHT';
  const [texts, setTexts] = useState<BodyMeasureTexts>(EMPTY_BODY_TEXTS);
  const [date, setDate] = useState(target.date ?? today());
  const [place, setPlace] = useState('');
  const [notes, setNotes] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const photos = usePhotoDraft('GROWTH', undefined);

  const { entries, problems } = readBodyMeasures(texts);
  const errors = [...problems, !date && 'Informe a data da medida.', date > today() && 'A data da medida não pode estar no futuro.'].filter(Boolean) as string[];

  const persist = async () => {
    const ids = await repos.records.saveGrowthMany(
      entries.map((e) => ({ babyId, type: e.type, value: e.value, date, place: nz(place), notes: nz(notes) })),
    );
    // As fotos (balança, caderneta) ficam na primeira medida salva.
    await photos.commit(babyId, ids[0]);
    showToast(savedMeasuresMessage(ids.length));
    goBack();
  };

  return (
    <>
      <FormPage
        title="Novas medidas"
        errors={errors}
        onSave={() => {
          // Valor improvável (ex.: peso em gramas): pede confirmação uma vez para todos, mas respeita a decisão.
          const found = bodyMeasureWarnings(entries);
          if (found.length > 0) {
            setWarnings(found);
            return;
          }
          return persist();
        }}
      >
        <p className="small-text muted">Preencha o que você mediu. As medidas são salvas juntas, com a mesma data.</p>
        {MEASUREMENT_TYPES.map((t) => (
          <TextField
            key={t}
            label={`${measurementLabel[t]} (${measurementUnit[t]})`}
            value={texts[t]}
            onChange={(v) => setTexts((old) => ({ ...old, [t]: v }))}
            inputMode="decimal"
            hint={MEASUREMENT_HINT[t]}
            autoFocus={t === first}
          />
        ))}
        <DateField label="Data" value={date} onChange={setDate} max={today()} required />
        <ChoiceChips
          legend="Onde foi medido (opcional)"
          value={PLACES.includes(place) ? place : null}
          onChange={(v) => setPlace(v ?? '')}
          options={PLACES.map((p) => ({ value: p, label: p }))}
          allowNone
        />
        <TextField label="Outro local (opcional)" value={PLACES.includes(place) ? '' : place} onChange={setPlace} />
        <TextField label="Observações (opcional)" value={notes} onChange={setNotes} multiline />
        <PhotoAttachments draft={photos} hint="Ex.: foto da balança ou da caderneta. Fica só neste aparelho, junto da primeira medida salva." />
      </FormPage>
      <ConfirmDialog
        open={warnings.length > 0}
        title="Confira os números"
        message={
          <>
            {warnings.map((m) => (
              <p key={m}>{m}</p>
            ))}
          </>
        }
        confirmLabel="Salvar mesmo assim"
        cancelLabel="Corrigir"
        onCancel={() => setWarnings([])}
        onConfirm={() => {
          setWarnings([]);
          void persist();
        }}
      />
    </>
  );
}

function SingleMeasureBody({ babyId, target, initial }: { babyId: number; target: FormTarget; initial?: GrowthMeasurement }) {
  const { baby } = useBabyContext();
  const isMother = !!baby?.isMother;
  const preset = ALL_MEASUREMENT_TYPES.find((t) => t === target.preset);
  const [type, setType] = useState<MeasurementType>(initial?.type ?? preset ?? 'WEIGHT');
  const [valueText, setValueText] = useState(initial ? Formats.decimal(initial.value, measurementDecimals[initial.type]) : '');
  const [value2Text, setValue2Text] = useState(initial?.value2 != null ? Formats.decimal(initial.value2, 0) : '');
  const [date, setDate] = useState(initial?.date ?? target.date ?? today());
  const [place, setPlace] = useState(initial?.place ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [warning, setWarning] = useState<string | null>(null);
  const [alert, setAlert] = useState<string[] | null>(null);
  const photos = usePhotoDraft('GROWTH', initial?.id);

  const parsed = Formats.parseDecimal(valueText);
  const isPressure = type === 'BLOOD_PRESSURE';
  const parsed2 = isPressure ? Formats.parseDecimal(value2Text) : null;
  const errors = [
    parsed === null && (isPressure ? 'Informe a pressão máxima (o primeiro número), em mmHg.' : `Informe o valor em ${measurementUnit[type]}.`),
    parsed !== null && parsed <= 0 && 'O valor precisa ser maior que zero.',
    isPressure && parsed2 === null && 'Informe a pressão mínima (o segundo número), em mmHg.',
    isPressure && parsed !== null && parsed2 !== null && parsed2 >= parsed && 'A pressão mínima precisa ser menor que a máxima. Confira os números.',
    !date && 'Informe a data da medida.',
    date > today() && 'A data da medida não pode estar no futuro.',
  ].filter(Boolean) as string[];

  const persist = async () => {
    const id = await repos.records.saveGrowth({
      ...(initial ?? {}),
      babyId,
      type,
      value: parsed!,
      value2: isPressure ? parsed2 : null,
      date,
      place: nz(place),
      notes: nz(notes),
    });
    await photos.commit(babyId, id);
    // Pressão alta na gestação: depois de salvar, o aviso com a orientação do Ministério da Saúde.
    const high = isPressure && parsed !== null && parsed2 !== null ? pressureAlert(parsed, parsed2) : [];
    if (high.length > 0) {
      setAlert(high);
      return;
    }
    showToast('Medida salva.');
    goBack();
  };

  return (
    <>
      <FormPage
        title={initial ? 'Editar medida' : 'Nova medida'}
        errors={errors}
        onSave={() => {
          // Valor improvável (ex.: peso em gramas): pede confirmação, mas respeita a decisão.
          const w = parsed !== null && (!isMother || isPrenatal(type)) ? Plausibility.measurementWarning(type, parsed, parsed2) : null;
          if (w) {
            setWarning(w);
            return;
          }
          return persist();
        }}
        onDelete={
          initial
            ? async () => {
                toastDeleted('Medida excluída.', await repos.records.delete('GROWTH', initial.id!));
                goBack();
              }
            : undefined
        }
      >
        <ChoiceChips legend="O que você mediu?" value={type} onChange={(v) => v && setType(v)} options={isMother ? MOTHER_MEASUREMENT_OPTIONS : BABY_MEASUREMENT_OPTIONS} />
        <TextField
          label={isPressure ? 'Pressão máxima, sistólica (mmHg)' : `Valor (${measurementUnit[type]})`}
          value={valueText}
          onChange={setValueText}
          inputMode="decimal"
          hint={MEASUREMENT_HINT[type]}
          required
        />
        {isPressure && (
          <TextField label="Pressão mínima, diastólica (mmHg)" value={value2Text} onChange={setValue2Text} inputMode="numeric" hint="O segundo número, ex.: 80" required />
        )}
        <DateField label="Data" value={date} onChange={setDate} max={today()} required />
        <ChoiceChips
          legend="Onde foi medido (opcional)"
          value={PLACES.includes(place) ? place : null}
          onChange={(v) => setPlace(v ?? '')}
          options={PLACES.map((p) => ({ value: p, label: p }))}
          allowNone
        />
        <TextField label="Outro local (opcional)" value={PLACES.includes(place) ? '' : place} onChange={setPlace} />
        <TextField label="Observações (opcional)" value={notes} onChange={setNotes} multiline />
        <PhotoAttachments draft={photos} hint="Ex.: foto da balança ou da caderneta. Fica só neste aparelho." />
      </FormPage>
      <ConfirmDialog
        open={warning !== null}
        title="Valor fora do comum"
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
        open={alert !== null}
        onClose={goBack}
        title={PRESSURE_ALERT_TITLE}
        actions={
          <button type="button" className="btn" onClick={goBack}>
            Entendi
          </button>
        }
      >
        <p style={{ fontWeight: 600 }}>Medida salva.</p>
        {alert?.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </Dialog>
    </>
  );
}

// ---------------------------------------------------------------------------
// Vacina
// ---------------------------------------------------------------------------

const VACCINE_STATUS_OPTIONS: { value: VaccineStatus; label: string }[] = [
  { value: 'SCHEDULED', label: 'Prevista' },
  { value: 'APPLIED', label: 'Aplicada' },
  { value: 'NOT_APPLICABLE', label: 'Não se aplica' },
];
const EXTRA_VACCINES = ['Influenza (gripe)', 'COVID-19'];

export function VaccineForm({ target }: { target: FormTarget }) {
  const { loading, value } = useLoaded(target.id, repos.records.getVaccine);
  if (loading) return <Loading />;
  return <NeedsBaby>{(babyId) => <VaccineBody babyId={babyId} target={target} initial={value} />}</NeedsBaby>;
}

function VaccineBody({ babyId, target, initial }: { babyId: number; target: FormTarget; initial?: Vaccine }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [dose, setDose] = useState(initial?.dose ?? '');
  const [status, setStatus] = useState<VaccineStatus>(initial?.status ?? 'SCHEDULED');
  const [appliedDate, setAppliedDate] = useState(initial?.appliedDate ?? today());
  const [scheduledDate, setScheduledDate] = useState(initial?.scheduledDate ?? target.date ?? '');
  const [lot, setLot] = useState(initial?.lot ?? '');
  const [place, setPlace] = useState(initial?.place ?? '');
  const [reaction, setReaction] = useState(initial?.reaction ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const photos = usePhotoDraft('VACCINE', initial?.id);

  const errors = [
    !name.trim() && 'Informe o nome da vacina.',
    status === 'APPLIED' && !appliedDate && 'Informe a data da aplicação.',
    status === 'SCHEDULED' && !scheduledDate && 'Informe a data prevista.',
  ].filter(Boolean) as string[];

  return (
    <FormPage
      title={initial ? 'Editar vacina' : 'Nova vacina'}
      errors={errors}
      onSave={async () => {
        const id = await repos.records.saveVaccine({
          ...(initial ?? {}),
          babyId,
          name: name.trim(),
          dose: nz(dose),
          status,
          scheduledDate: status === 'SCHEDULED' ? scheduledDate : (initial?.scheduledDate ?? (scheduledDate || null)),
          appliedDate: status === 'APPLIED' ? appliedDate : null,
          lot: nz(lot),
          place: nz(place),
          reaction: nz(reaction),
          notes: nz(notes),
        });
        await photos.commit(babyId, id);
        showToast('Vacina salva.');
        goBack();
      }}
      onDelete={
        initial
          ? async () => {
              toastDeleted('Vacina excluída.', await repos.records.delete('VACCINE', initial.id!));
              goBack();
            }
          : undefined
      }
    >
      <TextField label="Nome da vacina" value={name} onChange={setName} required autoFocus={!initial} />
      {!initial && (
        <ChoiceChips
          legend="Sugestões"
          value={EXTRA_VACCINES.includes(name) ? name : null}
          onChange={(v) => v && setName(v)}
          options={EXTRA_VACCINES.map((v) => ({ value: v, label: v }))}
        />
      )}
      <TextField label="Dose (ex.: 1ª dose, reforço)" value={dose} onChange={setDose} />
      <ChoiceChips legend="Situação" value={status} onChange={(v) => v && setStatus(v)} options={VACCINE_STATUS_OPTIONS} />
      {status === 'APPLIED' && <DateField label="Data da aplicação" value={appliedDate} onChange={setAppliedDate} required />}
      {status === 'SCHEDULED' && <DateField label="Data prevista" value={scheduledDate} onChange={setScheduledDate} required />}
      {status === 'APPLIED' && (
        <>
          <TextField label="Lote (opcional)" value={lot} onChange={setLot} />
          <TextField label="Local (opcional)" value={place} onChange={setPlace} />
          <TextField label="Reação observada (opcional)" value={reaction} onChange={setReaction} />
        </>
      )}
      <TextField label="Observações (opcional)" value={notes} onChange={setNotes} multiline />
      <PhotoAttachments draft={photos} label="Foto da caderneta" />
      <Card>
        <p className="small-text">{Texts.VACCINE_NOTE}</p>
      </Card>
    </FormPage>
  );
}

// ---------------------------------------------------------------------------
// Consulta
// ---------------------------------------------------------------------------

const APPOINTMENT_QUICK = ['Pediatra', 'Teste do pezinho', 'Teste da orelhinha', 'Teste do olhinho'];

export function AppointmentForm({ target }: { target: FormTarget }) {
  const { loading, value } = useLoaded(target.id, repos.records.getAppointment);
  if (loading) return <Loading />;
  return <NeedsBaby>{(babyId) => <AppointmentBody babyId={babyId} target={target} initial={value} />}</NeedsBaby>;
}

function AppointmentBody({ babyId, target, initial }: { babyId: number; target: FormTarget; initial?: Appointment }) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [date, setDate] = useState(initial ? dateOf(initial.dateTime) : (target.date ?? today()));
  const [time, setTime] = useState(initial ? timeOf(initial.dateTime) : '09:00');
  const [status, setStatus] = useState<AppointmentStatus>(initial?.status ?? 'SCHEDULED');
  const [professional, setProfessional] = useState(initial?.professional ?? '');
  const [place, setPlace] = useState(initial?.place ?? '');
  const [reason, setReason] = useState(initial?.reason ?? '');
  const [guidance, setGuidance] = useState(initial?.guidance ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const photos = usePhotoDraft('APPOINTMENT', initial?.id);
  const asked = openQuestions(useLive(() => repos.questions.list(babyId), [babyId]).value ?? []);
  const [answers, setAnswers] = useState<Record<number, string>>({});

  const dateTime = atTime(date || today(), time || '00:00');
  const askDone = status === 'SCHEDULED' && !!date && dateTime < now();
  const errors = [!title.trim() && 'Informe o tipo de consulta ou especialidade.', !date && 'Informe a data.'].filter(Boolean) as string[];

  return (
    <FormPage
      title={initial ? 'Editar consulta' : 'Nova consulta'}
      errors={errors}
      onSave={async () => {
        const id = await repos.records.saveAppointment({
          ...(initial ?? {}),
          babyId,
          title: title.trim(),
          dateTime,
          status,
          professional: nz(professional),
          place: nz(place),
          reason: nz(reason),
          guidance: nz(guidance),
          notes: nz(notes),
        });
        await photos.commit(babyId, id);
        // Consulta realizada: as respostas anotadas viram a resposta das perguntas em aberto.
        if (status === 'DONE') for (const q of asked) if (answers[q.id!]?.trim()) await repos.questions.answer(q.id!, answers[q.id!], id);
        showToast('Consulta salva.');
        goBack();
      }}
      onDelete={
        initial
          ? async () => {
              toastDeleted('Consulta excluída.', await repos.records.delete('APPOINTMENT', initial.id!));
              goBack();
            }
          : undefined
      }
    >
      <TextField label="Consulta ou especialidade" value={title} onChange={setTitle} required autoFocus={!initial} />
      <ChoiceChips
        legend="Sugestões"
        value={APPOINTMENT_QUICK.includes(title) ? title : null}
        onChange={(v) => v && setTitle(v)}
        options={APPOINTMENT_QUICK.map((v) => ({ value: v, label: v }))}
      />
      <div className="field-row">
        <DateField label="Data" value={date} onChange={setDate} required />
        <TimeField label="Horário" value={time} onChange={setTime} />
      </div>
      {askDone && (
        <Card tone="warn">
          <p>Essa consulta já passou. Ela foi realizada?</p>
          <div className="btn-row">
            <button type="button" className="btn small" onClick={() => setStatus('DONE')}>
              Sim, foi realizada
            </button>
            <button type="button" className="btn outline small" onClick={() => setStatus('CANCELED')}>
              Foi cancelada
            </button>
          </div>
        </Card>
      )}
      <ChoiceChips
        legend="Situação"
        value={status}
        onChange={(v) => v && setStatus(v)}
        options={APPOINTMENT_STATUSES.map((s) => ({ value: s, label: appointmentStatusLabel[s] }))}
      />
      {status === 'SCHEDULED' && <VisitSummaryDetails babyId={babyId} />}
      {asked.length > 0 && (
        <Card>
          <h2>Suas perguntas</h2>
          <p className="small-text muted">{status === 'DONE' ? 'Anote o que o profissional respondeu (opcional).' : 'Leve estas perguntas. Depois da consulta, anote as respostas aqui.'}</p>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>
            {asked.map((q) => (
              <li key={q.id}>
                <p style={{ overflowWrap: 'anywhere', fontWeight: 600 }}>{q.text}</p>
                {status === 'DONE' && (
                  <TextField label={`Resposta: ${q.text}`} value={answers[q.id!] ?? ''} onChange={(v) => setAnswers({ ...answers, [q.id!]: v })} multiline maxLength={400} />
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <TextField label="Profissional (opcional)" value={professional} onChange={setProfessional} />
      <TextField label="Local (opcional)" value={place} onChange={setPlace} />
      <TextField label="Motivo (opcional)" value={reason} onChange={setReason} />
      <TextField label="Orientações recebidas" value={guidance} onChange={setGuidance} multiline />
      <TextField label="Observações (opcional)" value={notes} onChange={setNotes} multiline />
      <PhotoAttachments draft={photos} hint="Receitas, pedidos de exame ou resultados. Ficam só neste aparelho." />
    </FormPage>
  );
}
