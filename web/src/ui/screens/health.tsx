import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { now, today } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import { appointmentStatusLabel, symptomLabel } from '../../domain/labels';
import { Texts } from '../../domain/texts';
import { healthToTimelineItem, medicationReferenceTime, medicationStatusText, medicationToTimelineItem } from '../../domain/timeline';
import { PREGNANCY_VACCINES_OTHERS, PREGNANCY_VACCINES_SOURCE, VaccineSchedule, vaccineDisplayLabel, vaccineDisplayStatus, vaccineReferenceDate, vaccineTitle } from '../../domain/vaccineRules';
import { symptomsFor } from '../../domain/owner';
import { type Appointment, type MedicationDose, type Symptom, type Vaccine } from '../../domain/types';
import { Card, EmptyHint, Loading, Row, Section, StatusPill, TabPanel, Tabs, TypeBadge, showToast } from '../components';
import { useBabyContext } from '../context';
import { SelectField } from '../fields';
import { Icon } from '../icons';
import { Link } from '../link';
import { formPath } from '../router';
import { NoBaby, VACCINE_STATUS_COLOR, VACCINE_STATUS_ICON } from './shared';

type HealthTab = 'vacinas' | 'consultas' | 'medicacoes' | 'sintomas';
const TAB_LIST: { value: HealthTab; label: string }[] = [
  { value: 'vacinas', label: 'Vacinas' },
  { value: 'consultas', label: 'Consultas' },
  { value: 'medicacoes', label: 'Medicações' },
  { value: 'sintomas', label: 'Sintomas' },
];

/** Atalhos de cuidados e segurança do perfil (alergias, e nas próximas entregas contatos, cartão de emergência e perguntas). */
function HealthShortcuts({ babyId }: { babyId: number }) {
  const mine = useBabyContext().baby;
  const allergies = useLive(() => repos.allergies.list(babyId), [babyId]).value;
  const contacts = useLive(() => repos.contacts.list(), []).value;
  const questions = useLive(() => repos.questions.list(babyId), [babyId]).value;
  const openCount = questions ? questions.filter((q) => !q.answer).length : null;
  return (
    <Card>
      <h2>Cuidados e segurança</h2>
      <Row
        href="#/alergias"
        headline="Alergias"
        support={!allergies ? undefined : allergies.length === 0 ? 'Nenhuma anotada' : allergies.map((a) => a.name).join(', ')}
        actionLabel="Abrir alergias"
      />
      <Row
        href="#/perguntas"
        headline="Perguntas para a consulta"
        support={openCount === null ? undefined : openCount === 0 ? 'Anote as dúvidas e leve para a consulta' : `${openCount} em aberto`}
        actionLabel="Abrir perguntas para a consulta"
      />
      {mine?.isMother && <Row href="#/sono" headline="Meu sono" support="Anote quando você dormiu, sem metas" actionLabel="Abrir o meu sono" />}
      {mine?.isMother && <Row href="#/volta-ao-trabalho" headline="Volta ao trabalho" support="Data, estoque de leite e checklist" actionLabel="Abrir a volta ao trabalho" />}
      {mine?.isMother && <Row href="#/assoalho-pelvico" headline="Assoalho pélvico" support="Cronômetro guiado com os tempos que você combinou com a equipe" actionLabel="Abrir o exercício do assoalho pélvico" />}
      {mine?.isMother && <Row href="#/leite" headline="Ordenha e estoque de leite" support="O que ordenhou, onde guardou e o que usar primeiro" actionLabel="Abrir a ordenha e o estoque de leite" />}
      {mine?.isMother && <Row href="#/humor" headline="Humor e bem-estar" support="Um registro curto por dia, só seu" actionLabel="Abrir o humor e bem-estar" />}
      {mine?.isMother && <Row href="#/pos-parto" headline="Pós-parto" support="Sinais de alerta, amamentação, emoções e cuidados" actionLabel="Abrir o pós-parto" />}
      {mine?.isMother && <Row href="#/exames" headline="Exames do pré-natal" support="O que foi pedido e feito, com resultado e foto do laudo" actionLabel="Abrir os exames do pré-natal" />}
      {mine?.isMother && <Row href="#/glicemia" headline="Glicemia em casa" support="Opcional: para quem a equipe pediu para acompanhar" actionLabel="Abrir a glicemia em casa" />}
      <Row
        href="#/relatorio?aba=consulta"
        headline="Resumo desde a última consulta"
        support="O que foi anotado depois da consulta, para levar à próxima"
        actionLabel="Abrir o resumo desde a última consulta"
      />
      <Row
        href="#/emergencia"
        headline="Cartão de emergência"
        support="Tipo sanguíneo, alergias, contatos e telefones, com PDF para imprimir"
        actionLabel="Abrir cartão de emergência"
      />
      <Row
        href="#/contatos"
        headline="Contatos úteis"
        support={!contacts ? undefined : contacts.length === 0 ? 'Telefones de emergência e seus contatos de saúde' : `${contacts.length} contato(s) e os telefones de emergência`}
        actionLabel="Abrir contatos úteis"
      />
    </Card>
  );
}

