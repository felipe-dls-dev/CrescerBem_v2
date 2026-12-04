// Livro do primeiro ano: capítulos escolhidos, mês a mês, cartas só as abertas, capa e teto de fotos. Dados fictícios.

import { describe, expect, it } from 'vitest';
import { ALL_MILESTONES } from '../content/milestones';
import { BOOK_MAX_PHOTOS, DEFAULT_BOOK_OPTIONS, bookPhotoIds, buildBook, type BookInput } from './book';
import type { Baby, GrowthMeasurement, Letter, Moment } from './types';

const baby: Baby = { id: 1, name: 'Luna', birthDate: '2026-01-10', birthTime: '05:40', colorIndex: 0, gestationalWeeksAtBirth: 39, sex: 'FEMALE' };

const moment = (over: Partial<Moment>): Moment => ({ id: 1, babyId: 1, dateTime: '2026-02-01T10:00', title: 'Momento', ...over });

function input(over: Partial<BookInput> = {}): BookInput {
  return {
    baby,
    today: '2027-02-01',
    options: DEFAULT_BOOK_OPTIONS,
    pregnancy: { id: 1, status: 'BORN', babiesCount: 1, method: 'LMP', dueDate: '2026-01-15', babyIds: [1] },
    bellyPhotos: [],
    moments: [],
    momentPhotos: {},
    milestones: [],
    feedings: [],
    teeth: [],
    growth: [],
    letters: [],
    ...over,
  };
}

const titles = (book: ReturnType<typeof buildBook>) => book.chapters.map((c) => c.title);

describe('capítulos', () => {
  it('sempre tem o título do livro e o rodapé com o nome do bebê', () => {
    const book = buildBook(input());
    expect(book.title).toBe('O primeiro ano de Luna');
    expect(book.subtitle).toBe('Nascido em 10/01/2026');
    expect(book.footer).toBe('Luna · Crescer Bem');
  });

  it('a mãe escolhe os capítulos: desligado não entra', () => {
    const full = input({ bellyPhotos: [{ week: 12, photoId: 5 }], growth: [{ id: 1, babyId: 1, date: '2026-01-10', type: 'WEIGHT', value: 3.4 }] });
    const all = buildBook(full);
    expect(titles(all)).toEqual(expect.arrayContaining(['A espera', 'O nascimento', 'Como cresceu']));
    const off = buildBook({ ...full, options: { pregnancy: false, birth: false, months: false, curves: false, letters: false } });
    expect(off.chapters).toEqual([]);
    expect(buildBook({ ...full, options: { ...DEFAULT_BOOK_OPTIONS, pregnancy: false } }).chapters.map((c) => c.id)).not.toContain('pregnancy');
  });

  it('o capítulo da espera traz a data provável do parto e as fotos da barriga em ordem de semana', () => {
    const book = buildBook(input({ bellyPhotos: [{ week: 30, photoId: 9 }, { week: 12, photoId: 5 }] }));
    const chapter = book.chapters.find((c) => c.id === 'pregnancy')!;
    expect(JSON.stringify(chapter.blocks)).toContain('15/01/2026');
    const photos = chapter.blocks.find((b) => b.kind === 'photos');
    expect(photos).toEqual({ kind: 'photos', photos: [{ id: 5, caption: '12ª semana' }, { id: 9, caption: '30ª semana' }] });
  });

  it('o nascimento traz a data, a hora, as semanas e o relato (só o que ela escreveu)', () => {
    const story = moment({ id: 7, kind: 'BIRTH_STORY', title: 'Relato do parto', story: { started: 'Foi de madrugada.', who: '', meeting: 'Chorei.', remember: '' } });
    const book = buildBook(input({ moments: [story] }));
    const text = JSON.stringify(book.chapters.find((c) => c.id === 'birth')!.blocks);
    expect(text).toContain('10/01/2026, às 05:40');
    expect(text).toContain('39 semanas de gestação');
    expect(text).toContain('Foi de madrugada.');
    expect(text).toContain('Chorei.');
    expect(text).not.toContain('Quem estava com você');
  });
});

