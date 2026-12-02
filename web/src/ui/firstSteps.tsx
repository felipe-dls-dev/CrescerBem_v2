// Cartão "Primeiros passos" na tela Hoje: guia os primeiros cadastros e se marca sozinho.

import { useSyncExternalStore } from 'react';
import { agendaAvailable } from '../calendar/auth';
import { useAgendaPrefs } from '../calendar/sync';
import { Prefs, subscribePrefs } from '../data/prefs';
import { repos } from '../data/repo';
import { useLive } from '../data/live';
import { firstSteps, firstStepsProgress, type FirstStep, type FirstStepId } from '../domain/firstSteps';
import { Row } from './components';
import { useBabyContext } from './context';
import { Icon } from './icons';
import { formPath } from './router';
import { startTour } from './tour';

export function FirstStepsCard() {
  const { baby, openPicker } = useBabyContext();
  const hidden = useSyncExternalStore(subscribePrefs, Prefs.getFirstStepsHidden);
  const tour = useSyncExternalStore(subscribePrefs, () => Prefs.getTour('bebe'));
  const lastBackup = useSyncExternalStore(subscribePrefs, Prefs.getLastBackup);
  const agendaOn = useAgendaPrefs() !== null;
  const counts = useLive(async () => {
    if (!baby) return null;
    const db = repos.db;
    const id = baby.id!;
    const [growth, vaccines, appointments, feedings, moments, healthEvents] = await Promise.all([
      db.growth.where('babyId').equals(id).count(),
      db.vaccines.where('babyId').equals(id).toArray(),
      db.appointments.where('babyId').equals(id).count(),
      db.feedings.where('babyId').equals(id).count(),
      db.moments.where('babyId').equals(id).count(),
      db.healthEvents.where('babyId').equals(id).count(),
    ]);
    return {
      growth,
      vaccines: vaccines.length,
      vaccinesApplied: vaccines.filter((v) => v.status === 'APPLIED').length,
      appointments,
      dailyRecords: feedings + moments + healthEvents,
    };
  }, [baby?.id]);

  if (hidden || !baby || baby.isMother || !counts.value) return null;
  const steps = firstSteps({
    ...counts.value,
    tourDone: tour === 'done',
    agendaAvailable: agendaAvailable(),
    agendaOn,
    lastBackup,
  });
  const { done, total } = firstStepsProgress(steps);

  const action = (id: FirstStepId): { href?: string; onClick?: () => void } => {
    switch (id) {
      case 'tour':
        return { onClick: () => startTour('bebe') };
      case 'medidas':
        return { href: `#/${formPath({ type: 'GROWTH', preset: 'WEIGHT' })}` };
      case 'vacinas':
        return { href: '#/saude' };
      case 'consulta':
        return { href: `#/${formPath({ type: 'APPOINTMENT' })}` };
      case 'registro':
        return { onClick: () => openPicker() };
      case 'agenda':
      case 'copia':
        return { href: '#/ajustes' };
      case 'bebe':
        return {};
    }
  };

  return (
    <section className="card first-steps" aria-labelledby="primeiros-passos-titulo">
      <div className="first-steps-head" data-tour="primeiros-passos">
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 id="primeiros-passos-titulo">Primeiros passos</h2>
          <p className="small-text muted">{done === total ? 'Tudo pronto! Você já conhece o essencial.' : `${done} de ${total} feitos`}</p>
        </div>
        <button type="button" className="icon-btn" aria-label="Ocultar primeiros passos" onClick={() => Prefs.setFirstStepsHidden(true)}>
          <Icon name="close" />
        </button>
      </div>
      <progress className="progress" max={total} value={done} aria-label={`Primeiros passos: ${done} de ${total} feitos`} />
      <ul className="first-steps-list">
        {steps.map((s) => (
          <li key={s.id}>
            <StepRow step={s} {...(s.done ? {} : action(s.id))} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function StepRow({ step, href, onClick }: { step: FirstStep; href?: string; onClick?: () => void }) {
  const badge = (
    <span className={`step-mark ${step.done ? 'done' : ''}`} aria-hidden="true">
      {step.done && <Icon name="check" size={18} />}
    </span>
  );
  const headline = (
    <>
      <span className="sr-only">{step.done ? 'Feito: ' : 'A fazer: '}</span>
      {step.label}
    </>
  );
  if (step.done) return <Row badge={badge} headline={headline} support="Feito" />;
  return <Row badge={badge} headline={headline} support={step.hint} href={href} onClick={onClick} trail={<Icon name="right" size={20} />} />;
}
