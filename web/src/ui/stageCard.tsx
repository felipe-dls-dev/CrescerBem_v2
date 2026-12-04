// "O bebê nesta fase": o texto da Caderneta Brasileira da Gestante para a fase em que a gestante está (Hoje e Gestação).

import { PREGNANCY_STAGES_SOURCE } from '../content/pregnancyStages';
import { today } from '../domain/dates';
import { completedWeeks, stageForWeek } from '../domain/pregnancyStage';
import type { Pregnancy } from '../domain/types';
import { Card } from './components';

export function StageCard({ pregnancy }: { pregnancy: Pregnancy }) {
  const week = completedWeeks(pregnancy.dueDate, today());
  if (week === null) return null;
  const stage = stageForWeek(week);
  return (
    <Card>
      <h2>O bebê nesta fase</h2>
      <p className="overline">{stage.label}</p>
      <p>{stage.text}</p>
      {stage.size && <p>{stage.size}</p>}
      <p>
        Tamanho parecido com o de <strong>{stage.fruit}</strong>.
      </p>
      <p className="small-text muted">
        Você está com {week} {week === 1 ? 'semana completa' : 'semanas completas'}. A caderneta descreve o bebê por fases, não semana a semana, e os tamanhos são aproximados: cada bebê cresce no seu ritmo, e a equipe do pré-natal acompanha o crescimento. Fonte: {PREGNANCY_STAGES_SOURCE}.
      </p>
    </Card>
  );
}
