// @vitest-environment node
// Google Agenda: regras dos eventos, diferença com a agenda e sincronia com um Google de mentira.
// Dados 100% fictícios.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CrescerBemDB } from '../data/db';
import type { AgendaPrefs } from '../data/prefs';
import type { Appointment, Baby, Letter, MedicationDose, Vaccine } from '../domain/types';
import type { AgendaAuth } from './auth';
import {
  DEFAULT_AGENDA_OPTIONS,
  buildDesired,
  decodeSent,
  diffAgenda,
  encodeSent,
  isEmptyDiff,
  windowStart,
  type AgendaInputs,
  type EventBody,
  type ExistingEvent,
} from './events';
import { GoogleApiError, createGoogleCalendarApi, toExisting, type CalendarApi } from './googleApi';
import { createAgendaSync, toRfc3339, type AgendaStore } from './sync';

const TODAY = '2026-12-01';
const ctx = { today: TODAY, timeZone: 'America/Sao_Paulo', appUrl: 'https://exemplo.test/app/' };

const baby: Baby = { id: 1, name: 'Bebê Teste', birthDate: '2026-10-01', colorIndex: 0 };
const appointment = (over: Partial<Appointment> = {}): Appointment => ({
  id: 10,
  babyId: 1,
  title: 'Pediatra de rotina',
  dateTime: '2026-12-03T09:30',
  status: 'SCHEDULED',
  place: 'UBS Centro',
  professional: 'Dra. Fictícia',
  ...over,
});
const vaccine = (over: Partial<Vaccine> = {}): Vaccine => ({
  id: 20,
  babyId: 1,
  name: 'Pentavalente',
  dose: '1ª dose',
  scheduledDate: '2026-12-01',
  status: 'SCHEDULED',
  ...over,
});
const dose = (over: Partial<MedicationDose> = {}): MedicationDose => ({
  id: 30,
  babyId: 1,
  name: 'Remédio Teste',
  dosage: '5 ml',
  scheduledAt: '2026-12-01T20:00',
  status: 'SCHEDULED',
  ...over,
});
const inputs = (over: Partial<AgendaInputs> = {}): AgendaInputs => ({
  babies: [baby],
  appointments: [appointment()],
  vaccines: [vaccine()],
  medications: [dose()],
  ...over,
});

