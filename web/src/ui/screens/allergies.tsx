// Alergias (Saúde → Alergias): a lista do perfil. O app não conclui nada: repete o que a mãe anotou e avisa ao registrar
// um remédio ou alimento de mesmo nome.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { ALLERGY_NAME_MAX, ALLERGY_REACTION_MAX, allergyKindLabel, describeAllergy } from '../../domain/allergy';
import { ALLERGY_KINDS, type Allergy, type AllergyKind } from '../../domain/types';
import { Card, ConfirmDialog, Dialog, Loading, showToast } from '../components';
import { useBabyContext } from '../context';
import { ChoiceChips, TextField } from '../fields';
import { Icon } from '../icons';
import { goBack } from '../router';
import { NoBaby } from './shared';

interface Draft {
  id?: number;
  kind: AllergyKind;
  name: string;
  reaction: string;
}

const EMPTY: Draft = { kind: 'MEDICATION', name: '', reaction: '' };

export function AllergiesScreen() {
  const { baby } = useBabyContext();
  const list = useLive(async () => (baby ? repos.allergies.list(baby.id!) : null), [baby?.id]);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [removing, setRemoving] = useState<Allergy | null>(null);

  if (!baby) return <NoBaby>Cadastre o perfil para anotar alergias.</NoBaby>;
  if (list.loading || !list.value) return <Loading />;
  const items = list.value;
  const who = baby.isMother ? 'você' : baby.name;

  const add = async () => {
    const id = await repos.allergies.add(baby.id!, draft);
    if (id === null) {
      showToast('Digite o nome de algo que ainda não está na lista.');
      return;
    }
    setDraft(EMPTY);
  };

  const fields = (value: Draft, set: (d: Draft) => void, autoFocus = false) => (
    <>
      <ChoiceChips
        legend="O que causa a alergia?"
        value={value.kind}
        onChange={(kind) => kind && set({ ...value, kind })}
        options={ALLERGY_KINDS.map((k) => ({ value: k, label: allergyKindLabel[k] }))}
      />
      <TextField label="Nome" value={value.name} onChange={(name) => set({ ...value, name })} maxLength={ALLERGY_NAME_MAX} hint="Ex.: penicilina, ovo, leite de vaca, látex" autoFocus={autoFocus} />
      <TextField label="Reação (opcional)" value={value.reaction} onChange={(reaction) => set({ ...value, reaction })} maxLength={ALLERGY_REACTION_MAX} hint="Ex.: manchas na pele, vômito" />
    </>
  );

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Alergias</h1>
      </header>
      <p className="small-text">
        Anote as alergias de {who}. Ao registrar um remédio ou um alimento com o mesmo nome, o app avisa antes de salvar. Ele só repete o que foi anotado: quem diz o que fazer é o
        profissional de saúde.
      </p>

      <Card>
        <h2>Nova alergia</h2>
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          {fields(draft, setDraft)}
          <div className="btn-row">
            <button type="submit" className="btn">
              Adicionar
            </button>
          </div>
        </form>
      </Card>

      {items.length === 0 ? (
        <p className="empty">Nenhuma alergia anotada.</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>
          {items.map((a) => (
            <li key={a.id}>
              <Card>
                <p style={{ overflowWrap: 'anywhere', fontWeight: 600 }}>{a.name}</p>
                <p className="small-text muted" style={{ overflowWrap: 'anywhere' }}>
                  {describeAllergy(a)}
                </p>
                <div className="btn-row">
                  <button
                    type="button"
                    className="btn tonal small"
                    aria-label={`Editar ${a.name}`}
                    onClick={() => setEditing({ id: a.id, kind: a.kind, name: a.name, reaction: a.reaction ?? '' })}
                  >
                    Editar
                  </button>
                  <button type="button" className="btn danger-outline small" aria-label={`Apagar ${a.name}`} onClick={() => setRemoving(a)}>
                    Apagar
                  </button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title="Editar alergia"
        actions={
          <>
            <button type="button" className="btn text" onClick={() => setEditing(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn"
              onClick={async () => {
                const ok = editing?.id !== undefined ? await repos.allergies.update(editing.id, editing) : false;
                if (ok) setEditing(null);
                else showToast('Digite o nome de algo que ainda não está na lista.');
              }}
            >
              Salvar
            </button>
          </>
        }
      >
        {editing && fields(editing, setEditing, true)}
      </Dialog>
      <ConfirmDialog
        open={removing !== null}
        title="Apagar esta alergia?"
        message={removing ? `“${removing.name}” sai da lista de alergias.` : null}
        confirmLabel="Apagar"
        danger
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          const target = removing;
          setRemoving(null);
          if (target) await repos.allergies.remove(target.id!);
          showToast('Alergia apagada.');
        }}
      />
    </>
  );
}
