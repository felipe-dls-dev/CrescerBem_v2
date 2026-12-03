import { describe, expect, it } from 'vitest';
import { buildEmergencyCard, cleanEmergencyNote, emergencyFileName, isEmergencyCardEmpty, scheduledMedications, EMERGENCY_NOTE_MAX } from './emergency';
import type { Allergy, Baby, Contact, MedicationDose } from './types';

const NOW = '2026-11-19T10:00';
const baby: Baby = { id: 1, name: 'Bebê Teste', birthDate: '2026-08-19', colorIndex: 0, bloodType: 'O+' };
const mother: Baby = { id: -1, name: 'Mãe Teste', birthDate: '2000-01-01', colorIndex: 5, isMother: true };
const dose = (id: number, name: string, scheduledAt: string, status: MedicationDose['status'] = 'SCHEDULED', dosage?: string): MedicationDose => ({ id, babyId: 1, name, scheduledAt, status, dosage });
const contact = (id: number, kind: Contact['kind'], name: string, extra: Partial<Contact> = {}): Contact => ({ id, kind, name, ...extra });
const base = { baby, bloodType: baby.bloodType, note: null, allergies: [] as Allergy[], doses: [] as MedicationDose[], contacts: [] as Contact[], today: '2026-11-19', now: NOW };

describe('cartão de emergência', () => {
  it('junta o que foi anotado: nome, idade, tipo sanguíneo e alergias com a reação', () => {
    const card = buildEmergencyCard({
      ...base,
      allergies: [
        { id: 1, babyId: 1, kind: 'MEDICATION', name: 'Penicilina', reaction: 'manchas' },
        { id: 2, babyId: 1, kind: 'FOOD', name: 'Ovo' },
      ],
    });
    expect(card).toMatchObject({ name: 'Bebê Teste', isMother: false, bloodType: 'O+' });
    expect(card.ageText).toBe('3 meses');
    expect(card.allergies).toEqual(['Penicilina: Remédio · reação: manchas', 'Ovo: Alimento']);
  });

  it('mãe: sem idade, e o tipo sanguíneo vem do perfil dela', () => {
    const card = buildEmergencyCard({ ...base, baby: mother, bloodType: 'A-' });
    expect(card).toMatchObject({ isMother: true, ageText: null, bloodType: 'A-' });
  });

  it('remédios: só doses agendadas entre 24 h atrás e 14 dias à frente, um por nome, com a dose da mais próxima', () => {
    const doses = [
      dose(1, 'Paracetamol', '2026-11-19T14:00', 'SCHEDULED', '5 ml'),
      dose(2, 'Paracetamol', '2026-11-19T22:00', 'SCHEDULED', '5 ml'),
      dose(3, 'Vitamina D', '2026-11-25T08:00'),
      dose(4, 'Antigo', '2026-11-17T08:00'), // há mais de 24 h
      dose(5, 'Longe', '2026-12-10T08:00'), // além de 14 dias
      dose(6, 'Dada', '2026-11-19T08:00', 'GIVEN'),
      dose(7, 'Pulada', '2026-11-19T09:00', 'SKIPPED'),
    ];
    expect(scheduledMedications(doses, NOW)).toEqual(['Paracetamol - 5 ml', 'Vitamina D']);
    expect(scheduledMedications([], NOW)).toEqual([]);
  });

  it('contatos do bebê: pediatra, plano e banco de leite; da mãe: obstetra, maternidade escolhida e plano', () => {
    const contacts = [
      contact(1, 'PEDIATRICIAN', 'Dra. Bia', { phone: '(11) 91234-5678' }),
      contact(2, 'OBSTETRICIAN', 'Dr. Caio'),
      contact(3, 'MATERNITY', 'Maternidade A'),
      contact(4, 'MATERNITY', 'Maternidade B', { chosen: true }),
      contact(5, 'HEALTH_PLAN', 'Plano Teste', { notes: 'carteirinha 123' }),
      contact(6, 'OTHER', 'Vizinha'),
    ];
    expect(buildEmergencyCard({ ...base, contacts }).contacts.map((c) => c.name)).toEqual(['Dra. Bia', 'Plano Teste']);
    expect(buildEmergencyCard({ ...base, baby: mother, contacts }).contacts.map((c) => c.name)).toEqual(['Maternidade B', 'Dr. Caio', 'Plano Teste']);
    expect(buildEmergencyCard({ ...base, contacts }).contacts[0]).toEqual({ label: 'Pediatra', name: 'Dra. Bia', phone: '(11) 91234-5678', notes: null });
  });

  it('observação livre limpa e limitada; vazio vira null', () => {
    expect(cleanEmergencyNote('  Asma   leve  ')).toBe('Asma leve');
    expect(cleanEmergencyNote('   ')).toBeNull();
    expect(cleanEmergencyNote('x'.repeat(1000))).toHaveLength(EMERGENCY_NOTE_MAX);
    expect(buildEmergencyCard({ ...base, note: 'Asma leve' }).note).toBe('Asma leve');
  });

  it('sem nada anotado o cartão está vazio (e diz isso, sem inventar "sem alergias")', () => {
    const empty = buildEmergencyCard({ ...base, bloodType: null });
    expect(isEmergencyCardEmpty(empty)).toBe(true);
    expect(empty.allergies).toEqual([]);
    expect(isEmergencyCardEmpty(buildEmergencyCard({ ...base, note: 'Asma' }))).toBe(false);
  });

  it('nome do arquivo sem acento nem símbolos', () => {
    expect(emergencyFileName('Bebê Ana-Júlia!', '2026-11-19')).toBe('cartao-de-emergencia-bebe-ana-julia-2026-11-19.pdf');
    expect(emergencyFileName('???', '2026-11-19')).toBe('cartao-de-emergencia-perfil-2026-11-19.pdf');
  });
});
