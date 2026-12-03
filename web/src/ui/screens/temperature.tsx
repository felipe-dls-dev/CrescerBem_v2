// Curva de temperatura (Saúde → Sintomas → Curva de temperatura): as medidas do dia num gráfico, com as doses de
// remédio já dadas marcadas. Só mostra o que foi registrado: não calcula dose nem o intervalo entre doses.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { minusDays, plusDays, today } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import { clockOf, dosesGivenOnDay, temperaturePointsOfDay, temperatureSummary } from '../../domain/temperature';
import { Card, EmptyHint, Loading, Row } from '../components';
import { useBabyContext } from '../context';
import { TemperatureDayChart } from '../dayChart';
import { Icon } from '../icons';
import { Link } from '../link';
import { formPath, goBack } from '../router';
import { NoBaby } from './shared';

export function TemperatureScreen() {
  const { baby } = useBabyContext();
  const todayDate = today();
  const [day, setDay] = useState(todayDate);
  const state = useLive(async () => {
    if (!baby) return null;
    const id = baby.id!;
    const [temperatures, events, medications] = await Promise.all([repos.records.listTemperatures(id), repos.records.listHealthEvents(id), repos.records.listMedications(id)]);
    return { temperatures, events, medications };
  }, [baby?.id]);

  if (!baby) return <NoBaby>Cadastre o perfil para registrar a temperatura.</NoBaby>;
  if (state.loading || !state.value) return <Loading />;
  const { temperatures, events, medications } = state.value;

  const points = temperaturePointsOfDay(day, temperatures, events);
  const doses = dosesGivenOnDay(day, medications);
  const summary = temperatureSummary(points);
  const who = baby.isMother ? 'você' : baby.name;
  const description = summary
    ? `Temperaturas de ${who} em ${Formats.longDate(day)}: ${points.map((p) => `${clockOf(p.minutes)} ${Formats.temperature(p.celsius)}`).join(', ')}.${doses.length > 0 ? ` Remédios dados às ${doses.map((d) => clockOf(d.minutes)).join(', ')}.` : ''}`
    : 'Sem temperaturas neste dia.';

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Curva de temperatura</h1>
      </header>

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
            {summary
              ? `${summary.count} ${summary.count === 1 ? 'medida' : 'medidas'}: menor ${Formats.temperature(summary.min)}, maior ${Formats.temperature(summary.max)}.`
              : 'Nenhuma temperatura registrada neste dia.'}
          </strong>
        </p>
        {summary && <TemperatureDayChart points={points} doses={doses} description={description} />}
        {doses.length > 0 && (
          <p className="small-text">Remédios já registrados como dados neste dia: {doses.map((d) => `${d.name} às ${clockOf(d.minutes)}`).join('; ')}.</p>
        )}
      </Card>

      {points.length === 0 ? (
        <EmptyHint>Toque em “Registrar temperatura” para anotar uma medida. As temperaturas dos sintomas também entram aqui.</EmptyHint>
      ) : (
        <div role="list">
          {points.map((p) => (
            <div role="listitem" key={`${p.source}-${p.id}`}>
              <Row
                href={`#/${formPath({ type: p.source === 'MEASURE' ? 'TEMPERATURE' : 'HEALTH_EVENT', id: p.id })}`}
                overline={Formats.time(clockOf(p.minutes))}
                headline={Formats.temperature(p.celsius)}
                support={p.source === 'MEASURE' ? 'Medida de temperatura' : 'Registrada num sintoma'}
                actionLabel={p.source === 'MEASURE' ? 'Abrir registro de temperatura' : 'Abrir registro de sintoma'}
              />
            </div>
          ))}
        </div>
      )}
      <div>
        <Link className="btn tonal small" to={formPath({ type: 'TEMPERATURE', date: day })}>
          <Icon name="add" size={18} />
          Registrar temperatura
        </Link>
      </div>

      <p className="small-text muted">
        O Crescer Bem só mostra o que você registrou. Ele não calcula dose de remédio nem o intervalo entre as doses: siga a orientação do pediatra ou do
        profissional de saúde.
      </p>
    </>
  );
}
