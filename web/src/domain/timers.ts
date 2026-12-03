// Cronômetro reutilizável (mamada, sono, barriga para baixo, exercícios): regras puras, sem banco nem relógio.
// Todas as funções recebem a hora ([at], em milissegundos desde 1970) e devolvem uma sessão nova.
//
// A sessão guarda trechos (segmentos). Pausar fecha o trecho que corre; continuar abre outro; na mamada, trocar de
// lado fecha o trecho e abre outro no outro peito. O tempo contado é a soma dos trechos, então a pausa não conta.

import { MINUTE } from './trackers';
import type { BreastSide, LocalDateTime, TimerKind, TimerSegment, TimerSession, TimerSide } from './types';

const open = (s: TimerSession): TimerSegment | undefined => {
  const last = s.segments[s.segments.length - 1];
  return last && last.end == null ? last : undefined;
};

/** Está contando agora? */
export const isRunning = (s: TimerSession): boolean => open(s) !== undefined;

/** Peito do trecho mais recente (só na mamada). */
export const currentSide = (s: TimerSession): TimerSide | undefined => s.segments[s.segments.length - 1]?.side;

/** Começa um cronômetro novo, já contando. Na mamada, [side] é o peito. */
export function startSession(kind: TimerKind, babyId: number, at: number, side?: TimerSide): TimerSession {
  return { kind, babyId, startedAt: at, segments: [{ start: at, ...(side ? { side } : {}) }] };
}

const closeOpen = (s: TimerSession, at: number): TimerSegment[] =>
  s.segments.map((seg) => (seg.end == null ? { ...seg, end: Math.max(seg.start, at) } : seg));

/** Pausa: o tempo para de contar até continuar. Se já está pausado, não muda nada. */
export const pause = (s: TimerSession, at: number): TimerSession => (isRunning(s) ? { ...s, segments: closeOpen(s, at) } : s);

/** Continua depois da pausa, no mesmo peito (ou em [side]). Se já está contando, não muda nada. */
export function resume(s: TimerSession, at: number, side: TimerSide | undefined = currentSide(s)): TimerSession {
  if (isRunning(s)) return s;
  return { ...s, segments: [...s.segments, { start: Math.max(at, lastEnd(s)), ...(side ? { side } : {}) }] };
}

/** Na mamada: passa para [side], sem pausar. Se já está nesse peito e contando, não muda nada. */
export function switchSide(s: TimerSession, at: number, side: TimerSide): TimerSession {
  if (isRunning(s) && currentSide(s) === side) return s;
  return { ...s, segments: [...closeOpen(s, at), { start: Math.max(at, lastEnd(s, at)), side }] };
}

/** Termina: fecha o trecho que corre (os trechos já fechados ficam como estão). */
export const finish = (s: TimerSession, at: number): TimerSession => ({ ...s, segments: closeOpen(s, at) });

const lastEnd = (s: TimerSession, fallback = 0): number => s.segments.reduce((m, seg) => Math.max(m, seg.end ?? seg.start), fallback);

const spent = (seg: TimerSegment, at: number): number => Math.max(0, (seg.end ?? at) - seg.start);

/** Tempo contado, em milissegundos (a pausa não conta). */
export const elapsedMs = (s: TimerSession, at: number): number => s.segments.reduce((sum, seg) => sum + spent(seg, at), 0);

/** Tempo em cada peito, em milissegundos. */
export function elapsedBySide(s: TimerSession, at: number): Record<TimerSide, number> {
  const out: Record<TimerSide, number> = { LEFT: 0, RIGHT: 0 };
  for (const seg of s.segments) if (seg.side) out[seg.side] += spent(seg, at);
  return out;
}

const minutesOf = (ms: number): number => Math.round(ms / MINUTE);

export interface BreastfeedingResult {
  breastSide: BreastSide;
  durationMinutes: number;
  leftMinutes: number;
  rightMinutes: number;
}

/**
 * O que a mamada cronometrada vira no registro: lado ("os dois" se usou os dois peitos), minutos no total e em
 * cada peito. O total nunca é 0: uma mamada que durou segundos conta 1 minuto. O total é a soma dos minutos
 * de cada peito, para os números do registro fecharem.
 */
export function breastfeedingResult(s: TimerSession, at: number): BreastfeedingResult {
  const by = elapsedBySide(s, at);
  let left = minutesOf(by.LEFT);
  let right = minutesOf(by.RIGHT);
  if (left + right === 0) {
    // Menos de 30 segundos: o minuto vai para o peito que mais contou.
    if (by.LEFT >= by.RIGHT) left = 1;
    else right = 1;
  }
  const usedLeft = by.LEFT > 0;
  const usedRight = by.RIGHT > 0;
  const breastSide: BreastSide = usedLeft && usedRight ? 'BOTH' : usedRight ? 'RIGHT' : 'LEFT';
  return { breastSide, durationMinutes: left + right, leftMinutes: left, rightMinutes: right };
}

/** Um instante (milissegundos desde 1970) no formato dos registros ("2026-11-19T14:30"), no horário do aparelho. */
export function localDateTimeOf(ms: number): LocalDateTime {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Momento em que a sessão começou, no formato dos registros. */
export const startedAtLocal = (s: TimerSession): LocalDateTime => localDateTimeOf(s.startedAt);

/** Converte "2026-11-19T14:30" (horário do aparelho) em milissegundos desde 1970. */
export function localDateTimeToMs(value: LocalDateTime): number {
  const [date, time = '00:00'] = value.split('T');
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(y, mo - 1, d, h, mi).getTime();
}

/** Relógio do cronômetro: "7:20" e, a partir de 1 hora, "1:05:07". */
export function formatStopwatch(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** O tempo contado por extenso, para quem usa leitor de tela: "7 minutos e 20 segundos". */
export function spokenDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const parts: string[] = [];
  if (h > 0) parts.push(`${h} ${h === 1 ? 'hora' : 'horas'}`);
  if (m > 0) parts.push(`${m} ${m === 1 ? 'minuto' : 'minutos'}`);
  if (s > 0 || parts.length === 0) parts.push(`${s} ${s === 1 ? 'segundo' : 'segundos'}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}` : parts[0];
}

/** "agora há pouco", "há 35 min", "há 2 h 10 min": quanto tempo faz desde [from]. */
export function sinceText(from: number, at: number): string {
  const diff = Math.max(0, at - from);
  if (diff < MINUTE) return 'agora há pouco';
  const minutes = Math.round(diff / MINUTE);
  if (minutes < 60) return `há ${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h >= 24) return `há ${Math.floor(h / 24)} ${Math.floor(h / 24) === 1 ? 'dia' : 'dias'}`;
  return m === 0 ? `há ${h} h` : `há ${h} h ${String(m).padStart(2, '0')} min`;
}
