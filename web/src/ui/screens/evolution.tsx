// Relatórios de evolução: o que mudou com o tempo, a partir dos registros da mãe ou do bebê.
// Só descreve os números registrados. Nada aqui diagnostica; sempre orienta conversar com a equipe de saúde.

import { useState } from 'react';
import { BabyAge } from '../../domain/babyAge';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { dateOf, daysBetween, minusDays, now, today } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import { diapersByDay } from '../../domain/diaper';
import { averageSleepMinutes, sleepByDay } from '../../domain/sleep';
import { MINUTE, formatSpan } from '../../domain/trackers';
import { POSITION_TEXT, ageAxis, growthChart, positionBand } from '../../domain/growthCurves';
import {
  PRENATAL_TARGET,
  adherenceByMedication,
  averageOfActiveDays,
  countPerWeek,
  feedingDaily,
  foodsIntroduced,
  inRange,
  medicationAdherence,
  periodLabel,
  periodStart,
  pregnancyWeight,
  prenatalSummary,
  recordDates,
  symptomsByTrimester,
  topSymptoms,
  vaccineCoverage,
  weeklyGainGrams,
  weeksFor,
  weightChange,
  type Period,
} from '../../domain/insights';
import { measurementLabel, measurementUnit, symptomLabel } from '../../domain/labels';
import type { ReportData } from '../../domain/report';
import { MEASUREMENT_TYPES, type Baby, type BodyMeasurementType, type LocalDate, type Pregnancy } from '../../domain/types';
import { Card, EmptyHint, Loading, Row } from '../components';
import { BarChart, ChartFigure, Meter, SeriesChart } from '../charts';
import { ChoiceChips } from '../fields';
import { Link } from '../link';
import { PrenatalMeasuresSection } from './prenatalMeasures';
import { formPath } from '../router';

const PERIODS: Period[] = [7, 30, 90, 'ALL'];

interface Loaded {
  data: ReportData;
  pregnancy?: Pregnancy;
}

const fmt = (n: number, d = 1) => Formats.decimal(n, d);
const signed = (n: number, d = 1) => Formats.signed(n, d);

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
      {!owner.isMother && <BabySections baby={owner} data={data} start={start} day={day} period={period} />}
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
      <PrenatalMeasuresSection data={data} pregnancy={pregnancy} />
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
            xDomain={pregnancy ? [0, Math.max(42, maxX)] : [0, maxX]}
            xTicks={pregnancy ? [0, 10, 20, 30, 40] : [...new Set([0, Math.round(maxX / 2), maxX])]}
            xFormat={(x) => String(x)}
            yFormat={(y) => fmt(y, 0)}
            yWhole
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
            {!mother && <BabyHealthExtras events={events} />}
            <p className="small-text muted">Se um sintoma preocupar ou se repetir, converse com {mother ? 'a sua equipe' : 'o pediatra ou a equipe'} de saúde. Em emergência, ligue 192 (SAMU).</p>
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

// ---------------------------------------------------------------------------
// Bebê
// ---------------------------------------------------------------------------

function BabySections({ baby, data, start, day, period }: { baby: Baby; data: ReportData; start: LocalDate; day: LocalDate; period: Period }) {
  void start;
  return (
    <>
      <GrowthSection baby={baby} data={data} />
      <FeedingSection data={data} day={day} period={period} />
      <RoutineSection data={data} day={day} period={period} />
      <VaccinesSection data={data} day={day} />
    </>
  );
}

