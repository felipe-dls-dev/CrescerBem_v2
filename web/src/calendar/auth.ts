// Autorização com a conta Google (Google Identity Services, modelo de token, sem servidor).
//
// - O script do Google só é carregado depois que a mãe concorda em usar o Google Agenda.
// - O acesso pedido é o mais restrito que existe: criar uma agenda própria e mexer só nela
//   (calendar.app.created). O app não enxerga os outros compromissos da conta.
// - O token dura cerca de 1 hora e fica só na memória da página. Para renovar, o Google exige
//   um toque da mãe; por isso requestToken() precisa ser chamado direto no clique do botão.

export const GOOGLE_SCOPE = 'https://www.googleapis.com/auth/calendar.app.created';
export const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

/** ID do cliente OAuth (público por natureza: fica visível no próprio site). Vazio = recurso desligado. */
export const GOOGLE_CLIENT_ID: string = (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim();

export const agendaAvailable = (): boolean => GOOGLE_CLIENT_ID !== '';

export type AuthErrorReason = 'cancelled' | 'blocked' | 'scope' | 'unavailable';

export class AgendaAuthError extends Error {
  constructor(readonly reason: AuthErrorReason) {
    super(`Autorização do Google: ${reason}`);
    this.name = 'AgendaAuthError';
  }
}

export interface AgendaAuth {
  /** Carrega o script do Google (só depois do consentimento). */
  load(): Promise<void>;
  /** Token ainda válido, sem abrir nada; null se precisar de um toque. */
  validToken(): string | null;
  /** Abre a janela do Google. Chame direto no toque do botão. */
  requestToken(): Promise<string>;
  clearToken(): void;
  /** Desfaz a autorização na conta Google. */
  revoke(): void;
}

// Tipos mínimos do Google Identity Services.
interface TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
}
interface TokenClient {
  requestAccessToken(overrides?: { prompt?: string }): void;
}
interface GoogleOAuth2 {
  initTokenClient(config: {
    client_id: string;
    scope: string;
    callback: (response: TokenResponse) => void;
    error_callback?: (error: { type?: string }) => void;
  }): TokenClient;
  hasGrantedAllScopes(response: TokenResponse, scope: string): boolean;
  revoke(token: string, done?: () => void): void;
}
declare global {
  interface Window {
    google?: { accounts?: { oauth2?: GoogleOAuth2 } };
  }
}

const oauth2 = (): GoogleOAuth2 | undefined => window.google?.accounts?.oauth2;

export function createGoogleAuth(): AgendaAuth {
  let token: { value: string; expiresAt: number } | null = null;
  let loading: Promise<void> | null = null;
  let client: TokenClient | null = null;
  let waiting: { resolve: (t: string) => void; reject: (e: Error) => void } | null = null;

  const settle = (fn: (w: NonNullable<typeof waiting>) => void) => {
    const w = waiting;
    waiting = null;
    if (w) fn(w);
  };

  function load(): Promise<void> {
    if (oauth2()) return Promise.resolve();
    loading ??= new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = GIS_SCRIPT_URL;
      script.async = true;
      script.onload = () => (oauth2() ? resolve() : reject(new AgendaAuthError('unavailable')));
      script.onerror = () => {
        loading = null;
        script.remove();
        reject(new AgendaAuthError('unavailable'));
      };
      document.head.appendChild(script);
    });
    return loading;
  }

  function tokenClient(api: GoogleOAuth2): TokenClient {
    client ??= api.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: GOOGLE_SCOPE,
      callback: (response) => {
        if (response.error || !response.access_token) return settle((w) => w.reject(new AgendaAuthError('cancelled')));
        if (!api.hasGrantedAllScopes(response, GOOGLE_SCOPE)) return settle((w) => w.reject(new AgendaAuthError('scope')));
        const seconds = Number(response.expires_in) || 3600;
        token = { value: response.access_token, expiresAt: Date.now() + (seconds - 60) * 1000 };
        const value = response.access_token;
        settle((w) => w.resolve(value));
      },
      error_callback: (error) => settle((w) => w.reject(new AgendaAuthError(error.type === 'popup_failed_to_open' ? 'blocked' : 'cancelled'))),
    });
    return client;
  }

  function open(api: GoogleOAuth2): Promise<string> {
    settle((w) => w.reject(new AgendaAuthError('cancelled')));
    return new Promise<string>((resolve, reject) => {
      waiting = { resolve, reject };
      tokenClient(api).requestAccessToken({ prompt: '' });
    });
  }

  return {
    load,
    validToken: () => (token && Date.now() < token.expiresAt ? token.value : null),
    requestToken() {
      const api = oauth2();
      // Com o script já carregado, a janela abre ainda dentro do toque (sem bloqueio do navegador).
      if (api) return open(api);
      return load().then(() => open(oauth2()!));
    },
    clearToken() {
      token = null;
    },
    revoke() {
      const api = oauth2();
      if (token && api) api.revoke(token.value);
      token = null;
    },
  };
}
