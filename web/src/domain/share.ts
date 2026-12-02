// Compartilhar a jornada sem servidor: um "retrato" da jornada vai dentro do próprio link.
//
// O endereço é `.../#/ver?d=<retrato>`. Tudo depois do `#` fica no navegador e nunca é enviado a servidor
// (nem ao do Crescer Bem); quem abrir o link vê a jornada na hora, sem cadastro. O retrato é uma cópia do
// momento em que o link foi criado: não atualiza. Quem tiver o link vê o conteúdo, e os aplicativos de
// mensagem guardam o que for enviado; por isso a mãe escolhe e confirma antes de gerar.
//
// O que NÃO entra: fotos, descrições, locais, profissionais, remédios, sintomas. As medidas (peso, altura,
// pressão...) só entram se a mãe marcar. Tudo que vem de um link é tratado como não confiável (veja decode).

import type { JourneyEvent, JourneyPhase } from './journey';
import type { LocalDate } from './types';

export type SnapshotWhen = 'P' | 'T' | 'F';

export interface SnapshotEvent {
  d: LocalDate;
  /** Hora, quando há. */
  h?: string;
  /** Título. */
  t: string;
  /** Detalhe: só dos marcos do app (gestação, nascimento), nunca de registros. */
  x?: string;
  /** Idade ou semana de gestação na data. */
  a?: string;
  /** Passado, hoje ou futuro, na data em que o link foi criado. */
  w: SnapshotWhen;
  /** Marco do app (e não um registro da família). */
  m?: 1;
}

export interface SnapshotPhase {
  t: string;
  s?: string;
  /** A fase em que a família estava quando o link foi criado. */
  c?: 1;
  e: SnapshotEvent[];
}

export interface Snapshot {
  v: 1;
  kind: 'MOTHER' | 'BABY';
  name: string;
  at: LocalDate;
  phases: SnapshotPhase[];
}

export const SNAPSHOT_LIMITS = { name: 80, title: 200, detail: 300, age: 80, phases: 40, events: 500, payload: 40_000, json: 400_000, shareUrl: 20_000 } as const;
/** Acima disso alguns aplicativos de mensagem cortam o link. */
export const LONG_LINK_CHARS = 4_000;

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

export interface SnapshotOptions {
  owner: { name: string; isMother?: boolean };
  generatedOn: LocalDate;
  phases: JourneyPhase[];
  includeMeasures: boolean;
}

/** Monta o retrato a partir da jornada: títulos e datas, sem detalhes de registros. */
export function buildSnapshot({ owner, generatedOn, phases, includeMeasures }: SnapshotOptions): Snapshot {
  const isMother = !!owner.isMother;
  return {
    v: 1,
    kind: isMother ? 'MOTHER' : 'BABY',
    // O perfil da mãe sem nome se chama "Você": no link da família isso não faz sentido.
    name: clip(isMother && owner.name === 'Você' ? '' : owner.name, SNAPSHOT_LIMITS.name),
    at: generatedOn,
    phases: phases.map((p) => ({
      t: clip(p.title, SNAPSHOT_LIMITS.title),
      ...(p.subtitle ? { s: clip(p.subtitle, SNAPSHOT_LIMITS.title) } : {}),
      ...(p.current ? { c: 1 as const } : {}),
      e: p.events
        .filter((e) => includeMeasures || e.record?.type !== 'GROWTH')
        .map((e): SnapshotEvent => ({
          d: e.date,
          ...(e.time ? { h: e.time } : {}),
          t: clip(e.title, SNAPSHOT_LIMITS.title),
          ...(e.kind === 'MILESTONE' && e.detail ? { x: clip(e.detail, SNAPSHOT_LIMITS.detail) } : {}),
          ...(e.age ? { a: clip(e.age, SNAPSHOT_LIMITS.age) } : {}),
          w: e.when === 'FUTURE' ? 'F' : e.when === 'TODAY' ? 'T' : 'P',
          ...(e.kind === 'MILESTONE' ? { m: 1 as const } : {}),
        })),
    })),
  };
}

// ---------------------------------------------------------------------------
// Texto do link: JSON, compactado (quando o navegador sabe) e em base64 próprio para endereços
// ---------------------------------------------------------------------------

