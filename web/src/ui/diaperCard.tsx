// Cartão das fraldas (aba Rotina e tela Fraldas): três botões registram a troca agora, em um toque.
// Depois dá para detalhar (cor das fezes, hora) pelo "Detalhar" do aviso ou abrindo o registro.

import { repos } from '../data/repo';
import { useLive } from '../data/live';
import { dateOf, now, today } from '../domain/dates';
import { diaperKind } from '../domain/diaper';
import { localDateTimeToMs, sinceText } from '../domain/timers';
import { Card, showToast } from './components';
import { Link } from './link';
import { formPath, navigate } from './router';

const QUICK: { label: string; pee: boolean; poop: boolean }[] = [
  { label: 'Xixi', pee: true, poop: false },
  { label: 'Cocô', pee: false, poop: true },
  { label: 'Xixi e cocô', pee: true, poop: true },
];

export function DiaperCard({ babyId, showLink = true }: { babyId: number; showLink?: boolean }) {
  const state = useLive(async () => repos.records.listDiapers(babyId), [babyId]);
  if (state.loading) return null;
  const diapers = state.value ?? [];
  const last = diapers[0];
  const day = today();
  const ofToday = diapers.filter((d) => dateOf(d.dateTime) === day);

  const log = async (pee: boolean, poop: boolean) => {
    const id = await repos.records.saveDiaper({ babyId, dateTime: now(), pee, poop });
    showToast(`Fralda registrada: ${diaperKind({ pee, poop })}.`, {
      label: 'Detalhar',
      onAction: () => navigate(formPath({ type: 'DIAPER', id })),
    });
  };

  return (
    <Card>
      <h2>Fraldas</h2>
      {last && (
        <p>
          <strong>Última fralda:</strong> {sinceText(localDateTimeToMs(last.dateTime), Date.now())} ({diaperKind(last).toLowerCase()}).
        </p>
      )}
      <p className="small-text muted">
        {ofToday.length === 0
          ? 'Nenhuma troca registrada hoje.'
          : `Hoje: ${ofToday.length} ${ofToday.length === 1 ? 'troca' : 'trocas'} (${ofToday.filter((d) => d.pee).length} com xixi, ${ofToday.filter((d) => d.poop).length} com cocô).`}
      </p>
      <div className="btn-row" role="group" aria-label="Registrar fralda agora">
        {QUICK.map((q) => (
          <button key={q.label} type="button" className="btn tonal" onClick={() => void log(q.pee, q.poop)}>
            {q.label}
          </button>
        ))}
      </div>
      {showLink && (
        <div className="btn-row">
          <Link className="btn text small" to="fraldas">
            Ver as fraldas
          </Link>
        </div>
      )}
    </Card>
  );
}
