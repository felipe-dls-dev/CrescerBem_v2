// Contatos úteis (Saúde → Contatos úteis): telefones nacionais, e a lista de contatos de saúde da família
// (pediatra, obstetra, maternidade, banco de leite, plano de saúde). Ligar e abrir o mapa só acontecem quando a mãe toca.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import {
  CONTACT_ADDRESS_MAX,
  CONTACT_NAME_MAX,
  CONTACT_NOTES_MAX,
  CONTACT_PHONE_MAX,
  NATIONAL_NUMBERS,
  contactKindLabel,
  mapsHref,
  phoneHref,
} from '../../domain/contacts';
import { CONTACT_KINDS, type Contact, type ContactKind } from '../../domain/types';
import { Card, ConfirmDialog, Dialog, Loading, showToast } from '../components';
import { ChoiceChips, TextField } from '../fields';
import { Icon } from '../icons';
import { goBack } from '../router';

interface Draft {
  id?: number;
  kind: ContactKind;
  name: string;
  phone: string;
  address: string;
  notes: string;
}

const EMPTY: Draft = { kind: 'PEDIATRICIAN', name: '', phone: '', address: '', notes: '' };

/** Botões de ligar e de abrir o mapa de um contato (os dois só agem quando tocados). */
export function ContactActions({ contact }: { contact: Pick<Contact, 'name' | 'phone' | 'address'> }) {
  return (
    <>
      {contact.phone && (
        <a className="btn tonal small" href={phoneHref(contact.phone)}>
          <span className="sr-only">Ligar para {contact.name}: </span>
          Ligar
        </a>
      )}
      {contact.address && (
        <a className="btn tonal small" href={mapsHref(contact.address)} target="_blank" rel="noopener noreferrer">
          Como chegar
          <span className="sr-only"> a {contact.name} (abre o mapa em outra aba)</span>
        </a>
      )}
    </>
  );
}

export function ContactsScreen() {
  const list = useLive(() => repos.contacts.list(), []);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [removing, setRemoving] = useState<Contact | null>(null);

  if (list.loading || !list.value) return <Loading />;
  const contacts = list.value;

  const fields = (value: Draft, set: (d: Draft) => void, autoFocus = false) => (
    <>
      <ChoiceChips legend="Quem é?" value={value.kind} onChange={(kind) => kind && set({ ...value, kind })} options={CONTACT_KINDS.map((k) => ({ value: k, label: contactKindLabel[k] }))} />
      <TextField label="Nome" value={value.name} onChange={(name) => set({ ...value, name })} maxLength={CONTACT_NAME_MAX} autoFocus={autoFocus} />
      <TextField label="Telefone (opcional)" value={value.phone} onChange={(phone) => set({ ...value, phone })} inputMode="tel" maxLength={CONTACT_PHONE_MAX} hint="Com DDD. Ex.: (11) 91234-5678" />
      <TextField label="Endereço (opcional)" value={value.address} onChange={(address) => set({ ...value, address })} maxLength={CONTACT_ADDRESS_MAX} hint="Para o botão Como chegar." />
      <TextField label="Observação (opcional)" value={value.notes} onChange={(notes) => set({ ...value, notes })} maxLength={CONTACT_NOTES_MAX} hint="Ex.: plantão, número da carteirinha" />
    </>
  );

  const add = async () => {
    const result = await repos.contacts.add(draft);
    if ('error' in result) showToast(result.error);
    else setDraft(EMPTY);
  };

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Contatos úteis</h1>
      </header>

      <Card tone="warn">
        <h2>Telefones no Brasil</h2>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>
          {NATIONAL_NUMBERS.map((n) => (
            <li key={n.number} style={{ display: 'flex', alignItems: 'center', gap: 12, justifyContent: 'space-between' }}>
              <span style={{ minWidth: 0 }}>
                <strong>{n.name}</strong>
                <span className="small-text muted" style={{ display: 'block' }}>
                  {n.note}
                </span>
              </span>
              <a className="btn small" href={`tel:${n.number}`}>
                <span className="sr-only">Ligar para {n.name}: </span>
                {n.number}
              </a>
            </li>
          ))}
        </ul>
        <p className="small-text">Em caso de emergência, ligue 192 (SAMU). O Crescer Bem não liga sozinho: o telefone só toca quando você toca no número.</p>
      </Card>

      <Card>
        <h2>Novo contato</h2>
        <p className="small-text muted">A lista é da família toda: pediatra, obstetra, maternidade, banco de leite, plano de saúde.</p>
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

      {contacts.length === 0 ? (
        <p className="empty">Nenhum contato ainda.</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>
          {contacts.map((c) => (
            <li key={c.id}>
              <Card tone={c.chosen ? 'primary' : undefined}>
                <p className="overline">
                  {contactKindLabel[c.kind]}
                  {c.chosen ? ' · escolhida para o parto' : ''}
                </p>
                <p style={{ overflowWrap: 'anywhere', fontWeight: 600 }}>{c.name}</p>
                {c.phone && <p className="small-text">{c.phone}</p>}
                {c.address && <p className="small-text" style={{ overflowWrap: 'anywhere' }}>{c.address}</p>}
                {c.notes && <p className="small-text muted" style={{ overflowWrap: 'anywhere' }}>{c.notes}</p>}
                <div className="btn-row">
                  <ContactActions contact={c} />
                  {c.kind === 'MATERNITY' && (
                    <button type="button" className="btn tonal small" aria-pressed={!!c.chosen} onClick={() => void repos.contacts.toggleChosenMaternity(c.id!)}>
                      {c.chosen ? 'Tirar a escolha' : 'Escolher para o parto'}
                      <span className="sr-only"> {c.name}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn tonal small"
                    aria-label={`Editar ${c.name}`}
                    onClick={() => setEditing({ id: c.id, kind: c.kind, name: c.name, phone: c.phone ?? '', address: c.address ?? '', notes: c.notes ?? '' })}
                  >
                    Editar
                  </button>
                  <button type="button" className="btn danger-outline small" aria-label={`Apagar ${c.name}`} onClick={() => setRemoving(c)}>
                    Apagar
                  </button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <p className="small-text muted">
        Os contatos ficam só neste aparelho. “Como chegar” abre o mapa do Google com o endereço, só quando você toca. Os nomes e telefones de profissionais são dados de outras pessoas: anote só
        o necessário.
      </p>

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title="Editar contato"
        actions={
          <>
            <button type="button" className="btn text" onClick={() => setEditing(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn"
              onClick={async () => {
                const result = editing?.id !== undefined ? await repos.contacts.update(editing.id, editing) : { error: 'Esse contato não existe mais.' };
                if ('error' in result) showToast(result.error);
                else setEditing(null);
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
        title="Apagar este contato?"
        message={removing ? `“${removing.name}” sai da lista de contatos.` : null}
        confirmLabel="Apagar"
        danger
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          const target = removing;
          setRemoving(null);
          if (target) await repos.contacts.remove(target.id!);
          showToast('Contato apagado.');
        }}
      />
    </>
  );
}
