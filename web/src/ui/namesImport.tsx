// Lista de nomes, do lado da mãe, ao abrir o link com as notas: mostra as notas para conferência e só guarda as que ela
// marcar. Nada é salvo sem ela confirmar. Notas de nomes que não estão na lista aparecem sem caixa de marcar.

import { useMemo, useState } from 'react';
import { repos } from '../data/repo';
import { useLive } from '../data/live';
import { matchVotes, scoreText } from '../domain/names';
import type { NamesVote } from '../domain/namesPack';
import { dateOf, timeOf } from '../domain/dates';
import { Formats, plural } from '../domain/formats';
import { textHash } from '../domain/packFields';
import { MOTHER_OWNER } from '../domain/types';
import { markImported, sentBabyId, wasImported } from './caregiverStore';
import { Card, Loading, showToast } from './components';
import { CheckField } from './fields';
import { Link } from './link';
import { navigate } from './router';

export function NamesVoteImport({ vote, text }: { vote: NamesVote; text: string }) {
  const state = useLive(async () => ({ mother: (await repos.mother.get()) ?? null, names: await repos.names.list(MOTHER_OWNER) }), []);
  const hash = useMemo(() => textHash(text), [text]);
  const alreadyImported = useMemo(() => wasImported(hash), [hash]);
  const known = useMemo(() => sentBabyId(vote.id) === MOTHER_OWNER, [vote.id]);
  const [off, setOff] = useState<Set<string>>(new Set());
  const [again, setAgain] = useState(false);
  const [busy, setBusy] = useState(false);

  if (state.loading || !state.value) return <Loading />;
  const { mother, names } = state.value;
  const who = vote.who ?? 'Quem recebeu a lista';

  if (!mother) {
    return (
      <Card tone="warn">
        <h1>Notas da lista de nomes</h1>
        <p>Para guardar as notas, cadastre a gestação neste aparelho primeiro.</p>
        <div>
          <Link className="btn tonal" to="hoje">
            Abrir o Crescer Bem
          </Link>
        </div>
      </Card>
    );
  }

  const { matched, unknown } = matchVotes(names, vote.votes);
  const chosen = matched.filter((m) => !off.has(m.vote.n)).map((m) => m.vote);

  const run = async () => {
    setBusy(true);
    try {
      const count = await repos.names.applyVotes(MOTHER_OWNER, chosen);
      markImported(hash);
      showToast(`${plural(count, 'nota guardada', 'notas guardadas')}.`);
      navigate('nomes');
    } catch {
      showToast('Não foi possível guardar. Nada foi perdido: tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Notas de {who}</h1>
      <Card tone="primary">
        <p>
          <strong>Confira antes de guardar.</strong> Estas notas vieram de um link, de {who}, em {Formats.date(dateOf(vote.at))} às {Formats.time(timeOf(vote.at))}. Nada foi salvo ainda: só entra na sua lista o que você marcar abaixo.
        </p>
      </Card>
      {!known && (
        <Card tone="warn">
          <p>
            <strong>Este link não foi gerado neste aparelho.</strong> Confira se ele veio de quem você esperava antes de guardar.
          </p>
        </Card>
      )}
      {alreadyImported && (
        <Card tone="warn">
          <p>
            <strong>Você já guardou as notas deste link.</strong> Guardar de novo troca as notas pelas mesmas.
          </p>
          <CheckField label="Quero guardar mesmo assim" checked={again} onChange={setAgain} />
        </Card>
      )}
      <Card>
        <h2>As notas ({vote.votes.length})</h2>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>
          {matched.map(({ name, vote: v }) => (
            <li key={v.n} style={{ overflowWrap: 'anywhere' }}>
              <CheckField
                label={`${name.name}: nota ${scoreText(v.s)}${v.x ? ` — “${v.x}”` : ''}`}
                hint={name.partnerScore ? `Hoje este nome está com nota ${scoreText(name.partnerScore)}; vai ser trocada.` : undefined}
                checked={!off.has(v.n)}
                onChange={(on) =>
                  setOff((current) => {
                    const next = new Set(current);
                    if (on) next.delete(v.n);
                    else next.add(v.n);
                    return next;
                  })
                }
              />
            </li>
          ))}
          {unknown.map((v) => (
            <li key={v.n} style={{ overflowWrap: 'anywhere' }}>
              <strong>
                {v.n}: nota {scoreText(v.s)}
                {v.x ? ` — “${v.x}”` : ''}
              </strong>
              <span className="small-text" style={{ display: 'block' }}>
                Não pode ser guardada: esse nome não está na sua lista.
              </span>
            </li>
          ))}
        </ul>
        <div className="btn-row">
          <button type="button" className="btn" disabled={busy || chosen.length === 0 || (alreadyImported && !again)} onClick={() => void run()}>
            {busy ? 'Guardando…' : `Guardar ${plural(chosen.length, 'nota', 'notas')}`}
          </button>
          <Link className="btn text" to="nomes">
            Não guardar
          </Link>
        </div>
      </Card>
    </>
  );
}
