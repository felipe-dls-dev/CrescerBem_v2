// Sincronia com o Google Agenda: observa os registros, decide quando enviar e fala com a API.
//
// Fluxo: a mãe liga em Ajustes (consentimento + login) → o app cria a agenda "Crescer Bem" →
// a cada mudança em consultas, vacinas ou remédios, envia a diferença. O acesso do Google dura
// cerca de 1 hora; depois disso as mudanças ficam pendentes e o app pede um toque para enviar.
// Os avisos (notificações) são do próprio Google Agenda, mesmo com o Crescer Bem fechado.

import { liveQuery } from 'dexie';
import { useSyncExternalStore } from 'react';
import { db as defaultDb, type CrescerBemDB } from '../data/db';
import { Prefs, subscribePrefs, type AgendaPrefs } from '../data/prefs';
import { now, today } from '../domain/dates';
import type { LocalDate, LocalDateTime } from '../domain/types';
import { createGoogleAuth, type AgendaAuth } from './auth';
import {
  CALENDAR_DESCRIPTION,
  CALENDAR_NAME,
  buildDesired,
  decodeSent,
  diffAgenda,
  encodeSent,
  isEmptyDiff,
  windowStart,
  type AgendaInputs,
  type AgendaOptions,
  type ExistingEvent,
} from './events';
import { createGoogleCalendarApi, isNotFound, isUnauthorized, type CalendarApi } from './googleApi';

export type AgendaStatus = 'off' | 'idle' | 'syncing' | 'needs-auth' | 'error';

export interface AgendaState {
  status: AgendaStatus;
  /** Há mudanças no app que ainda não estão na agenda. */
  pending: boolean;
}

/** Onde ficam a configuração e a lista do que já foi enviado (localStorage no app). */
export interface AgendaStore {
  get(): AgendaPrefs | null;
  set(value: AgendaPrefs | null): void;
  getSent(): string | null;
  setSent(text: string): void;
  subscribe(listener: () => void): () => void;
}

export interface AgendaSyncDeps {
  db: CrescerBemDB;
  api: CalendarApi;
  auth: AgendaAuth;
  store: AgendaStore;
  clock?: { today(): LocalDate; now(): LocalDateTime };
  timeZone?: () => string;
  appUrl?: () => string;
  /** Espera antes de enviar, para juntar mudanças seguidas (ex.: várias doses de uma vez). */
  debounceMs?: number;
}

export const optionsOf = (p: AgendaPrefs): AgendaOptions => ({
  appointments: p.appointments,
  vaccines: p.vaccines,
  medications: p.medications,
  monthiversaries: p.monthiversaries,
  letters: p.letters,
  details: p.details,
});

/** "AAAA-MM-DDTHH:mm" no horário do aparelho → instante RFC 3339 (UTC), como a API pede. */
export function toRfc3339(local: LocalDateTime): string {
  const [date, time] = local.split('T');
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, min).toISOString();
}

