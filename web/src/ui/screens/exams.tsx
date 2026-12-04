// Exames do pré-natal (Saúde → Exames do pré-natal, perfil da mãe): a lista da mãe (a fazer, pedido, feito, com resultado e
// fotos do laudo) e os exames de rotina que a Caderneta Brasileira da Gestante diz que podem ser indicados em cada fase.
// O app não interpreta resultado nem guarda valores de referência: quem explica os exames é a equipe de saúde.

import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { EXAM_CLINICAL, EXAM_HIGH_RISK, EXAM_PERIOD_LABEL, EXAMS_NOTE, EXAMS_SOURCE, type ExamSuggestion } from '../../content/exams';
import { describeExam, examStatus, examStatusLabel, suggestionsFor } from '../../domain/exams';
import { MOTHER_OWNER, type Exam, type ExamPeriodKey } from '../../domain/types';
import { Card, EmptyHint, Loading, Row, Section, showToast } from '../components';
import { useBabyContext } from '../context';
import { Icon } from '../icons';
import { Link } from '../link';
import { formPath, goBack } from '../router';
import { NoBaby } from './shared';

const PERIODS: Exclude<ExamPeriodKey, 'OTHER'>[] = ['T1', 'T2', 'T3', 'BIRTH'];

export function ExamsScreen() {
  const { baby } = useBabyContext();
  const state = useLive(async () => ({ mother: (await repos.mother.get()) ?? null, exams: await repos.records.listExams(MOTHER_OWNER) }), []);

  if (state.loading || !state.value) return <Loading />;
  const { mother, exams } = state.value;
  if (!mother) return <NoBaby>Os exames do pré-natal são da gestação. Cadastre a gestação para usar.</NoBaby>;
  if (!baby?.isMother) return <NoBaby>Os exames do pré-natal são do seu perfil. Troque para o seu perfil (a mãe) no topo da tela.</NoBaby>;

  const add = async (s: ExamSuggestion, period: ExamPeriodKey) => {
    await repos.records.saveExam({ babyId: MOTHER_OWNER, key: s.key, name: s.name, period });
    showToast('Exame adicionado à sua lista, como "a fazer".');
  };

  const suggestionRow = (s: ExamSuggestion, period: ExamPeriodKey) => {
    const mine = exams.find((e) => e.key === s.key) ?? null;
    return (
      <li key={s.key} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: '2px 12px' }}>
        <span style={{ overflowWrap: 'anywhere' }}>
          <strong>{s.name}</strong>
          {s.note && <span className="small-text muted" style={{ display: 'block' }}>{s.note[0].toUpperCase() + s.note.slice(1)}.</span>}
          {mine && <span className="small-text" style={{ display: 'block' }}>Na sua lista: {examStatusLabel[examStatus(mine)].toLowerCase()}</span>}
        </span>
        {mine ? (
          <Link className="btn text small" to={formPath({ type: 'EXAM', id: mine.id })}>
            Abrir<span className="sr-only"> {s.name}</span>
          </Link>
        ) : (
          <button type="button" className="btn text small" onClick={() => void add(s, period)}>
            Adicionar à lista<span className="sr-only">: {s.name}</span>
          </button>
        )}
      </li>
    );
  };

  const list = { listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 } as const;
  const row = (e: Exam) => (
    <Row
      key={e.id}
      href={`#/${formPath({ type: 'EXAM', id: e.id })}`}
      overline={EXAM_PERIOD_LABEL[e.period]}
      headline={e.name}
      support={describeExam(e)}
      actionLabel="Abrir exame"
    />
  );

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Exames do pré-natal</h1>
      </header>
      <p className="muted">{EXAMS_NOTE}</p>

      <div className="btn-row">
        <Link className="btn" to={formPath({ type: 'EXAM' })}>
          <Icon name="add" size={20} />
          Novo exame
        </Link>
      </div>

      <Card>
        <h2>Meus exames</h2>
        {exams.length === 0 ? <EmptyHint>Nenhum exame ainda. Adicione os que a sua equipe pedir, ou escolha da lista da caderneta abaixo.</EmptyHint> : <div role="list">{exams.map((e) => <div role="listitem" key={e.id}>{row(e)}</div>)}</div>}
      </Card>

      <h2>Exames de rotina da caderneta</h2>
      {PERIODS.map((period) => (
        <Section key={period} title={EXAM_PERIOD_LABEL[period]} subtitle={`${suggestionsFor(period, exams).filter((s) => s.exam).length} de ${suggestionsFor(period, exams).length} na sua lista`}>
          <div className="pad">
            <ul style={list}>{suggestionsFor(period, exams).map(({ suggestion }) => suggestionRow(suggestion, period))}</ul>
          </div>
        </Section>
      ))}
      <Section title="Quando a equipe indicar" subtitle="Exames que não são de rotina para todas">
        <div className="pad">
          <p className="small-text muted">A caderneta diz que a equipe avalia cada situação e pode pedir estes exames quando há sinais, sintomas, histórico de saúde, fatores de risco ou necessidades específicas.</p>
          <ul style={list}>{EXAM_CLINICAL.map((s) => suggestionRow(s, 'OTHER'))}</ul>
        </div>
      </Section>
      <Section title="Pré-natal de alto risco" subtitle="Exames complementares, de acordo com o critério clínico">
        <div className="pad">
          <ul style={list}>{EXAM_HIGH_RISK.map((s) => suggestionRow(s, 'OTHER'))}</ul>
        </div>
      </Section>
      <p className="small-text muted">Fonte da lista: {EXAMS_SOURCE}. O app não traz valores de referência: os resultados variam de laboratório para laboratório.</p>
    </>
  );
}
