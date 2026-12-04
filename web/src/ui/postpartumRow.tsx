// Linha de Hoje do perfil da mãe depois do parto: "Pós-parto: dia N", com o atalho para os sinais de alerta.

import { repos } from '../data/repo';
import { useLive } from '../data/live';
import { today } from '../domain/dates';
import { birthDateOf, isRecentPostpartum, postpartumDay } from '../domain/postpartum';
import { Row } from './components';

export function PostpartumRow() {
  const pregnancy = useLive(() => repos.pregnancies.latest(), []).value;
  const birth = birthDateOf(pregnancy);
  if (!birth || !isRecentPostpartum(birth, today())) return null;
  return <Row href="#/pos-parto" headline={`Pós-parto: dia ${postpartumDay(birth, today())}`} support="Sinais de alerta, amamentação e emoções" actionLabel="Abrir o pós-parto" />;
}
