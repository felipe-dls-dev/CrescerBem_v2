// Cartão "Barriga para baixo" (aba Rotina): cronômetro curto e o total do dia.
// Os textos vêm da Caderneta de Saúde da Criança (veja domain/activity.ts). Não há meta de tempo.

import { useState } from 'react';
import { repos } from '../data/repo';
import { useLive } from '../data/live';
import { TUMMY_SLEEP_WARNING, TUMMY_TIME_TIP, activityTotalOn, formatActivityDuration } from '../domain/activity';
import { today } from '../domain/dates';
import { formatStopwatch, spokenDuration } from '../domain/timers';
import { MINUTE } from '../domain/trackers';
import { Card, ConfirmDialog, showToast } from './components';
import { Link } from './link';
import { formPath, navigate } from './router';
import { useNow } from './timerClock';

export function TummyTimeCard({ babyId }: { babyId: number }) {
  const state = useLive(async () => {
    const [session, list] = await Promise.all([repos.timers.active('TUMMY_TIME', babyId), repos.records.listActivities(babyId, 'TUMMY_TIME')]);
    return { session, list };
  }, [babyId]);
  const session = state.value?.session;
  const now = useNow(!!session);
  const [discarding, setDiscarding] = useState(false);
  if (state.loading || !state.value) return null;

  const total = activityTotalOn(state.value.list, today());
  const finish = async () => {
    if (!session) return;
    const { activityId, minutes } = await repos.timers.finishActivity(session, Date.now());
    showToast(`Barriga para baixo salva: ${formatActivityDuration(minutes)}.`, {
      label: 'Editar',
      onAction: () => navigate(formPath({ type: 'ACTIVITY', id: activityId })),
    });
  };

  return (
    <Card tone={session ? 'primary' : undefined}>
      <h2>Barriga para baixo</h2>
      {session ? (
        <>
          <p className="clock" data-testid="tummy-clock">
            <span aria-hidden="true">{formatStopwatch(Math.max(0, now - session.startedAt))}</span>
            <span className="sr-only">{spokenDuration(Math.floor(Math.max(0, now - session.startedAt) / MINUTE) * MINUTE)} de barriga para baixo</span>
          </p>
          <div className="btn-row">
            <button type="button" className="btn" onClick={() => void finish()}>
              Terminar e salvar
            </button>
            <button type="button" className="btn text" onClick={() => setDiscarding(true)}>
              Descartar
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="small-text">{TUMMY_TIME_TIP}</p>
          <div className="btn-row">
            <button type="button" className="btn tonal" onClick={() => void repos.timers.start('TUMMY_TIME', babyId, Date.now())}>
              Começar
            </button>
            <Link className="btn text small" to={formPath({ type: 'ACTIVITY', preset: 'TUMMY_TIME' })}>
              Registrar uma sessão que já aconteceu
            </Link>
          </div>
        </>
      )}
      <p className="small-text muted">
        {total.count === 0 ? 'Nenhuma sessão hoje.' : `Hoje: ${formatActivityDuration(total.minutes)} em ${total.count} ${total.count === 1 ? 'sessão' : 'sessões'}.`}
      </p>
      <p className="small-text muted">{TUMMY_SLEEP_WARNING}</p>
      <ConfirmDialog
        open={discarding}
        title="Descartar esta sessão?"
        message="O tempo contado será apagado e nada será registrado."
        confirmLabel="Descartar"
        danger
        onCancel={() => setDiscarding(false)}
        onConfirm={async () => {
          setDiscarding(false);
          await repos.timers.discard(session!.id!);
        }}
      />
    </Card>
  );
}
