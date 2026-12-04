// Linha de Hoje do perfil da mãe nos 60 dias antes da volta ao trabalho: a contagem de dias.

import { repos } from '../data/repo';
import { useLive } from '../data/live';
import { today } from '../domain/dates';
import { countdownText, daysUntilReturn, showCountdown } from '../domain/returnToWork';
import { Row } from './components';

export function ReturnToWorkRow() {
  const mother = useLive(() => repos.mother.get(), []).value;
  const days = daysUntilReturn(mother?.returnToWorkDate, today());
  if (!showCountdown(days)) return null;
  return <Row href="#/volta-ao-trabalho" headline={countdownText(days) as string} support="Estoque de leite e checklist da volta" actionLabel="Abrir a volta ao trabalho" />;
}
