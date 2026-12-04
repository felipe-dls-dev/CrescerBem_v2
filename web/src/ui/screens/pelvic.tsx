// Exercício do assoalho pélvico (Saúde → Assoalho pélvico, perfil da mãe): um cronômetro guiado (contraia e relaxe), com
// repetições e séries, e o histórico dos dias. Os tempos, as repetições e as séries são os que a mãe digitar, combinados com
// a equipe de saúde: o app não traz valores recomendados e não ensina a técnica. Cada sessão terminada vira um registro de
// atividade (o mesmo tipo da "barriga para baixo" do bebê).

import { useEffect, useMemo, useRef, useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { activityMinutes, formatActivityDuration } from '../../domain/activity';
import { dateOf, now, today } from '../../domain/dates';
import { Formats, plural } from '../../domain/formats';
import { PELVIC_KEYS, PELVIC_LABEL, buildSteps, cleanPelvicConfig, parsePelvicConfig, progressAt, stepLabel, stepPosition, totalSeconds, type PelvicConfig, type PelvicKey } from '../../domain/pelvic';
import { MOTHER_OWNER } from '../../domain/types';
import { Card, Loading, Row, Section, showToast } from '../components';
import { useBabyContext } from '../context';
import { TextField } from '../fields';
import { Icon } from '../icons';
import { formPath, goBack } from '../router';
import { NoBaby } from './shared';

const STORAGE_KEY = 'crescerbem.assoalho';

const loadConfig = (): PelvicConfig | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? cleanPelvicConfig(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
};
const saveConfig = (config: PelvicConfig): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    /* sem armazenamento: vale só até fechar a tela */
  }
};

