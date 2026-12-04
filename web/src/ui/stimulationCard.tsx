// "Ideia do dia" em Hoje: uma brincadeira da faixa de idade do bebê, tirada da Caderneta de Saúde da Criança. Some depois dos 3 anos
// (a caderneta não traz sugestões para mais velhos).

import { today } from '../domain/dates';
import { dailyIdea } from '../domain/stimulation';
import type { Baby } from '../domain/types';
import { Card } from './components';

export function IdeaCard({ baby }: { baby: Baby }) {
  if (baby.isMother) return null;
  const idea = dailyIdea(baby.birthDate, today());
  if (!idea) return null;
  return (
    <Card>
      <p className="overline">Ideia do dia · {idea.band.title.toLowerCase()}</p>
      <p style={{ overflowWrap: 'anywhere' }}>{idea.item.text}</p>
      <div className="btn-row">
        <a className="btn tonal small" href="#/brincadeiras">
          Ver as brincadeiras desta idade
        </a>
      </div>
    </Card>
  );
}
