// Modo babá, do lado de quem cuida: lê o resumo que a mãe mandou, anota mamada, fralda, sono e remédio dado, e devolve
// as anotações por um link. Funciona sem cadastro. As anotações ficam só neste aparelho até serem devolvidas.

import { useMemo, useState } from 'react';
import { CG, buildCaregiverReturn, describeEntry, entryTime, type CaregiverPack, type FeedKind, type ReturnEntry } from '../domain/caregiver';
import { NATIONAL_NUMBERS, phoneHref } from '../domain/contacts';
import { atTime, dateOf, minusDays, now, timeOf, today } from '../domain/dates';
import { Formats } from '../domain/formats';
import { sleepErrors } from '../domain/sleep';
import { encodePack, packUrl, PACK_LIMITS } from '../domain/pack';
import { clearEntries, loadEntries, loadWho, saveEntries, saveWho } from './caregiverStore';
import { Card, Dialog, Row, Section, showToast } from './components';
import { CheckField, TextField, TimeField } from './fields';
import { Link } from './link';
import { LinkBox } from './linkBox';

type Adding = { kind: FeedKind | 'DIAPER' | 'SLEEP' } | null;

const ADD_BUTTONS: { kind: NonNullable<Adding>['kind']; label: string }[] = [
  { kind: 'B', label: 'Mamou no peito' },
  { kind: 'F', label: 'Mamadeira (fórmula)' },
  { kind: 'S', label: 'Comeu' },
  { kind: 'W', label: 'Bebeu água' },
  { kind: 'DIAPER', label: 'Trocou a fralda' },
  { kind: 'SLEEP', label: 'Dormiu' },
];