const mmss = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export function PelvicScreen() {
  const { baby } = useBabyContext();
  const state = useLive(async () => ({ mother: (await repos.mother.get()) ?? null, sessions: await repos.records.listActivities(MOTHER_OWNER, 'PELVIC_FLOOR') }), []);
  const [config, setConfig] = useState<PelvicConfig | null>(loadConfig);
  const [texts, setTexts] = useState<Record<PelvicKey, string>>(() => {
    const c = loadConfig();
    return { contractSeconds: String(c?.contractSeconds ?? ''), relaxSeconds: String(c?.relaxSeconds ?? ''), reps: String(c?.reps ?? ''), sets: String(c?.sets ?? ''), restSeconds: String(c?.restSeconds ?? '0') };
  });
  const [errors, setErrors] = useState<Partial<Record<PelvicKey, string>>>({});
  const [running, setRunning] = useState<{ startMs: number; startAt: string } | null>(null);
  const [tick, setTick] = useState(0);
  const announced = useRef('');
  const [announcement, setAnnouncement] = useState('');

  const steps = useMemo(() => (config ? buildSteps(config) : []), [config]);
  const progress = running && config ? progressAt(steps, (Date.now() - running.startMs) / 1000) : null;

  // O relógio da sessão: confere a cada 250 ms (quem vale é o horário, não a contagem de ticks).
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 250);
    return () => window.clearInterval(id);
  }, [running]);

  // Termina sozinha ao acabar o último passo, e avisa a cada troca de passo (sem repetir a cada segundo).
  useEffect(() => {
    if (!running || !config || !progress) return;
    if (progress.done) {
      void finish(running.startAt);
      return;
    }
    const key = `${progress.index}`;
    if (announced.current !== key) {
      announced.current = key;
      setAnnouncement(`${stepLabel[progress.step.kind]}. ${stepPosition(progress.step, config)}.`);
      if (typeof navigator.vibrate === 'function') navigator.vibrate(60);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, running]);

  if (state.loading || !state.value) return <Loading />;
  const { mother, sessions } = state.value;
  if (!mother) return <NoBaby>O exercício do assoalho pélvico é do seu perfil. Cadastre a gestação para usar.</NoBaby>;
  if (!baby?.isMother) return <NoBaby>O exercício do assoalho pélvico é do seu perfil. Troque para o seu perfil (a mãe) no topo da tela.</NoBaby>;

  async function finish(startAt: string) {
    setRunning(null);
    announced.current = '';
    setAnnouncement('Sessão terminada.');
    await repos.records.saveActivity({ babyId: MOTHER_OWNER, kind: 'PELVIC_FLOOR', start: startAt, end: now() });
    showToast('Sessão terminada e salva.');
  }

  const saveTimes = () => {
    const parsed = parsePelvicConfig(texts);
    if ('errors' in parsed) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    saveConfig(parsed.config);
    setConfig(parsed.config);
    showToast('Tempos salvos.');
  };

  const start = () => {
    announced.current = '';
    setRunning({ startMs: Date.now(), startAt: now() });
    setTick(0);
  };

  const day = today();
  const byDay = new Map<string, number>();
  for (const s of sessions) byDay.set(dateOf(s.start), (byDay.get(dateOf(s.start)) ?? 0) + 1);
  const recent = [...byDay.entries()].slice(0, 7);
  const todayCount = byDay.get(day) ?? 0;

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Assoalho pélvico</h1>
      </header>
      <p className="muted">Um cronômetro guiado: ele diz quando contrair e quando relaxar. Os tempos são os que você digitar, combinados com a sua equipe de saúde. O Crescer Bem não traz tempos recomendados nem ensina como fazer o exercício: peça essa orientação à equipe (UBS, fisioterapeuta ou equipe multiprofissional).</p>

      {running && progress && config ? (
        <Card tone="primary">
          <p className="overline">
            {stepPosition(progress.step, config)}
          </p>
          <p style={{ fontSize: '2.5rem', fontWeight: 700, margin: 0 }} data-testid="pelvic-phase">
            {stepLabel[progress.step.kind]}
          </p>
          <p style={{ fontSize: '2rem', margin: 0 }} data-testid="pelvic-clock" aria-hidden="true">
            {mmss(progress.remaining)}
          </p>
          <progress className="progress" max={progress.total} value={Math.min(progress.total, progress.elapsed)} aria-label={`Sessão: ${Math.round((progress.elapsed / progress.total) * 100)}% concluída`} />
          <div className="btn-row">
            <button type="button" className="btn tonal" onClick={() => void finish(running.startAt)}>
              Terminar agora e salvar
            </button>
            <button
              type="button"
              className="btn text"
              onClick={() => {
                setRunning(null);
                announced.current = '';
                setAnnouncement('Sessão cancelada, nada foi salvo.');
              }}
            >
              Cancelar sem salvar
            </button>
          </div>
        </Card>
      ) : (
        <Card>
          <h2>Sessão</h2>
          {config ? (
            <>
              <p>
                {plural(config.sets, 'série', 'séries')} de {plural(config.reps, 'repetição', 'repetições')}: contrair {config.contractSeconds} s e relaxar {config.relaxSeconds} s
                {config.restSeconds > 0 ? `, com ${config.restSeconds} s de descanso entre as séries` : ''}. Duração: {mmss(totalSeconds(steps))}.
              </p>
              <div className="btn-row">
                <button type="button" className="btn" onClick={start}>
                  Começar a sessão
                </button>
              </div>
            </>
          ) : (
            <p className="muted">Digite os tempos combinados com a sua equipe, abaixo, para poder começar.</p>
          )}
          <p className="small-text" aria-live="polite">
            {todayCount === 0 ? 'Nenhuma sessão hoje.' : `${plural(todayCount, 'sessão hoje', 'sessões hoje')}.`}
          </p>
        </Card>
      )}
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <Card>
        <h2>Tempos combinados com a equipe</h2>
        {PELVIC_KEYS.map((key) => (
          <TextField key={key} label={PELVIC_LABEL[key]} value={texts[key]} onChange={(v) => setTexts({ ...texts, [key]: v })} inputMode="numeric" maxLength={3} error={errors[key] ?? null} />
        ))}
        <div className="btn-row">
          <button type="button" className="btn tonal" disabled={running !== null} onClick={saveTimes}>
            Salvar os tempos
          </button>
        </div>
        <p className="small-text muted">Os tempos ficam só neste aparelho. Descanso 0 = sem descanso entre as séries.</p>
      </Card>

      <Section title="Últimos dias" subtitle={sessions.length === 0 ? 'Nenhuma sessão ainda' : `${plural(sessions.length, 'sessão', 'sessões')} no total`} icon={<Icon name="sparkle" />} defaultOpen>
        {sessions.length === 0 ? (
          <p className="small-text muted" style={{ padding: '0 16px' }}>As sessões que você terminar aparecem aqui.</p>
        ) : (
          <div role="list">
            {recent.map(([date, count]) => (
              <div role="listitem" key={date}>
                <Row overline={date === day ? 'Hoje' : Formats.longDate(date)} headline={plural(count, 'sessão', 'sessões')} />
              </div>
            ))}
            {sessions.slice(0, 5).map((s) => (
              <div role="listitem" key={s.id}>
                <Row
                  href={`#/${formPath({ type: 'ACTIVITY', id: s.id })}`}
                  overline={`${Formats.shortDate(dateOf(s.start))} ${Formats.time(s.start.slice(11, 16))}`}
                  headline={formatActivityDuration(activityMinutes(s))}
                  actionLabel="Abrir sessão"
                />
              </div>
            ))}
          </div>
        )}
      </Section>
    </>
  );
}
