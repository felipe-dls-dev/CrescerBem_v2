// Chamadas à Google Calendar API. Os dados vão direto deste navegador para a conta Google da mãe:
// o Crescer Bem não tem servidor. Só é usado depois que ela liga o Google Agenda em Ajustes.

import type { EventBody, ExistingEvent } from './events';

export const CALENDAR_API = 'https://www.googleapis.com/calendar/v3';

export class GoogleApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'GoogleApiError';
  }
}

export const isNotFound = (e: unknown): boolean => e instanceof GoogleApiError && (e.status === 404 || e.status === 410);
export const isUnauthorized = (e: unknown): boolean => e instanceof GoogleApiError && e.status === 401;

export interface CalendarApi {
  /** Cria uma agenda secundária e devolve o id dela. */
  createCalendar(token: string, summary: string, description: string, timeZone: string): Promise<string>;
  deleteCalendar(token: string, calendarId: string): Promise<void>;
  /** Eventos criados pelo Crescer Bem que terminam depois de [timeMin] (RFC 3339). */
  listEvents(token: string, calendarId: string, timeMin: string): Promise<ExistingEvent[]>;
  insertEvent(token: string, calendarId: string, body: EventBody): Promise<string>;
  updateEvent(token: string, calendarId: string, eventId: string, body: EventBody): Promise<void>;
  deleteEvent(token: string, calendarId: string, eventId: string): Promise<void>;
}

interface ListResponse {
  items?: { id: string; extendedProperties?: { private?: Record<string, string> } }[];
  nextPageToken?: string;
}

const RETRY_STATUS = new Set([429, 500, 502, 503, 504]);
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Converte a resposta de listagem em eventos do Crescer Bem; eventos sem a marca do app são ignorados. */
export function toExisting(items: ListResponse['items']): ExistingEvent[] {
  const result: ExistingEvent[] = [];
  for (const item of items ?? []) {
    const p = item.extendedProperties?.private;
    if (p?.cbKey && p.cbHash && p.cbStart) result.push({ id: item.id, key: p.cbKey, hash: p.cbHash, start: p.cbStart });
  }
  return result;
}

export function createGoogleCalendarApi(fetchFn: typeof fetch = (...args) => fetch(...args)): CalendarApi {
  async function call<T>(token: string, method: string, path: string, body?: unknown): Promise<T | undefined> {
    for (let attempt = 0; ; attempt++) {
      const res = await fetchFn(`${CALENDAR_API}${path}`, {
        method,
        headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (res.ok) return res.status === 204 ? undefined : ((await res.json()) as T);
      const text = await res.text().catch(() => '');
      const rateLimited = res.status === 403 && /rateLimitExceeded/.test(text);
      if ((RETRY_STATUS.has(res.status) || rateLimited) && attempt < 3) {
        await wait(500 * 2 ** attempt);
        continue;
      }
      // A mensagem do Google pode citar o evento; não vai para log, só para o tratamento de erro.
      throw new GoogleApiError(res.status, `Google Calendar API: ${res.status}`);
    }
  }

  const cal = (id: string) => `/calendars/${encodeURIComponent(id)}`;

  return {
    async createCalendar(token, summary, description, timeZone) {
      const created = await call<{ id: string }>(token, 'POST', '/calendars', { summary, description, timeZone });
      return created!.id;
    },

    async deleteCalendar(token, calendarId) {
      await call(token, 'DELETE', cal(calendarId));
    },

    async listEvents(token, calendarId, timeMin) {
      const result: ExistingEvent[] = [];
      let pageToken: string | undefined;
      do {
        const params = new URLSearchParams({
          timeMin,
          maxResults: '2500',
          showDeleted: 'false',
          fields: 'items(id,extendedProperties),nextPageToken',
        });
        if (pageToken) params.set('pageToken', pageToken);
        const page = await call<ListResponse>(token, 'GET', `${cal(calendarId)}/events?${params}`);
        result.push(...toExisting(page?.items));
        pageToken = page?.nextPageToken;
      } while (pageToken);
      return result;
    },

    async insertEvent(token, calendarId, body) {
      const created = await call<{ id: string }>(token, 'POST', `${cal(calendarId)}/events`, body);
      return created!.id;
    },

    async updateEvent(token, calendarId, eventId, body) {
      await call(token, 'PUT', `${cal(calendarId)}/events/${encodeURIComponent(eventId)}`, body);
    },

    async deleteEvent(token, calendarId, eventId) {
      try {
        await call(token, 'DELETE', `${cal(calendarId)}/events/${encodeURIComponent(eventId)}`);
      } catch (e) {
        if (!isNotFound(e)) throw e; // já não existe: o objetivo foi atingido
      }
    },
  };
}
