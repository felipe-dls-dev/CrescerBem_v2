// Texto de link: JSON compactado (quando o navegador sabe) e em base64 próprio para endereços. Serve a todo link que
// carrega dados (jornada, pacotes). Quem lê tem tetos de tamanho, inclusive depois de descompactar, porque o conteúdo de
// um link é de quem o criou e nunca é confiável.

export const toBase64Url = (bytes: Uint8Array): string => {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const fromBase64Url = (text: string): Uint8Array => {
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

/** Texto que vai no endereço. Começa com "z" (compactado) ou "j" (JSON puro, se o navegador não compacta). */
export async function encodeText(json: string, maxJsonBytes: number): Promise<string> {
  const bytes = new TextEncoder().encode(json);
  if (canCompress) return `z${toBase64Url(await pipe(bytes, new CompressionStream('deflate-raw') as never, maxJsonBytes))}`;
  return `j${toBase64Url(bytes)}`;
}

/** Abre o texto de um link. Devolve null se estiver truncado, adulterado ou grande demais (antes ou depois de descompactar). */
export async function decodeText(payload: string, maxPayloadChars: number, maxJsonBytes: number): Promise<string | null> {
  try {
    if (!payload || payload.length > maxPayloadChars || !/^[zj][A-Za-z0-9_-]+$/.test(payload)) return null;
    const bytes = fromBase64Url(payload.slice(1));
    let json: Uint8Array;
    if (payload[0] === 'z') {
      if (!canDecompress) return null;
      json = await pipe(bytes, new DecompressionStream('deflate-raw') as never, maxJsonBytes);
    } else json = bytes;
    if (json.length > maxJsonBytes) return null;
    return new TextDecoder().decode(json);
  } catch {
    return null;
  }
}
