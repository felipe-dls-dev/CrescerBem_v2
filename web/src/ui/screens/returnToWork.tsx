// Volta ao trabalho (Saúde → Volta ao trabalho, perfil da mãe): a data combinada, a contagem de dias, a meta de estoque de
// leite que ela digitar e o checklist de preparação. O app só faz conta com o que ela anotou: não sabe quanto leite o bebê
// precisa e não traz conteúdo jurídico.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { now, today } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import { milkStock } from '../../domain/milk';
import { countdownText, daysUntilReturn, goalError, goalSummary, goalText } from '../../domain/returnToWork';
import { MOTHER_OWNER } from '../../domain/types';
import { Card, Loading, showToast } from '../components';
import { useBabyContext } from '../context';
import { DateField, TextField } from '../fields';
import { Icon } from '../icons';
import { Link } from '../link';
import { goBack } from '../router';
import { NoBaby } from './shared';

export function ReturnToWorkScreen() {
  const { baby } = useBabyContext();
  const state = useLive(async () => ({ mother: (await repos.mother.get()) ?? null, milk: await repos.milk.list(MOTHER_OWNER) }), []);
  const [draft, setDraft] = useState<{ date: string; goal: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  if (state.loading || !state.value) return <Loading />;
  const { mother, milk } = state.value;
  if (!mother) return <NoBaby>A volta ao trabalho é do seu perfil. Cadastre a gestação para usar.</NoBaby>;
  if (!baby?.isMother) return <NoBaby>A volta ao trabalho é do seu perfil. Troque para o seu perfil (a mãe) no topo da tela.</NoBaby>;

  const savedDate = mother.returnToWorkDate ?? '';
  const savedGoal = mother.milkGoalMl != null ? String(mother.milkGoalMl) : '';
  const d = draft ?? { date: savedDate, goal: savedGoal };
  const day = today();
  const days = daysUntilReturn(mother.returnToWorkDate, day);
  const stock = milkStock(milk, now());
  const summary = mother.milkGoalMl ? goalSummary(mother.milkGoalMl, stock.totalMl, days) : null;

  const save = async () => {
    const goal = d.goal.trim() === '' ? null : Formats.parseInt(d.goal);
    if (d.goal.trim() !== '') {
      const error = goalError(goal);
      if (error) return setProblem(error);
    }
    setProblem(null);
    const current = await repos.mother.get();
    await repos.mother.save({ ...(current ?? {}), returnToWorkDate: d.date || null, milkGoalMl: goal });
    setDraft(null);
    showToast('Salvo.');
  };

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Volta ao trabalho</h1>
      </header>
      <p className="muted">Anote a data combinada, prepare o estoque de leite e use o checklist para organizar a volta com calma.</p>

      {countdownText(days) && (
        <Card tone="primary">
          <p>
            <strong>{countdownText(days)}</strong>
          </p>
          {mother.returnToWorkDate && <p className="small-text">Data combinada: {Formats.date(mother.returnToWorkDate)}.</p>}
        </Card>
      )}
      {days !== null && days < 0 && (
        <Card>
          <p>A data combinada ({Formats.date(mother.returnToWorkDate as string)}) já passou. Mude a data se ela mudou.</p>
        </Card>
      )}

      <Card>
        <h2>Datas e meta</h2>
        <DateField label="Data da volta ao trabalho (opcional)" value={d.date} onChange={(v) => setDraft({ ...d, date: v })} />
        <TextField
          label="Meta de estoque de leite até a volta, em ml (opcional)"
          value={d.goal}
          onChange={(v) => setDraft({ ...d, goal: v })}
          inputMode="numeric"
          maxLength={5}
          error={problem}
          hint="Você escolhe a meta (por exemplo, combinando com a equipe ou com quem vai cuidar do bebê). O Crescer Bem não sabe quanto leite o bebê precisa e não sugere meta."
        />
        <div className="btn-row">
          <button type="button" className="btn" disabled={draft === null} onClick={() => void save()}>
            Salvar
          </button>
        </div>
      </Card>

      {summary && (
        <Card>
          <h2>Estoque de leite</h2>
          <p>
            <strong>{goalText(summary)}</strong>
          </p>
          <p className="small-text">No estoque agora: {stock.totalMl} ml (só entra o que ainda vale pelos prazos do guia).</p>
          <div className="btn-row">
            <Link className="btn tonal small" to="leite">
              Ordenha e estoque
            </Link>
          </div>
        </Card>
      )}

      <Card>
        <h2>Checklist da volta</h2>
        <p className="small-text">Creche ou cuidador, adaptação, ordenha no trabalho e o que mais precisar. Fica na mesma tela do checklist da maternidade, na lista "Volta ao trabalho".</p>
        <div className="btn-row">
          <Link className="btn tonal small" to="gestacao/checklist">
            Abrir o checklist
          </Link>
        </div>
      </Card>
    </>
  );
}
