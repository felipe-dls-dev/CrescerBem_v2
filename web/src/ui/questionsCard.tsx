// Cartão "Perguntas para a consulta" (Hoje): lembra as dúvidas anotadas, principalmente no dia de uma consulta marcada.

import { repos } from '../data/repo';
import { useLive } from '../data/live';
import { today } from '../domain/dates';
import { openQuestions, openQuestionsText } from '../domain/questions';
import { Card } from './components';
import { Link } from './link';

export function QuestionsCard({ babyId }: { babyId: number }) {
  const day = today();
  const state = useLive(async () => {
    const [list, appointments] = await Promise.all([repos.questions.list(babyId), repos.records.listAppointments(babyId)]);
    return { open: openQuestions(list), appointmentToday: appointments.some((a) => a.status === 'SCHEDULED' && a.dateTime.slice(0, 10) === day) };
  }, [babyId, day]);
  if (state.loading || !state.value) return null;
  const { open, appointmentToday } = state.value;

  return (
    <Card tone={appointmentToday && open.length > 0 ? 'warn' : undefined} tour="perguntas">
      <h2>Perguntas para a consulta</h2>
      {open.length === 0 ? (
        <>
          <p className="small-text muted">Anote as dúvidas quando elas surgirem e leve para a consulta.</p>
          <div className="btn-row">
            <Link className="btn tonal small" to="perguntas">
              Anotar uma pergunta
            </Link>
          </div>
        </>
      ) : (
        <>
          {appointmentToday && <p>Hoje tem consulta. Leve estas perguntas:</p>}
          <p className="small-text muted">{openQuestionsText(open.length)}</p>
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            {open.slice(0, 3).map((q) => (
              <li key={q.id} style={{ overflowWrap: 'anywhere' }}>
                {q.text}
              </li>
            ))}
          </ul>
          {open.length > 3 && <p className="small-text muted">E mais {open.length - 3}.</p>}
          <div className="btn-row">
            <Link className="btn tonal small" to="perguntas">
              Ver e responder
            </Link>
          </div>
        </>
      )}
    </Card>
  );
}
