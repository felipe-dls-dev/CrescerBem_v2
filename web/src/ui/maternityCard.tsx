// "Maternidade escolhida": nome, telefone e endereço em destaque, com Ligar e Como chegar, na aba Gestação e no contador
// de contrações (quando as contrações apertam, é o que a mãe precisa ter à mão). Só aparece se ela escolheu uma maternidade.

import { repos } from '../data/repo';
import { useLive } from '../data/live';
import { chosenMaternity } from '../domain/contacts';
import { Card } from './components';
import { ContactActions } from './screens/contacts';

export function ChosenMaternityCard() {
  const maternity = useLive(async () => chosenMaternity(await repos.contacts.list()), []).value;
  if (!maternity) return null;
  return (
    <Card tone="primary" tour="maternidade">
      <h2>Maternidade escolhida</h2>
      <p style={{ overflowWrap: 'anywhere', fontWeight: 600 }}>{maternity.name}</p>
      {maternity.phone && <p className="small-text">{maternity.phone}</p>}
      {maternity.address && <p className="small-text" style={{ overflowWrap: 'anywhere' }}>{maternity.address}</p>}
      <div className="btn-row">
        <ContactActions contact={maternity} />
      </div>
    </Card>
  );
}
