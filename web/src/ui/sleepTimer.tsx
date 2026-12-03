// Cartão do sono: "Dormiu agora" liga o cronômetro, "Acordou" grava o período. Fica na aba Rotina e na tela Sono.
// A contagem fica guardada no aparelho: dá para fechar o app e voltar, o tempo continua certo.

import { useState } from 'react';
import { repos } from '../data/repo';
import { useLive } from '../data/live';
import { Formats } from '../domain/formats';
import { formatSleepDuration, sleepMinutes } from '../domain/sleep';
import { formatStopwatch, localDateTimeToMs, localDateTimeOf, sinceText, spokenDuration } from '../domain/timers';
import { MINUTE } from '../domain/trackers';
import { timeOf } from '../domain/dates';
import { Card, ConfirmDialog, showToast } from './components';
import { Link } from './link';
import { formPath, navigate } from './router';
import { useNow } from './timerClock';

export function SleepTimerCard({ babyId, showLink = true }: { babyId: number; showLink?: boolean }) {
  const state = useLive(async () => {
    const [session, sleeps] = await Promise.all([repos.timers.active('SLEEP', babyId), repos.records.listSleeps(babyId)]);
    // O último sono é o que terminou por último (a lista vem ordenada pelo começo).
    const last = [...sleeps].sort((a, b) => (a.end < b.end ? 1 : a.end > b.end ? -1 : 0))[0];
    return { session, last };
  }, [babyId]);
  const session = state.value?.session;
  const last = state.value?.last;
  const now = useNow(!!session);
  const [discarding, setDiscarding] = useState(false);

  if (state.loading) return null;

  if (!session) {
    return (
      <Card>
        <h2>Sono</h2>
        {last && (
          <p>
            <strong>Último sono:</strong> acordou {sinceText(localDateTimeToMs(last.end), now)}, dormiu {formatSleepDuration(sleepMinutes(last))}.
          </p>
        )}
        <p className="small-text muted">Toque quando o bebê dormir. O app conta o tempo, mesmo se você fechar o app.</p>
        <div className="btn-row">
          <button type="button" className="btn" onClick={() => void repos.timers.start('SLEEP', babyId, Date.now())}>
            Dormiu agora
          </button>
          {showLink && (
            <Link className="btn tonal" to="sono">
              Ver o sono
            </Link>
          )}
        </div>
      </Card>
    );
  }

  const elapsed = Math.max(0, now - session.startedAt);
  const wake = async () => {
    const { sleepId, minutes } = await repos.timers.finishSleep(session, Date.now());
    showToast(`Sono salvo: ${formatSleepDuration(minutes)}.`, {
      label: 'Editar',
      onAction: () => navigate(formPath({ type: 'SLEEP', id: sleepId })),
    });
  };
  return (
    <Card tone="primary">
      <h2>Sono</h2>
      <p className="clock" data-testid="sleep-clock">
        <span aria-hidden="true">{formatStopwatch(elapsed)}</span>
        <span className="sr-only">{spokenDuration(Math.floor(elapsed / MINUTE) * MINUTE)} de sono</span>
      </p>
      <p>Dormindo desde as {Formats.time(timeOf(localDateTimeOf(session.startedAt)))}.</p>
      <div className="btn-row">
        <button type="button" className="btn" onClick={() => void wake()}>
          Acordou
        </button>
        <button type="button" className="btn text" onClick={() => setDiscarding(true)}>
          Descartar
        </button>
        {showLink && (
          <Link className="btn tonal" to="sono">
            Ver o sono
          </Link>
        )}
      </div>
      <ConfirmDialog
        open={discarding}
        title="Descartar este sono?"
        message="O tempo contado será apagado e nada será registrado."
        confirmLabel="Descartar"
        danger
        onCancel={() => setDiscarding(false)}
        onConfirm={async () => {
          setDiscarding(false);
          await repos.timers.discard(session.id!);
        }}
      />
    </Card>
  );
}
