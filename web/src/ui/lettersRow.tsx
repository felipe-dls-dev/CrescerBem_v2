// Linha de Hoje do bebê: as cartas para o bebê, avisando quando há uma pronta para abrir.

import { repos } from '../data/repo';
import { useLive } from '../data/live';
import { today } from '../domain/dates';
import { lettersToOpen } from '../domain/letters';
import { Row } from './components';

export function LettersRow({ babyId }: { babyId: number }) {
  const list = useLive(() => repos.letters.list(babyId), [babyId]).value;
  const ready = list ? lettersToOpen(list, today()).length : 0;
  return (
    <Row
      href="#/cartas"
      headline={ready > 0 ? (ready === 1 ? 'Há uma carta para abrir' : `Há ${ready} cartas para abrir`) : 'Cartas para o bebê'}
      support={ready > 0 ? 'Chegou o dia: toque para abrir' : 'Escreva agora e abra mais tarde'}
      actionLabel="Abrir as cartas para o bebê"
    />
  );
}