const toBase64Url = (bytes: Uint8Array): string => {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (text: string): Uint8Array => {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

async function readAll(stream: ReadableStream<Uint8Array>, limit: number): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new Error('Conteúdo grande demais.');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

async function pipe(input: Uint8Array, transform: { readable: ReadableStream<Uint8Array>; writable: WritableStream<Uint8Array> }, limit: number): Promise<Uint8Array> {
  const writer = transform.writable.getWriter();
  void writer.write(input).then(() => writer.close()).catch(() => undefined);
  return readAll(transform.readable, limit);
}

const canCompress = typeof CompressionStream === 'function';
const canDecompress = typeof DecompressionStream === 'function';

/** Texto que vai depois de `d=`. Começa com "z" (compactado) ou "j" (JSON puro, se o navegador não compacta). */
export async function encodeSnapshot(snapshot: Snapshot): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(snapshot));
  if (canCompress) return `z${toBase64Url(await pipe(bytes, new CompressionStream('deflate-raw') as never, SNAPSHOT_LIMITS.json))}`;
  return `j${toBase64Url(bytes)}`;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;
const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const isRealDate = (v: unknown): v is string => {
  if (typeof v !== 'string' || !DATE.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

/** Confere cada campo e devolve só o que é conhecido; qualquer coisa fora do formato anula o retrato. */
export function validateSnapshot(raw: unknown): Snapshot | null {
  const o = raw as Partial<Snapshot> | null;
  if (!o || typeof o !== 'object' || o.v !== 1) return null;
  if (o.kind !== 'MOTHER' && o.kind !== 'BABY') return null;
  if (!isText(o.name, SNAPSHOT_LIMITS.name) || !isRealDate(o.at)) return null;
  if (!Array.isArray(o.phases) || o.phases.length === 0 || o.phases.length > SNAPSHOT_LIMITS.phases) return null;
  let events = 0;
  const phases: SnapshotPhase[] = [];
  for (const p of o.phases as unknown[]) {
    const ph = p as Partial<SnapshotPhase> | null;
    if (!ph || typeof ph !== 'object' || !isText(ph.t, SNAPSHOT_LIMITS.title) || !Array.isArray(ph.e)) return null;
    if (ph.s !== undefined && !isText(ph.s, SNAPSHOT_LIMITS.title)) return null;
    const list: SnapshotEvent[] = [];
    for (const e of ph.e as unknown[]) {
      const ev = e as Partial<SnapshotEvent> | null;
      if (!ev || typeof ev !== 'object' || !isRealDate(ev.d) || !isText(ev.t, SNAPSHOT_LIMITS.title)) return null;
      if (ev.h !== undefined && !(typeof ev.h === 'string' && TIME.test(ev.h))) return null;
      if (ev.x !== undefined && !isText(ev.x, SNAPSHOT_LIMITS.detail)) return null;
      if (ev.a !== undefined && !isText(ev.a, SNAPSHOT_LIMITS.age)) return null;
      if (ev.w !== 'P' && ev.w !== 'T' && ev.w !== 'F') return null;
      if (++events > SNAPSHOT_LIMITS.events) return null;
      list.push({ d: ev.d, ...(ev.h ? { h: ev.h } : {}), t: ev.t, ...(ev.x ? { x: ev.x } : {}), ...(ev.a ? { a: ev.a } : {}), w: ev.w, ...(ev.m === 1 ? { m: 1 as const } : {}) });
    }
    phases.push({ t: ph.t, ...(ph.s ? { s: ph.s } : {}), ...(ph.c === 1 ? { c: 1 as const } : {}), e: list });
  }
  return { v: 1, kind: o.kind, name: o.name, at: o.at, phases };
}

/** Abre o texto de um link. Devolve null se estiver truncado, adulterado, grande demais ou de outro formato. */
export async function decodeSnapshot(payload: string): Promise<Snapshot | null> {
  try {
    if (!payload || payload.length > SNAPSHOT_LIMITS.payload || !/^[zj][A-Za-z0-9_-]+$/.test(payload)) return null;
    const bytes = fromBase64Url(payload.slice(1));
    let json: Uint8Array;
    if (payload[0] === 'z') {
      if (!canDecompress) return null;
      json = await pipe(bytes, new DecompressionStream('deflate-raw') as never, SNAPSHOT_LIMITS.json);
    } else json = bytes;
    if (json.length > SNAPSHOT_LIMITS.json) return null;
    return validateSnapshot(JSON.parse(new TextDecoder().decode(json)));
  } catch {
    return null;
  }
}

/** Endereço completo para compartilhar, a partir do endereço da página. */
export const shareUrl = (pageUrl: string, payload: string): string => `${pageUrl.split('#')[0]}#/ver?d=${payload}`;

/** Título da tela de quem recebeu o link. */
export const snapshotTitle = (s: Snapshot): string => (s.name ? `Jornada de ${s.name}` : s.kind === 'MOTHER' ? 'Jornada da gestação' : 'Jornada');

/** Volta a ser uma jornada para a tela (sem links para registros). */
export function snapshotToPhases(s: Snapshot): JourneyPhase[] {
  return s.phases.map((p, i) => ({
    id: `s${i}`,
    title: p.t,
    subtitle: p.s,
    current: p.c === 1,
    events: p.e.map(
      (e, j): JourneyEvent => ({
        key: `s${i}-${j}`,
        kind: e.m === 1 ? 'MILESTONE' : 'RECORD',
        date: e.d,
        time: e.h ?? null,
        title: e.t,
        detail: e.x ?? null,
        age: e.a ?? null,
        when: e.w === 'F' ? 'FUTURE' : e.w === 'T' ? 'TODAY' : 'PAST',
      }),
    ),
  }));
}
