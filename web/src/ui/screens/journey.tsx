// Jornada: a história da família em ordem (gestação, nascimento e primeiro ano).
// Só mostra marcos e registros que já existem. Não avalia nada.

import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { today } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import { buildJourney, type JourneyEvent, type JourneyPhase } from '../../domain/journey';
import type { ReportData } from '../../domain/report';
import type { Baby, MilestoneRecord, Pregnancy } from '../../domain/types';
import { Card, EmptyHint, Loading, Section } from '../components';
import { Link } from '../link';
import { formPath } from '../router';
import { ShareJourney } from './shareJourney';

interface Loaded {
  data: ReportData;
  pregnancy?: Pregnancy;
  born: Baby[];
  milestones: MilestoneRecord[];
}

export function JourneyTab({ owner }: { owner: Baby }) {
  const state = useLive(async (): Promise<Loaded> => {
    const loaded = await repos.timeline.loadData(owner.id!, '1900-01-01', '2100-12-31');
    // Os dentes não são um registro de linha do tempo: só o primeiro entra na Jornada.
    const data = { ...loaded, teeth: owner.isMother ? [] : await repos.teeth.list(owner.id!) };
    const pregnancy = owner.isMother ? await repos.pregnancies.latest() : await repos.pregnancies.forBaby(owner.id!);
    const ids = pregnancy?.babyIds ?? [];
    const born = ids.length > 0 ? (await repos.babies.list()).filter((b) => ids.includes(b.id!)) : [];
    const milestones = owner.isMother ? [] : await repos.milestones.list(owner.id!);
    return { data, pregnancy, born, milestones };
  }, [owner.id]);

  if (state.loading || !state.value) return <Loading />;
  const { data, pregnancy, born, milestones } = state.value;
  const phases = buildJourney({ owner, today: today(), data, pregnancy, born, milestones });

  return (
    <>
      <p className="muted">
        {owner.isMother
          ? 'A sua história, da gestação ao primeiro ano depois do nascimento, em ordem. Aparecem os marcos da gestação e o que você registrou: consultas, medidas, vacinas e momentos.'
          : `A história de ${owner.name}, em ordem. Aparecem o nascimento e o que foi registrado: medidas, vacinas, consultas, alimentos novos, marcos do desenvolvimento e momentos.`}
      </p>
      {phases.length > 0 && <ShareJourney owner={owner} phases={phases} />}
      {phases.length === 0 ? (
        <Card>
          <p>Cadastre a gestação para ver a sua jornada: os trimestres e os marcos aparecem aqui conforme o tempo passa.</p>
          <div>
            <Link className="btn tonal" to="gestacao/editar">
              Cadastrar a gestação
            </Link>
          </div>
        </Card>
      ) : (
        phases.map((phase) => <Phase key={phase.id} phase={phase} />)
      )}
      <p className="small-text muted">
        Remédios, sintomas e a alimentação do dia a dia ficam em Evolução. Datas de trimestre e de 37 semanas são só a conta de calendário da gestação: quem acompanha o seu caso é a sua equipe de saúde.
      </p>
    </>
  );
}

/** Uma fase da jornada. [currentLabel]: como marcar a fase atual (na tela de quem recebeu o link, não é "você"). */
export function Phase({ phase, currentLabel = 'Você está aqui' }: { phase: JourneyPhase; currentLabel?: string }) {
  const subtitle = [phase.current ? currentLabel : null, phase.subtitle].filter(Boolean).join(' · ');
  return (
    <Section title={phase.title} subtitle={subtitle || undefined} defaultOpen={phase.current}>
      {phase.events.length === 0 ? (
        <EmptyHint>Nada registrado neste período ainda.</EmptyHint>
      ) : (
        <ol className="journey" aria-label={phase.title}>
          {phase.events.map((e) => (
            <Event key={e.key} event={e} />
          ))}
        </ol>
      )}
    </Section>
  );
}

function Event({ event: e }: { event: JourneyEvent }) {
  const when = e.when === 'FUTURE' ? 'previsto' : e.when === 'TODAY' ? 'hoje' : null;
  const meta = [Formats.date(e.date), e.time ? Formats.time(e.time) : null, e.age, when].filter(Boolean).join(' · ');
  return (
    <li className={`journey-item${e.kind === 'MILESTONE' ? ' milestone' : ''}${e.when === 'FUTURE' ? ' future' : ''}`}>
      <span className="journey-dot" aria-hidden="true" />
      <p className="journey-meta small-text muted">
        <time dateTime={e.date}>{meta}</time>
      </p>
      <p className="journey-title">
        {e.kind === 'MILESTONE' && <span className="sr-only">Marco: </span>}
        {e.href ? <a href={e.href}>{e.title}</a> : e.record ? <a href={`#/${formPath({ type: e.record.type, id: e.record.id })}`}>{e.title}</a> : e.title}
      </p>
      {e.detail && <p className="journey-detail small-text muted">{e.detail}</p>}
    </li>
  );
}