describe('eventos desejados', () => {
  it('títulos discretos por padrão: nenhum nome do bebê, da consulta, da vacina ou do remédio', () => {
    const events = buildDesired(inputs(), DEFAULT_AGENDA_OPTIONS, ctx);
    expect(events.map((e) => e.body.summary)).toEqual(['Vacina', 'Remédio', 'Consulta']);
    const text = JSON.stringify(events.map((e) => ({ ...e.body, extendedProperties: undefined })));
    for (const secret of ['Bebê Teste', 'Pediatra', 'Pentavalente', 'Remédio Teste', 'UBS Centro', 'Dra. Fictícia', '5 ml']) {
      expect(text).not.toContain(secret);
    }
    expect(events.every((e) => e.body.location === undefined)).toBe(true);
  });

  it('com detalhes, mostra nomes, local e profissional', () => {
    const events = buildDesired(inputs(), { ...DEFAULT_AGENDA_OPTIONS, details: true }, ctx);
    const byKey = Object.fromEntries(events.map((e) => [e.key, e.body]));
    expect(byKey['APPOINTMENT:10'].summary).toBe('Consulta de Bebê Teste: Pediatra de rotina');
    expect(byKey['APPOINTMENT:10'].location).toBe('UBS Centro');
    expect(byKey['APPOINTMENT:10'].description).toContain('Profissional: Dra. Fictícia');
    expect(byKey['VACCINE:20'].summary).toBe('Vacina de Bebê Teste: Pentavalente (1ª dose)');
    expect(byKey['MEDICATION:30'].summary).toBe('Remédio de Bebê Teste: Remédio Teste (5 ml)');
  });

  it('consulta: 1 hora, avisos 1 dia e 2 horas antes, link para abrir no app', () => {
    const [e] = buildDesired(inputs({ vaccines: [], medications: [] }), DEFAULT_AGENDA_OPTIONS, ctx);
    expect(e.body.start).toEqual({ dateTime: '2026-12-03T09:30:00', timeZone: 'America/Sao_Paulo' });
    expect(e.body.end).toEqual({ dateTime: '2026-12-03T10:30:00', timeZone: 'America/Sao_Paulo' });
    expect(e.body.reminders.overrides.map((r) => r.minutes)).toEqual([1440, 120]);
    expect(e.body.transparency).toBe('opaque');
    expect(e.body.description).toContain('https://exemplo.test/app/#/form/APPOINTMENT?id=10');
    expect(e.body.extendedProperties.private).toEqual({ cbKey: 'APPOINTMENT:10', cbHash: e.hash, cbStart: '2026-12-03T09:30' });
  });

  it('vacina: dia inteiro, aviso às 18h da véspera; aplicada usa a data da aplicação', () => {
    const [prevista] = buildDesired(inputs({ appointments: [], medications: [] }), DEFAULT_AGENDA_OPTIONS, ctx);
    expect(prevista.body.start).toEqual({ date: '2026-12-01' });
    expect(prevista.body.end).toEqual({ date: '2026-12-02' });
    expect(prevista.body.reminders.overrides).toEqual([{ method: 'popup', minutes: 360 }]);
    const [aplicada] = buildDesired(
      inputs({ appointments: [], medications: [], vaccines: [vaccine({ status: 'APPLIED', appliedDate: '2026-12-02' })] }),
      DEFAULT_AGENDA_OPTIONS,
      ctx,
    );
    expect(aplicada.body.start).toEqual({ date: '2026-12-02' });
  });

  it('remédio: 15 minutos, aviso na hora da dose', () => {
    const [e] = buildDesired(inputs({ appointments: [], vaccines: [] }), DEFAULT_AGENDA_OPTIONS, ctx);
    expect(e.body.end).toEqual({ dateTime: '2026-12-01T20:15:00', timeZone: 'America/Sao_Paulo' });
    expect(e.body.reminders.overrides).toEqual([{ method: 'popup', minutes: 0 }]);
  });

  it('fica de fora: cancelado, não se aplica, dose não dada, antes de ontem, bebê inexistente e tipos desligados', () => {
    const events = buildDesired(
      inputs({
        appointments: [appointment({ id: 11, status: 'CANCELED' }), appointment({ id: 12, dateTime: '2026-11-29T10:00' }), appointment({ id: 13, babyId: 99 })],
        vaccines: [vaccine({ id: 21, status: 'NOT_APPLICABLE' }), vaccine({ id: 22, scheduledDate: null })],
        medications: [dose({ id: 31, status: 'SKIPPED' }), dose({ id: 32, scheduledAt: '2026-11-30T00:00' })],
      }),
      DEFAULT_AGENDA_OPTIONS,
      ctx,
    );
    // Só a dose de ontem à meia-noite (início da janela) entra.
    expect(events.map((e) => e.key)).toEqual(['MEDICATION:32']);
    const off = buildDesired(inputs(), { appointments: false, vaccines: false, medications: false, monthiversaries: false, letters: false, details: false }, ctx);
    expect(off).toEqual([]);
  });

  it('no modo discreto, mudar o nome da consulta ou marcar a dose como dada não reenvia nada', () => {
    const [before] = buildDesired(inputs({ vaccines: [], medications: [] }), DEFAULT_AGENDA_OPTIONS, ctx);
    const [renamed] = buildDesired(inputs({ vaccines: [], medications: [], appointments: [appointment({ title: 'Outra' })] }), DEFAULT_AGENDA_OPTIONS, ctx);
    expect(renamed.hash).toBe(before.hash);
    const [doseBefore] = buildDesired(inputs({ appointments: [], vaccines: [] }), DEFAULT_AGENDA_OPTIONS, ctx);
    const [given] = buildDesired(
      inputs({ appointments: [], vaccines: [], medications: [dose({ status: 'GIVEN', givenAt: '2026-12-01T20:05' })] }),
      DEFAULT_AGENDA_OPTIONS,
      ctx,
    );
    expect(given.hash).toBe(doseBefore.hash);
    const [moved] = buildDesired(inputs({ vaccines: [], medications: [], appointments: [appointment({ dateTime: '2026-12-03T10:00' })] }), DEFAULT_AGENDA_OPTIONS, ctx);
    expect(moved.hash).not.toBe(before.hash);
  });
});

