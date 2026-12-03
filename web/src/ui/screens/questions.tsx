// Perguntas para a consulta (Saúde → Perguntas para a consulta): a mãe anota as dúvidas durante a semana, vê na hora da
// consulta e anota a resposta. Texto livre dela; o app não responde nada.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { dateOf } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import { ANSWER_MAX, QUESTION_TEXT_MAX, answeredQuestions, openQuestions } from '../../domain/questions';
import type { Question } from '../../domain/types';
import { Card, ConfirmDialog, Dialog, Loading, Section, showToast } from '../components';
import { useBabyContext } from '../context';
import { TextField } from '../fields';
import { Icon } from '../icons';
import { goBack } from '../router';
import { NoBaby } from './shared';

type Editing = { kind: 'answer' | 'rename'; question: Question; text: string };

export function QuestionsScreen() {
  const { baby } = useBabyContext();
  const list = useLive(async () => (baby ? repos.questions.list(baby.id!) : null), [baby?.id]);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<Editing | null>(null);
  const [removing, setRemoving] = useState<Question | null>(null);

  if (!baby) return <NoBaby>Cadastre o perfil para anotar perguntas.</NoBaby>;
  if (list.loading || !list.value) return <Loading />;
  const open = openQuestions(list.value);
  const answered = answeredQuestions(list.value);

  const add = async () => {
    const id = await repos.questions.add(baby.id!, text);
    if (id === null) {
      showToast('Digite a pergunta (a lista aceita até 100).');
      return;
    }
    setText('');
  };

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Perguntas para a consulta</h1>
      </header>
      <p className="small-text">
        Anote as dúvidas quando elas surgirem. No dia da consulta, elas aparecem em Hoje e no formulário da consulta, para você anotar a resposta. O Crescer Bem não responde: quem responde é o
        profissional de saúde.
      </p>

      <Card>
        <h2>Nova pergunta</h2>
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <TextField label="Pergunta" value={text} onChange={setText} maxLength={QUESTION_TEXT_MAX} multiline />
          <div className="btn-row">
            <button type="submit" className="btn">
              Anotar
            </button>
          </div>
        </form>
      </Card>

      <h2>Para a próxima consulta</h2>
      {open.length === 0 ? (
        <p className="empty">Nenhuma pergunta em aberto.</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>
          {open.map((q) => (
            <li key={q.id}>
              <Card>
                <p style={{ overflowWrap: 'anywhere', fontWeight: 600 }}>{q.text}</p>
                <p className="small-text muted">Anotada em {Formats.date(dateOf(q.createdAt))}</p>
                <div className="btn-row">
                  <button type="button" className="btn tonal small" aria-label={`Responder: ${q.text}`} onClick={() => setEditing({ kind: 'answer', question: q, text: '' })}>
                    Responder
                  </button>
                  <button type="button" className="btn tonal small" aria-label={`Editar: ${q.text}`} onClick={() => setEditing({ kind: 'rename', question: q, text: q.text })}>
                    Editar
                  </button>
                  <button type="button" className="btn danger-outline small" aria-label={`Apagar: ${q.text}`} onClick={() => setRemoving(q)}>
                    Apagar
                  </button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {answered.length > 0 && (
        <Section title={`Respondidas (${answered.length})`} subtitle="O que você anotou da resposta" icon={<Icon name="checkCircle" />}>
          <ul style={{ listStyle: 'none', margin: 0, padding: '0 16px 8px', display: 'grid', gap: 16 }}>
            {answered.map((q) => (
              <li key={q.id}>
                <p style={{ overflowWrap: 'anywhere', fontWeight: 600 }}>{q.text}</p>
                <p style={{ overflowWrap: 'anywhere' }}>{q.answer}</p>
                <p className="small-text muted">Respondida em {Formats.date(dateOf(q.answeredAt ?? q.createdAt))}</p>
                <div className="btn-row">
                  <button type="button" className="btn tonal small" aria-label={`Voltar para em aberto: ${q.text}`} onClick={() => void repos.questions.reopen(q.id!)}>
                    Voltar para em aberto
                  </button>
                  <button type="button" className="btn danger-outline small" aria-label={`Apagar: ${q.text}`} onClick={() => setRemoving(q)}>
                    Apagar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.kind === 'answer' ? 'Anotar a resposta' : 'Editar pergunta'}
        actions={
          <>
            <button type="button" className="btn text" onClick={() => setEditing(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn"
              onClick={async () => {
                if (!editing) return;
                const ok =
                  editing.kind === 'answer'
                    ? await repos.questions.answer(editing.question.id!, editing.text)
                    : await repos.questions.rename(editing.question.id!, editing.text);
                if (ok) setEditing(null);
                else showToast(editing.kind === 'answer' ? 'Digite a resposta.' : 'Digite a pergunta.');
              }}
            >
              Salvar
            </button>
          </>
        }
      >
        {editing && (
          <>
            {editing.kind === 'answer' && <p style={{ overflowWrap: 'anywhere', fontWeight: 600 }}>{editing.question.text}</p>}
            <TextField
              label={editing.kind === 'answer' ? 'Resposta' : 'Pergunta'}
              value={editing.text}
              onChange={(v) => setEditing({ ...editing, text: v })}
              maxLength={editing.kind === 'answer' ? ANSWER_MAX : QUESTION_TEXT_MAX}
              multiline
              autoFocus
            />
          </>
        )}
      </Dialog>
      <ConfirmDialog
        open={removing !== null}
        title="Apagar esta pergunta?"
        message={removing ? `“${removing.text}” e a resposta, se houver, serão apagadas deste aparelho.` : null}
        confirmLabel="Apagar"
        danger
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          const target = removing;
          setRemoving(null);
          if (target) await repos.questions.remove(target.id!);
          showToast('Pergunta apagada.');
        }}
      />
    </>
  );
}