export function HealthScreen() {
  const { baby } = useBabyContext();
  const [tab, setTab] = useState<HealthTab>('vacinas');
  if (!baby) return <NoBaby>Cadastre o bebê para registrar vacinas, consultas e sintomas.</NoBaby>;
  return (
    <>
      <h1 className="sr-only">Saúde</h1>
      <HealthShortcuts babyId={baby.id!} />
      <Tabs tabs={TAB_LIST} value={tab} onChange={setTab} label="Seções de saúde" />
      <TabPanel id={tab}>
        {tab === 'vacinas' && <Vaccines babyId={baby.id!} />}
        {tab === 'consultas' && <Appointments babyId={baby.id!} />}
        {tab === 'medicacoes' && <Medications babyId={baby.id!} />}
        {tab === 'sintomas' && <Symptoms babyId={baby.id!} />}
      </TabPanel>
    </>
  );
}

// ---------------------------------------------------------------------------
// Vacinas
// ---------------------------------------------------------------------------

function Vaccines({ babyId }: { babyId: number }) {
  const { baby } = useBabyContext();
  const day = today();
  const list = useLive(() => repos.records.listVaccines(babyId), [babyId]).value;
  const pregnancy = useLive(() => repos.pregnancies.active(), []).value;
  if (!list) return <Loading />;

  const groups = new Map<number | null, Vaccine[]>();
  for (const v of list) {
    const key = v.recommendedAgeMonths ?? null;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(v);
  }

  return (
    <>
      <div className="btn-row">
        <Link className="btn tonal" to={formPath({ type: 'VACCINE' })}>
          <Icon name="add" size={20} />
          Nova vacina
        </Link>
        {!baby?.isMother && (
        <button
          type="button"
          className="btn outline"
          onClick={async () => {
            const added = await repos.records.addSuggestedVaccines(baby!);
            showToast(added === 0 ? 'O calendário sugerido já está completo.' : `${added} vacinas previstas foram adicionadas.`);
          }}
        >
          Adicionar calendário sugerido
        </button>
        )}
        {baby?.isMother && pregnancy && (
          <button
            type="button"
            className="btn outline"
            onClick={async () => {
              const added = await repos.records.addSuggestedPregnancyVaccines(baby.id!, pregnancy.dueDate);
              showToast(added === 0 ? 'As vacinas sugeridas da gestação já estão na lista.' : `${added} vacinas da gestação foram adicionadas.`);
            }}
          >
            Adicionar vacinas da gestação
          </button>
        )}
      </div>
      {list.length === 0 && (
        <EmptyHint>
          {baby?.isMother ? 'Nenhuma vacina registrada. Toque em Nova vacina para registrar as suas, com a data prevista ou aplicada.' : 'Nenhuma vacina registrada. Adicione o calendário sugerido para ver as próximas doses.'}
        </EmptyHint>
      )}
      {[...groups].map(([months, vaccines]) => {
        const applied = vaccines.filter((v) => v.status === 'APPLIED').length;
        const overdue = vaccines.filter((v) => vaccineDisplayStatus(v, day) === 'OVERDUE').length;
        const open = vaccines.some((v) => ['OVERDUE', 'PENDING'].includes(vaccineDisplayStatus(v, day)));
        return (
          <Section
            key={months ?? 'outras'}
            title={VaccineSchedule.ageGroupLabel(months)}
            subtitle={`${applied} de ${vaccines.length} aplicadas${overdue > 0 ? ` · ${overdue} atrasada(s)` : ''}`}
            icon={<TypeBadge type="VACCINE" />}
            defaultOpen={open}
          >
            {vaccines.map((v) => {
              const status = vaccineDisplayStatus(v, day);
              const date = vaccineReferenceDate(v);
              return (
                <Row
                  key={v.id}
                  href={`#/${formPath({ type: 'VACCINE', id: v.id })}`}
                  headline={vaccineTitle(v)}
                  support={[date ? `${v.status === 'APPLIED' ? 'Aplicada em' : 'Prevista para'} ${Formats.date(date)}` : null, baby?.isMother && v.status !== 'APPLIED' ? v.notes : null].filter(Boolean).join(' · ') || undefined}
                  trail={<StatusPill label={vaccineDisplayLabel[status]} color={VACCINE_STATUS_COLOR[status]} icon={VACCINE_STATUS_ICON[status]} />}
                  actionLabel="Abrir vacina"
                />
              );
            })}
          </Section>
        );
      })}
      {baby?.isMother ? (
        <>
          <p className="small-text muted">Confira a sua caderneta de vacinação e as orientações da sua equipe de saúde. Fonte da lista sugerida: {PREGNANCY_VACCINES_SOURCE}.</p>
          <p className="small-text muted">{PREGNANCY_VACCINES_OTHERS}</p>
        </>
      ) : (
        <p className="small-text muted">{Texts.VACCINE_NOTE}</p>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------------

function Appointments({ babyId }: { babyId: number }) {
  const list = useLive(() => repos.records.listAppointments(babyId), [babyId]).value;
  if (!list) return <Loading />;
  const at = now();
  const upcoming = list.filter((a) => a.status === 'SCHEDULED' && a.dateTime >= at).sort((a, b) => a.dateTime.localeCompare(b.dateTime));
  const history = list.filter((a) => !upcoming.includes(a));

  const row = (a: Appointment) => {
    const needsConfirm = a.status === 'SCHEDULED' && a.dateTime < at;
    return (
      <Row
        key={a.id}
        href={`#/${formPath({ type: 'APPOINTMENT', id: a.id })}`}
        badge={<TypeBadge type="APPOINTMENT" />}
        overline={Formats.dateTime(a.dateTime)}
        headline={a.title}
        support={[a.status !== 'SCHEDULED' ? appointmentStatusLabel[a.status] : needsConfirm ? 'Foi realizada? Toque para atualizar.' : null, a.professional, a.place].filter(Boolean).join(' · ')}
        actionLabel="Abrir consulta"
      />
    );
  };

  return (
    <>
      <div className="btn-row">
        <Link className="btn tonal" to={formPath({ type: 'APPOINTMENT' })}>
          <Icon name="add" size={20} />
          Nova consulta
        </Link>
      </div>
      <Section title={`Próximas (${upcoming.length})`} icon={<Icon name="event" />} defaultOpen>
        {upcoming.length === 0 ? <EmptyHint>Nenhuma consulta agendada. Toque em Nova consulta para marcar a próxima.</EmptyHint> : upcoming.map(row)}
      </Section>
      <Section title={`Histórico (${history.length})`} icon={<Icon name="clock" />}>
        {history.length === 0 ? <EmptyHint>Nenhuma consulta realizada ou cancelada ainda.</EmptyHint> : history.map(row)}
      </Section>
    </>
  );
}

// ---------------------------------------------------------------------------
// Medicamentos
// ---------------------------------------------------------------------------

function Medications({ babyId }: { babyId: number }) {
  const list = useLive(() => repos.records.listMedications(babyId), [babyId]).value;
  if (!list) return <Loading />;
  const at = now();
  // Doses ainda sem confirmação (inclusive as que já passaram do horário) ficam em "Próximas".
  const upcoming = list.filter((m) => m.status === 'SCHEDULED').sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const history = list.filter((m) => m.status !== 'SCHEDULED').sort((a, b) => medicationReferenceTime(b).localeCompare(medicationReferenceTime(a)));

  const giveNow = async (m: MedicationDose) => {
    await repos.records.saveMedication({ ...m, status: 'GIVEN', givenAt: now() });
    showToast('Dose registrada como realizada.');
  };

  const row = (m: MedicationDose) => {
    const item = medicationToTimelineItem(m, at);
    const overdue = m.status === 'SCHEDULED' && m.scheduledAt < at;
    return (
      <Row
        key={m.id}
        href={`#/${formPath({ type: 'MEDICATION', id: m.id })}`}
        badge={<TypeBadge type="MEDICATION" />}
        overline={Formats.dateTime(medicationReferenceTime(m))}
        headline={item.title}
        support={medicationStatusText(m, at)}
        trail={overdue ? <span className="pill" style={{ color: 'var(--pending)' }}>Não registrado</span> : undefined}
        actionLabel="Abrir dose de medicamento"
      />
    );
  };

  return (
    <>
      <div className="btn-row">
        <Link className="btn tonal" to={formPath({ type: 'MEDICATION' })}>
          <Icon name="add" size={20} />
          Agendar medicamento
        </Link>
        <Link className="btn outline" to={formPath({ type: 'MEDICATION', preset: 'given' })}>
          Registrar dose dada
        </Link>
      </div>
      <Section title={`Próximas (${upcoming.length})`} icon={<Icon name="pill" />} defaultOpen>
        {upcoming.length === 0 ? (
          <EmptyHint>Nenhuma dose agendada. Toque em Agendar medicamento para marcar os horários.</EmptyHint>
        ) : (
          upcoming.map((m) => (
            <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <div style={{ flex: 1, minWidth: 0 }}>{row(m)}</div>
              <button type="button" className="btn tonal small" onClick={() => void giveNow(m)}>
                Realizar agora
              </button>
            </div>
          ))
        )}
      </Section>
      <Section title={`Histórico (${history.length})`} icon={<Icon name="clock" />}>
        {history.length === 0 ? <EmptyHint>Nenhuma dose registrada ainda.</EmptyHint> : history.map(row)}
      </Section>
      <p className="small-text muted">{Texts.MEDICATION_NOTE}</p>
    </>
  );
}

// ---------------------------------------------------------------------------
// Sintomas
// ---------------------------------------------------------------------------

function Symptoms({ babyId }: { babyId: number }) {
  const { baby } = useBabyContext();
  const [filter, setFilter] = useState<Symptom | 'ALL'>('ALL');
  const list = useLive(() => repos.records.listHealthEvents(babyId), [babyId]).value;
  if (!list) return <Loading />;
  const shown = filter === 'ALL' ? list : list.filter((e) => e.symptoms.includes(filter));
  return (
    <>
      <div className="btn-row">
        <Link className="btn tonal" to={formPath({ type: 'HEALTH_EVENT' })}>
          <Icon name="add" size={20} />
          Registrar sintoma
        </Link>
        <Link className="btn tonal" to="temperatura">
          <Icon name="sick" size={20} />
          Curva de temperatura
        </Link>
      </div>
      <SelectField
        label="Filtrar por sintoma"
        value={filter}
        onChange={setFilter}
        options={[{ value: 'ALL', label: 'Todos os sintomas' }, ...symptomsFor(!!baby?.isMother).map((s) => ({ value: s, label: symptomLabel[s] }))]}
      />
      {shown.length === 0 ? (
        <EmptyHint>Nenhum sintoma registrado. Se notar algum sinal, toque em Registrar sintoma.</EmptyHint>
      ) : (
        shown.map((e) => {
          const item = healthToTimelineItem(e);
          return (
            <Row
              key={e.id}
              href={`#/${formPath({ type: 'HEALTH_EVENT', id: e.id })}`}
              badge={<TypeBadge type="HEALTH_EVENT" />}
              overline={Formats.dateTime(e.dateTime)}
              headline={item.title}
              support={item.detail}
              actionLabel="Abrir registro de sintoma"
            />
          );
        })
      )}
      <Card>
        <p className="small-text">{Texts.DISCLAIMER}</p>
      </Card>
    </>
  );
}