describe('mãe na agenda', () => {
  it('consulta da mãe vai para a agenda com o nome dela (só nos detalhes)', () => {
    const mother = { id: 1, name: 'Mãe Teste' };
    const base = inputs({ mother, appointments: [appointment({ id: 40, babyId: -1, title: 'Pré-natal' })], vaccines: [], medications: [] });
    const [discreet] = buildDesired(base, DEFAULT_AGENDA_OPTIONS, ctx);
    expect(discreet.body.summary).toBe('Consulta');
    expect(JSON.stringify(discreet.body)).not.toContain('Mãe Teste');
    const [detailed] = buildDesired(base, { ...DEFAULT_AGENDA_OPTIONS, details: true }, ctx);
    expect(detailed.body.summary).toBe('Consulta de Mãe Teste: Pré-natal');
    expect(detailed.body.description).toContain('Mãe: Mãe Teste');
    // Sem o perfil da mãe, o registro dela não vai.
    expect(buildDesired({ ...base, mother: null }, DEFAULT_AGENDA_OPTIONS, ctx)).toEqual([]);
  });
});

describe('diferença com a agenda', () => {
  const desired = buildDesired(inputs(), DEFAULT_AGENDA_OPTIONS, ctx);
  const from = windowStart(TODAY);
  const existing = (key: string, hash: string, start: string, id = `ev-${key}`): ExistingEvent => ({ id, key, hash, start });

  it('agenda vazia: cria tudo', () => {
    const d = diffAgenda(desired, [], from);
    expect(d.insert.map((e) => e.key).sort()).toEqual(['APPOINTMENT:10', 'MEDICATION:30', 'VACCINE:20']);
    expect(d.update).toEqual([]);
    expect(d.remove).toEqual([]);
  });

  it('igual: nada a fazer; hash diferente: atualiza; sobra: apaga', () => {
    const same = desired.map((e) => existing(e.key, e.hash, e.start));
    expect(isEmptyDiff(diffAgenda(desired, same, from))).toBe(true);
    const changed = same.map((e) => (e.key === 'VACCINE:20' ? { ...e, hash: 'velho' } : e));
    expect(diffAgenda(desired, changed, from).update).toEqual([{ id: 'ev-VACCINE:20', event: desired.find((e) => e.key === 'VACCINE:20') }]);
    const extra = [...same, existing('APPOINTMENT:99', 'x', '2026-12-05T08:00')];
    expect(diffAgenda(desired, extra, from).remove).toEqual(['ev-APPOINTMENT:99']);
  });

  it('eventos antes de ontem são histórico e nunca são apagados', () => {
    const same = desired.map((e) => existing(e.key, e.hash, e.start));
    const old = [...same, existing('APPOINTMENT:5', 'x', '2026-11-29T23:59')];
    expect(isEmptyDiff(diffAgenda(desired, old, from))).toBe(true);
  });

  it('repetidos com a mesma chave: mantém o que já está certo e apaga os outros', () => {
    const target = desired.find((e) => e.key === 'MEDICATION:30')!;
    const rest = desired.filter((e) => e !== target).map((e) => existing(e.key, e.hash, e.start));
    const dupes = [...rest, existing(target.key, 'velho', target.start, 'a'), existing(target.key, target.hash, target.start, 'b')];
    const d = diffAgenda(desired, dupes, from);
    expect(d.update).toEqual([]);
    expect(d.remove).toEqual(['a']);
  });

  it('lista local do que foi enviado: ida e volta sem perder nada', () => {
    const decoded = decodeSent(encodeSent(desired));
    expect(isEmptyDiff(diffAgenda(desired, decoded, from))).toBe(true);
    expect(decodeSent(null)).toEqual([]);
    expect(decodeSent('lixo\n|||')).toEqual([]);
  });

  it('eventos que a mãe criou à mão na agenda (sem a marca do app) são ignorados', () => {
    const items: Parameters<typeof toExisting>[0] = [
      { id: '1', extendedProperties: { private: { cbKey: 'VACCINE:1', cbHash: 'h', cbStart: '2026-12-01T00:00' } } },
      { id: '2' },
      { id: '3', extendedProperties: { private: { outro: 'x' } } },
    ];
    expect(toExisting(items)).toEqual([{ id: '1', key: 'VACCINE:1', hash: 'h', start: '2026-12-01T00:00' }]);
  });

  it('converte o início da janela em instante UTC', () => {
    expect(toRfc3339('2026-11-30T00:00')).toBe(new Date(2026, 10, 30, 0, 0).toISOString());
  });
});

