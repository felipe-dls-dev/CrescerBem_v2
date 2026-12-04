// Cartão de Hoje: no dia do mesversário (e até 7 dias depois), sugere a foto do mês. Some quando a foto do mês já foi guardada.

import { repos } from '../data/repo';
import { useLive } from '../data/live';
import { today } from '../domain/dates';
import { Formats } from '../domain/formats';
import { monthTitle, monthiversaryToCelebrate, monthsDone } from '../domain/monthiversary';
import type { Baby } from '../domain/types';
import { Card } from './components';

export function MonthiversaryCard({ baby }: { baby: Baby }) {
  const moments = useLive(async () => (baby.isMother ? [] : repos.records.listMoments(baby.id!)), [baby.id, baby.isMother]).value;
  if (baby.isMother || !moments) return null;
  const day = today();
  const celebrate = monthiversaryToCelebrate(baby.birthDate, day, monthsDone(moments));
  if (!celebrate) return null;
  return (
    <Card tone="primary">
      <p className="overline">Mesversário</p>
      <p style={{ overflowWrap: 'anywhere' }}>{celebrate.date === day ? `Hoje ${baby.name} completa ${monthTitle(celebrate.months)}!` : `${baby.name} completou ${monthTitle(celebrate.months)} em ${Formats.date(celebrate.date)}.`}</p>
      <div className="btn-row">
        <a className="btn small" href={`#/mesversario?mes=${celebrate.months}`}>
          Fazer a foto do mês
        </a>
      </div>
    </Card>
  );
}
