// Cartas para o bebê (Hoje → Cartas para o bebê, perfil do bebê): a mãe escreve agora e a carta fica lacrada até o dia de
// abrir. Até lá a tela mostra só o título e a data. Não é criptografia, e a tela diz isso.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { LETTER_LIMITS, SEALED_NOTE, cleanLetterText, cleanLetterTitle, letterErrors, letterStatus, letterStatusLabel, openText, sortedLetters } from '../../domain/letters';
import { today } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import type { Letter } from '../../domain/types';
import { Card, ConfirmDialog, Dialog, EmptyHint, Loading, showToast } from '../components';
import { useBabyContext } from '../context';
import { DateField, TextField } from '../fields';
import { Icon } from '../icons';
import { goBack } from '../router';
import { NoBaby } from './shared';

type Editing = { letter: Letter | null };

export function LettersScreen() {
  const { baby } = useBabyContext();
  const state = useLive(async () => (baby && !baby.isMother ? repos.letters.list(baby.id!) : null), [baby?.id, baby?.isMother]);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [reading, setReading] = useState<Letter | null>(null);
  const [confirmEarly, setConfirmEarly] = useState<Letter | null>(null);
  const [removing, setRemoving] = useState<Letter | null>(null);

  if (!baby) return <NoBaby>Cadastre o bebê para escrever cartas para ele.</NoBaby>;
  if (baby.isMother) return <NoBaby>As cartas ficam no perfil do bebê. Troque para o perfil do bebê no topo da tela.</NoBaby>;
  if (state.loading || !state.value) return <Loading />;

  const day = today();
  const list = sortedLetters(state.value, day);

  const open = async (l: Letter) => {
    await repos.letters.open(l.id!, day);
    setConfirmEarly(null);
    setReading({ ...l, openedAt: day });
  };

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Cartas para o bebê</h1>
      </header>
      <p className="muted">Escreva agora uma carta para {baby.name} abrir mais tarde, por exemplo no 1º aniversário. {SEALED_NOTE}</p>
      <div className="btn-row">
        <button type="button" className="btn" onClick={() => setEditing({ letter: null })}>
          <Icon name="add" size={20} />
          Escrever uma carta
        </button>
      </div>

      {list.length === 0 ? (
        <Card>
          <EmptyHint>Nenhuma carta ainda. Toque em “Escrever uma carta”.</EmptyHint>
        </Card>
      ) : (
        <div role="list">
          {list.map((l) => {
            const status = letterStatus(l, day);
            return (
              <div role="listitem" key={l.id}>
                <Card tone={status === 'READY' ? 'primary' : undefined}>
                  <p className="overline">{letterStatusLabel[status]}</p>
                  <h2 style={{ fontSize: '1.125rem', overflowWrap: 'anywhere' }}>{l.title}</h2>
                  <p className="small-text">
                    Escrita em {Formats.date(l.writtenAt)}. {openText(l, day)}.
                  </p>
                  <div className="btn-row">
                    {status === 'READY' && (
                      <button type="button" className="btn small" onClick={() => void open(l)}>
                        Abrir a carta<span className="sr-only">: {l.title}</span>
                      </button>
                    )}
                    {status === 'SEALED' && (
                      <button type="button" className="btn tonal small" onClick={() => setConfirmEarly(l)}>
                        Abrir antes da data<span className="sr-only">: {l.title}</span>
                      </button>
                    )}
                    {status === 'OPENED' && (
                      <button type="button" className="btn tonal small" onClick={() => setReading(l)}>
                        Ler de novo<span className="sr-only">: {l.title}</span>
                      </button>
                    )}
                    {status !== 'SEALED' && (
                      <button type="button" className="btn text small" onClick={() => setEditing({ letter: l })}>
                        Editar<span className="sr-only">: {l.title}</span>
                      </button>
                    )}
                    <button type="button" className="btn text small" onClick={() => setRemoving(l)}>
                      Apagar<span className="sr-only">: {l.title}</span>
                    </button>
                  </div>
                </Card>
              </div>
            );
          })}
        </div>
      )}

      {editing && <LetterDialog initial={editing.letter} babyId={baby.id!} onClose={() => setEditing(null)} />}

      <Dialog open={reading !== null} onClose={() => setReading(null)} title={reading?.title ?? ''} actions={<button type="button" className="btn" onClick={() => setReading(null)}>Fechar</button>}>
        {reading && (
          <>
            <p className="small-text muted">Escrita em {Formats.date(reading.writtenAt)}.</p>
            <p style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{reading.text}</p>
          </>
        )}
      </Dialog>

      <ConfirmDialog
        open={confirmEarly !== null}
        title="Abrir antes da data?"
        message="Depois de aberta, a carta deixa de ser uma surpresa. Ela foi escrita para ser aberta em outro dia."
        confirmLabel="Abrir mesmo assim"
        onCancel={() => setConfirmEarly(null)}
        onConfirm={() => confirmEarly && void open(confirmEarly)}
      />
      <ConfirmDialog
        open={removing !== null}
        title="Apagar esta carta?"
        message={removing ? `“${removing.title}” será apagada deste aparelho e não dá para recuperar.` : ''}
        confirmLabel="Apagar"
        danger
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (removing) await repos.letters.remove(removing.id!);
          setRemoving(null);
          showToast('Carta apagada.');
        }}
      />
    </>
  );
}

function LetterDialog({ initial, babyId, onClose }: { initial: Letter | null; babyId: number; onClose: () => void }) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [text, setText] = useState(initial?.text ?? '');
  const [openOn, setOpenOn] = useState(initial?.openOn ?? '');
  const [problem, setProblem] = useState<string | null>(null);
  const day = today();

  const save = async () => {
    const errors = letterErrors({ title, text, openOn }, day, initial === null);
    if (errors.length > 0) return setProblem(errors[0]);
    const ok = await repos.letters.save({ ...(initial ?? {}), babyId, writtenAt: initial?.writtenAt ?? day, openOn, title: cleanLetterTitle(title)!, text: cleanLetterText(text)! });
    if (!ok) return setProblem('Confira o título, o texto e o dia de abrir.');
    showToast(initial ? 'Carta salva.' : 'Carta lacrada até o dia de abrir.');
    onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={initial ? 'Editar carta' : 'Escrever uma carta'}
      actions={
        <>
          <button type="button" className="btn text" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn" onClick={() => void save()}>
            {initial ? 'Salvar' : 'Lacrar a carta'}
          </button>
        </>
      }
    >
      <TextField label="Título" value={title} onChange={setTitle} maxLength={LETTER_LIMITS.title} required autoFocus />
      <DateField label="Pode ser aberta em" value={openOn} onChange={setOpenOn} required />
      <TextField label="A carta" value={text} onChange={setText} multiline maxLength={LETTER_LIMITS.text} required />
      {!initial && <p className="small-text muted">Depois de lacrada, a tela só mostra o título e o dia de abrir.</p>}
      {problem && (
        <p role="alert" style={{ fontWeight: 600 }}>
          {problem}
        </p>
      )}
    </Dialog>
  );
}
