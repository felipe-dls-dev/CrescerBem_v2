// Lista de nomes (Gestação → Lista de nomes): os nomes que a mãe está pensando, com significado e origem digitados por ela,
// favoritos e a nota do parceiro (que vem de um link de votação, sem servidor). O app não sugere nem avalia nome nenhum.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { NAME_LIMITS, scoreText, sortedNames } from '../../domain/names';
import { buildNamesPack, NP } from '../../domain/namesPack';
import { now } from '../../domain/dates';
import { PACK_LIMITS, encodePack, packUrl } from '../../domain/pack';
import { newPackId } from '../../domain/packFields';
import { MOTHER_OWNER, type BabyName } from '../../domain/types';
import { Card, ConfirmDialog, Dialog, Loading, showToast } from '../components';
import { rememberSent } from '../caregiverStore';
import { CheckField, TextField } from '../fields';
import { Icon } from '../icons';
import { LinkBox } from '../linkBox';
import { goBack, navigate } from '../router';
import { NoBaby } from './shared';

type Editing = { id: number | null; name: string; meaning: string; origin: string; note: string };

const NEW_NAME: Editing = { id: null, name: '', meaning: '', origin: '', note: '' };

export function NamesScreen() {
  const state = useLive(async () => ({ mother: (await repos.mother.get()) ?? null, names: await repos.names.list(MOTHER_OWNER) }), []);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [removing, setRemoving] = useState<BabyName | null>(null);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [from, setFrom] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ url: string } | { error: string } | null>(null);
  const [pasted, setPasted] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);

  if (state.loading || !state.value) return <Loading />;
  const { mother, names } = state.value;
  if (!mother) return <NoBaby>A lista de nomes é da gestação. Cadastre a gestação para usar.</NoBaby>;
  const sorted = sortedNames(names);
  const reset = () => setResult(null);

  const save = async () => {
    if (!editing) return;
    const input = { name: editing.name, meaning: editing.meaning, origin: editing.origin, note: editing.note };
    if (editing.id === null) {
      const r = await repos.names.add(MOTHER_OWNER, input);
      if (!r.ok) {
        setProblem(r.reason === 'EMPTY' ? 'Digite o nome.' : r.reason === 'FULL' ? `A lista aceita até ${NAME_LIMITS.names} nomes.` : 'Esse nome já está na lista.');
        return;
      }
    } else {
      const r = await repos.names.update(editing.id, input);
      if (r !== 'OK') {
        setProblem(r === 'EMPTY' ? 'Digite o nome.' : r === 'DUPLICATE' ? 'Esse nome já está na lista.' : 'Esse nome não existe mais.');
        return;
      }
    }
    reset();
    setEditing(null);
    setProblem(null);
  };

  const generate = async () => {
    setBusy(true);
    try {
      const id = newPackId();
      const pack = buildNamesPack(names, onlyFavorites, from, id, now());
      if (pack.names.length === 0) {
        setResult({ error: onlyFavorites ? 'Marque pelo menos um nome como favorito, ou desmarque "só os favoritos".' : 'Anote pelo menos um nome na lista.' });
        return;
      }
      const url = packUrl(window.location.href, await encodePack('names', pack));
      if (url.length > PACK_LIMITS.url) setResult({ error: 'A lista ficou grande demais para um link. Mande só os favoritos.' });
      else {
        rememberSent(id, MOTHER_OWNER);
        setResult({ url });
      }
    } catch {
      setResult({ error: 'Não foi possível gerar o link neste aparelho.' });
    } finally {
      setBusy(false);
    }
  };

  const openPasted = () => {
    const match = /#\/pacote\?d=([A-Za-z0-9_-]+)/.exec(pasted) ?? /^([zj][A-Za-z0-9_-]+)$/.exec(pasted.trim());
    if (!match) {
      setPasteError('Esse texto não parece um link do Crescer Bem. Cole o link inteiro que a pessoa enviou.');
      return;
    }
    setPasteError(null);
    navigate(`pacote?d=${match[1]}`);
  };

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Lista de nomes</h1>
      </header>
      <p className="muted">Anote os nomes que vocês estão pensando. O significado e a origem são o que você digitar: o app não traz uma lista pronta nem avalia nomes.</p>

      <div className="btn-row">
        <button type="button" className="btn" onClick={() => { setProblem(null); setEditing(NEW_NAME); }}>
          <Icon name="add" size={20} />
          Novo nome
        </button>
      </div>

      {sorted.length === 0 ? (
        <Card>
          <p className="muted">Nenhum nome ainda. Toque em “Novo nome” para começar.</p>
        </Card>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>
          {sorted.map((n) => (
            <li key={n.id}>
              <Card tone={n.favorite ? 'primary' : undefined}>
                <h2 style={{ fontSize: '1.125rem', overflowWrap: 'anywhere' }}>
                  {n.name}
                  {n.favorite && <span className="small-text"> · favorito</span>}
                </h2>
                {n.meaning && <p style={{ overflowWrap: 'anywhere' }}>Significado: {n.meaning}</p>}
                {n.origin && <p className="small-text" style={{ overflowWrap: 'anywhere' }}>Origem: {n.origin}</p>}
                {n.note && <p className="small-text" style={{ overflowWrap: 'anywhere' }}>Observação: {n.note}</p>}
                {n.partnerScore ? (
                  <p style={{ overflowWrap: 'anywhere' }}>
                    <strong>Nota do parceiro: {scoreText(n.partnerScore)}</strong>
                    {n.partnerNote ? ` — “${n.partnerNote}”` : ''}
                  </p>
                ) : null}
                <div className="btn-row">
                  <button
                    type="button"
                    className="btn tonal small"
                    aria-pressed={n.favorite}
                    onClick={async () => {
                      await repos.names.setFavorite(n.id!, !n.favorite);
                      reset();
                    }}
                  >
                    {n.favorite ? 'Favorito' : 'Marcar como favorito'}
                    <span className="sr-only">: {n.name}</span>
                  </button>
                  <button type="button" className="btn text small" onClick={() => { setProblem(null); setEditing({ id: n.id!, name: n.name, meaning: n.meaning ?? '', origin: n.origin ?? '', note: n.note ?? '' }); }}>
                    Editar<span className="sr-only"> {n.name}</span>
                  </button>
                  <button type="button" className="btn text small" onClick={() => setRemoving(n)}>
                    Apagar<span className="sr-only"> {n.name}</span>
                  </button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Card>
        <h2>Pedir a opinião do parceiro</h2>
        <p className="small-text">
          Gera um link com os nomes (com significado e origem). Quem abrir dá uma nota de 1 a 5 e, se quiser, escreve uma frase, e devolve por outro link; você abre, confere e as notas aparecem aqui, ao lado de cada nome. Não vai no link: suas observações, as suas marcas de favorito nem os nomes além de {NP.send}.
        </p>
        <CheckField label="Mandar só os favoritos" checked={onlyFavorites} onChange={(v) => { setOnlyFavorites(v); reset(); }} />
        <TextField label="Como você quer aparecer no link (opcional)" value={from} onChange={(v) => { setFrom(v); reset(); }} maxLength={NP.mother} />
        <Card tone="warn">
          <p className="small-text">
            Os nomes vão dentro do próprio link e não passam por nenhum servidor do Crescer Bem, mas qualquer pessoa com o link vê a lista, e os aplicativos de mensagem guardam o que é enviado. Envie só para quem você quer que veja.
          </p>
        </Card>
        <CheckField label="Entendi e vou enviar só para quem eu quero que veja" checked={understood} onChange={(v) => { setUnderstood(v); reset(); }} />
        <div className="btn-row">
          <button type="button" className="btn" disabled={busy || !understood || names.length === 0} onClick={() => void generate()}>
            {busy ? 'Gerando…' : 'Gerar link da votação'}
          </button>
        </div>
        {result && 'error' in result && (
          <p role="alert" style={{ fontWeight: 600 }}>
            {result.error}
          </p>
        )}
        {result && 'url' in result && (
          <>
            <p style={{ fontWeight: 600 }}>Link pronto.</p>
            <LinkBox url={result.url} label="Link da votação" shareTitle="Lista de nomes do bebê" />
          </>
        )}
      </Card>

      <Card>
        <h2>Receber as notas</h2>
        <p className="small-text">Quando a pessoa devolver o link, abra-o neste aparelho: ele abre a tela de conferência. Se preferir, cole o link aqui.</p>
        <TextField label="Link recebido" value={pasted} onChange={(v) => { setPasted(v); setPasteError(null); }} error={pasteError} maxLength={PACK_LIMITS.url} />
        <div className="btn-row">
          <button type="button" className="btn tonal" disabled={pasted.trim() === ''} onClick={openPasted}>
            Abrir para conferir
          </button>
        </div>
      </Card>

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.id === null ? 'Novo nome' : 'Editar nome'}
        actions={
          <>
            <button type="button" className="btn text" onClick={() => setEditing(null)}>
              Cancelar
            </button>
            <button type="button" className="btn" onClick={() => void save()}>
              Salvar
            </button>
          </>
        }
      >
        {editing && (
          <>
            <TextField label="Nome" value={editing.name} onChange={(v) => setEditing({ ...editing, name: v })} maxLength={NAME_LIMITS.name} required autoFocus />
            <TextField label="Significado (opcional)" value={editing.meaning} onChange={(v) => setEditing({ ...editing, meaning: v })} maxLength={NAME_LIMITS.meaning} multiline hint="Escreva o que você encontrou: o app não traz significados." />
            <TextField label="Origem (opcional)" value={editing.origin} onChange={(v) => setEditing({ ...editing, origin: v })} maxLength={NAME_LIMITS.origin} />
            <TextField label="Observação só sua (opcional)" value={editing.note} onChange={(v) => setEditing({ ...editing, note: v })} maxLength={NAME_LIMITS.note} multiline hint="Não vai no link da votação." />
            {problem && (
              <p role="alert" style={{ fontWeight: 600 }}>
                {problem}
              </p>
            )}
          </>
        )}
      </Dialog>

      <ConfirmDialog
        open={removing !== null}
        title="Apagar este nome?"
        message={removing ? `“${removing.name}” sai da lista${removing.partnerScore ? ', junto com a nota do parceiro' : ''}.` : ''}
        confirmLabel="Apagar"
        danger
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (removing) await repos.names.remove(removing.id!);
          setRemoving(null);
          reset();
          showToast('Nome apagado.');
        }}
      />
    </>
  );
}