describe('cliente da API', () => {
  it('tenta de novo quando o Google pede para esperar e trata 404 ao apagar como já apagado', async () => {
    vi.useFakeTimers();
    const responses = [new Response('', { status: 429 }), new Response(JSON.stringify({ id: 'novo' }), { status: 200 }), new Response('', { status: 404 })];
    const calls: string[] = [];
    const api = createGoogleCalendarApi(async (url, init) => {
      calls.push(`${init?.method} ${url}`);
      return responses.shift()!;
    });
    const created = api.insertEvent('tok', 'cal@x', buildDesired(inputs(), DEFAULT_AGENDA_OPTIONS, ctx)[0].body);
    await vi.runAllTimersAsync();
    expect(await created).toBe('novo');
    await expect(api.deleteEvent('tok', 'cal@x', 'e1')).resolves.toBeUndefined();
    expect(calls[0]).toBe('POST https://www.googleapis.com/calendar/v3/calendars/cal%40x/events');
    vi.useRealTimers();
  });

  it('erro de autorização vira GoogleApiError 401', async () => {
    const api = createGoogleCalendarApi(async () => new Response('', { status: 401 }));
    await expect(api.deleteCalendar('tok', 'c')).rejects.toMatchObject({ status: 401 });
  });
});

// ---------------------------------------------------------------------------
// Sincronia completa com um Google de mentira
// ---------------------------------------------------------------------------

class FakeGoogle implements CalendarApi {
  calendars = new Map<string, Map<string, EventBody>>();
  log: string[] = [];
  failNext: number | null = null;
  private seq = 0;

  private check(token: string, calendarId?: string) {
    if (this.failNext !== null) {
      const status = this.failNext;
      this.failNext = null;
      throw new GoogleApiError(status, 'falha simulada');
    }
    if (token !== 'tok') throw new GoogleApiError(401, 'token');
    if (calendarId !== undefined && !this.calendars.has(calendarId)) throw new GoogleApiError(404, 'agenda');
  }

  events(calendarId: string) {
    return [...(this.calendars.get(calendarId)?.values() ?? [])];
  }

  async createCalendar(token: string, summary: string) {
    this.check(token);
    const id = `cal-${++this.seq}`;
    this.calendars.set(id, new Map());
    this.log.push(`criar agenda ${summary}`);
    return id;
  }
  async deleteCalendar(token: string, calendarId: string) {
    this.check(token, calendarId);
    this.calendars.delete(calendarId);
    this.log.push('apagar agenda');
  }
  async listEvents(token: string, calendarId: string) {
    this.check(token, calendarId);
    this.log.push('listar');
    return toExisting([...this.calendars.get(calendarId)!].map(([id, body]) => ({ id, extendedProperties: body.extendedProperties })));
  }
  async insertEvent(token: string, calendarId: string, body: EventBody) {
    this.check(token, calendarId);
    const id = `ev-${++this.seq}`;
    this.calendars.get(calendarId)!.set(id, body);
    this.log.push(`criar ${body.extendedProperties.private.cbKey}`);
    return id;
  }
  async updateEvent(token: string, calendarId: string, eventId: string, body: EventBody) {
    this.check(token, calendarId);
    if (!this.calendars.get(calendarId)!.has(eventId)) throw new GoogleApiError(404, 'evento');
    this.calendars.get(calendarId)!.set(eventId, body);
    this.log.push(`atualizar ${body.extendedProperties.private.cbKey}`);
  }
  async deleteEvent(token: string, calendarId: string, eventId: string) {
    this.check(token, calendarId);
    this.calendars.get(calendarId)!.delete(eventId);
    this.log.push(`apagar ${eventId}`);
  }
}

