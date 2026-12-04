// Conferência campo a campo do que vem de um link (pacotes). Nada que vem de fora é confiável: cada valor é conferido
// quanto ao tipo e ao tamanho, e o que não for do formato esperado anula o pacote inteiro.

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Texto sem caracteres de controle e de até [max] letras (pode ser vazio quando [allowEmpty]). */
export const isText = (v: unknown, max: number, allowEmpty = false): v is string =>
  typeof v === 'string' && v.length <= max && (allowEmpty || v.trim() !== '') && !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(v);

export const isInt = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

export function isRealDate(v: unknown): v is string {
  if (typeof v !== 'string' || !DATE.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d && y >= 2000 && y <= 2100;
}

/** "AAAA-MM-DDTHH:mm" com data e hora que existem. */
export function isDateTime(v: unknown): v is string {
  if (typeof v !== 'string' || !DATE_TIME.test(v) || !isRealDate(v.slice(0, 10))) return false;
  const hour = Number(v.slice(11, 13));
  const minute = Number(v.slice(14, 16));
  return hour < 24 && minute < 60;
}

/** Texto curto limpo para guardar: sem quebras de linha extras e cortado no tamanho. */
export const clip = (text: string, max: number): string => {
  const value = text.replace(/\s+/g, ' ').trim();
  return value.length > max ? `${value.slice(0, max - 1).trim()}…` : value;
};

/** Código curto de identificação de um pacote (letras minúsculas e números). */
export const isPackId = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9]{6,16}$/.test(v);

/** Gera o código de um pacote novo. */
export function newPackId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => (b % 36).toString(36)).join('');
}

/** Resumo curto de um texto (FNV-1a de 32 bits em hexadecimal), para reconhecer um link já importado. */
export function textHash(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}
