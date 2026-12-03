// Tela Fraldas: registro em um toque, as trocas do dia e a contagem dos últimos 7 dias.
// Só conta o que foi registrado; não há quantidade "esperada" por dia.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { dateOf, minusDays, plusDays, timeOf, today } from '../../domain/dates';
import { describeDiaper, diaperKind, diapersByDay } from '../../domain/diaper';
import { Formats } from '../../domain/formats';
import { Card, EmptyHint, Loading, Row, Section } from '../components';
import { useBabyContext } from '../context';
import { DiaperCard } from '../diaperCard';
import { Icon } from '../icons';
import { Link } from '../link';
import { formPath, goBack } from '../router';
import { NoBaby } from './shared';

export function DiapersScreen() {
  const { baby } = useBabyContext();
  const todayDate = today();
  const [day, setDay] = useState(todayDate);
  const state = useLive(async () => (baby ? repos.records.listDiapers(baby.id!) : null), [baby?.id]);

  if (!baby) return <NoBaby>Cadastre o bebê para registrar as fraldas.</NoBaby>;
  if (state.loading || !state.value) return <Loading />;
  const diapers = state.value;

  const ofDay = diapers.filter((d) => dateOf(d.dateTime) === day).sort((a, b) => (a.dateTime < b.dateTime ? -1 : 1));
  const week = diapersByDay(diapers, todayDate, 7);
  const dayInfo = diapersByDay(diapers, day, 1)[0];
  const maxTotal = Math.max(1, ...week.map((d) => d.total));

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Fraldas</h1>
      </header>

      <DiaperCard babyId={baby.id!} showLink={false} />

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
            {dayInfo.total === 0
              ? 'Nenhuma troca registrada neste dia.'
              : `${dayInfo.total} ${dayInfo.total === 1 ? 'troca' : 'trocas'}: ${dayInfo.pee} com xixi e ${dayInfo.poop} com cocô.`}
          </strong>
        </p>
      </Card>

      {ofDay.length === 0 ? (
        <EmptyHint>Toque em “Xixi”, “Cocô” ou “Xixi e cocô” para registrar uma troca agora.</EmptyHint>
      ) : (
        <div role="list">
          {ofDay.map((d) => (
            <div role="listitem" key={d.id}>
              <Row
                href={`#/${formPath({ type: 'DIAPER', id: d.id })}`}
                overline={Formats.time(timeOf(d.dateTime))}
                headline={diaperKind(d)}
                support={describeDiaper(d)}
                actionLabel="Abrir registro de fralda"
              />
            </div>
          ))}
        </div>
      )}
      <div>
        <Link className="btn tonal small" to={formPath({ type: 'DIAPER', date: day })}>
          <Icon name="add" size={18} />
          Registrar fralda com detalhes
        </Link>
      </div>

      <Section title="Últimos 7 dias" subtitle="Quantas trocas por dia" icon={<Icon name="diaper" />} defaultOpen>
        <ul style={{ listStyle: 'none', margin: 0, padding: '0 16px 8px', display: 'grid', gap: 10 }}>
          {week.map((d) => (
            <li key={d.date}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span>{Formats.longDate(d.date)}</span>
                <span>{d.total === 0 ? 'sem registro' : `${d.total} (${d.pee} xixi, ${d.poop} cocô)`}</span>
              </div>
              <div className="bar-track" aria-hidden="true">
                <div className="bar-fill" style={{ width: `${Math.round((d.total / maxTotal) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <p className="small-text muted">O Crescer Bem só conta o que você registrou. Converse com o pediatra sobre as fraldas do bebê.</p>
    </>
  );
}
