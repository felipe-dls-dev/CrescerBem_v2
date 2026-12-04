// Pacote por link, de ida e volta: um envelope com tipo e versão que carrega dados dentro do próprio link (sem servidor).
// Serve para enviar (modo babá) e para devolver (anotações da cuidadora) e, nas próximas entregas, para a lista de nomes.
//
// O endereço é `.../#/pacote?d=<texto>`. Tudo depois do `#` fica no navegador e nunca é enviado a servidor. Quem abre
// o link nunca recebe nada gravado: a tela mostra o conteúdo para conferência e só a pessoa, ao confirmar, importa.
// Tudo que vem de um link é tratado como não confiável (tetos de tamanho, conferência campo a campo, texto sempre como texto).

import { validateCaregiverPack, validateCaregiverReturn, type CaregiverPack, type CaregiverReturn } from './caregiver';
import { decodeText, encodeText } from './linkCodec';
import { validateNamesPack, validateNamesVote, type NamesPack, type NamesVote } from './namesPack';
import { isObject } from './packFields';

export const PACK_VERSION = 1;
export const PACK_LIMITS = { payload: 30_000, json: 100_000, url: 30_000 } as const;
/** Acima disso alguns aplicativos de mensagem cortam o link. */
export const LONG_LINK_CHARS = 4_000;
/** Acima disso o QR code deixa de ser lido com facilidade (e de caber). */
export const QR_MAX_CHARS = 1_800;

export type PackKind = 'caregiver' | 'caregiver-return' | 'names' | 'names-vote';

export type ReadPack =
  | { kind: 'caregiver'; data: CaregiverPack }
  | { kind: 'caregiver-return'; data: CaregiverReturn }
  | { kind: 'names'; data: NamesPack }
  | { kind: 'names-vote'; data: NamesVote };

const PAYLOAD_OF: Record<PackKind, true> = { caregiver: true, 'caregiver-return': true, names: true, 'names-vote': true };

/** Texto que vai depois de `d=`. */
export async function encodePack(kind: PackKind, payload: CaregiverPack | CaregiverReturn | NamesPack | NamesVote): Promise<string> {
  return encodeText(JSON.stringify({ v: PACK_VERSION, k: kind, p: payload }), PACK_LIMITS.json);
}

/** Abre o texto de um link. Devolve null se estiver truncado, adulterado, grande demais, de outra versão ou de um tipo desconhecido. */
export async function decodePack(text: string): Promise<ReadPack | null> {
  try {
    const json = await decodeText(text, PACK_LIMITS.payload, PACK_LIMITS.json);
    if (json === null) return null;
    const envelope: unknown = JSON.parse(json);
    if (!isObject(envelope) || envelope.v !== PACK_VERSION || typeof envelope.k !== 'string' || !(envelope.k in PAYLOAD_OF)) return null;
    switch (envelope.k as PackKind) {
      case 'caregiver': {
        const data = validateCaregiverPack(envelope.p);
        return data ? { kind: 'caregiver', data } : null;
      }
      case 'caregiver-return': {
        const data = validateCaregiverReturn(envelope.p);
        return data ? { kind: 'caregiver-return', data } : null;
      }
      case 'names': {
        const data = validateNamesPack(envelope.p);
        return data ? { kind: 'names', data } : null;
      }
      case 'names-vote': {
        const data = validateNamesVote(envelope.p);
        return data ? { kind: 'names-vote', data } : null;
      }
    }
  } catch {
    return null;
  }
}

/** Endereço completo para compartilhar, a partir do endereço da página. */
export const packUrl = (pageUrl: string, text: string): string => `${pageUrl.split('#')[0]}#/pacote?d=${text}`;
