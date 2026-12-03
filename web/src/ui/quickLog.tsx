// Registro rápido (Hoje): os registros mais comuns do dia a dia do bebê em um toque.
// Mamou, xixi, cocô, dormiu/acordou e, se houver uma dose agendada para agora, "Remédio dado".

import { repos } from '../data/repo';
import { useLive } from '../data/live';
import { now } from '../domain/dates';
import { nextDueDose } from '../domain/quickLog';
import { Card } from './components';
import { giveDose, logBreastfeeding, logDiaper, startSleep, wakeUp } from './quickActions';

export function QuickLogCard({ babyId }: { babyId: number }) {
  const state = useLive(async () => {
    const [sleeping, doses] = await Promise.all([repos.timers.active('SLEEP', babyId), repos.records.listMedications(babyId)]);
    return { sleeping, dose: nextDueDose(doses, now()) };
  }, [babyId]);
  if (state.loading || !state.value) return null;
  const { sleeping, dose } = state.value;

  return (
    <Card tour="rapido">
      <h2>Registro rápido</h2>
      <div className="btn-row" role="group" aria-label="Registrar agora">
        <button type="button" className="btn tonal" onClick={() => void logBreastfeeding(babyId)}>
          Mamou
        </button>
        <button type="button" className="btn tonal" onClick={() => void logDiaper(babyId, true, false)}>
          Xixi
        </button>
        <button type="button" className="btn tonal" onClick={() => void logDiaper(babyId, false, true)}>
          Cocô
        </button>
        {sleeping ? (
          <button type="button" className="btn" onClick={() => void wakeUp(sleeping)}>
            Acordou
          </button>
        ) : (
          <button type="button" className="btn tonal" onClick={() => void startSleep(babyId)}>
            Dormiu
          </button>
        )}
      </div>
      {dose && (
        <div className="btn-row">
          <button type="button" className="btn outline" onClick={() => void giveDose(dose)}>
            Remédio dado: {dose.name}
          </button>
        </div>
      )}
    </Card>
  );
}
