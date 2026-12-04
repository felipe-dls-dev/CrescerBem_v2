// Tela Sono: o cronômetro, os sonos do dia e o resumo dos últimos 7 dias.
// Só mostra o que foi registrado; não há meta de horas nem comparação com "o normal".

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { dateOf, minusDays, plusDays, timeOf, today } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import { averageSleepMinutes, describeSleep, formatSleepDuration, sleepByDay, sleepMinutes } from '../../domain/sleep';
import { Card, EmptyHint, Loading, Row, Section } from '../components';
import { useBabyContext } from '../context';
import { Icon } from '../icons';
import { Link } from '../link';
import { formPath, goBack } from '../router';
import { SleepTimerCard } from '../sleepTimer';
import { NoBaby } from './shared';

export function SleepScreen() {
  const { baby } = useBabyContext();
  const todayDate = today();
  const [day, setDay] = useState(todayDate);
  const state = useLive(async () => (baby ? repos.records.listSleeps(baby.id!) : null), [baby?.id]);

  if (!baby) return <NoBaby>Cadastre o bebê para acompanhar o sono.</NoBaby>;
  if (state.loading || !state.value) return <Loading />;
  const sleeps = state.value;

  const ofDay = sleeps.filter((s) => dateOf(s.start) === day).sort((a, b) => (a.start < b.start ? -1 : 1));
  const week = sleepByDay(sleeps, todayDate, 7);
  const dayInfo = week.find((d) => d.date === day) ?? sleepByDay(sleeps, day, 1)[0];
  const maxMinutes = Math.max(1, ...week.map((d) => d.minutes));
  const average = averageSleepMinutes(week);
  const isMother = !!baby.isMother;
  const weekStart = week[0].date;
  // O maior sono de uma vez nos últimos 7 dias (só para a mãe, que não tem o ritmo do bebê para comparar).
  const longest = Math.max(0, ...sleeps.filter((s) => dateOf(s.start) >= weekStart && dateOf(s.start) <= todayDate).map(sleepMinutes));

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Sono</h1>
      </header>

      <SleepTimerCard babyId={baby.id!} showLink={false} />

      <div className="cal-head">
        <button type="button" className="icon-btn" onClick={() => setDay(minusDays(day, 1))} aria-label="Dia anterior">
          <Icon name="left" />
        </button>
        <h2 aria-live="polite">{day === todayDate ? 'Hoje' : Formats.longDate(day)}</h2>
        <button type="button" className="icon-btn" onClick={() => setDay(plusDays(day, 1))} aria-label="Próximo dia">
          <Icon name="right" />
        </button>
      </div>
      {day !== todayDate && (
        <div className="btn-row" style={{ justifyContent: 'center' }}>
          <button type="button" className="btn text small" onClick={() => setDay(todayDate)}>
            Voltar para hoje
          </button>
        </div>
      )}

      <Card>
        <p>
          <strong>
            {dayInfo.count === 0
              ? 'Nenhum sono registrado neste dia.'
              : `${formatSleepDuration(dayInfo.minutes)} em ${dayInfo.count} ${dayInfo.count === 1 ? 'registro' : 'registros'}.`}
          </strong>
        </p>
        <p className="small-text muted">Cada sono conta no dia em que começou.</p>
      </Card>

      {ofDay.length === 0 ? (
        <EmptyHint>{isMother ? 'Quando você dormir, toque em “Dormiu agora” ou registre um sono que já aconteceu.' : 'Quando o bebê dormir, toque em “Dormiu agora” ou registre um sono que já aconteceu.'}</EmptyHint>
      ) : (
        <div role="list">
          {ofDay.map((s) => (
            <div role="listitem" key={s.id}>
              <Row
                href={`#/${formPath({ type: 'SLEEP', id: s.id })}`}
                overline={Formats.time(timeOf(s.start))}
                headline={formatSleepDuration(sleepMinutes(s))}
                support={describeSleep(s)}
                actionLabel="Abrir registro de sono"
              />
            </div>
          ))}
        </div>
      )}
      <div>
        <Link className="btn tonal small" to={formPath({ type: 'SLEEP', date: day })}>
          <Icon name="add" size={18} />
          Registrar sono
        </Link>
      </div>

      <Section
        title="Últimos 7 dias"
        subtitle={average === null ? 'Sem registros ainda' : `Média nos dias com registro: ${formatSleepDuration(average)}${isMother && longest > 0 ? ` · maior sono de uma vez: ${formatSleepDuration(longest)}` : ''}`}
        icon={<Icon name="moon" />}
        defaultOpen
      >
        <ul className="sleep-week" style={{ listStyle: 'none', margin: 0, padding: '0 16px 8px', display: 'grid', gap: 10 }}>
          {week.map((d) => (
            <li key={d.date}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span>{Formats.longDate(d.date)}</span>
                <span>{d.count === 0 ? 'sem registro' : `${formatSleepDuration(d.minutes)} (${d.count})`}</span>
              </div>
              <div className="bar-track" aria-hidden="true">
                <div className="bar-fill" style={{ width: `${Math.round((d.minutes / maxMinutes) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </Section>

      {isMother ? (
        <p className="small-text muted">O Crescer Bem só mostra o que você registrou, sem metas. Se o cansaço pesar, converse com a sua rede de apoio ou com a equipe de saúde: pedir ajuda não é fraqueza, é cuidado.</p>
      ) : (
        <p className="small-text muted">O Crescer Bem só mostra o que você registrou. Converse com o pediatra sobre o sono do bebê.</p>
      )}
    </>
  );
}
