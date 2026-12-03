// Cronômetro da mamada (aba Alimentação do bebê): conta o tempo em cada peito e, ao terminar, grava a mamada.
// A contagem fica guardada no aparelho: dá para fechar o app e voltar, o tempo continua certo.

import { useEffect, useState } from 'react';
import { repos } from '../data/repo';
import { useLive } from '../data/live';
import {
  currentSide,
  elapsedBySide,
  elapsedMs,
  formatStopwatch,
  isRunning,
  localDateTimeToMs,
  pause,
  resume,
  sinceText,
  spokenDuration,
  switchSide,
} from '../domain/timers';
import type { TimerSide } from '../domain/types';
import { MINUTE } from '../domain/trackers';
import { breastSideLabel } from '../domain/labels';
import { Card, ConfirmDialog, showToast } from './components';
import { navigate, formPath } from './router';

const sideName: Record<TimerSide, string> = { LEFT: 'esquerdo', RIGHT: 'direito' };
const otherSide = (side: TimerSide | undefined): TimerSide => (side === 'LEFT' ? 'RIGHT' : 'LEFT');

/** Relógio da tela: bate a cada segundo enquanto há contagem em andamento. */
export function useNow(running: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  return now;
}

export function BreastfeedingTimerCard({ babyId, babyName }: { babyId: number; babyName: string }) {
  const state = useLive(async () => {
    const [session, feedings] = await Promise.all([repos.timers.active('BREASTFEEDING', babyId), repos.records.listFeedings(babyId)]);
    const last = feedings.find((f) => f.type === 'BREAST_MILK');
    return { session, last };
  }, [babyId]);
  const session = state.value?.session;
  const last = state.value?.last;
  const running = !!session && isRunning(session);
  const now = useNow(running);
  const [discarding, setDiscarding] = useState(false);

  if (state.loading) return null;

  const start = async (side: TimerSide) => void (await repos.timers.start('BREASTFEEDING', babyId, Date.now(), side));
  const update = async (next: typeof session) => void (next && (await repos.timers.save(next)));

  const finishNow = async () => {
    if (!session) return;
    const { feedingId, result } = await repos.timers.finishBreastfeeding(session, Date.now());
    const sides =
      result.leftMinutes > 0 && result.rightMinutes > 0
        ? ` (esquerdo ${result.leftMinutes} min, direito ${result.rightMinutes} min)`
        : ` no peito ${result.leftMinutes > 0 ? 'esquerdo' : 'direito'}`;
    showToast(`Mamada salva: ${result.durationMinutes} min${sides}.`, {
      label: 'Editar',
      onAction: () => navigate(formPath({ type: 'FEEDING', id: feedingId })),
    });
  };

  if (!session) {
    return (
      <Card>
        <h2>Cronômetro da mamada</h2>
        {last && (
          <p>
            <strong>Última mamada:</strong> {sinceText(localDateTimeToMs(last.dateTime), now)}
            {last.breastSide ? ` (${last.breastSide === 'BOTH' ? 'os dois peitos' : `peito ${breastSideLabel[last.breastSide].toLowerCase()}`})` : ''}.
          </p>
        )}
        <p className="small-text muted">Toque no peito em que {babyName} vai começar. O app conta o tempo, mesmo se você fechar o app.</p>
        <div className="btn-row">
          <button type="button" className="btn" onClick={() => void start('LEFT')}>
            Começar no peito esquerdo
          </button>
          <button type="button" className="btn" onClick={() => void start('RIGHT')}>
            Começar no peito direito
          </button>
        </div>
      </Card>
    );
  }

  const total = elapsedMs(session, now);
  const by = elapsedBySide(session, now);
  const side = currentSide(session);
  return (
    <Card tone="primary">
      <h2>Cronômetro da mamada</h2>
      <p className="clock" data-testid="clock">
        <span aria-hidden="true">{formatStopwatch(total)}</span>
        <span className="sr-only">{spokenDuration(Math.floor(total / MINUTE) * MINUTE)} de mamada</span>
      </p>
      <p>
        Peito {side ? sideName[side] : ''}
        {running ? '' : ' · em pausa'}
      </p>
      <p className="small-text muted">
        Esquerdo: {Math.floor(by.LEFT / MINUTE)} min · Direito: {Math.floor(by.RIGHT / MINUTE)} min
      </p>
      <div className="btn-row">
        {running ? (
          <button type="button" className="btn tonal" onClick={() => void update(pause(session, Date.now()))}>
            Pausar
          </button>
        ) : (
          <button type="button" className="btn tonal" onClick={() => void update(resume(session, Date.now()))}>
            Continuar
          </button>
        )}
        <button type="button" className="btn tonal" onClick={() => void update(switchSide(session, Date.now(), otherSide(side)))}>
          Trocar para o peito {sideName[otherSide(side)]}
        </button>
        <button type="button" className="btn" onClick={() => void finishNow()}>
          Terminar e salvar
        </button>
        <button type="button" className="btn text" onClick={() => setDiscarding(true)}>
          Descartar
        </button>
      </div>
      <ConfirmDialog
        open={discarding}
        title="Descartar esta mamada?"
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