function GrowthSection({ baby, data }: { baby: Baby; data: ReportData }) {
  const [type, setType] = useState<BodyMeasurementType>('WEIGHT');
  const decimals = type === 'WEIGHT' ? 2 : 1;
  const unit = measurementUnit[type];
  const sex = baby.sex ?? null;

  if (!sex) {
    return (
      <Card>
        <h2>Crescimento</h2>
        <p>As curvas de referência da OMS são diferentes para meninos e meninas. Informe o sexo do bebê para ver o gráfico.</p>
        <div>
          <Link className="btn tonal" to={formPath({ type: 'BABY', id: baby.id })}>
            Informar o sexo do bebê
          </Link>
        </div>
      </Card>
    );
  }

  const chart = growthChart(baby, sex, type, data.measurements);
  const points = chart.points;
  const last = points[points.length - 1];
  const maxX = Math.max(0, ...points.map((p) => p.x));
  const { max: domainMax, ticks: xTicks } = ageAxis(maxX);
  const gain = type === 'WEIGHT' ? weeklyGainGrams(points.map((p) => ({ date: p.date, value: p.y }))) : null;

  return (
    <Card>
      <h2>Crescimento</h2>
      <ChoiceChips
        legend="O que ver"
        value={type}
        onChange={(v) => v && setType(v)}
        options={MEASUREMENT_TYPES.map((t) => ({ value: t, label: measurementLabel[t] }))}
      />
      {points.length === 0 ? (
        <EmptyHint>Nenhuma medida de {measurementLabel[type].toLowerCase()} registrada. Use Registrar, Medida.</EmptyHint>
      ) : (
        <ChartFigure
          title={`${measurementLabel[type]} para a idade`}
          subtitle={`Eixo horizontal: idade em meses${chart.corrected ? ' (idade corrigida)' : ''}. Eixo vertical: ${unit}.`}
          table={{
            headers: ['Data', 'Idade (meses)', `Valor (${unit})`, 'Percentil (OMS)'],
            rows: points.map((p) => [Formats.date(p.date), fmt(p.x, 1), fmt(p.y, decimals), p.percentile === null ? '' : String(Math.round(p.percentile))]),
          }}
        >
          <SeriesChart
            description={`Curva de ${measurementLabel[type].toLowerCase()} do bebê com ${points.length} medida(s), de ${fmt(points[0].y, decimals)} a ${fmt(last.y, decimals)} ${unit}, sobre as faixas de referência da OMS.`}
            points={points.map((p) => ({ x: p.x, y: p.y }))}
            bands={chart.bands}
            xDomain={[0, domainMax]}
            xTicks={xTicks}
            xFormat={(x) => String(x)}
            yFormat={(y) => fmt(y, type === 'WEIGHT' ? 1 : 0)}
            yWhole={type !== 'WEIGHT'}
          />
          <p className="legend">
            <span>Faixa clara: percentis 3 a 97, onde está a maioria dos bebês.</span>
            <span>Faixa escura: percentis 15 a 85.</span>
            <span>Linha tracejada: mediana.</span>
          </p>
        </ChartFigure>
      )}
      {last && last.percentile !== null && (
        <>
          <p>
            <strong>
              Última medida ({Formats.date(last.date)}): {fmt(last.y, decimals)} {unit}
            </strong>{' '}
            aos {BabyAge.describe(baby.birthDate, last.date)}. Na referência da OMS, fica perto do percentil {Math.min(99, Math.max(1, Math.round(last.percentile)))}. {POSITION_TEXT[positionBand(last.percentile)]}
          </p>
          {gain && (
            <p>
              Entre {Formats.date(gain.from)} e {Formats.date(gain.to)}, o peso variou {signed(gain.grams, 0)} g por semana.
            </p>
          )}
        </>
      )}
      {chart.corrected && <p className="small-text muted">Como o bebê nasceu com menos de 37 semanas ({baby.gestationalWeeksAtBirth}), a curva usa a idade corrigida.</p>}
      <p className="small-text muted">
        Referência educativa dos padrões de crescimento da OMS (de 0 a 24 meses). Cada bebê cresce no seu ritmo: o que importa é a tendência ao longo do tempo, e quem avalia é o pediatra.
      </p>
    </Card>
  );
}

