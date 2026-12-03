// PDF do cartão de emergência: uma folha A4 com a ficha dentro de uma moldura tracejada, para imprimir, recortar e guardar na
// carteira ou na bolsa do bebê. Desenhado no aparelho; nada passa por servidor.

import { jsPDF } from 'jspdf';
import { NATIONAL_NUMBERS } from '../domain/contacts';
import { Formats } from '../domain/formats';
import type { EmergencyCardData } from '../domain/emergency';
import type { LocalDate } from '../domain/types';
import { toPdfText } from './pdfReport';

const PAGE_WIDTH = 595.28;
const MARGIN = 40;
const PAD = 16;
const INK: [number, number, number] = [27, 28, 26];
const MUTED: [number, number, number] = [69, 71, 74];
const ACCENT: [number, number, number] = [47, 111, 106];

export function renderEmergencyPdf(card: EmergencyCardData, generatedOn: LocalDate): jsPDF {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  pdf.setProperties({ title: `Cartão de emergência - ${toPdfText(card.name)}`, creator: 'Crescer Bem' });
  const x = MARGIN + PAD;
  const width = PAGE_WIDTH - 2 * MARGIN - 2 * PAD;
  let y = MARGIN + PAD;

  const write = (text: string, size: number, opts: { bold?: boolean; color?: [number, number, number]; after?: number; indent?: number } = {}) => {
    pdf.setFont('helvetica', opts.bold ? 'bold' : 'normal');
    pdf.setFontSize(size);
    pdf.setTextColor(...(opts.color ?? INK));
    const left = x + (opts.indent ?? 0);
    const lines = pdf.splitTextToSize(toPdfText(text), width - (opts.indent ?? 0)) as string[];
    for (const line of lines) {
      pdf.text(line, left, y, { baseline: 'top' });
      y += size * 1.3;
    }
    y += opts.after ?? 4;
  };
  const heading = (text: string) => write(text, 11, { bold: true, color: ACCENT, after: 2 });
  const bullets = (items: string[]) => items.forEach((item) => write(`- ${item}`, 11, { indent: 8, after: 2 }));

  write('CARTÃO DE EMERGÊNCIA', 10, { bold: true, color: ACCENT, after: 2 });
  write(card.name, 20, { bold: true, after: 2 });
  if (card.ageText) write(`Idade: ${card.ageText}`, 11, { color: MUTED, after: 6 });
  else y += 4;
  if (card.bloodType) write(`Tipo sanguíneo: ${card.bloodType}`, 13, { bold: true, after: 8 });

  heading('Alergias anotadas');
  if (card.allergies.length > 0) bullets(card.allergies);
  else write('Nenhuma alergia anotada no app.', 11, { color: MUTED, indent: 8 });
  y += 6;

  if (card.medications.length > 0) {
    heading('Remédios com doses agendadas');
    bullets(card.medications);
    y += 6;
  }
  if (card.note) {
    heading('Informações importantes');
    write(card.note, 11, { indent: 8 });
    y += 6;
  }
  if (card.contacts.length > 0) {
    heading('Contatos');
    for (const c of card.contacts) {
      write(`${c.label}: ${c.name}${c.phone ? ` - ${c.phone}` : ''}${c.notes ? ` (${c.notes})` : ''}`, 11, { indent: 8, after: 2 });
    }
    y += 6;
  }
  heading('Telefones de emergência');
  write(NATIONAL_NUMBERS.map((n) => `${n.name} ${n.number}`).join('   '), 11, { indent: 8, after: 8 });
  write(`Feito pela família no Crescer Bem em ${Formats.date(generatedOn)}. Não substitui documentos médicos: confira os dados antes de usar.`, 8, { color: MUTED, after: 0 });

  // Moldura tracejada (linha de corte) em volta de tudo.
  const height = y + PAD - MARGIN;
  pdf.setDrawColor(...MUTED);
  pdf.setLineWidth(0.8);
  pdf.setLineDashPattern([5, 4], 0);
  pdf.roundedRect(MARGIN, MARGIN, PAGE_WIDTH - 2 * MARGIN, height, 8, 8, 'S');
  pdf.setLineDashPattern([], 0);
  return pdf;
}
