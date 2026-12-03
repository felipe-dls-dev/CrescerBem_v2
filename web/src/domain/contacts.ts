// Contatos úteis: a lista de contatos de saúde da família, a maternidade escolhida e os telefones nacionais.
//
// Telefones nacionais (conferidos em 03/12/2026): SAMU 192 e a lista de Serviços de Utilidade Pública e de Emergência da
// Anatel (https://www.gov.br/anatel/pt-br/regulado/numeracao/codigos-nacionais/servicos-de-utilidade-publica-e-de-emergencia):
// 193 (Bombeiros), 136 (Disque Saúde, do SUS) e 188 (a Anatel o lista como "Linha da Vida", do Ministério da Saúde; quem atende
// é o CVV, Centro de Valorização da Vida). Página do SAMU: https://www.gov.br/saude/pt-br/composicao/saes/samu-192.
// Ligar ou abrir o mapa só acontece quando a mãe toca no botão.

import type { Contact, ContactKind } from './types';

export const CONTACT_NAME_MAX = 80;
export const CONTACT_PHONE_MAX = 30;
export const CONTACT_ADDRESS_MAX = 160;
export const CONTACT_NOTES_MAX = 160;
export const CONTACTS_MAX = 40;

export const contactKindLabel: Record<ContactKind, string> = {
  PEDIATRICIAN: 'Pediatra',
  OBSTETRICIAN: 'Obstetra',
  MATERNITY: 'Maternidade',
  MILK_BANK: 'Banco de leite',
  HEALTH_PLAN: 'Plano de saúde',
  OTHER: 'Outro',
};

/** Telefones de todo o país. O CVV atende o 188; a Anatel lista o 188 como Linha da Vida, do Ministério da Saúde. */
export const NATIONAL_NUMBERS: { number: string; name: string; note: string }[] = [
  { number: '192', name: 'SAMU', note: 'Urgência médica, 24 horas' },
  { number: '193', name: 'Bombeiros', note: 'Incêndio, resgate e acidentes' },
  { number: '188', name: 'Apoio emocional (CVV)', note: 'Conversa e prevenção do suicídio, 24 horas' },
  { number: '136', name: 'Disque Saúde', note: 'Informações e ouvidoria do SUS' },
];

/** Só dígitos e o "+" do começo, para o link de ligar. Sem número suficiente, vazio. */
export function phoneDigits(phone: string): string {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, '');
  return (trimmed.startsWith('+') ? '+' : '') + digits;
}

/** Telefone válido: de 3 a 15 dígitos (o 192 tem 3), com espaços, parênteses, hífen e "+" permitidos. */
export function isValidPhone(phone: string): boolean {
  if (!/^[+\d\s().-]+$/.test(phone.trim())) return false;
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 3 && digits.length <= 15;
}

/** Link para ligar (abre o discador do aparelho). */
export const phoneHref = (phone: string): string => `tel:${phoneDigits(phone)}`;

/** Link do mapa com o endereço (só abre quando a mãe toca; o endereço vai para o Google Maps nesse momento). */
export const mapsHref = (address: string): string => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`;

const clean = (text: string | null | undefined, max: number): string | null => {
  const value = (text ?? '').replace(/\s+/g, ' ').trim().slice(0, max).trim();
  return value === '' ? null : value;
};

export interface ContactInput {
  kind: ContactKind;
  name: string;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
}

export type ContactCheck = { ok: true; value: { kind: ContactKind; name: string; phone: string | null; address: string | null; notes: string | null } } | { ok: false; error: string };

/** Confere e limpa a entrada. O erro vem em linguagem simples. */
export function checkContact(input: ContactInput): ContactCheck {
  const name = clean(input.name, CONTACT_NAME_MAX);
  if (!name) return { ok: false, error: 'Digite o nome do contato.' };
  const phone = clean(input.phone, CONTACT_PHONE_MAX);
  if (phone && !isValidPhone(phone)) return { ok: false, error: 'Telefone: digite só números, com DDD. Ex.: (11) 91234-5678' };
  return { ok: true, value: { kind: input.kind, name, phone, address: clean(input.address, CONTACT_ADDRESS_MAX), notes: clean(input.notes, CONTACT_NOTES_MAX) } };
}

const KIND_ORDER: ContactKind[] = ['MATERNITY', 'OBSTETRICIAN', 'PEDIATRICIAN', 'MILK_BANK', 'HEALTH_PLAN', 'OTHER'];

/** A maternidade escolhida entre os contatos, se houver. */
export const chosenMaternity = (contacts: Contact[]): Contact | undefined => contacts.find((c) => c.kind === 'MATERNITY' && c.chosen === true);

/** Ordem da lista: a maternidade escolhida primeiro, depois por tipo e por nome. */
export function sortedContacts(contacts: Contact[]): Contact[] {
  const chosenId = chosenMaternity(contacts)?.id;
  return [...contacts].sort(
    (a, b) =>
      Number(b.id === chosenId) - Number(a.id === chosenId) ||
      KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
      a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }) ||
      (a.id ?? 0) - (b.id ?? 0),
  );
}