/** Sono (horas por dia) e fraldas (trocas por dia) dos últimos 7 ou 30 dias. Só mostra o que foi anotado: sem metas. */
function RoutineSection({ data, day, period }: { data: ReportData; day: LocalDate; period: Period }) {
  const span = period === 7 ? 7 : 30;
  const sleepDays = sleepByDay(data.sleeps, day, span);
  const diaperDays = diapersByDay(data.diapers, day, span);
  const hasSleep = data.sleeps.length > 0;
  const hasDiapers = data.diapers.length > 0;
  const every = Math.max(1, Math.ceil(span / 6));
  const label = (d: { date: LocalDate }) => Formats.shortDate(d.date);
  const avgSleep = averageSleepMinutes(sleepDays);
  const diaperDaysWithData = diaperDays.filter((d) => d.total > 0);
  const avgDiapers = diaperDaysWithData.length > 0 ? diaperDaysWithData.reduce((sum, d) => sum + d.total, 0) / diaperDaysWithData.length : null;

  return (
    <Card>
      <h2>Sono e fraldas</h2>
      {!hasSleep && !hasDiapers ? (
        <EmptyHint>Nada de sono nem de fraldas registrado. Use a aba Rotina para anotar.</EmptyHint>
      ) : (
        <>
          <p className="small-text muted">
            Últimos {span} dias: {Formats.date(minusDays(day, span - 1))} a {Formats.date(day)}
          </p>
          {hasSleep && (
            <ChartFigure
              title="Horas de sono por dia"
              table={{ headers: ['Dia', 'Sono', 'Registros'], rows: sleepDays.map((d) => [Formats.date(d.date), formatSpan(d.minutes * MINUTE), d.count]) }}
            >
              <BarChart
                description="Horas de sono registradas por dia no período."
                bars={sleepDays.map((d) => ({ label: label(d), value: Math.round((d.minutes / 60) * 10) / 10 }))}
                labelEvery={every}
                integer={false}
                yFormat={(v) => `${Formats.decimal(v, v % 1 === 0 ? 0 : 1)} h`}
              />
            </ChartFigure>
          )}
          {hasDiapers && (
            <ChartFigure title="Trocas de fralda por dia" table={{ headers: ['Dia', 'Trocas', 'Com xixi', 'Com cocô'], rows: diaperDays.map((d) => [Formats.date(d.date), d.total, d.pee, d.poop]) }}>
              <BarChart description="Número de trocas de fralda por dia no período." bars={diaperDays.map((d) => ({ label: label(d), value: d.total }))} labelEvery={every} />
            </ChartFigure>
          )}
          <p className="small-text muted">
            Média nos dias com registro:
            {avgSleep !== null && ` ${formatSpan(avgSleep * MINUTE)} de sono por dia`}
            {avgDiapers !== null && ` · ${Formats.decimal(avgDiapers, 1)} troca(s) de fralda por dia`}
            {avgSleep === null && avgDiapers === null && ' sem dados.'}
          </p>
        </>
      )}
      <p className="small-text muted">O app não tem meta de horas de sono nem de trocas: cada bebê tem o seu ritmo, e quem avalia é o pediatra.</p>
    </Card>
  );
}

