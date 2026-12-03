import { describe, expect, it } from 'vitest';
import type { EmergencyCardData } from '../domain/emergency';
import { renderEmergencyPdf } from './emergencyPdf';

const card = (over: Partial<EmergencyCardData> = {}): EmergencyCardData => ({
  name: 'Bebê Teste',
  isMother: false,
  ageText: '3 meses',
  bloodType: 'O+',
  allergies: ['Penicilina: Remédio · reação: manchas'],
  medications: ['Paracetamol - 5 ml'],
  note: 'Asma leve',
  contacts: [{ label: 'Pediatra', name: 'Dra. Bia', phone: '(11) 91234-5678', notes: null }],
  ...over,
});

const header = (pdf: ReturnType<typeof renderEmergencyPdf>) => new TextDecoder().decode(new Uint8Array(pdf.output('arraybuffer')).subarray(0, 5));

describe('PDF do cartão de emergência', () => {
  it('gera um PDF válido de uma página, sem rede', () => {
    const pdf = renderEmergencyPdf(card(), '2026-11-19');
    expect(header(pdf)).toBe('%PDF-');
    expect(pdf.getNumberOfPages()).toBe(1);
  });

  it('cartão vazio e cartão da mãe também geram, sem estourar', () => {
    const empty = renderEmergencyPdf(card({ ageText: null, bloodType: null, allergies: [], medications: [], note: null, contacts: [] }), '2026-11-19');
    expect(header(empty)).toBe('%PDF-');
    const mother = renderEmergencyPdf(card({ name: 'Mãe Teste', isMother: true, ageText: null }), '2026-11-19');
    expect(header(mother)).toBe('%PDF-');
  });

  it('conteúdo longo e caracteres fora do alfabeto latino não quebram a geração', () => {
    const long = renderEmergencyPdf(
      card({
        name: 'Bebê '.repeat(30),
        allergies: Array.from({ length: 12 }, (_, i) => `Alergia ${i} 😀 “aspas” – travessão: ${'x'.repeat(80)}`),
        note: 'Texto longo '.repeat(40),
        contacts: Array.from({ length: 6 }, (_, i) => ({ label: 'Outro', name: `Contato ${i} ${'y'.repeat(60)}`, phone: '(11) 91234-5678', notes: 'obs ' + 'z'.repeat(40) })),
      }),
      '2026-11-19',
    );
    expect(header(long)).toBe('%PDF-');
  });
});
