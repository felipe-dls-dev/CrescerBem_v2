// @vitest-environment node
// PDF do livro do primeiro ano: capa, capítulos, fotos carregadas uma a uma, progresso e geração com 300 fotos. Dados fictícios.

import { describe, expect, it } from 'vitest';
import { BOOK_MAX_PHOTOS, DEFAULT_BOOK_OPTIONS, buildBook, type BookInput } from '../domain/book';
import type { Baby, GrowthMeasurement, Moment } from '../domain/types';
import { renderBookPdf } from './bookPdf';
import type { PdfPhoto } from './pdfReport';

// Um JPEG válido de 1x1 pixel (o tamanho que importa para o desenho é o que o carregador declara).
const TINY_JPEG =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
const photo = (width = 1100, height = 825): PdfPhoto => ({ dataUrl: TINY_JPEG, width, height });

const baby: Baby = { id: 1, name: 'Luna', birthDate: '2026-01-10', colorIndex: 0, sex: 'FEMALE' };

function input(over: Partial<BookInput> = {}): BookInput {
  return { baby, today: '2027-02-01', options: DEFAULT_BOOK_OPTIONS, pregnancy: null, bellyPhotos: [], moments: [], momentPhotos: {}, milestones: [], feedings: [], teeth: [], growth: [], letters: [], ...over };
}

const moment = (over: Partial<Moment>): Moment => ({ id: 1, babyId: 1, dateTime: '2026-03-10T12:00', title: 'Momento', ...over });

describe('livro em PDF', () => {
  it('sem capítulos nem fotos sai só com a capa', async () => {
    const book = buildBook(input({ options: { pregnancy: false, birth: false, months: false, curves: false, letters: false } }));
    const { pageCount } = await renderBookPdf(book, async () => null);
    expect(pageCount).toBe(1);
  });

  it('a capa, o nascimento, os meses, as curvas e as cartas viram páginas', async () => {
    const growth: GrowthMeasurement[] = [
      { id: 1, babyId: 1, date: '2026-01-10', type: 'WEIGHT', value: 3.4 },
      { id: 2, babyId: 1, date: '2026-03-10', type: 'WEIGHT', value: 5.3 },
      { id: 3, babyId: 1, date: '2026-06-10', type: 'WEIGHT', value: 7.1 },
    ];
    const book = buildBook(
      input({
        moments: [moment({ id: 2, kind: 'MONTHLY', month: 2, title: '2 meses' }), moment({ id: 3, dateTime: '2026-03-20T09:00', title: 'Primeiro passeio', description: 'No parque, com a vovó.' })],
        momentPhotos: { 2: [21], 3: [22, 23] },
        growth,
        letters: [{ id: 1, babyId: 1, writtenAt: '2026-01-20', openOn: '2026-12-01', title: 'Querido bebê', text: 'Hoje você é pequenininho.', openedAt: '2026-12-02' }],
      }),
    );
    const { pageCount } = await renderBookPdf(book, async () => photo());
    expect(pageCount).toBeGreaterThanOrEqual(5); // capa, nascimento, 3º mês, curvas, cartas
  });

  it('só chama o carregador para as fotos do livro, uma vez cada, e a foto da capa não é carregada de novo no mês dela', async () => {
    const book = buildBook(input({ moments: [moment({ id: 2, kind: 'MONTHLY', month: 2, title: '2 meses' }), moment({ id: 3, dateTime: '2026-03-20T09:00', title: 'Passeio' })], momentPhotos: { 2: [21], 3: [22] } }));
    expect(book.coverPhotoId).toBe(21);
    const asked: number[] = [];
    await renderBookPdf(book, async (id) => {
      asked.push(id);
      return photo();
    });
    expect(asked.sort()).toEqual([21, 22]);
  });

  it('avisa o progresso a cada foto, até o total', async () => {
    const book = buildBook(input({ moments: [moment({ id: 2, kind: 'MONTHLY', month: 2, title: '2 meses' })], momentPhotos: { 2: [21] }, bellyPhotos: [{ week: 12, photoId: 5 }, { week: 20, photoId: 6 }] }));
    const seen: [number, number][] = [];
    await renderBookPdf(book, async () => photo(), (done, total) => seen.push([done, total]));
    expect(seen.length).toBe(3);
    expect(seen[seen.length - 1]).toEqual([3, 3]);
    expect(seen.map(([d]) => d)).toEqual([1, 2, 3]);
  });

  it('uma foto ilegível (carregador devolve null) não derruba o livro', async () => {
    const book = buildBook(input({ moments: [moment({ id: 2, kind: 'MONTHLY', month: 2, title: '2 meses' })], momentPhotos: { 2: [21] } }));
    const { pageCount } = await renderBookPdf(book, async () => null);
    expect(pageCount).toBeGreaterThanOrEqual(2);
  });

  it('gera um livro com 300 fotos de exemplo: respeita o teto, termina em tempo razoável e não passa de poucas dezenas de páginas', async () => {
    const belly = Array.from({ length: 300 }, (_, i) => ({ week: 4 + (i % 39), photoId: 1000 + i }));
    const book = buildBook(input({ bellyPhotos: belly, pregnancy: { id: 1, status: 'BORN', babiesCount: 1, method: 'LMP', dueDate: '2026-01-15', babyIds: [1] } }));
    expect(book.photosOmitted).toBe(300 - BOOK_MAX_PHOTOS);
    let loaded = 0;
    const started = Date.now();
    const { pageCount, pdf } = await renderBookPdf(book, async () => {
      loaded += 1;
      return photo();
    });
    const seconds = (Date.now() - started) / 1000;
    expect(loaded).toBe(BOOK_MAX_PHOTOS);
    expect(seconds).toBeLessThan(60);
    expect(pageCount).toBeGreaterThan(10);
    expect(pageCount).toBeLessThan(80);
    // O arquivo continua de tamanho razoável (as fotos de exemplo são pequenas; a conta serve para pegar vazamento no desenho).
    expect(pdf.output('arraybuffer').byteLength).toBeLessThan(15_000_000);
  }, 90_000);
});
