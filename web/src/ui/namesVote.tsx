// Lista de nomes, do lado de quem recebeu o link: vê os nomes, dá uma nota de 1 a 5 e, se quiser, uma frase, e devolve por
// um link. Funciona sem cadastro. As notas ficam só neste aparelho até serem devolvidas.

import { useState } from 'react';
import { NAME_LIMITS, SCORES, type Vote } from '../domain/names';
import { buildNamesVote, NP, type NamesPack } from '../domain/namesPack';
import { dateOf, now, timeOf } from '../domain/dates';
import { Formats } from '../domain/formats';
import { encodePack, packUrl, PACK_LIMITS } from '../domain/pack';
import { loadVotes, loadWho, saveVotes, saveWho } from './caregiverStore';
import { Card } from './components';
import { TextField } from './fields';
import { Link } from './link';
import { LinkBox } from './linkBox';

export function NamesVoteView({ pack }: { pack: NamesPack }) {
  const [votes, setVotes] = useState<Record<string, Vote>>(() => Object.fromEntries(loadVotes(pack.id).map((v) => [v.n, v])));
  const [who, setWho] = useState(loadWho);
  const [link, setLink] = useState<{ url: string } | { error: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const setScore = (name: string, s: number) => {
    const note = votes[name]?.x;
    const next = { ...votes, [name]: { n: name, s, ...(note ? { x: note } : {}) } };
    setVotes(next);
    saveVotes(pack.id, Object.values(next));
    setLink(null);
  };
  const setNote = (name: string, text: string) => {
    const current = votes[name];
    if (!current) return; // a frase só vale junto com uma nota
    const next = { ...votes, [name]: { n: name, s: current.s, ...(text.trim() ? { x: text.slice(0, NP.voteNote) } : {}) } };
    setVotes(next);
    saveVotes(pack.id, Object.values(next));
    setLink(null);
  };
  const clear = (name: string) => {
    const { [name]: _removed, ...rest } = votes;
    setVotes(rest);
    saveVotes(pack.id, Object.values(rest));
    setLink(null);
  };

  const given = Object.values(votes);
  const generate = async () => {
    setBusy(true);
    try {
      saveWho(who);
      const url = packUrl(window.location.href, await encodePack('names-vote', buildNamesVote(pack, given, who, now())));
      setLink(url.length > PACK_LIMITS.url ? { error: 'Ficou grande demais para um link.' } : { url });
    } catch {
      setLink({ error: 'Não foi possível gerar o link neste aparelho.' });
    } finally {
      setBusy(false);
    }
  };

  const from = pack.mother ? `de ${pack.mother}` : 'da família';
  return (
    <>
      <h1>Lista de nomes</h1>
      <Card tone="primary">
        <p>
          <strong>Nomes que a família {from} está pensando para o bebê.</strong> Dê uma nota de 1 a 5 para os que quiser (5 é o que você mais gosta) e, se quiser, escreva uma frase. A lista foi gerada em {Formats.date(dateOf(pack.at))} às {Formats.time(timeOf(pack.at))} e não atualiza sozinha. O conteúdo vem do link e não foi verificado pelo Crescer Bem.
        </p>
      </Card>

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>
        {pack.names.map((n) => {
          const vote = votes[n.n];
          return (
            <li key={n.n}>
              <Card>
                <h2 style={{ fontSize: '1.125rem', overflowWrap: 'anywhere' }}>{n.n}</h2>
                {n.m && <p style={{ overflowWrap: 'anywhere' }}>Significado: {n.m}</p>}
                {n.o && <p className="small-text" style={{ overflowWrap: 'anywhere' }}>Origem: {n.o}</p>}
                <fieldset className="field">
                  <legend>Sua nota para {n.n}</legend>
                  <div className="btn-row">
                    {SCORES.map((s) => (
                      <button key={s} type="button" className={`btn small ${vote?.s === s ? '' : 'outline'}`} aria-pressed={vote?.s === s} onClick={() => setScore(n.n, s)}>
                        {s}
                        <span className="sr-only"> de 5 para {n.n}</span>
                      </button>
                    ))}
                    {vote && (
                      <button type="button" className="btn text small" onClick={() => clear(n.n)}>
                        Tirar a nota<span className="sr-only"> de {n.n}</span>
                      </button>
                    )}
                  </div>
                </fieldset>
                {vote && <TextField label={`Uma frase sobre ${n.n} (opcional)`} value={vote.x ?? ''} onChange={(v) => setNote(n.n, v)} maxLength={NP.voteNote} />}
              </Card>
            </li>
          );
        })}
      </ul>

      <Card>
        <h2>Devolver as notas</h2>
        <p className="small-text">Gera um link com as suas notas ({given.length} de {pack.names.length} nomes). Quem mandou a lista abre, confere e guarda: nada é salvo sem ela confirmar.</p>
        <TextField label="Seu nome (opcional)" value={who} onChange={setWho} maxLength={NP.who} />
        <div className="btn-row">
          <button type="button" className="btn" disabled={busy || given.length === 0} onClick={() => void generate()}>
            {busy ? 'Gerando…' : 'Gerar link das notas'}
          </button>
        </div>
        {link && 'error' in link && (
          <p role="alert" style={{ fontWeight: 600 }}>
            {link.error}
          </p>
        )}
        {link && 'url' in link && <LinkBox url={link.url} label="Link das notas" shareTitle="Notas para a lista de nomes" />}
        <p className="small-text muted">Limite de {NAME_LIMITS.name} letras por nome e {NP.vote} notas por link. As suas notas ficam só neste aparelho.</p>
      </Card>

      <Card>
        <h2>Conhecer o Crescer Bem</h2>
        <p className="small-text">Um app para acompanhar a gestação e o primeiro ano do bebê, com os registros guardados só no aparelho de quem usa.</p>
        <div>
          <Link className="btn tonal" to="hoje">
            Abrir o Crescer Bem
          </Link>
        </div>
      </Card>
    </>
  );
}