export function CaregiverView({ pack }: { pack: CaregiverPack }) {
  const [entries, setEntries] = useState<ReturnEntry[]>(() => loadEntries(pack.id));
  const [adding, setAdding] = useState<Adding>(null);
  const [who, setWho] = useState(loadWho);
  const [note, setNote] = useState('');
  const [link, setLink] = useState<{ url: string } | { error: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const persist = (next: ReturnEntry[]) => {
    setEntries(next);
    saveEntries(pack.id, next);
    setLink(null);
  };
  const add = (entry: ReturnEntry) => {
    if (entries.length >= CG.entries) {
      showToast(`Já são ${CG.entries} anotações: devolva este link e comece outro.`);
      return;
    }
    persist([...entries, entry].sort((a, b) => (entryTime(a) < entryTime(b) ? -1 : entryTime(a) > entryTime(b) ? 1 : 0)));
    setAdding(null);
  };
  const doseGiven = (n: string, at: string) => entries.some((e) => e.t === 'DOSE' && e.n === n && e.ds === at);

  const generate = async () => {
    setBusy(true);
    try {
      saveWho(who);
      const text = await encodePack('caregiver-return', buildCaregiverReturn(pack, entries, who, note, now()));
      const url = packUrl(window.location.href, text);
      setLink(url.length > PACK_LIMITS.url ? { error: 'Ficou grande demais para um link. Mande uma mensagem para a mãe com o que aconteceu.' } : { url });
    } catch {
      setLink({ error: 'Não foi possível gerar o link neste aparelho.' });
    } finally {
      setBusy(false);
    }
  };

  const sentAt = `${Formats.date(dateOf(pack.at))} às ${Formats.time(timeOf(pack.at))}`;
  const sorted = useMemo(() => [...entries].map((e, i) => ({ e, i })), [entries]);

  return (
    <>
      <h1>Cuidando de {pack.baby}</h1>
      <Card tone="primary">
        <p>
          <strong>Resumo enviado pela família em {sentAt}.</strong> Ele não atualiza sozinho e o Crescer Bem não verifica o conteúdo: em caso de dúvida, ligue para a mãe.
        </p>
        {pack.note && (
          <>
            <p className="overline">Recado</p>
            <p style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>{pack.note}</p>
          </>
        )}
        <div className="btn-row">
          <a className="btn danger" href="tel:192">
            Emergência: ligar para o SAMU (192)
          </a>
        </div>
      </Card>

      {pack.allergies !== undefined && (
        <Card tone="warn">
          <h2>Alergias</h2>
          {pack.allergies.length === 0 ? (
            <p>A família não anotou nenhuma alergia no app.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              {pack.allergies.map((a, i) => (
                <li key={i} style={{ overflowWrap: 'anywhere' }}>
                  <strong>{a.n}</strong>
                  {a.r ? ` — reação: ${a.r}` : ''}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {pack.doses !== undefined && (
        <Card>
          <h2>Remédios de hoje</h2>
          {pack.doses.length === 0 ? (
            <p className="muted">Nenhum remédio agendado para hoje.</p>
          ) : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>
              {pack.doses.map((d) => {
                const given = d.g === 1 || doseGiven(d.n, d.at);
                return (
                  <li key={`${d.n}-${d.at}`} style={{ overflowWrap: 'anywhere' }}>
                    <strong>
                      {Formats.time(timeOf(d.at))} · {d.n}
                    </strong>
                    {d.d && <span className="small-text"> ({d.d})</span>}
                    <span className="small-text muted" style={{ display: 'block' }}>
                      {d.g === 1 ? 'Já foi dado antes de você receber o resumo.' : doseGiven(d.n, d.at) ? 'Você anotou que deu.' : 'Ainda não foi dado.'}
                    </span>
                    {!given && (
                      <div className="btn-row">
                        <button type="button" className="btn tonal small" onClick={() => add({ t: 'DOSE', at: now(), n: d.n, ds: d.at })}>
                          Dei<span className="sr-only"> {d.n} agora</span>
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="small-text muted">O app só mostra o que a família agendou: ele não calcula dose nem horário. Em caso de dúvida, ligue para a mãe.</p>
        </Card>
      )}

      {(pack.feeds !== undefined || pack.sleeps !== undefined) && (
        <Section title="O que foi anotado antes" subtitle="Últimas mamadas e sonos">
          <div className="pad">
            {pack.feeds !== undefined && (
              <>
                <h2 style={{ fontSize: '1rem' }}>Últimas mamadas e refeições</h2>
                {pack.feeds.length === 0 ? (
                  <p className="muted">Nada anotado.</p>
                ) : (
                  <ul style={{ margin: 0, paddingLeft: 20 }}>
                    {pack.feeds.map((f, i) => (
                      <li key={i} style={{ overflowWrap: 'anywhere' }}>
                        {Formats.shortDate(dateOf(f.at))} {Formats.time(timeOf(f.at))} — {describeEntry({ t: 'FEED', ...f })}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
            {pack.sleeps !== undefined && (
              <>
                <h2 style={{ fontSize: '1rem', marginTop: 12 }}>Últimos sonos</h2>
                {pack.sleeps.length === 0 ? (
                  <p className="muted">Nada anotado.</p>
                ) : (
                  <ul style={{ margin: 0, paddingLeft: 20 }}>
                    {pack.sleeps.map((s, i) => (
                      <li key={i}>
                        {Formats.shortDate(dateOf(s.s))} — {describeEntry({ t: 'SLEEP', s: s.s, e: s.e })}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        </Section>
      )}

      {pack.contacts !== undefined && pack.contacts.length > 0 && (
        <Card>
          <h2>Contatos</h2>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
            {pack.contacts.map((c, i) => (
              <li key={i} style={{ overflowWrap: 'anywhere' }}>
                <strong>{c.l}:</strong> {c.n}{' '}
                {c.p && (
                  <a href={phoneHref(c.p)}>
                    {c.p}
                    <span className="sr-only"> (ligar para {c.n})</span>
                  </a>
                )}
              </li>
            ))}
          </ul>
          <div className="btn-row">
            {NATIONAL_NUMBERS.map((n) => (
              <a key={n.number} className="btn tonal small" href={`tel:${n.number}`}>
                <span className="sr-only">Ligar para {n.name}: </span>
                {n.name} {n.number}
              </a>
            ))}
          </div>
        </Card>
      )}

      <Card>
        <h2>Anotar o que aconteceu</h2>
        <div className="btn-row">
          {ADD_BUTTONS.map((b) => (
            <button key={b.kind} type="button" className="btn tonal" onClick={() => setAdding({ kind: b.kind })}>
              {b.label}
            </button>
          ))}
        </div>
      </Card>

      <Card>
        <h2>O que você anotou</h2>
        {entries.length === 0 ? (
          <p className="muted">Nada ainda. As anotações ficam só neste aparelho até você devolver o link para a mãe.</p>
        ) : (
          <div role="list">
            {sorted.map(({ e, i }) => (
              <div role="listitem" key={`${i}-${entryTime(e)}`}>
                <Row
                  overline={`${Formats.shortDate(dateOf(entryTime(e)))} ${Formats.time(timeOf(entryTime(e)))}`}
                  headline={describeEntry(e)}
                  trail={
                    <button type="button" className="btn text small" onClick={() => persist(entries.filter((_, j) => j !== i))}>
                      Remover<span className="sr-only"> anotação: {describeEntry(e)}</span>
                    </button>
                  }
                />
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <h2>Devolver para a mãe</h2>
        <p className="small-text">Gera um link com as suas anotações. A mãe abre, confere e escolhe o que guardar: nada é salvo sem ela confirmar.</p>
        <TextField label="Seu nome (opcional)" value={who} onChange={setWho} maxLength={CG.who} />
        <TextField label="Recado para a mãe (opcional)" value={note} onChange={setNote} multiline maxLength={CG.note} />
        <div className="btn-row">
          <button type="button" className="btn" disabled={busy || (entries.length === 0 && !note.trim())} onClick={() => void generate()}>
            {busy ? 'Gerando…' : 'Gerar link para devolver'}
          </button>
        </div>
        {link && 'error' in link && (
          <p role="alert" style={{ fontWeight: 600 }}>
            {link.error}
          </p>
        )}
        {link && 'url' in link && (
          <>
            <LinkBox url={link.url} label="Link para a mãe" shareTitle={`Anotações sobre ${pack.baby}`} />
            <p className="small-text muted">O link tem dados de saúde do bebê: envie só para a mãe. Depois de enviado, as anotações continuam aqui; para limpar, use o botão abaixo.</p>
            <div className="btn-row">
              <button
                type="button"
                className="btn text small"
                onClick={() => {
                  clearEntries(pack.id);
                  setEntries([]);
                  setLink(null);
                  showToast('Anotações apagadas deste aparelho.');
                }}
              >
                Já enviei: limpar as anotações
              </button>
            </div>
          </>
        )}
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

      {adding && <AddDialog kind={adding.kind} onClose={() => setAdding(null)} onAdd={add} />}
    </>
  );
}

function AddDialog({ kind, onClose, onAdd }: { kind: NonNullable<Adding>['kind']; onClose: () => void; onAdd: (entry: ReturnEntry) => void }) {
  const [time, setTime] = useState(() => timeOf(now()));
  const [end, setEnd] = useState(() => timeOf(now()));
  const [minutes, setMinutes] = useState('');
  const [ml, setMl] = useState('');
  const [food, setFood] = useState('');
  const [pee, setPee] = useState(true);
  const [poop, setPoop] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const day = today();

  const title = ADD_BUTTONS.find((b) => b.kind === kind)?.label ?? 'Anotar';
  const save = () => {
    const at = atTime(day, time);
    const positive = (text: string, max: number): number | null | 'bad' => {
      if (text.trim() === '') return null;
      const n = Formats.parseInt(text);
      return n !== null && n > 0 && n <= max ? n : 'bad';
    };
    if (kind === 'DIAPER') {
      if (!pee && !poop) return setProblem('Marque xixi, cocô ou os dois.');
      return onAdd({ t: 'DIAPER', at, pee, poop });
    }
    if (kind === 'SLEEP') {
      let start = atTime(day, time);
      const stop = atTime(day, end);
      if (start >= stop) start = atTime(minusDays(day, 1), time); // começou ontem
      const errors = sleepErrors(start, stop);
      if (errors.length > 0) return setProblem(errors[0]);
      return onAdd({ t: 'SLEEP', s: start, e: stop });
    }
    const m = positive(minutes, 600);
    const q = positive(ml, 2000);
    if (m === 'bad' || q === 'bad') return setProblem('Confira os números: use só dígitos, maiores que zero.');
    if (kind === 'S' && !food.trim()) return setProblem('Conte o que ele comeu.');
    onAdd({ t: 'FEED', at, k: kind, ...(kind === 'B' && m ? { m } : {}), ...((kind === 'F' || kind === 'W') && q ? { ml: q } : {}), ...(kind === 'S' ? { f: food.trim().slice(0, CG.food) } : {}) });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      actions={
        <>
          <button type="button" className="btn text" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn" onClick={save}>
            Anotar
          </button>
        </>
      }
    >
      <TimeField label={kind === 'SLEEP' ? 'Começou às' : 'Hora'} value={time} onChange={setTime} />
      {kind === 'SLEEP' && <TimeField label="Terminou às" value={end} onChange={setEnd} />}
      {kind === 'SLEEP' && <p className="small-text muted">Se começou ontem à noite, é só colocar a hora: o app entende.</p>}
      {kind === 'B' && <TextField label="Quantos minutos (opcional)" value={minutes} onChange={setMinutes} inputMode="numeric" />}
      {(kind === 'F' || kind === 'W') && <TextField label="Quantos ml (opcional)" value={ml} onChange={setMl} inputMode="numeric" />}
      {kind === 'S' && <TextField label="O que comeu" value={food} onChange={setFood} maxLength={CG.food} required />}
      {kind === 'DIAPER' && (
        <fieldset className="field">
          <legend>O que tinha</legend>
          <CheckField label="Xixi" checked={pee} onChange={setPee} />
          <CheckField label="Cocô" checked={poop} onChange={setPoop} />
        </fieldset>
      )}
      {problem && (
        <p role="alert" style={{ fontWeight: 600 }}>
          {problem}
        </p>
      )}
    </Dialog>
  );
}

