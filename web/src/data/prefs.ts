// Preferências do aparelho em localStorage: tema, bebê ativo e a configuração do Google Agenda.
// Nenhum dado de saúde: só ids, opções, horários de sincronia e chaves do tipo "VACCINE:12".
// Todo acesso é protegido: em janela privada ou com dados de site bloqueados o app continua funcionando.

import { parseNightAuto, type NightAuto } from '../domain/nightMode';

export type ThemeMode = 'SYSTEM' | 'LIGHT' | 'DARK' | 'NIGHT';

export const themeModeLabel: Record<ThemeMode, string> = {
  SYSTEM: 'Automático',
  LIGHT: 'Claro',
  DARK: 'Escuro',
  NIGHT: 'Madrugada (preto com texto âmbar)',
};

export const PREF_KEYS = {
  activeBaby: 'crescerbem.bebeAtivo',
  theme: 'crescerbem.tema',
  /** Horário em que o modo madrugada liga sozinho: {on, from, to}. */
  nightAuto: 'crescerbem.madrugadaAuto',
  welcomeSeen: 'crescerbem.boasVindasVistas',
  agenda: 'crescerbem.googleAgenda',
  agendaSent: 'crescerbem.googleAgenda.enviados',
  /** Tour guiado do bebê: "pending" = mostrar ao chegar em Hoje; "done" = já visto ou pulado. */
  tour: 'crescerbem.tour',
  /** Tour guiado da gestação (perfil da mãe), com os mesmos valores. */
  tourPregnancy: 'crescerbem.tour.gestacao',
  firstStepsHidden: 'crescerbem.primeirosPassosOcultos',
  /** Data da última cópia de segurança salva (só a data, para os "Primeiros passos"). */
  lastBackup: 'crescerbem.ultimaCopia',
  /** Avisos neste aparelho (remédio e consulta) ligados: "1". */
  localReminders: 'crescerbem.avisosLocais',
  /** Lembretes que já avisaram (só chaves e o dia), para não repetir. */
  remindersNotified: 'crescerbem.avisosAvisados',
  /** Atalhos de Hoje que a pessoa escondeu (ids separados por vírgula). */
  hiddenTools: 'crescerbem.ferramentasOcultas',
} as const;

/** Preferências que sobrevivem ao "Apagar todos os dados": não são dados, só o que a pessoa já viu. */
const KEEP_ON_ERASE: string[] = [PREF_KEYS.tour, PREF_KEYS.tourPregnancy];

export type TourState = 'pending' | 'done';
/** Cada perfil tem o seu tour: o do bebê e o da gestação (perfil da mãe) são vistos separadamente. */
export type TourKind = 'bebe' | 'gestacao';
const tourKey = (kind: TourKind) => (kind === 'gestacao' ? PREF_KEYS.tourPregnancy : PREF_KEYS.tour);

/** Google Agenda ligado: agenda criada na conta da mãe e o que ela escolheu enviar. */
export interface AgendaPrefs {
  calendarId: string;
  appointments: boolean;
  vaccines: boolean;
  medications: boolean;
  /** Mesversários de 1 a 12 meses (opcional: quem já tinha a Agenda ligada não recebe sem escolher). */
  monthiversaries: boolean;
  /** O dia de abrir cada carta para o bebê (só o dia: nunca o título nem o texto). */
  letters: boolean;
  details: boolean;
  /** Última sincronia completa (data e hora local). */
  lastSyncAt: string | null;
}

let agendaCache: { raw: string | null; value: AgendaPrefs | null } = { raw: null, value: null };
let nightCache: { raw: string | null; value: NightAuto } = { raw: null, value: parseNightAuto(null) };

function parseAgenda(raw: string | null): AgendaPrefs | null {
  if (raw === agendaCache.raw) return agendaCache.value;
  let value: AgendaPrefs | null = null;
  try {
    const p = raw ? (JSON.parse(raw) as Partial<AgendaPrefs>) : null;
    if (p && typeof p.calendarId === 'string' && p.calendarId !== '') {
      value = {
        calendarId: p.calendarId,
        appointments: p.appointments !== false,
        vaccines: p.vaccines !== false,
        medications: p.medications !== false,
        monthiversaries: p.monthiversaries === true,
        letters: p.letters === true,
        details: p.details === true,
        lastSyncAt: typeof p.lastSyncAt === 'string' ? p.lastSyncAt : null,
      };
    }
  } catch {
    value = null;
  }
  agendaCache = { raw, value };
  return value;
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Sem armazenamento disponível: segue sem lembrar a preferência.
  }
}

