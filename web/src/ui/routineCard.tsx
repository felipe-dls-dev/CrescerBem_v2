// Cartão "Rotina do dia" (Hoje): os hábitos que a mãe escolheu, para marcar o que já foi feito hoje.

import { useEffect, useState } from 'react';
import { repos } from '../data/repo';
import { useLive } from '../data/live';
import { today } from '../domain/dates';
import { routineProgress } from '../domain/routine';
import type { LocalDate, RoutineItem } from '../domain/types';
import { Card } from './components';
import { CheckField } from './fields';
import { Link } from './link';

/** Uma linha da lista: a marcação aparece na hora e o banco a confirma em seguida (volta atrás se a gravação falhar). */
function RoutineRow({ item, done, day }: { item: RoutineItem; done: boolean; day: LocalDate }) {
  const [pending, setPending] = useState<boolean | null>(null);
  useEffect(() => {
    if (pending !== null && pending === done) setPending(null);
  }, [pending, done]);
  return (
    <CheckField
      label={item.text}
      checked={pending ?? done}
      onChange={(value) => {
        setPending(value);
        repos.routine.setDone(item, day, value).catch(() => setPending(null));
      }}
    />
  );
}

export function RoutineCard({ babyId }: { babyId: number }) {
  const day = today();
  const state = useLive(async () => {
    const [items, checks] = await Promise.all([repos.routine.items(babyId), repos.routine.checks(babyId, day, day)]);
    return { items, checks };
  }, [babyId, day]);
  if (state.loading || !state.value) return null;
  const { items, checks } = state.value;
  const active = items.filter((i) => i.active);
  const progress = routineProgress(items, checks, day);
  const doneIds = new Set(checks.map((c) => c.itemId));

  return (
    <Card tour="rotina-diaria">
      <h2>Rotina do dia</h2>
      {active.length === 0 ? (
        <>
          <p className="small-text muted">
            {items.length === 0 ? 'Escolha os hábitos do dia (banho, passeio, leitura…) e marque aqui o que já foi feito.' : 'Todos os hábitos estão escondidos.'}
          </p>
          <div className="btn-row">
            <Link className="btn tonal small" to="rotina-diaria">
              {items.length === 0 ? 'Montar a rotina' : 'Ver a rotina'}
            </Link>
          </div>
        </>
      ) : (
        <>
          <p className="small-text muted" role="status">
            {progress.done} de {progress.total} feitos hoje.
          </p>
          <div>
            {active.map((item) => (
              <RoutineRow key={item.id} item={item} done={doneIds.has(item.id!)} day={day} />
            ))}
          </div>
          <div className="btn-row">
            <Link className="btn text small" to="rotina-diaria">
              Editar a rotina
            </Link>
          </div>
        </>
      )}
    </Card>
  );
}
