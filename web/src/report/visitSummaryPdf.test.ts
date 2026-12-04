// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Appointment, Baby, Diaper, Feeding, HealthEvent, MedicationDose, Sleep } from '../domain/types';
import { buildVisitSummary } from '../domain/visitSummary';
import { renderReportPdf } from './pdfReport';

const baby: Baby = { id: 1, name: 'Bebê Teste', birthDate: '2026-08-19', colorIndex: 0 };
const since: Appointment = { id: 1, babyId: 1, title: 'Pediatra', dateTime: '2026-11-05T09:00', status: 'DONE', professional: 'Dra. Bia', guidance: 'Vitamina D todo dia' };
const day = (i: number) => `2026-11-${String(6 + (i % 13)).padStart(2, '0')}`;

describe('PDF do resumo desde a última consulta', () => {
  it('um mês típico de anotações cabe em até duas páginas, com PDF válido', async () => {
    const feedings: Feeding[] = Array.from({ length: 80 }, (_, i) => ({ id: i + 1, babyId: 1, dateTime: `${day(i)}T${String(6 + (i % 12)).padStart(2, '0')}:00`, type: 'BREAST_MILK', durationMinutes: 12, firstTime: false }));
    const sleeps: Sleep[] = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, babyId: 1, start: `${day(i)}T13:00`, end: `${day(i)}T15:00` }));
    const diapers: Diaper[] = Array.from({ length: 60 }, (_, i) => ({ id: i + 1, babyId: 1, dateTime: `${day(i)}T${String(6 + (i % 12)).padStart(2, '0')}:30`, pee: true, poop: i % 3 === 0 }));
    const events: HealthEvent[] = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, babyId: 1, dateTime: `${day(i)}T20:00`, symptoms: ['COUGH', 'RUNNY_NOSE'], intensity: 'MILD', temperatureCelsius: 37.5, soughtCare: false }));
    const doses: MedicationDose[] = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, babyId: 1, name: 'Vitamina D', scheduledAt: `${day(i)}T08:00`, status: 'GIVEN' }));
    const doc = buildVisitSummary({
      baby,
      since,
      appointments: [since],
      measurements: [
        { id: 1, babyId: 1, date: '2026-11-05', type: 'WEIGHT', value: 5 },
        { id: 2, babyId: 1, date: '2026-11-18', type: 'WEIGHT', value: 5.4 },
        { id: 3, babyId: 1, date: '2026-11-18', type: 'HEIGHT', value: 60 },
      ],
      vaccines: [],
      healthEvents: events,
      feedings,
      medications: doses,
      sleeps,
      diapers,
      temperatures: [],
      milestones: [],
      allergies: [{ id: 1, babyId: 1, kind: 'FOOD', name: 'Ovo', reaction: 'manchas' }],
      questions: [{ id: 1, babyId: 1, text: 'Posso dar água?', createdAt: '2026-11-08T10:00' }],
      today: '2026-11-19',
      now: '2026-11-19T10:00',
    });
    const { pdf, pageCount } = await renderReportPdf(doc);
    expect(new TextDecoder().decode(new Uint8Array(pdf.output('arraybuffer')).slice(0, 5))).toBe('%PDF-');
    expect(pageCount).toBeLessThanOrEqual(2);
  });
});