describe('mês a mês', () => {
  it('agrupa por mês de vida, só meses com conteúdo, com foto do mês, momentos, alimentos, dentes, marcos e medidas', () => {
    const marco = ALL_MILESTONES[0];
    const growth: GrowthMeasurement[] = [{ id: 1, babyId: 1, date: '2026-03-12', type: 'WEIGHT', value: 5.2 }];
    const book = buildBook(
      input({
        moments: [moment({ id: 2, dateTime: '2026-03-10T12:00', title: '2 meses', kind: 'MONTHLY', month: 2 }), moment({ id: 3, dateTime: '2026-03-20T09:00', title: 'Primeiro passeio', description: 'No parque' })],
        momentPhotos: { 2: [21], 3: [22] },
        feedings: [{ id: 1, babyId: 1, dateTime: '2026-07-15T12:00', type: 'FRUIT', food: 'Banana', firstTime: true }],
        teeth: [{ id: 1, babyId: 1, code: 81, date: '2026-07-20' }],
        milestones: [{ id: 1, babyId: 1, key: marco.key, achievedDate: '2026-03-11' }],
        growth,
      }),
    );
    const months = book.chapters.filter((c) => c.id.startsWith('m'));
    expect(months.map((c) => c.title)).toEqual(['3º mês', '7º mês']);
    const march = JSON.stringify(months[0].blocks);
    expect(march).toContain('Primeiro passeio');
    expect(march).toContain('No parque');
    expect(march).toContain(`Marco: ${marco.text}`);
    expect(march).toContain('Peso: 5,200 kg');
    const july = JSON.stringify(months[1].blocks);
    expect(july).toContain('Primeira vez: Banana');
    expect(july).toContain('Dente: Incisivo central inferior direito');
    // As fotos vêm antes dos itens.
    expect(months[0].blocks[0].kind).toBe('photos');
  });

  it('o que foi registrado antes do nascimento ou bem depois do primeiro ano não entra; o mês do primeiro aniversário é um capítulo', () => {
    const book = buildBook(
      input({ moments: [moment({ id: 2, dateTime: '2025-12-01T10:00', title: 'Antes' }), moment({ id: 3, dateTime: '2027-01-10T10:00', title: 'Um ano' }), moment({ id: 4, dateTime: '2027-06-10T10:00', title: 'Depois' })] }),
    );
    const months = book.chapters.filter((c) => c.id.startsWith('m'));
    expect(months.map((c) => c.title)).toEqual(['Primeiro aniversário']);
    const text = JSON.stringify(months[0].blocks);
    expect(text).toContain('Um ano');
    expect(JSON.stringify(book)).not.toContain('Antes');
    expect(JSON.stringify(book)).not.toContain('Depois');
  });
});

describe('cartas', () => {
  const letter = (over: Partial<Letter>): Letter => ({ id: 1, babyId: 1, writtenAt: '2026-01-20', openOn: '2026-12-01', title: 'Carta', text: 'Querida', ...over });

  it('só as cartas já abertas entram: lacradas e prontas-mas-fechadas continuam surpresa', () => {
    const book = buildBook(
      input({
        letters: [
          letter({ id: 1, title: 'Aberta', text: 'texto aberto', openedAt: '2026-12-02' }),
          letter({ id: 2, title: 'Lacrada', text: 'segredo lacrado', openOn: '2027-12-01' }),
          letter({ id: 3, title: 'Pronta', text: 'segredo pronto', openOn: '2027-01-01' }),
        ],
      }),
    );
    const text = JSON.stringify(book);
    expect(text).toContain('texto aberto');
    expect(text).not.toContain('segredo');
    expect(text).not.toContain('Lacrada');
  });

  it('sem carta aberta não há capítulo de cartas', () => {
    expect(titles(buildBook(input({ letters: [letter({ openOn: '2027-12-01' })] })))).not.toContain('Cartas');
  });
});

describe('capa e teto de fotos', () => {
  const many = (n: number) => Array.from({ length: n }, (_, i) => 1000 + i);

  it('a capa é a foto do último mês com foto, se a mãe não escolher outra', () => {
    const base = input({
      moments: [moment({ id: 2, dateTime: '2026-03-10T12:00', title: '2 meses', kind: 'MONTHLY', month: 2 }), moment({ id: 3, dateTime: '2026-05-10T12:00', title: '4 meses', kind: 'MONTHLY', month: 4 })],
      momentPhotos: { 2: [21], 3: [23] },
    });
    expect(buildBook(base).coverPhotoId).toBe(23);
    expect(buildBook({ ...base, coverPhotoId: 21 }).coverPhotoId).toBe(21);
    expect(buildBook({ ...base, coverPhotoId: 999 }).coverPhotoId).toBe(23); // foto que não está no livro
  });

  it('sem foto do mês não há capa com foto', () => {
    expect(buildBook(input()).coverPhotoId).toBeNull();
  });

  it('o livro nunca passa do teto de fotos e conta as que ficaram de fora', () => {
    const ids = many(BOOK_MAX_PHOTOS + 40);
    const book = buildBook(input({ bellyPhotos: ids.map((photoId, i) => ({ week: 4 + (i % 39), photoId })) }));
    const all = bookPhotoIds(book);
    expect(all.length).toBeLessThanOrEqual(BOOK_MAX_PHOTOS);
    expect(book.photosOmitted).toBe(ids.length - all.length);
    expect(book.photosOmitted).toBeGreaterThan(0);
  });

  it('a capa conta no teto e nunca é a que sai', () => {
    const moments = [moment({ id: 2, dateTime: '2026-03-10T12:00', title: '2 meses', kind: 'MONTHLY', month: 2 })];
    const belly = many(BOOK_MAX_PHOTOS + 10).map((photoId, i) => ({ week: 4 + (i % 39), photoId }));
    const book = buildBook(input({ moments, momentPhotos: { 2: [21] }, bellyPhotos: belly, options: { ...DEFAULT_BOOK_OPTIONS } }));
    expect(book.coverPhotoId).toBe(21);
    const ids = new Set(bookPhotoIds(book));
    expect(ids.size).toBeLessThanOrEqual(BOOK_MAX_PHOTOS + 1);
    expect(ids.has(21)).toBe(true);
    expect(book.photosOmitted).toBe(10);
  });

  it('as curvas só saem com o sexo do bebê e com medidas', () => {
    const growth: GrowthMeasurement[] = [{ id: 1, babyId: 1, date: '2026-03-12', type: 'WEIGHT', value: 5.2 }];
    expect(titles(buildBook(input({ growth })))).toContain('Como cresceu');
    expect(titles(buildBook(input({ growth: [] })))).not.toContain('Como cresceu');
  });
});
