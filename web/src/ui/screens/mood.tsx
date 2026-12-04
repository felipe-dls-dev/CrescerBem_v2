// Humor e bem-estar (Saúde → Humor e bem-estar, perfil da mãe): um registro de 10 segundos por dia, só para ela. Não é
// questionário nem diagnóstico. Fica fora do PDF, dos links e da Agenda. Se ela disser que precisou de ajuda, a tela mostra
// onde buscar (UBS, CVV 188, SAMU 192), como a Caderneta Brasileira da Gestante orienta.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { MENTAL_HEALTH_ASK_FOR_HELP } from '../../content/postpartum';
import { minusDays, plusDays, today } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import { ENERGIES, ENERGY_LABEL, MOODS, MOOD_LABEL, MOOD_NOTE_MAX, daysNeedingHelp, describeMood, entryOf, lastDays } from '../../domain/mood';
import { MOTHER_OWNER } from '../../domain/types';
import { Card, Loading, Row, Section, showToast } from '../components';
import { useBabyContext } from '../context';
import { CheckField, ChoiceChips, TextField } from '../fields';
import { Icon } from '../icons';
import { Link } from '../link';
import { goBack } from '../router';
import { NoBaby } from './shared';

export function MoodScreen() {
  const { baby } = useBabyContext();
  const state = useLive(async () => ({ mother: (await repos.mother.get()) ?? null, entries: await repos.moods.list(MOTHER_OWNER) }), []);
  const todayDate = today();
  const [day, setDay] = useState(todayDate);
  const [draft, setDraft] = useState<{ mood: number | null; energy: number | null; needsHelp: boolean; notes: string } | null>(null);

  if (state.loading || !state.value) return <Loading />;
  const { mother, entries } = state.value;
  if (!mother) return <NoBaby>O humor e bem-estar é do seu perfil. Cadastre a gestação para usar.</NoBaby>;
  if (!baby?.isMother) return <NoBaby>O humor e bem-estar é só seu. Troque para o seu perfil (a mãe) no topo da tela.</NoBaby>;

  const saved = entryOf(entries, day);
  const d = draft ?? { mood: saved?.mood ?? null, energy: saved?.energy ?? null, needsHelp: saved?.needsHelp ?? false, notes: saved?.notes ?? '' };
  const edit = (patch: Partial<typeof d>) => setDraft({ ...d, ...patch });
  const week = lastDays(entries, todayDate, 7);
  const needing = daysNeedingHelp(week);

  const save = async () => {
    if (d.mood === null) return;
    await repos.moods.saveDay(MOTHER_OWNER, day, { mood: d.mood, energy: d.energy, needsHelp: d.needsHelp, notes: d.notes });
    setDraft(null);
    showToast('Dia salvo.');
  };

  const showSupport = (saved?.needsHelp ?? false) || d.needsHelp;

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Humor e bem-estar</h1>
      </header>
      <p className="muted">Um registro curto por dia, só seu. Fica fora do PDF, dos links e da Agenda, e não é um teste: o app não diz o que você sente.</p>

      <Card>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <button type="button" className="icon-btn" aria-label="Dia anterior" onClick={() => { setDay(minusDays(day, 1)); setDraft(null); }}>
            <Icon name="back" />
          </button>
          <h2 style={{ textAlign: 'center' }}>{day === todayDate ? 'Hoje' : Formats.longDate(day)}</h2>
          <button type="button" className="icon-btn" aria-label="Próximo dia" disabled={day >= todayDate} onClick={() => { setDay(plusDays(day, 1)); setDraft(null); }}>
            <span style={{ display: 'inline-block', transform: 'scaleX(-1)' }}>
              <Icon name="back" />
            </span>
          </button>
        </div>
        <ChoiceChips legend="Como está o seu humor?" value={d.mood === null ? null : String(d.mood)} onChange={(v) => edit({ mood: v ? Number(v) : null })} options={MOODS.map((m) => ({ value: String(m), label: MOOD_LABEL[m] }))} />
        <ChoiceChips legend="E a energia? (opcional)" value={d.energy === null ? null : String(d.energy)} onChange={(v) => edit({ energy: v ? Number(v) : null })} options={ENERGIES.map((e) => ({ value: String(e), label: ENERGY_LABEL[e] }))} allowNone />
        <CheckField label="Precisei de ajuda hoje" hint="Marque se você precisou de apoio, de alguém para ajudar ou de conversar." checked={d.needsHelp} onChange={(v) => edit({ needsHelp: v })} />
        <TextField label="Uma nota (opcional)" value={d.notes} onChange={(v) => edit({ notes: v })} multiline maxLength={MOOD_NOTE_MAX} />
        <div className="btn-row">
          <button type="button" className="btn" disabled={d.mood === null || draft === null} onClick={() => void save()}>
            Salvar o dia
          </button>
        </div>
        {d.mood === null && <p className="small-text muted">Escolha como está o humor para salvar.</p>}
      </Card>

      {showSupport && (
        <Card tone="warn">
          <h2>Você não precisa passar por isso sozinha</h2>
          <p>{MENTAL_HEALTH_ASK_FOR_HELP}</p>
          <p className="small-text">Procure a UBS ou um serviço de saúde se o que você sente é intenso, não melhora ou pesa para cuidar de você e do bebê.</p>
          <div className="btn-row">
            <a className="btn tonal" href="tel:188">
              CVV 188: apoio emocional
            </a>
            <a className="btn danger" href="tel:192">
              SAMU 192: emergência
            </a>
          </div>
          <div className="btn-row">
            <Link className="btn text small" to="pos-parto">
              Ver os sinais de alerta emocionais
            </Link>
            <Link className="btn text small" to="contatos">
              Contatos úteis
            </Link>
          </div>
        </Card>
      )}

      <Section title="Últimos 7 dias" subtitle={needing > 0 ? `${needing} dia(s) em que você precisou de ajuda` : 'Só você vê'} icon={<Icon name="sparkle" />} defaultOpen>
        <div role="list">
          {week
            .slice()
            .reverse()
            .map(({ date, entry }) => (
              <div role="listitem" key={date}>
                <Row overline={date === todayDate ? 'Hoje' : Formats.longDate(date)} headline={entry ? describeMood(entry) : 'Sem registro'} support={entry?.notes ?? undefined} />
              </div>
            ))}
        </div>
      </Section>

      <p className="small-text muted">Se o cansaço ou a tristeza pesarem, converse com a sua rede de apoio ou com a equipe de saúde. Em emergência, ligue 192.</p>
    </>
  );
}