function fakeAuth() {
  const auth = {
    token: null as string | null,
    requests: 0,
    revoked: false,
    load: async () => undefined,
    validToken: () => auth.token,
    requestToken: async () => {
      auth.requests++;
      auth.token = 'tok';
      return 'tok';
    },
    clearToken: () => {
      auth.token = null;
    },
    revoke: () => {
      auth.revoked = true;
      auth.token = null;
    },
  };
  return auth satisfies AgendaAuth;
}

function memoryStore() {
  const listeners = new Set<() => void>();
  const store = {
    prefs: null as AgendaPrefs | null,
    sent: null as string | null,
    get: () => store.prefs,
    set: (v: AgendaPrefs | null) => {
      store.prefs = v;
      if (v === null) store.sent = null;
      listeners.forEach((l) => l());
    },
    getSent: () => store.sent,
    setSent: (t: string) => {
      store.sent = t;
    },
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
  return store satisfies AgendaStore;
}

describe('sincronia', () => {
  let db: CrescerBemDB;
  let google: FakeGoogle;
  let auth: ReturnType<typeof fakeAuth>;
  let store: ReturnType<typeof memoryStore>;
  let sync: ReturnType<typeof createAgendaSync>;

  beforeEach(async () => {
    db = new CrescerBemDB(`teste-agenda-${Math.random()}`);
    await db.open();
    await db.babies.add(baby);
    await db.appointments.add(appointment());
    await db.vaccines.add(vaccine());
    await db.medications.add(dose());
    google = new FakeGoogle();
    auth = fakeAuth();
    store = memoryStore();
    sync = createAgendaSync({
      db,
      api: google,
      auth,
      store,
      clock: { today: () => TODAY, now: () => `${TODAY}T08:00` },
      timeZone: () => 'America/Sao_Paulo',
      appUrl: () => 'https://exemplo.test/app/',
      debounceMs: 60_000, // os testes enviam com flush(), sem depender do relógio
    });
  });

  const keysInGoogle = () => google.events(store.prefs!.calendarId).map((e) => e.extendedProperties.private.cbKey).sort();

  it('ligar: pede acesso, cria a agenda "Crescer Bem" e envia os compromissos', async () => {
    await sync.connect(DEFAULT_AGENDA_OPTIONS);
    expect(auth.requests).toBe(1);
    expect(google.log[0]).toBe('criar agenda Crescer Bem');
    expect(keysInGoogle()).toEqual(['APPOINTMENT:10', 'MEDICATION:30', 'VACCINE:20']);
    expect(store.prefs).toMatchObject({ calendarId: 'cal-1', details: false, lastSyncAt: `${TODAY}T08:00` });
    expect(sync.getState()).toEqual({ status: 'idle', pending: false });
  });

  it('editar, cancelar e excluir registros chegam à agenda; enviar de novo sem mudanças não faz nada', async () => {
    await sync.connect(DEFAULT_AGENDA_OPTIONS);
    await db.appointments.update(10, { dateTime: '2026-12-04T14:00' });
    await db.vaccines.update(20, { status: 'NOT_APPLICABLE' });
    await db.medications.delete(30);
    google.log = [];
    await sync.flush();
    // Ordem de envio inicial: vacina (ev-2), remédio (ev-3), consulta (ev-4).
    expect(google.log.filter((l) => l !== 'listar')).toEqual(['apagar ev-2', 'apagar ev-3', 'atualizar APPOINTMENT:10']);
    expect(keysInGoogle()).toEqual(['APPOINTMENT:10']);
    google.log = [];
    await sync.flush();
    expect(google.log).toEqual(['listar']);
  });

  it('sem acesso válido, as mudanças ficam pendentes até a mãe tocar em "Enviar agora"', async () => {
    await sync.connect(DEFAULT_AGENDA_OPTIONS);
    auth.token = null; // acesso de 1 hora venceu
    const stop = sync.start();
    await db.appointments.add(appointment({ id: 11, dateTime: '2026-12-10T08:00' }));
    await vi.waitFor(() => expect(sync.getState()).toEqual({ status: 'needs-auth', pending: true }));
    await sync.syncNow();
    expect(auth.requests).toBe(2);
    expect(keysInGoogle()).toContain('APPOINTMENT:11');
    await vi.waitFor(() => expect(sync.getState()).toEqual({ status: 'idle', pending: false }));
    stop();
  });

  it('se a agenda foi apagada pelo próprio Google Agenda, cria outra e reenvia tudo', async () => {
    await sync.connect(DEFAULT_AGENDA_OPTIONS);
    google.calendars.clear();
    await sync.flush();
    expect(store.prefs!.calendarId).toBe('cal-5');
    expect(keysInGoogle()).toEqual(['APPOINTMENT:10', 'MEDICATION:30', 'VACCINE:20']);
  });

  it('depois de restaurar uma cópia (lista local vazia), não duplica o que já está na agenda', async () => {
    await sync.connect(DEFAULT_AGENDA_OPTIONS);
    store.sent = null;
    google.log = [];
    await sync.flush();
    expect(google.log).toEqual(['listar']);
  });

  it('acesso recusado pelo Google no meio do envio: pede um toque, sem perder nada', async () => {
    await sync.connect(DEFAULT_AGENDA_OPTIONS);
    await db.appointments.add(appointment({ id: 12, dateTime: '2026-12-11T08:00' }));
    google.failNext = 401;
    await sync.flush();
    expect(auth.token).toBeNull();
    expect(sync.getState()).toEqual({ status: 'needs-auth', pending: true });
    await sync.syncNow();
    expect(keysInGoogle()).toContain('APPOINTMENT:12');
  });

  it('falha de rede: mostra erro e mantém pendente', async () => {
    await sync.connect(DEFAULT_AGENDA_OPTIONS);
    await db.appointments.add(appointment({ id: 13, dateTime: '2026-12-12T08:00' }));
    google.failNext = 503;
    await sync.flush();
    expect(sync.getState()).toEqual({ status: 'error', pending: true });
  });

  it('ligar os detalhes reenvia os títulos com nomes', async () => {
    await sync.connect(DEFAULT_AGENDA_OPTIONS);
    store.set({ ...store.prefs!, details: true });
    await sync.flush();
    const summaries = google.events(store.prefs!.calendarId).map((e) => e.summary).sort();
    expect(summaries).toEqual(['Consulta de Bebê Teste: Pediatra de rotina', 'Remédio de Bebê Teste: Remédio Teste (5 ml)', 'Vacina de Bebê Teste: Pentavalente (1ª dose)']);
  });

  it('desligar: apaga a agenda no Google, desfaz a autorização e esquece a configuração', async () => {
    await sync.connect(DEFAULT_AGENDA_OPTIONS);
    await sync.disconnect();
    expect(google.calendars.size).toBe(0);
    expect(auth.revoked).toBe(true);
    expect(store.prefs).toBeNull();
    expect(store.sent).toBeNull();
    expect(sync.getState()).toEqual({ status: 'off', pending: false });
  });

  it('desligar com falha no Google: avisa e não esquece a configuração', async () => {
    await sync.connect(DEFAULT_AGENDA_OPTIONS);
    google.failNext = 503;
    await expect(sync.disconnect()).rejects.toBeInstanceOf(GoogleApiError);
    expect(store.prefs).not.toBeNull();
    sync.forget();
    expect(store.prefs).toBeNull();
    expect(google.calendars.size).toBe(1);
  });
});


describe('mesversários e cartas na agenda', () => {
  const on = { ...DEFAULT_AGENDA_OPTIONS, appointments: false, vaccines: false, medications: false };
  const letter = (over: Partial<Letter> = {}): Letter => ({ id: 40, babyId: 1, writtenAt: '2026-11-01', openOn: '2027-03-01', title: 'Título secreto da carta', text: 'Texto secreto da carta', ...over });

  it('vêm desligados por padrão: quem já usava a agenda não recebe eventos novos sem escolher', () => {
    expect(DEFAULT_AGENDA_OPTIONS.monthiversaries).toBe(false);
    expect(DEFAULT_AGENDA_OPTIONS.letters).toBe(false);
    expect(buildDesired(inputs({ letters: [letter()] }), DEFAULT_AGENDA_OPTIONS, ctx).map((e) => e.key)).toEqual(['VACCINE:20', 'MEDICATION:30', 'APPOINTMENT:10']);
  });

  it('mesversários: um evento de dia inteiro por mês de 1 a 12, só do que ainda não passou, com título discreto', () => {
    // Nasceu em 01/10/2026: 2 meses em 01/12/2026 (hoje), 3 meses em 01/01/2027... até 12 meses em 01/10/2027.
    const events = buildDesired(inputs(), { ...on, monthiversaries: true }, ctx);
    expect(events.map((e) => e.key)).toEqual(Array.from({ length: 11 }, (_, i) => `MONTHIVERSARY:1:${i + 2}`)); // o de 1 mês (01/11) já passou
    expect(events[0].body.start).toEqual({ date: '2026-12-01' });
    expect(events[0].body.end).toEqual({ date: '2026-12-02' });
    expect(events.every((e) => e.body.summary === 'Mesversário')).toBe(true);
    expect(events[0].body.reminders.overrides).toEqual([{ method: 'popup', minutes: 360 }]);
    expect(JSON.stringify(events.map((e) => ({ ...e.body, extendedProperties: undefined })))).not.toContain('Bebê Teste');
  });

  it('com os detalhes ligados o título traz o mês e o nome do bebê', () => {
    const [first] = buildDesired(inputs(), { ...on, monthiversaries: true, details: true }, ctx);
    expect(first.body.summary).toBe('2 meses de Bebê Teste');
  });

  it('o mesversário de quem nasceu no dia 31 cai no último dia do mês curto', () => {
    const [first] = buildDesired(inputs({ babies: [{ ...baby, birthDate: '2026-10-31' }] }), { ...on, monthiversaries: true }, ctx);
    expect(first.body.start).toEqual({ date: '2026-11-30' }); // 31/10 + 1 mês = 30/11 (ontem ainda está na janela da agenda)
    expect(buildDesired(inputs({ babies: [{ ...baby, birthDate: '2026-10-31' }] }), { ...on, monthiversaries: true }, ctx)[1].body.start).toEqual({ date: '2026-12-31' });
    const keys = buildDesired(inputs({ babies: [{ ...baby, birthDate: '2026-12-31' }] }), { ...on, monthiversaries: true }, ctx).map((e) => e.body.start);
    expect(keys[0]).toEqual({ date: '2027-01-31' });
    expect(keys[1]).toEqual({ date: '2027-02-28' });
  });

  it('cartas: só o dia de abrir de cada carta ainda fechada; o título e o texto nunca vão, nem com os detalhes', () => {
    const opts = { ...on, letters: true };
    const events = buildDesired(inputs({ letters: [letter(), letter({ id: 41, openedAt: '2027-03-02' }), letter({ id: 42, openOn: '2026-10-01' })] }), opts, ctx);
    expect(events.map((e) => e.key)).toEqual(['LETTER:40']); // a aberta e a de data passada ficam de fora
    expect(events[0].body.summary).toBe('Carta');
    expect(events[0].body.start).toEqual({ date: '2027-03-01' });
    const detailed = buildDesired(inputs({ letters: [letter()] }), { ...opts, details: true }, ctx);
    expect(detailed[0].body.summary).toBe('Carta para Bebê Teste');
    const everything = JSON.stringify([...events, ...detailed].map((e) => ({ ...e.body, extendedProperties: undefined })));
    expect(everything).not.toContain('secreto');
  });

  it('carta de um bebê que não existe mais não vai', () => {
    expect(buildDesired(inputs({ letters: [letter({ babyId: 99 })] }), { ...on, letters: true }, ctx)).toEqual([]);
  });

  it('as chaves novas sobrevivem à lista local do que foi enviado', () => {
    const events = buildDesired(inputs({ letters: [letter()] }), { ...on, monthiversaries: true, letters: true }, ctx);
    const back = decodeSent(encodeSent(events));
    expect(back.map((e) => e.key)).toEqual(events.map((e) => e.key));
    expect(isEmptyDiff(diffAgenda(events, back, windowStart(TODAY)))).toBe(true);
  });
});