function FeedingSection({ data, day, period }: { data: ReportData; day: LocalDate; period: Period }) {
  const span = period === 7 ? 7 : 30;
  const start = minusDays(day, span - 1);
  const days = feedingDaily(data.feedings, start, day);
  const any = data.feedings.length > 0;
  const every = Math.max(1, Math.ceil(days.length / 6));
  const label = (d: { date: LocalDate }) => Formats.shortDate(d.date);
  const hasBreast = days.some((d) => d.breastfeedings > 0);
  const hasFormula = days.some((d) => d.formulaMl > 0);
  const avgBreast = averageOfActiveDays(days, (d) => d.breastfeedings);
  const avgMinutes = averageOfActiveDays(days, (d) => d.breastMinutes);
  const avgFormula = averageOfActiveDays(days, (d) => d.formulaMl);
  const foods = foodsIntroduced(data.feedings);

  return (
    <Card>
      <h2>Alimentação</h2>
      {!any ? (
        <EmptyHint>Nenhuma alimentação registrada. Use a aba Rotina para anotar mamadas, fórmula e comidinhas.</EmptyHint>
      ) : (
        <>
          <p className="small-text muted">
            {span === 30 && (period === 90 || period === 'ALL') ? 'Mostrando os últimos 30 dias. ' : ''}
            {Formats.date(start)} a {Formats.date(day)}
          </p>
          {hasBreast && (
            <ChartFigure
              title="Mamadas por dia"
              table={{ headers: ['Dia', 'Mamadas', 'Minutos'], rows: days.map((d) => [Formats.date(d.date), d.breastfeedings, d.breastMinutes]) }}
            >
              <BarChart description="Número de mamadas por dia no período." bars={days.map((d) => ({ label: label(d), value: d.breastfeedings }))} labelEvery={every} />
            </ChartFigure>
          )}
          {hasFormula && (
            <ChartFigure title="Fórmula por dia (ml)" table={{ headers: ['Dia', 'Fórmula (ml)'], rows: days.map((d) => [Formats.date(d.date), d.formulaMl]) }}>
              <BarChart description="Quantidade de fórmula em ml por dia no período." bars={days.map((d) => ({ label: label(d), value: d.formulaMl }))} labelEvery={every} integer={false} />
            </ChartFigure>
          )}
          {!hasBreast && !hasFormula && <EmptyHint>Nenhuma mamada ou fórmula registrada neste período.</EmptyHint>}
          <p className="small-text muted">
            Média nos dias com registro:
            {avgBreast !== null && ` ${fmt(avgBreast, 1)} mamada(s) por dia (${fmt(avgMinutes ?? 0, 0)} min no total)`}
            {avgFormula !== null && avgFormula > 0 && ` · ${fmt(avgFormula, 0)} ml de fórmula por dia`}
            {avgBreast === null && ' sem dados.'}
          </p>
        </>
      )}
      {foods.length > 0 && (
        <>
          <p className="label-text">Alimentos já oferecidos</p>
          {foods.slice(0, 10).map((f) => (
            <Row key={f.food} headline={f.food} support={`Primeira vez em ${Formats.date(f.first)} · ${f.times} vez(es)`} />
          ))}
          {foods.length > 10 && <p className="small-text muted">E mais {foods.length - 10} alimento(s) na aba Rotina.</p>}
        </>
      )}
      <p className="small-text muted">Quantidades e horários da alimentação são orientação do pediatra: o app só mostra o que foi anotado.</p>
    </Card>
  );
}

function VaccinesSection({ data, day }: { data: ReportData; day: LocalDate }) {
  const c = vaccineCoverage(data.vaccines, day);
  return (
    <Card>
      <h2>Vacinas</h2>
      {c.total === 0 ? (
        <EmptyHint>Nenhuma vacina cadastrada. Em Saúde, adicione o calendário sugerido ou cadastre uma por uma.</EmptyHint>
      ) : (
        <>
          <p>
            <strong>
              {c.applied} de {c.total}
            </strong>{' '}
            vacinas já aplicadas
          </p>
          <Meter value={c.applied} max={c.total} label={`${c.applied} de ${c.total} vacinas aplicadas`} />
          <p className="small-text muted">
            {c.overdue} atrasada(s) · {c.pending} pendente(s) · {c.planned} prevista(s) para depois
          </p>
          {c.overdue > 0 && <p>Há vacina atrasada. Confira a caderneta e converse com o pediatra ou a unidade de saúde.</p>}
        </>
      )}
      <p className="small-text muted">{'Sugestão baseada no calendário nacional. A caderneta e o pediatra são a referência oficial.'}</p>
    </Card>
  );
}

function BabyHealthExtras({ events }: { events: ReportData['healthEvents'] }) {
  const withTemp = events.filter((e) => e.temperatureCelsius != null);
  const hottest = withTemp.sort((a, b) => b.temperatureCelsius! - a.temperatureCelsius!)[0];
  const sought = events.filter((e) => e.soughtCare).length;
  return (
    <p className="small-text">
      {hottest ? <>Maior temperatura registrada: <strong>{Formats.temperature(hottest.temperatureCelsius!)}</strong> em {Formats.date(dateOf(hottest.dateTime))}. </> : null}
      Procurou atendimento em {sought} registro(s).
    </p>
  );
}