type Listener = () => void;
const listeners = new Set<Listener>();
const notify = () => listeners.forEach((l) => l());

/** Para uso com useSyncExternalStore. */
export function subscribePrefs(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const Prefs = {
  getActiveBabyId(): number | null {
    const raw = read(PREF_KEYS.activeBaby);
    const id = raw === null ? NaN : Number(raw);
    // -1 = perfil da mãe (MOTHER_OWNER).
    return Number.isInteger(id) && (id > 0 || id === -1) ? id : null;
  },

  setActiveBabyId(id: number | null): void {
    write(PREF_KEYS.activeBaby, id === null ? null : String(id));
    notify();
  },

  getTheme(): ThemeMode {
    const raw = read(PREF_KEYS.theme);
    return raw === 'LIGHT' || raw === 'DARK' || raw === 'SYSTEM' || raw === 'NIGHT' ? raw : 'SYSTEM';
  },

  setTheme(mode: ThemeMode): void {
    write(PREF_KEYS.theme, mode);
    notify();
  },

  /** Horário do modo madrugada automático. Mesmo objeto enquanto nada muda (serve ao useSyncExternalStore). */
  getNightAuto(): NightAuto {
    const raw = read(PREF_KEYS.nightAuto);
    if (raw !== nightCache.raw) nightCache = { raw, value: parseNightAuto(raw) };
    return nightCache.value;
  },

  setNightAuto(value: NightAuto): void {
    write(PREF_KEYS.nightAuto, JSON.stringify(value));
    notify();
  },

  /** Configuração do Google Agenda; null quando está desligado. Mesmo objeto enquanto nada muda. */
  getAgenda(): AgendaPrefs | null {
    return parseAgenda(read(PREF_KEYS.agenda));
  },

  setAgenda(value: AgendaPrefs | null): void {
    write(PREF_KEYS.agenda, value === null ? null : JSON.stringify(value));
    if (value === null) write(PREF_KEYS.agendaSent, null);
    notify();
  },

  getHiddenTools(): string {
    return read(PREF_KEYS.hiddenTools) ?? '';
  },

  setHiddenTools(value: string): void {
    write(PREF_KEYS.hiddenTools, value === '' ? null : value);
    notify();
  },

  getLocalReminders(): boolean {
    return read(PREF_KEYS.localReminders) === '1';
  },

  setLocalReminders(on: boolean): void {
    write(PREF_KEYS.localReminders, on ? '1' : null);
    notify();
  },

  /** O que já foi enviado à agenda (uma linha "chave|hash|início" por evento). */
  getAgendaSent(): string | null {
    return read(PREF_KEYS.agendaSent);
  },

  setAgendaSent(text: string): void {
    write(PREF_KEYS.agendaSent, text);
  },

  getTour(kind: TourKind): TourState | null {
    const raw = read(tourKey(kind));
    return raw === 'pending' || raw === 'done' ? raw : null;
  },

  setTour(state: TourState | null, kind: TourKind): void {
    write(tourKey(kind), state);
    notify();
  },

  getFirstStepsHidden(): boolean {
    return read(PREF_KEYS.firstStepsHidden) === '1';
  },

  setFirstStepsHidden(hidden: boolean): void {
    write(PREF_KEYS.firstStepsHidden, hidden ? '1' : null);
    notify();
  },

  getLastBackup(): string | null {
    const raw = read(PREF_KEYS.lastBackup);
    return raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
  },

  setLastBackup(date: string): void {
    write(PREF_KEYS.lastBackup, date);
    notify();
  },

  /** Remove as preferências (parte do "apagar tudo"); o tour já visto continua visto. */
  clearAll(): void {
    Object.values(PREF_KEYS)
      .filter((key) => !KEEP_ON_ERASE.includes(key))
      .forEach((key) => write(key, null));
    notify();
  },
};
