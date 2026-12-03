// Cartão de emergência: a ficha curta do perfil para mostrar a quem for atender (o app funciona sem internet).
// Só junta o que a mãe já anotou (tipo sanguíneo, alergias, remédios agendados, contatos e uma observação livre).
// Não interpreta nada e não diz o que fazer; manda ligar para o 192 em emergência.

import { BabyAge } from './babyAge';
import { describeAllergy } from './allergy';
import { contactKindLabel, sortedContacts } from './contacts';
import { dateOf, minutesBetween } from './dates';
import type { Allergy, Baby, Contact, ContactKind, LocalDate, LocalDateTime, MedicationDose } from './types';

export const EMERGENCY_NOTE_MAX = 400;
const MEDICATIONS_MAX = 8;
const CONTACTS_MAX_ON_CARD = 6;

/** Quais contatos entram no cartão de cada perfil. */
const CARD_KINDS = {
  baby: ['PEDIATRICIAN', 'HEALTH_PLAN', 'MILK_BANK'] as ContactKind[],
  mother: ['OBSTETRICIAN', 'MATERNITY', 'HEALTH_PLAN'] as ContactKind[],
};

export interface EmergencyContact {
  label: string;
  name: string;
  phone: string | null;
  notes: string | null;
}

export interface EmergencyCardData {
  name: string;
  isMother: boolean;
  /** "3 meses e 2 semanas" (só do bebê). */
  ageText: string | null;
  bloodType: string | null;
  allergies: string[];
  /** Remédios com doses agendadas por perto (não é a lista de "remédios em uso" do médico). */
  medications: string[];
  note: string | null;
  contacts: EmergencyContact[];
}

export interface EmergencyInput {
  baby: Baby;
  /** Tipo sanguíneo (do bebê; o da mãe vem do perfil dela, que o `Baby` do perfil da mãe não guarda). */
  bloodType: string | null | undefined;
  note: string | null | undefined;
  allergies: Allergy[];
  doses: MedicationDose[];
  contacts: Contact[];
  today: LocalDate;
  now: LocalDateTime;
}

const clean = (text: string | null | undefined, max: number): string | null => {
  const value = (text ?? '').replace(/[ \t]+/g, ' ').trim().slice(0, max).trim();
  return value === '' ? null : value;
};

/** Texto livre limpo (até 400 letras), ou null. */
export const cleanEmergencyNote = (text: string | null | undefined): string | null => clean(text, EMERGENCY_NOTE_MAX);

/** Remédios com dose agendada de 24 horas atrás a 14 dias à frente: um por nome, com a dose da mais próxima. */
export function scheduledMedications(doses: MedicationDose[], now: LocalDateTime): string[] {
  const byName = new Map<string, MedicationDose>();
  for (const d of doses) {
    if (d.status !== 'SCHEDULED') continue;
    const diff = minutesBetween(now, d.scheduledAt);
    if (diff < -24 * 60 || diff > 14 * 24 * 60) continue;
    const key = d.name.trim().toLowerCase();
    const current = byName.get(key);
    if (!current || Math.abs(diff) < Math.abs(minutesBetween(now, current.scheduledAt))) byName.set(key, d);
  }
  return [...byName.values()]
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }))
    .slice(0, MEDICATIONS_MAX)
    .map((d) => (d.dosage?.trim() ? `${d.name.trim()} - ${d.dosage.trim()}` : d.name.trim()));
}

export function buildEmergencyCard(input: EmergencyInput): EmergencyCardData {
  const isMother = !!input.baby.isMother;
  const kinds = isMother ? CARD_KINDS.mother : CARD_KINDS.baby;
  const wanted = sortedContacts(input.contacts).filter((c) => kinds.includes(c.kind));
  // A maternidade só entra se for a escolhida para o parto.
  const onCard = wanted.filter((c) => c.kind !== 'MATERNITY' || c.chosen === true).slice(0, CONTACTS_MAX_ON_CARD);
  return {
    name: input.baby.name,
    isMother,
    ageText: isMother ? null : BabyAge.describe(input.baby.birthDate, input.today),
    bloodType: clean(input.bloodType, 20),
    allergies: input.allergies.map((a) => `${a.name}: ${describeAllergy(a)}`),
    medications: scheduledMedications(input.doses, input.now),
    note: cleanEmergencyNote(input.note),
    contacts: onCard.map((c) => ({ label: contactKindLabel[c.kind], name: c.name, phone: c.phone ?? null, notes: c.notes ?? null })),
  };
}

/** O cartão tem alguma informação além do nome? */
export const isEmergencyCardEmpty = (card: EmergencyCardData): boolean =>
  !card.bloodType && card.allergies.length === 0 && card.medications.length === 0 && !card.note && card.contacts.length === 0;

/** Nome do arquivo: "cartao-de-emergencia-bebe-teste-2026-11-19.pdf" (sem acento, em minúsculas). */
export function emergencyFileName(name: string, day: LocalDate): string {
  const slug = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `cartao-de-emergencia-${slug || 'perfil'}-${dateOf(day)}.pdf`;
}
