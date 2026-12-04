// Glicemia em casa (Saúde → Glicemia em casa, perfil da mãe): recurso opcional para quem a equipe pediu para acompanhar a
// glicemia. A mãe liga, digita as metas que a equipe passou e anota as medidas. O app não traz metas padrão, não
// diagnostica e só compara o valor com a meta que ela anotou.

import { useMemo, useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { atTime, dateOf, minusDays, now, plusDays, timeOf, today } from '../../domain/dates';
import { Formats, plural } from '../../domain/formats';
import { GLUCOSE_NOTE_MAX, describeReading, glucoseMomentLabel, isAboveTarget, parseGlucose, parseTarget, readingsOfDay, summaryByMoment, targetFor } from '../../domain/glucose';
import { GLUCOSE_MOMENTS, MOTHER_OWNER, type GlucoseMoment, type GlucoseReading, type GlucoseTarget } from '../../domain/types';
import { ChartFigure, SeriesChart } from '../charts';
import { Card, ConfirmDialog, Dialog, Loading, Row, showToast } from '../components';
import { useBabyContext } from '../context';
import { ChoiceChips, DateField, TextField, TimeField } from '../fields';
import { Icon } from '../icons';
import { goBack } from '../router';
import { NoBaby } from './shared';

const WINDOW_DAYS = 14;

export function GlucoseScreen() {
  const { baby } = useBabyContext();
  const state = useLive(async () => ({ mother: (await repos.mother.get()) ?? null, readings: await repos.glucose.list(MOTHER_OWNER) }), []);
  const [day, setDay] = useState(today());
  const [chartMoment, setChartMoment] = useState<GlucoseMoment>('FASTING');
  const [editing, setEditing] = useState<{ reading: GlucoseReading | null } | null>(null);
  const [removing, setRemoving] = useState<GlucoseReading | null>(null);
  const [targetDraft, setTargetDraft] = useState<Record<string, string> | null>(null);
  const [targetErrors, setTargetErrors] = useState<Record<string, string>>({});

  const todayDate = today();
  const start = minusDays(todayDate, WINDOW_DAYS - 1);
  const targets = state.value?.mother?.glucoseTargets ?? [];
  const readings = useMemo(() => state.value?.readings ?? [], [state.value]);
  const summary = useMemo(() => summaryByMoment(readings, targets, start, todayDate), [readings, targets, start, todayDate]);

  if (state.loading || !state.value) return <Loading />;
  const { mother } = state.value;
  if (!mother) return <NoBaby>A glicemia em casa é da gestação. Cadastre a gestação para usar.</NoBaby>;
  if (!baby?.isMother) return <NoBaby>A glicemia em casa é do seu perfil. Troque para o seu perfil (a mãe) no topo da tela.</NoBaby>;

  const header = (
    <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
      <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
        <Icon name="back" />
      </button>
      <h1>Glicemia em casa</h1>
    </header>
  );

  if (!mother.tracksGlucose) {
    return (
      <>
        {header}
        <Card>
          <p>Este recurso é para quem a equipe do pré-natal pediu para medir a glicemia em casa. Se não for o seu caso, não precisa ligar.</p>
          <p className="small-text">Você anota cada medida (em mg/dL) com o momento e vê o dia e os últimos {WINDOW_DAYS} dias. As metas são as que a sua equipe passar: o app não traz metas padrão e não faz diagnóstico.</p>
          <div className="btn-row">
            <button type="button" className="btn" onClick={() => void repos.glucose.setTracking(true)}>
              Acompanho a glicemia
            </button>
          </div>
        </Card>
      </>
    );
  }

  const dayReadings = readingsOfDay(readings, day);
  const above = (r: GlucoseReading) => isAboveTarget(r, targets);
  const chartTarget = targetFor(targets, chartMoment);

  // Pontos do gráfico: um por medida do momento escolhido, nos últimos 14 dias (0 = há 13 dias; 13 = hoje).
  const dayIndex = (d: string) => Math.round((new Date(`${d}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime()) / 86_400_000);
  const chartPoints = readings
    .filter((r) => r.moment === chartMoment && dateOf(r.dateTime) >= start && dateOf(r.dateTime) <= todayDate)
    .map((r) => {
      const [h, m] = timeOf(r.dateTime).split(':').map(Number);
      return { x: dayIndex(dateOf(r.dateTime)) + (h * 60 + m) / 1440, y: r.mgdl, r };
    })
    .sort((a, b) => a.x - b.x);

  const saveTargets = async () => {
    if (!targetDraft) return;
    const errors: Record<string, string> = {};
    const next: GlucoseTarget[] = [];
    for (const moment of GLUCOSE_MOMENTS) {
      const parsed = parseTarget(targetDraft[moment] ?? '');
      if ('error' in parsed) errors[moment] = parsed.error;
      else if (parsed.value !== null) next.push({ moment, maxMgdl: parsed.value });
    }
    setTargetErrors(errors);
    if (Object.keys(errors).length > 0) return;
    await repos.glucose.setTargets(next);
    setTargetDraft(null);
    showToast('Metas salvas.');
  };

  return (
    <>
      {header}
      <p className="muted">Medidas em mg/dL. O app só compara com as metas que você anotar, as que a sua equipe passou. Ele não diz se um valor é bom ou ruim: leve o caderno de medidas às consultas.</p>
      <div className="btn-row">
        <button type="button" className="btn" onClick={() => setEditing({ reading: null })}>
          <Icon name="add" size={20} />
          Anotar glicemia
        </button>
      </div>

      <Card>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <button type="button" className="icon-btn" aria-label="Dia anterior" onClick={() => setDay(minusDays(day, 1))}>
            <Icon name="back" />
          </button>
          <h2 style={{ textAlign: 'center' }}>{day === todayDate ? 'Hoje' : Formats.longDate(day)}</h2>
          <button type="button" className="icon-btn" aria-label="Próximo dia" disabled={day >= todayDate} onClick={() => setDay(plusDays(day, 1))}>
            <span style={{ display: 'inline-block', transform: 'scaleX(-1)' }}>
              <Icon name="back" />
            </span>
          </button>
        </div>
        {dayReadings.length === 0 ? (
          <p className="muted">Nenhuma medida neste dia.</p>
        ) : (
          <div role="list">
            {dayReadings.map((r) => (
              <div role="listitem" key={r.id}>
                <Row
                  overline={Formats.time(timeOf(r.dateTime))}
                  headline={describeReading(r)}
                  support={[above(r) ? `Acima da meta que você anotou (${targetFor(targets, r.moment)} mg/dL)` : null, r.notes].filter(Boolean).join(' · ') || undefined}
                  trail={
                    <>
                      <button type="button" className="btn text small" onClick={() => setEditing({ reading: r })}>
                        Editar<span className="sr-only"> medida das {Formats.time(timeOf(r.dateTime))}</span>
                      </button>
                      <button type="button" className="btn text small" onClick={() => setRemoving(r)}>
                        Apagar<span className="sr-only"> medida das {Formats.time(timeOf(r.dateTime))}</span>
                      </button>
                    </>
                  }
                />
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <h2>Últimos {WINDOW_DAYS} dias</h2>
        {summary.length === 0 ? (
          <p className="muted">Nenhuma medida nos últimos {WINDOW_DAYS} dias.</p>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>
            {summary.map((s) => (
              <li key={s.moment} style={{ overflowWrap: 'anywhere' }}>
                <strong>{glucoseMomentLabel[s.moment]}</strong>
                <span className="small-text" style={{ display: 'block' }}>
                  {plural(s.count, 'medida', 'medidas')} · menor {s.min} · maior {s.max} · média {s.average} mg/dL
                </span>
                {s.above !== null && (
                  <span className="small-text" style={{ display: 'block' }}>
                    {s.above === 0 ? `Nenhuma acima da meta que você anotou (${targetFor(targets, s.moment)} mg/dL).` : `${plural(s.above, 'acima', 'acima')} da meta que você anotou (${targetFor(targets, s.moment)} mg/dL).`}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        <ChoiceChips legend="Gráfico do momento" value={chartMoment} onChange={(v) => v && setChartMoment(v)} options={GLUCOSE_MOMENTS.map((m) => ({ value: m, label: glucoseMomentLabel[m] }))} />
        {chartPoints.length === 0 ? (
          <p className="muted">Sem medidas “{glucoseMomentLabel[chartMoment].toLowerCase()}” nos últimos {WINDOW_DAYS} dias.</p>
        ) : (
          <ChartFigure
            title={`Glicemia ${glucoseMomentLabel[chartMoment].toLowerCase()}`}
            subtitle={`Últimos ${WINDOW_DAYS} dias, em mg/dL${chartTarget !== null ? `. A linha tracejada é a meta máxima que você anotou: ${chartTarget} mg/dL.` : '. Sem meta anotada para este momento.'}`}
            table={{ headers: ['Data e hora', 'mg/dL', 'Em relação à meta que você anotou'], rows: chartPoints.map((p) => [Formats.dateTime(p.r.dateTime), p.y, chartTarget === null ? 'Sem meta' : above(p.r) ? 'Acima' : 'Dentro']) }}
          >
            <SeriesChart
              description={`Glicemia ${glucoseMomentLabel[chartMoment].toLowerCase()} nos últimos ${WINDOW_DAYS} dias: ${chartPoints.map((p) => `${p.y} mg/dL`).join(', ')}.`}
              points={chartPoints}
              xDomain={[0, WINDOW_DAYS]}
              xTicks={[0, 3, 6, 9, 12]}
              xFormat={(x) => Formats.shortDate(plusDays(start, x))}
              yFormat={(y) => String(Math.round(y))}
              yWhole
              yMarks={chartTarget !== null ? [{ y: chartTarget, label: `meta ${chartTarget}` }] : undefined}
            />
          </ChartFigure>
        )}
      </Card>

      <Card>
        <h2>Metas que a equipe passou</h2>
        <p className="small-text">Digite o valor máximo (mg/dL) de cada momento, como a sua equipe passou. Deixe em branco o que não tiver meta. O app não traz metas padrão.</p>
        {GLUCOSE_MOMENTS.map((m) => (
          <TextField
            key={m}
            label={`Meta máxima: ${glucoseMomentLabel[m].toLowerCase()} (mg/dL)`}
            value={targetDraft ? (targetDraft[m] ?? '') : String(targetFor(targets, m) ?? '')}
            onChange={(v) => setTargetDraft({ ...Object.fromEntries(GLUCOSE_MOMENTS.map((x) => [x, String(targetFor(targets, x) ?? '')])), ...(targetDraft ?? {}), [m]: v })}
            inputMode="numeric"
            maxLength={3}
            error={targetErrors[m] ?? null}
          />
        ))}
        <div className="btn-row">
          <button type="button" className="btn tonal" disabled={targetDraft === null} onClick={() => void saveTargets()}>
            Salvar metas
          </button>
        </div>
      </Card>

      <Card>
        <p className="small-text">Para parar de acompanhar, desligue abaixo. Os valores continuam guardados neste aparelho e voltam se você ligar de novo.</p>
        <div className="btn-row">
          <button type="button" className="btn text small" onClick={() => void repos.glucose.setTracking(false)}>
            Parar de acompanhar a glicemia
          </button>
        </div>
      </Card>

      {editing && <ReadingDialog initial={editing.reading} defaultDay={day} onClose={() => setEditing(null)} />}

      <ConfirmDialog
        open={removing !== null}
        title="Apagar esta medida?"
        message={removing ? `${describeReading(removing)}, em ${Formats.dateTime(removing.dateTime)}, será apagada deste aparelho.` : ''}
        confirmLabel="Apagar"
        danger
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (removing) await repos.glucose.remove(removing.id!);
          setRemoving(null);
          showToast('Medida apagada.');
        }}
      />
    </>
  );
}

function ReadingDialog({ initial, defaultDay, onClose }: { initial: GlucoseReading | null; defaultDay: string; onClose: () => void }) {
  const [value, setValue] = useState(initial ? String(initial.mgdl) : '');
  const [moment, setMoment] = useState<GlucoseMoment>(initial?.moment ?? 'FASTING');
  const [date, setDate] = useState(initial ? dateOf(initial.dateTime) : defaultDay);
  const [time, setTime] = useState(initial ? timeOf(initial.dateTime) : timeOf(now()));
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [problem, setProblem] = useState<string | null>(null);
  const day = today();

  const save = async () => {
    const parsed = parseGlucose(value);
    if ('error' in parsed) return setProblem(parsed.error);
    if (!date) return setProblem('Informe a data.');
    if (date > day) return setProblem('A data não pode estar no futuro.');
    await repos.glucose.save({ ...(initial ?? {}), babyId: MOTHER_OWNER, dateTime: atTime(date, time || '00:00'), mgdl: parsed.value, moment, notes: notes.trim() || null });
    showToast('Medida salva.');
    onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={initial ? 'Editar glicemia' : 'Anotar glicemia'}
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
      <TextField label="Valor (mg/dL)" value={value} onChange={setValue} inputMode="numeric" maxLength={3} required autoFocus />
      <ChoiceChips legend="Momento" value={moment} onChange={(v) => v && setMoment(v)} options={GLUCOSE_MOMENTS.map((m) => ({ value: m, label: glucoseMomentLabel[m] }))} />
      <div className="field-row">
        <DateField label="Data" value={date} onChange={setDate} required max={day} />
        <TimeField label="Hora" value={time} onChange={setTime} />
      </div>
      <TextField label="Observação (opcional)" value={notes} onChange={setNotes} maxLength={GLUCOSE_NOTE_MAX} multiline />
      {problem && (
        <p role="alert" style={{ fontWeight: 600 }}>
          {problem}
        </p>
      )}
    </Dialog>
  );
}