export function createAgendaSync(deps: AgendaSyncDeps) {
  const { db, api, auth, store } = deps;
  const clock = deps.clock ?? { today, now };
  const timeZone = deps.timeZone ?? (() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo');
  const appUrl = deps.appUrl ?? (() => `${location.origin}${location.pathname}`);
  const debounceMs = deps.debounceMs ?? 1000;

  let state: AgendaState = { status: store.get() ? 'idle' : 'off', pending: false };
  const listeners = new Set<() => void>();
  let running = false;
  let again = false;
  let ownWrite = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let watching: { unsubscribe(): void } | null = null;
  let lastInputs: AgendaInputs | null = null;

  function setState(next: AgendaState) {
    if (next.status === state.status && next.pending === state.pending) return;
    state = next;
    listeners.forEach((l) => l());
  }

  /** Grava na configuração sem disparar uma nova avaliação (evita sincronias em círculo). */
  function writeOwn(fn: () => void) {
    ownWrite = true;
    try {
      fn();
    } finally {
      ownWrite = false;
    }
  }

  async function loadInputs(): Promise<AgendaInputs> {
    const [babies, mother, appointments, vaccines, medications, letters] = await Promise.all([
      db.babies.toArray(),
      db.mother.toCollection().first(),
      db.appointments.toArray(),
      db.vaccines.toArray(),
      db.medications.toArray(),
      db.letters.toArray(),
    ]);
    return { babies, mother, appointments, vaccines, medications, letters };
  }

  const context = () => ({ today: clock.today(), timeZone: timeZone(), appUrl: appUrl() });

  function hasPending(inputs: AgendaInputs, prefs: AgendaPrefs): boolean {
    const desired = buildDesired(inputs, optionsOf(prefs), context());
    return !isEmptyDiff(diffAgenda(desired, decodeSent(store.getSent()), windowStart(clock.today())));
  }

  function cancelTimer() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }

  function schedule() {
    cancelTimer();
    timer = setTimeout(() => {
      timer = null;
      void run();
    }, debounceMs);
  }

  /** Recalcula se há algo para enviar; com acesso válido, agenda o envio. */
  function evaluate() {
    const prefs = store.get();
    if (!prefs) {
      cancelTimer();
      setState({ status: 'off', pending: false });
      return;
    }
    if (running) {
      again = true;
      return;
    }
    if (!lastInputs) {
      if (state.status === 'off') setState({ status: 'idle', pending: false });
      return;
    }
    if (!hasPending(lastInputs, prefs)) {
      setState({ status: 'idle', pending: false });
      return;
    }
    const failed = state.status === 'error';
    if (auth.validToken()) {
      setState({ status: failed ? 'error' : 'idle', pending: true });
      schedule();
    } else {
      setState({ status: failed ? 'error' : 'needs-auth', pending: true });
    }
  }

  function ensureWatching() {
    watching ??= liveQuery(loadInputs).subscribe({
      next: (inputs) => {
        lastInputs = inputs;
        evaluate();
      },
      error: () => undefined,
    });
  }

  function stopWatching() {
    watching?.unsubscribe();
    watching = null;
    lastInputs = null;
  }

  function onPrefsChanged() {
    if (ownWrite) return;
    if (store.get()) {
      ensureWatching();
      // Ligado: o script do Google já fica pronto para o toque de "Enviar agora".
      auth.load().catch(() => undefined);
    } else {
      stopWatching();
    }
    evaluate();
  }

  async function syncWith(token: string, prefs: AgendaPrefs): Promise<void> {
    const inputs = await loadInputs();
    const ctx = context();
    const desired = buildDesired(inputs, optionsOf(prefs), ctx);
    const from = windowStart(ctx.today);
    let calendarId = prefs.calendarId;
    let existing: ExistingEvent[];
    try {
      existing = await api.listEvents(token, calendarId, toRfc3339(from));
    } catch (e) {
      if (!isNotFound(e)) throw e;
      // A agenda foi apagada pelo próprio Google Agenda: cria outra e envia tudo de novo.
      calendarId = await api.createCalendar(token, CALENDAR_NAME, CALENDAR_DESCRIPTION, ctx.timeZone);
      const current = store.get();
      if (current) writeOwn(() => store.set({ ...current, calendarId }));
      existing = [];
    }
    const diff = diffAgenda(desired, existing, from);
    for (const id of diff.remove) await api.deleteEvent(token, calendarId, id);
    for (const { id, event } of diff.update) {
      try {
        await api.updateEvent(token, calendarId, id, event.body);
      } catch (e) {
        if (!isNotFound(e)) throw e;
        await api.insertEvent(token, calendarId, event.body);
      }
    }
    for (const event of diff.insert) await api.insertEvent(token, calendarId, event.body);
    writeOwn(() => {
      store.setSent(encodeSent(desired));
      const current = store.get();
      if (current) store.set({ ...current, lastSyncAt: clock.now() });
    });
  }

  async function run(): Promise<void> {
    cancelTimer();
    const prefs = store.get();
    if (!prefs) return;
    if (running) {
      again = true;
      return;
    }
    const token = auth.validToken();
    if (!token) {
      setState({ status: 'needs-auth', pending: state.pending });
      return;
    }
    running = true;
    again = false;
    setState({ status: 'syncing', pending: true });
    let status: AgendaStatus = 'idle';
    try {
      await syncWith(token, prefs);
    } catch (e) {
      if (isUnauthorized(e)) {
        auth.clearToken();
        status = 'needs-auth';
      } else {
        status = 'error';
      }
    }
    const current = store.get();
    lastInputs = current ? await loadInputs() : null;
    running = false;
    const pending = current && lastInputs ? hasPending(lastInputs, current) : false;
    setState({ status: current ? (status === 'needs-auth' && !pending ? 'idle' : status) : 'off', pending });
    // Mudanças feitas durante o envio: manda de novo (uma vez; nada de repetir sem fim).
    const rerun = again;
    again = false;
    if (rerun && current && pending && status === 'idle') schedule();
  }

  function forget(): void {
    cancelTimer();
    auth.clearToken();
    stopWatching();
    store.set(null);
    setState({ status: 'off', pending: false });
  }

  return {
    getState: (): AgendaState => state,

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /** Começa a observar (chamado uma vez pelo App). Devolve a função para parar. */
    start(): () => void {
      const unsubscribe = store.subscribe(onPrefsChanged);
      onPrefsChanged();
      return () => {
        unsubscribe();
        stopWatching();
        cancelTimer();
      };
    },

    /** Carrega o script do Google depois do consentimento, para a janela abrir sem atraso. */
    prepare: (): Promise<void> => auth.load(),

    /** Liga o Google Agenda. Chame direto no toque do botão (abre a janela do Google). */
    async connect(options: AgendaOptions): Promise<void> {
      const token = await auth.requestToken();
      setState({ status: 'syncing', pending: true });
      let calendarId: string;
      try {
        calendarId = await api.createCalendar(token, CALENDAR_NAME, CALENDAR_DESCRIPTION, timeZone());
      } catch (e) {
        setState({ status: 'off', pending: false });
        throw e;
      }
      writeOwn(() => {
        store.set({ calendarId, ...options, lastSyncAt: null });
        store.setSent('');
      });
      ensureWatching();
      await run();
    },

    /** "Enviar agora": pede o toque no Google se o acesso venceu e envia. */
    async syncNow(): Promise<void> {
      if (!store.get()) return;
      if (!auth.validToken()) await auth.requestToken();
      await run();
    },

    /** Apaga a agenda "Crescer Bem" no Google, desfaz a autorização e desliga. */
    async disconnect(): Promise<void> {
      const prefs = store.get();
      if (!prefs) return;
      const token = auth.validToken() ?? (await auth.requestToken());
      cancelTimer();
      try {
        await api.deleteCalendar(token, prefs.calendarId);
      } catch (e) {
        if (isUnauthorized(e)) auth.clearToken();
        if (!isNotFound(e)) throw e;
      }
      auth.revoke();
      forget();
    },

    /** Desliga só neste aparelho (a agenda continua na conta Google). */
    forget,

    /** Para testes: envia já, sem esperar o intervalo. */
    flush: (): Promise<void> => run(),
  };
}

export type AgendaSync = ReturnType<typeof createAgendaSync>;

const prefsStore: AgendaStore = {
  get: () => Prefs.getAgenda(),
  set: (value) => Prefs.setAgenda(value),
  getSent: () => Prefs.getAgendaSent(),
  setSent: (text) => Prefs.setAgendaSent(text),
  subscribe: subscribePrefs,
};

/** Instância usada pelo app. */
export const agendaSync: AgendaSync = createAgendaSync({
  db: defaultDb,
  api: createGoogleCalendarApi(),
  auth: createGoogleAuth(),
  store: prefsStore,
});

export function useAgendaState(): AgendaState {
  return useSyncExternalStore(agendaSync.subscribe, agendaSync.getState);
}

export function useAgendaPrefs(): AgendaPrefs | null {
  return useSyncExternalStore(subscribePrefs, Prefs.getAgenda);
}
