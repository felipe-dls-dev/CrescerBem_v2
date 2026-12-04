// Ganho de peso na gestação (aba Gestação): IMC de antes da gestação, a classe, o ganho total que a Caderneta Brasileira da
// Gestante indica até 40 semanas e quanto já ganhou. Só descreve: quem avalia o ganho é a equipe do pré-natal.

import { repos } from '../data/repo';
import { useLive } from '../data/live';
import { today } from '../domain/dates';
import { Formats } from '../domain/formats';
import { MOTHER_OWNER, type Mother, type Pregnancy } from '../domain/types';
import { WEIGHT_GAIN_SOURCE, bmiClassLabel, weightGainSummary } from '../domain/weightGain';
import { Card } from './components';
import { Link } from './link';

const kg = (value: number): string => `${Formats.decimal(value, 1)} kg`;

export function WeightGainCard({ pregnancy, mother }: { pregnancy: Pregnancy; mother?: Mother }) {
  const weights = useLive(() => repos.records.listGrowth(MOTHER_OWNER), []).value;
  if (!weights) return null;
  const summary = weightGainSummary({ preWeightKg: pregnancy.preWeightKg, heightCm: mother?.heightCm, weights, due: pregnancy.dueDate, today: today(), babiesCount: pregnancy.babiesCount });

  if (!summary) {
    return (
      <Card>
        <h2>Ganho de peso</h2>
        <p className="small-text">Informe o peso de antes da gestação e a altura para ver o seu IMC e o ganho de peso que a caderneta indica. Os dois ficam só neste aparelho.</p>
        <div className="btn-row">
          <Link className="btn tonal small" to="gestacao/editar">
            Informar peso e altura
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <h2>Ganho de peso</h2>
      <p>
        <strong>IMC antes da gestação: {Formats.decimal(summary.bmi, 1)}</strong> ({bmiClassLabel[summary.klass]}). Peso de antes: {kg(summary.preWeightKg)}; altura: {Formats.decimal(summary.heightCm, 0)} cm.
      </p>
      <p className="small-text muted">A classe não é um julgamento: ela só indica qual gráfico da caderneta usar.</p>
      {summary.last ? (
        <p>
          <strong>
            Ganho até agora: {summary.last.gainKg > 0 ? '+' : ''}
            {Formats.decimal(summary.last.gainKg, 1)} kg
          </strong>
          <span className="small-text" style={{ display: 'block' }}>
            Último peso: {kg(summary.last.kg)} em {Formats.date(summary.last.date)} (semana {summary.last.week}). O ganho é o peso medido menos o peso de antes da gestação.
          </span>
        </p>
      ) : (
        <p className="muted">Registre o seu peso em Registrar → Medida para ver o ganho até agora.</p>
      )}
      {summary.range ? (
        <p>
          A caderneta indica ganho de <strong>{Formats.decimal(summary.range.min, 1)} a {Formats.decimal(summary.range.max, 1)} kg</strong> até 40 semanas de gestação para esse IMC.
        </p>
      ) : (
        <p>Em gestação de mais de um bebê a caderneta diz que o instrumento não foi testado: a equipe orienta o ganho de peso de forma individualizada.</p>
      )}
      <p className="small-text">
        A faixa semana a semana está nos gráficos da caderneta (Parte VIII). Se o ganho passar do valor indicado, a caderneta diz que não se recomenda perder peso e traz uma taxa mínima de ganho por semana ({summary.minWeeklyGainG} g para esse IMC). Quem avalia o seu ganho de peso é a equipe do pré-natal: leve o peso a cada consulta.
      </p>
      <p className="small-text muted">
        Para gestantes adultas e de um bebê; em adolescentes e gestações múltiplas a equipe orienta de forma individualizada. Fonte: {WEIGHT_GAIN_SOURCE}.
      </p>
      <div className="btn-row">
        <Link className="btn text small" to="gestacao/editar">
          Editar peso e altura
        </Link>
      </div>
    </Card>
  );
}
