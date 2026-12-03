// Contador de contrações e contador de movimentos do bebê (aba Gestação).
// A contagem fica guardada no aparelho enquanto estiver aberta: dá para fechar o app e voltar.
// Só mede e mostra; os textos de alerta vêm do Ministério da Saúde (veja domain/trackers.ts).

import { useEffect, useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { Formats } from '../../domain/formats';
import {
  CONTRACTION_PATTERN,
  CONTRACTION_PATTERN_REACHED,
  MINUTE,
  MOVEMENT_ALERT_TEXT,
  MOVEMENT_COUNT_REFERENCE,
  MOVEMENT_NO_TARGET_NOTE,
  SEEK_CARE_SOURCE,
  SECOND,
  TRAINING_CONTRACTIONS_NOTE,
  WHEN_TO_SEEK_CARE,
  contractionPattern,
  contractionStats,
  formatClock,
  formatSpan,
  intervalsSec,
  movementAlert,
  movementStats,
} from '../../domain/trackers';
import type { TrackerKind, TrackerSession } from '../../domain/types';
import { Card, ConfirmDialog, EmptyHint, Loading, Row, Section } from '../components';
import { ChosenMaternityCard } from '../maternityCard';
import { Icon } from '../icons';
import { goBack } from '../router';

const pad = (n: number) => String(n).padStart(2, '0');
const localDate = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const localTime = (ms: number) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const when = (ms: number) => `${Formats.date(localDate(ms))} às ${localTime(ms)}`;
const clockBetween = (from: number, to: number) => formatClock((to - from) / SECOND);

/** Relógio da tela: bate a cada segundo enquanto há contagem em andamento. */
function useNow(running: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  return now;
}

function Header({ title }: { title: string }) {
  return (
    <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
      <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
        <Icon name="back" />
      </button>
      <h1>{title}</h1>
    </header>
  );
}

/** Quando procurar a maternidade: sempre à vista, com a fonte. */
function SeekCareCard({ withTraining }: { withTraining?: boolean }) {
  return (
    <Card tone="warn">
      <h2>Quando procurar a maternidade</h2>
      <ul style={{ margin: 0, paddingLeft: 20 }}>
        {WHEN_TO_SEEK_CARE.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {withTraining && <p className="small-text">{TRAINING_CONTRACTIONS_NOTE}</p>}
      <p className="small-text">{SEEK_CARE_SOURCE}</p>
    </Card>
  );
}

/** Mantém a lista do histórico e o apagar com confirmação, iguais nas duas telas. */
function History({ kind, render }: { kind: TrackerKind; render: (session: TrackerSession) => { headline: string; support: string } }) {
  const history = useLive(() => repos.trackers.history(kind), [kind]);
  const [removing, setRemoving] = useState<TrackerSession | null>(null);
  const rows = history.value ?? [];
  if (rows.length === 0) return null;
  return (
    <>
      <Section title="Contagens anteriores" subtitle={`${rows.length} guardada(s) neste aparelho`}>
        {rows.map((s) => {
          const { headline, support } = render(s);
          return (
            <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Row headline={headline} support={support} />
              </div>
              <button type="button" className="icon-btn" aria-label={`Apagar a contagem de ${when(s.startedAt)}`} onClick={() => setRemoving(s)}>
                <Icon name="delete" />
              </button>
            </div>
          );
        })}
      </Section>
      <ConfirmDialog
        open={removing !== null}
        title="Apagar esta contagem?"
        message={removing ? `A contagem de ${when(removing.startedAt)} será apagada deste aparelho.` : null}
        confirmLabel="Apagar"
        cancelLabel="Manter"
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          const target = removing;
          setRemoving(null);
          if (target?.id !== undefined) void repos.trackers.delete(target.id);
        }}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Contrações
// ---------------------------------------------------------------------------

export function ContractionsScreen() {
  const active = useLive(() => repos.trackers.active('CONTRACTIONS'), []);
  const [ending, setEnding] = useState(false);
  const [announce, setAnnounce] = useState('');
  const session = active.value;
  const items = session?.items ?? [];
  const stats = contractionStats(items);
  const pattern = contractionPattern(items);
  const now = useNow(!!session);

  // Sempre relê do banco: dois toques seguidos não perdem nenhuma contração.
  const begin = async () => {
    const t = Date.now();
    const current = (await repos.trackers.active('CONTRACTIONS')) ?? (await repos.trackers.start('CONTRACTIONS', t));
    if (current.items.length > 0 && current.items[current.items.length - 1].end == null) return;
    await repos.trackers.setItems(current, [...current.items, { start: t }]);
    setAnnounce(`Contração ${current.items.length + 1} começou.`);
  };
  const stop = async () => {
    const t = Date.now();
    const current = await repos.trackers.active('CONTRACTIONS');
    if (!current || current.items.length === 0) return;
    const last = current.items[current.items.length - 1];
    if (last.end != null) return;
    await repos.trackers.setItems(current, [...current.items.slice(0, -1), { ...last, end: t }]);
    setAnnounce(`Contração ${current.items.length} terminou: ${Math.round((t - last.start) / SECOND)} segundos.`);
  };
  const undo = async () => {
    const current = await repos.trackers.active('CONTRACTIONS');
    if (!current || current.items.length === 0) return;
    await repos.trackers.setItems(current, current.items.slice(0, -1));
    setAnnounce('Última contração desfeita.');
  };
  const finish = async () => {
    const current = await repos.trackers.active('CONTRACTIONS');
    setEnding(false);
    if (current) await repos.trackers.finish(current, Date.now());
    setAnnounce('Contagem encerrada e guardada.');
  };

  if (active.loading) return <Loading />;
  const last = items[items.length - 1];
  const recent = [...items].reverse().slice(0, 8);
  const starts = items.map((i) => i.start);

  return (
    <>
      <Header title="Contador de contrações" />
      <p className="muted">Toque quando a contração começar e quando terminar. O app mede a duração e o intervalo (do começo de uma ao começo da outra).</p>

      {stats.inProgress ? (
        <button type="button" className="btn xl danger" onClick={() => void stop()}>
          Terminou a contração
          <span className="xl-timer" aria-hidden="true">
            {clockBetween(last.start, now)}
          </span>
        </button>
      ) : (
        <button type="button" className="btn xl" onClick={() => void begin()}>
          Começou uma contração
        </button>
      )}
      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>

      <ChosenMaternityCard />

      {pattern.reached && (
        <Card tone="error">
          <h2>Procure a maternidade</h2>
          <p>{CONTRACTION_PATTERN_REACHED}</p>
          <p className="small-text">Se perder líquido, sangrar ou o bebê mexer menos, vá sem esperar. Em emergência, ligue 192 (SAMU).</p>
        </Card>
      )}

      <Card>
        <h2>Contagem de agora</h2>
        {items.length === 0 ? (
          <EmptyHint>Nenhuma contração registrada nesta contagem.</EmptyHint>
        ) : (
          <>
            <p>
              <strong>{stats.count}</strong> contração(ões) registrada(s)
              {stats.inProgress ? ' (uma em andamento)' : ''}.
            </p>
            {stats.lastDurationSec !== null && (
              <p>
                Última: duração <strong>{formatClock(stats.lastDurationSec)}</strong>
                {stats.lastIntervalSec !== null && (
                  <>
                    , intervalo <strong>{formatClock(stats.lastIntervalSec)}</strong>
                  </>
                )}
                .
              </p>
            )}
            {stats.avgDurationSec !== null && (
              <p>
                Média das últimas {Math.min(stats.count, 5)}: duração {formatClock(stats.avgDurationSec)}
                {stats.avgIntervalSec !== null && <>, intervalo {formatClock(stats.avgIntervalSec)}</>}.
              </p>
            )}
            <progress
              className="progress"
              max={CONTRACTION_PATTERN.minSpanMin}
              value={Math.min(pattern.spanMin, CONTRACTION_PATTERN.minSpanMin)}
              aria-label={`Contrações a cada 5 minutos ou menos, de 30 segundos ou mais: ${Math.floor(pattern.spanMin)} de 60 minutos`}
            />
            <p className="small-text muted">
              {pattern.runCount > 1
                ? `Há ${formatSpan(pattern.spanMin * MINUTE)} com contrações a cada 5 minutos ou menos, de 30 segundos ou mais. A Caderneta da Gestante orienta avaliar na maternidade se isso passar de 1 hora.`
                : 'Ainda não há uma sequência de contrações a cada 5 minutos ou menos, de 30 segundos ou mais.'}
            </p>
          </>
        )}
        {recent.length > 0 && (
          <ol className="tracker-list" aria-label="Últimas contrações, da mais recente para a mais antiga">
            {recent.map((item, i) => {
              const index = items.length - i;
              const interval = intervalsSec(items)[index - 2];
              return (
                <li key={item.start}>
                  <span>
                    <strong>#{index}</strong> às {localTime(item.start)}
                  </span>
                  <span>
                    duração {item.end == null ? 'em andamento' : formatClock((item.end - item.start) / SECOND)}
                    {interval !== undefined && <> · intervalo {formatClock(interval)}</>}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
        {session && (
          <div className="btn-row">
            {items.length > 0 && (
              <button type="button" className="btn outline" onClick={() => void undo()}>
                Desfazer a última
              </button>
            )}
            <button type="button" className="btn tonal" onClick={() => setEnding(true)}>
              Encerrar e guardar
            </button>
          </div>
        )}
        {starts.length > 0 && <p className="small-text muted">Começou {when(session!.startedAt)}.</p>}
      </Card>

      <SeekCareCard withTraining />

      <History
        kind="CONTRACTIONS"
        render={(s) => {
          const st = contractionStats(s.items);
          const span = s.endedAt != null ? formatSpan(s.endedAt - s.startedAt) : '';
          return {
            headline: `${when(s.startedAt)} · ${st.count} contração(ões)`,
            support: [
              span ? `Durou ${span}` : null,
              st.avgDurationSec !== null ? `duração média ${formatClock(st.avgDurationSec)}` : null,
              st.avgIntervalSec !== null ? `intervalo médio ${formatClock(st.avgIntervalSec)}` : null,
            ]
              .filter(Boolean)
              .join(' · '),
          };
        }}
      />

      <ConfirmDialog
        open={ending}
        title="Encerrar a contagem?"
        message="Ela fica guardada em “Contagens anteriores”, só neste aparelho, e a próxima começa do zero."
        confirmLabel="Encerrar"
        cancelLabel="Continuar contando"
        onCancel={() => setEnding(false)}
        onConfirm={() => void finish()}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Movimentos do bebê
// ---------------------------------------------------------------------------

export function MovementsScreen() {
  const active = useLive(() => repos.trackers.active('MOVEMENTS'), []);
  const [ending, setEnding] = useState(false);
  const [announce, setAnnounce] = useState('');
  const session = active.value;
  const now = useNow(!!session);

  const startCounting = async () => {
    await repos.trackers.start('MOVEMENTS', Date.now());
    setAnnounce('Contagem começou.');
  };
  const addMovement = async () => {
    const t = Date.now();
    const current = (await repos.trackers.active('MOVEMENTS')) ?? (await repos.trackers.start('MOVEMENTS', t));
    await repos.trackers.setItems(current, [...current.items, { start: t }]);
    setAnnounce(`${current.items.length + 1} movimento(s).`);
  };
  const undo = async () => {
    const current = await repos.trackers.active('MOVEMENTS');
    if (!current || current.items.length === 0) return;
    await repos.trackers.setItems(current, current.items.slice(0, -1));
    setAnnounce(`${current.items.length - 1} movimento(s).`);
  };
  const finish = async () => {
    const current = await repos.trackers.active('MOVEMENTS');
    setEnding(false);
    if (current) await repos.trackers.finish(current, Date.now());
    setAnnounce('Contagem encerrada e guardada.');
  };

  if (active.loading) return <Loading />;
  const stats = session ? movementStats(session, now) : null;
  const alert = session && stats ? movementAlert(stats, session) : false;

  return (
    <>
      <Header title="Movimentos do bebê" />
      <p className="muted">Toque cada vez que sentir o bebê se mexer. O app conta e mostra há quanto tempo foi o último movimento.</p>

      {session ? (
        <button type="button" className="btn xl" onClick={() => void addMovement()}>
          Senti um movimento
          <span className="xl-timer" aria-hidden="true">
            {stats!.count}
          </span>
        </button>
      ) : (
        <button type="button" className="btn xl" onClick={() => void startCounting()}>
          Começar a contar
        </button>
      )}
      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>

      {alert && (
        <Card tone="error">
          <h2>Procure atendimento</h2>
          <p>{MOVEMENT_ALERT_TEXT}</p>
        </Card>
      )}

      {session && stats && (
        <Card>
          <h2>Contagem de agora</h2>
          <p>
            <strong>{stats.count}</strong> movimento(s) em {formatSpan(stats.elapsedMs)}.
          </p>
          <p>
            Último movimento: {stats.count === 0 ? 'nenhum ainda' : `há ${formatSpan(stats.sinceLastMs)}`}.
            {stats.count === 0 && ` A contagem começou há ${formatSpan(stats.sinceLastMs)}.`}
          </p>
          {stats.tenAfterMs !== null && (
            <p className="small-text muted">
              Chegou a {MOVEMENT_COUNT_REFERENCE} movimentos em {formatSpan(stats.tenAfterMs)}. Alguns serviços usam essa contagem; combine com a sua equipe o que vale para você.
            </p>
          )}
          <div className="btn-row">
            {stats.count > 0 && (
              <button type="button" className="btn outline" onClick={() => void undo()}>
                Desfazer o último
              </button>
            )}
            <button type="button" className="btn tonal" onClick={() => setEnding(true)}>
              Encerrar e guardar
            </button>
          </div>
          <p className="small-text muted">Começou {when(session.startedAt)}.</p>
        </Card>
      )}

      <Card>
        <h2>Sobre a contagem</h2>
        <p className="small-text">{MOVEMENT_NO_TARGET_NOTE}</p>
      </Card>

      <SeekCareCard />

      <History
        kind="MOVEMENTS"
        render={(s) => {
          const st = movementStats(s, s.endedAt ?? s.startedAt);
          return {
            headline: `${when(s.startedAt)} · ${st.count} movimento(s)`,
            support: [
              `Durou ${formatSpan(st.elapsedMs)}`,
              st.tenAfterMs !== null ? `${MOVEMENT_COUNT_REFERENCE} movimentos em ${formatSpan(st.tenAfterMs)}` : null,
            ]
              .filter(Boolean)
              .join(' · '),
          };
        }}
      />

      <ConfirmDialog
        open={ending}
        title="Encerrar a contagem?"
        message="Ela fica guardada em “Contagens anteriores”, só neste aparelho, e a próxima começa do zero."
        confirmLabel="Encerrar"
        cancelLabel="Continuar contando"
        onCancel={() => setEnding(false)}
        onConfirm={() => void finish()}
      />
    </>
  );
}
