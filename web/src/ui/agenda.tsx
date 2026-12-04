// Google Agenda na interface: o cartão em Ajustes (ligar, escolher o que enviar, desligar)
// e o aviso de "mudanças para enviar" quando o acesso ao Google venceu.

import { useState } from 'react';
import { AGENDA_CONSENT, AGENDA_INTRO } from '../content';
import { AgendaAuthError, agendaAvailable } from '../calendar/auth';
import { DEFAULT_AGENDA_OPTIONS, type AgendaOptions } from '../calendar/events';
import { agendaSync, useAgendaPrefs, useAgendaState, type AgendaState } from '../calendar/sync';
import { Prefs, type AgendaPrefs } from '../data/prefs';
import { Formats } from '../domain/formats';
import { Card, ConfirmDialog, Dialog, showToast } from './components';
import { CheckField } from './fields';
import { Icon } from './icons';

export function agendaErrorMessage(e: unknown): string {
  if (e instanceof AgendaAuthError) {
    switch (e.reason) {
      case 'cancelled':
        return 'A conexão com o Google foi cancelada.';
      case 'blocked':
        return 'O navegador bloqueou a janela do Google. Toque de novo no botão.';
      case 'scope':
        return 'Para usar o Google Agenda, permita que o Crescer Bem crie e organize a agenda dele.';
      case 'unavailable':
        break;
    }
  }
  return 'Não foi possível falar com o Google. Verifique a internet e tente de novo.';
}

/** Envia as mudanças pendentes (abre a janela do Google se o acesso venceu). Chame no toque. */
function sendNow() {
  agendaSync.syncNow().then(
    () => {
      if (agendaSync.getState().status === 'error') showToast('Não foi possível atualizar o Google Agenda. Tente de novo.');
    },
    (e) => showToast(agendaErrorMessage(e)),
  );
}

function statusText(state: AgendaState, prefs: AgendaPrefs): string {
  if (state.status === 'syncing') return 'Enviando para o Google Agenda…';
  if (state.status === 'error') return 'Não foi possível atualizar o Google Agenda. Verifique a internet e toque em “Enviar agora”.';
  if (state.pending) return state.status === 'needs-auth' ? 'Há mudanças para enviar. Toque em “Enviar agora”.' : 'Enviando em instantes…';
  return prefs.lastSyncAt ? `Tudo enviado. Última atualização: ${Formats.dateTime(prefs.lastSyncAt)}.` : 'Tudo enviado.';
}

function OptionFields({ value, onChange }: { value: AgendaOptions; onChange: (next: AgendaOptions) => void }) {
  const set = (patch: Partial<AgendaOptions>) => onChange({ ...value, ...patch });
  return (
    <>
      <p className="label-text">O que enviar</p>
      <CheckField label="Consultas" hint="Aviso 1 dia antes e 2 horas antes." checked={value.appointments} onChange={(v) => set({ appointments: v })} />
      <CheckField label="Vacinas previstas" hint="Aviso às 18h da véspera." checked={value.vaccines} onChange={(v) => set({ vaccines: v })} />
      <CheckField label="Horários de remédios" hint="Aviso na hora de cada dose." checked={value.medications} onChange={(v) => set({ medications: v })} />
      <CheckField label="Mesversários" hint="De 1 a 12 meses, com aviso às 18h da véspera. Aparece como “Mesversário”." checked={value.monthiversaries} onChange={(v) => set({ monthiversaries: v })} />
      <CheckField label="Cartas para o bebê" hint="Só o dia de abrir cada carta, às 18h da véspera. O título e o texto da carta nunca vão para a agenda." checked={value.letters} onChange={(v) => set({ letters: v })} />
      <CheckField
        label="Mostrar detalhes nos eventos"
        hint="Nome do bebê, da consulta, da vacina ou do remédio. Desligado, os eventos aparecem só como “Consulta”, “Vacina” ou “Remédio”, porque podem aparecer na tela de bloqueio e em outros aparelhos ligados à sua conta."
        checked={value.details}
        onChange={(v) => set({ details: v })}
      />
    </>
  );
}

export function GoogleAgendaCard() {
  const prefs = useAgendaPrefs();
  if (!agendaAvailable()) return null;
  return prefs ? <Connected prefs={prefs} /> : <NotConnected />;
}

