// Relatórios de evolução: o que mudou com o tempo, a partir dos registros da mãe ou do bebê.
// Só descreve os números registrados. Nada aqui diagnostica; sempre orienta conversar com a equipe de saúde.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { dateOf, daysBetween, now, today } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import {
  PRENATAL_TARGET,
  adherenceByMedication,
  countPerWeek,
  inRange,
  medicationAdherence,
  periodLabel,
  periodStart,
  pregnancyWeight,
  prenatalSummary,
  recordDates,
  symptomsByTrimester,
  topSymptoms,
  weeksFor,
  weightChange,
  type Period,
} from '../../domain/insights';
import { symptomLabel } from '../../domain/labels';
import type { ReportData } from '../../domain/report';
import type { Baby, LocalDate, Pregnancy } from '../../domain/types';
import { Card, EmptyHint, Loading, Row } from '../components';
import { BarChart, ChartFigure, Meter, SeriesChart } from '../charts';
import { ChoiceChips } from '../fields';

const PERIODS: Period[] = [7, 30, 90, 'ALL'];

interface Loaded {
  data: ReportData;
  pregnancy?: Pregnancy;
}

const fmt = (n: number, d = 1) => Formats.decimal(n, d);
const signed = (n: number, d = 1) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmt(Math.abs(n), d)}`;

export function EvolutionTab({ owner }: { owner: Baby }) {
  const [period, setPeriod] = useState<Period>(30);
  const state = useLive(async (): Promise<Loaded> => {
    const data = await repos.timeline.loadData(owner.id!, '1900-01-01', '2100-12-31');
    return { data, pregnancy: owner.isMother ? await repos.pregnancies.latest() : undefined };
  }, [owner.id]);

  if (state.loading || !state.value) return <Loading />;
  const { data, pregnancy } = state.value;
  const day = today();
  const first = [...recordDates(data)].sort()[0] ?? day;
  const start = periodStart(period, day, first);
  const empty = recordDates(data).length === 0;

  return (
    <>
      <p className="muted">Veja como os seus registros mudaram com o tempo. Os gráficos mostram só o que foi registrado e não substituem a avaliação de um profissional de saúde.</p>
      <ChoiceChips
        legend="Período dos gráficos de remédios, sintomas e registros"
        value={String(period)}
        onChange={(v) => v && setPeriod(v === 'ALL' ? 'ALL' : (Number(v) as Period))}
        options={PERIODS.map((p) => ({ value: String(p), label: periodLabel[String(p)] }))}
      />
      <p className="small-text muted">
        {Formats.date(start)} a {Formats.date(day)}
      </p>
      {empty && <EmptyHint>Ainda não há registros. Use o botão Registrar para começar: os gráficos aparecem aqui conforme você anota.</EmptyHint>}

      {owner.isMother && <MotherSections data={data} pregnancy={pregnancy} start={start} day={day} />}
      <SharedSections data={data} start={start} day={day} period={period} mother={!!owner.isMother} pregnancy={pregnancy} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Mãe: gestação
// ---------------------------------------------------------------------------

function MotherSections({ data, pregnancy, start, day }: { data: ReportData; pregnancy?: Pregnancy; start: LocalDate; day: LocalDate }) {
  void start;
  return (
    <>
      <WeightSection data={data} pregnancy={pregnancy} />
      {pregnancy && <PrenatalSection data={data} pregnancy={pregnancy} day={day} />}
    </>
  );
}

function WeightSection({ data, pregnancy }: { data: ReportData; pregnancy?: Pregnancy }) {
  const weights = data.measurements.filter((m) => m.type === 'WEIGHT');
  const byWeek = pregnancy ? pregnancyWeight(weights, pregnancy.dueDate) : null;
  const sorted = [...weights].sort((a, b) => (a.date < b.date ? -1 : 1));
  const firstDate = sorted[0]?.date;
  const sinceFirst = firstDate ? sorted.map((m) => ({ x: daysBetween(firstDate, m.date) / 7, y: m.value, date: m.date })) : [];
  const points = byWeek ?? sinceFirst;
  const change = weightChange(points);
  const maxX = Math.max(4, Math.ceil(Math.max(...points.map((p) => p.x), 0)));

  return (
    <Card>
      <h2>{pregnancy ? 'Seu peso na gestação' : 'Seu peso'}</h2>
      {points.length < 2 ? (
        <EmptyHint>Registre pelo menos 2 medidas de peso (Registrar, Medida) para ver a evolução{pregnancy ? ' por semana de gestação' : ''}.</EmptyHint>
      ) : (
        <ChartFigure
          title={pregnancy ? 'Peso por semana de gestação' : 'Peso ao longo do tempo'}
          subtitle={pregnancy ? 'Eixo horizontal: semanas de gestação.' : 'Eixo horizontal: semanas desde a primeira medida.'}
          table={{
            headers: ['Data', pregnancy ? 'Semana de gestação' : 'Semanas desde a primeira medida', 'Peso (kg)'],
            rows: points.map((p) => [Formats.date(p.date), fmt(p.x, 1), fmt(p.y, 1)]),
          }}
          note={
            change
              ? `De ${Formats.date(points[0].date)} a ${Formats.date(points[points.length - 1].date)}: ${signed(change.kg)} kg em ${fmt(change.weeks, 0)} semanas.`
              : undefined
          }
        >
          <SeriesChart
            description={`Gráfico de linha do seu peso, com ${points.length} medidas, de ${fmt(points[0].y)} kg a ${fmt(points[points.length - 1].y)} kg.`}
            points={points}
            xDomain={pregnancy ? [0, 42] : [0, maxX]}
            xTicks={pregnancy ? [0, 10, 20, 30, 40] : [...new Set([0, Math.round(maxX / 2), maxX])]}
            xFormat={(x) => String(x)}
            yFormat={(y) => fmt(y, 0)}
            xMarks={pregnancy ? [{ x: 0, label: '1º tri' }, { x: 14, label: '2º tri' }, { x: 28, label: '3º tri' }] : undefined}
          />
        </ChartFigure>
      )}
      {pregnancy && <p className="small-text muted">O app só mostra os números que você registrou. Quanto ganhar de peso é uma orientação da sua equipe de saúde, que conhece o seu caso.</p>}
    </Card>
  );
}

function PrenatalSection({ data, pregnancy, day }: { data: ReportData; pregnancy: Pregnancy; day: LocalDate }) {
  const s = prenatalSummary(data.appointments, pregnancy.dueDate, day);
  return (
    <Card>
      <h2>Consultas durante a gestação</h2>
      <p>
        <strong>
          {s.done} de {PRENATAL_TARGET}
        </strong>{' '}
        consultas realizadas
      </p>
      <Meter value={s.done} max={s.target} label={`${s.done} de ${s.target} consultas realizadas durante a gestação`} />
      {s.done === 0 && <EmptyHint>Nenhuma consulta marcada como realizada ainda. Ao registrar uma consulta, marque “Realizada” depois que ela acontecer.</EmptyHint>}
      {s.done > 0 && (
      <ChartFigure
        title="Consultas realizadas por trimestre"
        table={{ headers: ['Trimestre', 'Consultas realizadas'], rows: [['1º trimestre', s.byTrimester[0]], ['2º trimestre', s.byTrimester[1]], ['3º trimestre', s.byTrimester[2]]] }}
      >
        <BarChart description={`Consultas realizadas: ${s.byTrimester[0]} no 1º trimestre, ${s.byTrimester[1]} no 2º e ${s.byTrimester[2]} no 3º.`} bars={[{ label: '1º tri', value: s.byTrimester[0] }, { label: '2º tri', value: s.byTrimester[1] }, { label: '3º tri', value: s.byTrimester[2] }]} />
      </ChartFigure>
      )}
      {s.upcoming.length > 0 && (
        <>
          <p className="label-text">Próximas consultas</p>
          {s.upcoming.slice(0, 3).map((a) => (
            <Row key={a.id} headline={a.title} support={Formats.dateTime(a.dateTime)} />
          ))}
        </>
      )}
      <p className="small-text muted">
        O Ministério da Saúde indica no mínimo {PRENATAL_TARGET} consultas de pré-natal (Rede Alyne). Sua equipe pode indicar mais, conforme a sua gestação. Contamos aqui as consultas que você marcou como realizadas.
      </p>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Seções comuns: remédios, sintomas e constância dos registros
// ---------------------------------------------------------------------------

function SharedSections({ data, start, day, period, mother, pregnancy }: { data: ReportData; start: LocalDate; day: LocalDate; period: Period; mother: boolean; pregnancy?: Pregnancy }) {
  const nowDt = now();
  const doses = data.medications;
  const total = medicationAdherence(doses, start, day, nowDt);
  const byName = adherenceByMedication(doses, start, day, nowDt);
  const events = inRange(data.healthEvents, (e) => dateOf(e.dateTime), start, day);
  const top = topSymptoms(events);

  const weeks = weeksFor(period, start, day);
  const records = countPerWeek(recordDates(data), day, weeks);
  const symptomsWeekly = countPerWeek(events.map((e) => dateOf(e.dateTime)), day, weeks);
  const every = Math.max(1, Math.ceil(weeks / 6));
  const label = (b: { start: LocalDate }) => Formats.shortDate(b.start);

  const byTrimester = pregnancy ? symptomsByTrimester(data.healthEvents, pregnancy.dueDate) : null;

  return (
    <>
      <Card>
        <h2>Remédios</h2>
        {total.due + total.upcoming === 0 ? (
          <EmptyHint>Nenhuma dose agendada no período. Use Registrar, Agendar medicamento.</EmptyHint>
        ) : (
          <>
            <p>
              {total.percent === null ? (
                <>Ainda não chegou a hora de nenhuma dose.</>
              ) : (
                <>
                  <strong>{total.given} de {total.due}</strong> doses já devidas foram marcadas como dadas ({total.percent}%).
                </>
              )}
            </p>
            {total.due > 0 && <Meter value={total.given} max={total.due} label={`${total.given} de ${total.due} doses dadas`} />}
            <p className="small-text muted">
              {total.skipped} pulada(s) · {total.missed} sem registro · {total.upcoming} ainda por vir
            </p>
            {byName.map((a) => (
              <Row key={a.name} headline={a.name} support={a.due === 0 ? `${a.upcoming} dose(s) por vir` : `${a.given} de ${a.due} dadas${a.percent !== null ? ` (${a.percent}%)` : ''}${a.missed > 0 ? ` · ${a.missed} sem registro` : ''}`} />
            ))}
            <p className="small-text muted">“Sem registro” é uma dose cuja hora já passou e que não foi marcada como dada nem pulada. Siga sempre a receita da sua equipe de saúde.</p>
          </>
        )}
      </Card>

      <Card>
        <h2>Sintomas</h2>
        {mother && byTrimester && byTrimester.some((n) => n > 0) && (
          <ChartFigure
            title="Sintomas registrados por trimestre da gestação"
            table={{ headers: ['Trimestre', 'Registros de sintomas'], rows: [['1º trimestre', byTrimester[0]], ['2º trimestre', byTrimester[1]], ['3º trimestre', byTrimester[2]]] }}
          >
            <BarChart description={`Registros de sintomas: ${byTrimester[0]} no 1º trimestre, ${byTrimester[1]} no 2º e ${byTrimester[2]} no 3º.`} bars={[{ label: '1º tri', value: byTrimester[0] }, { label: '2º tri', value: byTrimester[1] }, { label: '3º tri', value: byTrimester[2] }]} />
          </ChartFigure>
        )}
        {events.length === 0 ? (
          <EmptyHint>Nenhum sintoma registrado no período.</EmptyHint>
        ) : (
          <>
            <ChartFigure
              title="Registros de sintomas por semana"
              subtitle={`${events.length} registro(s) no período.`}
              table={{ headers: ['Semana começando em', 'Registros'], rows: symptomsWeekly.map((b) => [Formats.date(b.start), b.count]) }}
            >
              <BarChart description={`Registros de sintomas por semana, ${events.length} no período.`} bars={symptomsWeekly.map((b) => ({ label: label(b), value: b.count }))} labelEvery={every} />
            </ChartFigure>
            <p className="label-text">Mais registrados</p>
            {top.map((t) => (
              <Row key={t.symptom} headline={symptomLabel[t.symptom]} support={`${t.count} vez(es)`} />
            ))}
            <p className="small-text muted">Se um sintoma preocupar ou se repetir, converse com a sua equipe de saúde. Em emergência, ligue 192 (SAMU).</p>
          </>
        )}
      </Card>

      <Card>
        <h2>Seus registros por semana</h2>
        <ChartFigure
          title="Registros feitos por semana"
          subtitle="Quanto você anotou em cada semana. Quanto mais regular, mais útil fica o acompanhamento."
          table={{ headers: ['Semana começando em', 'Registros'], rows: records.map((b) => [Formats.date(b.start), b.count]) }}
        >
          <BarChart description={`Registros feitos por semana nas últimas ${weeks} semanas.`} bars={records.map((b) => ({ label: label(b), value: b.count }))} labelEvery={every} />
        </ChartFigure>
      </Card>
    </>
  );
}