function NotConnected() {
  const [options, setOptions] = useState<AgendaOptions>(DEFAULT_AGENDA_OPTIONS);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const nothing = !options.appointments && !options.vaccines && !options.medications && !options.monthiversaries && !options.letters;

  const connect = () => {
    setBusy(true);
    agendaSync.connect(options).then(
      () => showToast('Google Agenda ligado.'),
      (e) => {
        setBusy(false);
        showToast(agendaErrorMessage(e));
      },
    );
  };

  return (
    <Card>
      <h2>Lembretes no Google Agenda</h2>
      <p>{AGENDA_INTRO}</p>
      <OptionFields value={options} onChange={setOptions} />
      <hr className="divider" />
      <p className="small-text muted">{AGENDA_CONSENT}</p>
      <CheckField
        label="Concordo em enviar esses compromissos para a minha conta Google"
        checked={consent}
        onChange={(v) => {
          setConsent(v);
          // Só depois do consentimento o app fala com o Google (carrega o script de login).
          if (v) agendaSync.prepare().catch(() => undefined);
        }}
      />
      <div>
        <button type="button" className="btn" disabled={!consent || nothing || busy} onClick={connect}>
          <Icon name="calendar" size={20} />
          {busy ? 'Conectando…' : 'Conectar ao Google Agenda'}
        </button>
      </div>
      {nothing && <p className="small-text muted">Escolha pelo menos um tipo de compromisso.</p>}
    </Card>
  );
}

function Connected({ prefs }: { prefs: AgendaPrefs }) {
  const state = useAgendaState();
  const [confirming, setConfirming] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const options: AgendaOptions = { appointments: prefs.appointments, vaccines: prefs.vaccines, medications: prefs.medications, monthiversaries: prefs.monthiversaries, letters: prefs.letters, details: prefs.details };

  const disconnect = () => {
    setConfirming(false);
    setFailure(null);
    agendaSync.disconnect().then(
      () => showToast('Google Agenda desligado. A agenda “Crescer Bem” foi apagada da sua conta.'),
      (e) => setFailure(agendaErrorMessage(e)),
    );
  };

  return (
    <Card>
      <h2>Lembretes no Google Agenda</h2>
      <p>
        <Icon name="checkCircle" size={16} /> Ligado. Os compromissos vão para a agenda “Crescer Bem” da sua conta Google, e os avisos chegam pelo
        Google Agenda.
      </p>
      <p className="small-text" role="status">
        {statusText(state, prefs)}
      </p>
      <OptionFields
        value={options}
        onChange={(next) => {
          if (!next.appointments && !next.vaccines && !next.medications && !next.monthiversaries && !next.letters) {
            showToast('Escolha pelo menos um tipo de compromisso, ou desligue o Google Agenda.');
            return;
          }
          Prefs.setAgenda({ ...prefs, ...next });
        }}
      />
      <div className="btn-row">
        <button type="button" className="btn tonal" disabled={state.status === 'syncing'} onClick={sendNow}>
          <Icon name="upload" size={20} />
          Enviar agora
        </button>
        <button type="button" className="btn danger-outline" onClick={() => setConfirming(true)}>
          Desligar e apagar a agenda
        </button>
      </div>

      <ConfirmDialog
        open={confirming}
        title="Desligar o Google Agenda?"
        message="A agenda “Crescer Bem” e os compromissos enviados para ela serão apagados da sua conta Google. Seus registros continuam neste aparelho."
        confirmLabel="Desligar e apagar"
        danger
        onCancel={() => setConfirming(false)}
        onConfirm={disconnect}
      />
      <Dialog
        open={failure !== null}
        onClose={() => setFailure(null)}
        title="Não foi possível apagar a agenda"
        actions={
          <>
            <button
              type="button"
              className="btn text"
              onClick={() => {
                setFailure(null);
                agendaSync.forget();
                showToast('Google Agenda desligado neste aparelho.');
              }}
            >
              Desligar só aqui
            </button>
            <button type="button" className="btn" onClick={disconnect}>
              Tentar de novo
            </button>
          </>
        }
      >
        <p>{failure}</p>
        <p className="small-text muted">
          Se desligar só aqui, a agenda “Crescer Bem” continua na sua conta Google. Você pode apagá-la pelo próprio Google Agenda.
        </p>
      </Dialog>
    </Card>
  );
}

/** Aviso no topo das telas quando há mudanças que ainda não chegaram ao Google Agenda. */
export function AgendaBanner() {
  const state = useAgendaState();
  if (!state.pending || (state.status !== 'needs-auth' && state.status !== 'error')) return null;
  return (
    <Card tone="primary">
      <p>
        <Icon name="calendar" size={16} />{' '}
        {state.status === 'error' ? 'Não foi possível atualizar o Google Agenda.' : 'Há mudanças para enviar ao Google Agenda.'}
      </p>
      <div>
        <button type="button" className="btn small" onClick={sendNow}>
          Enviar agora
        </button>
      </div>
    </Card>
  );
}
