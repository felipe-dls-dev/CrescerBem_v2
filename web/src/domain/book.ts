// Livro do primeiro ano: o texto e a ordem das páginas, montados a partir do que a mãe já registrou. Aqui não há desenho nem foto de
// verdade: só quais fotos entram (por id) e o que cada capítulo diz. O PDF é desenhado em report/bookPdf.ts, no aparelho.
//
// Regras de privacidade: a mãe escolhe cada capítulo; cartas lacradas NUNCA entram (só as já abertas); nomes de visitas nunca entram;
// peso e altura aparecem só no capítulo "mês a mês" (medidas registradas) e nas curvas, se a mãe marcar esses capítulos.

import { BabyAge } from './babyAge';
import { dateOf } from './dates';
import { Formats } from './formats';
import { foodsIntroduced } from './insights';
import { measurementLabel } from './labels';
import { babyGrowthParts, type ChartPart } from './reportCharts';
import { STORY_QUESTIONS, birthStoryOf } from './birthStory';
import { letterStatus } from './letters';
import { toothName, validTeeth, type ToothCode } from './teeth';
import { weekLabel } from './bellyAlbum';
import { monthTitle } from './monthiversary';
import { ALL_MILESTONES } from '../content/milestones';
import type { Baby, Feeding, GrowthMeasurement, Letter, LocalDate, MilestoneRecord, Moment, Pregnancy, Tooth } from './types';

/** O teto de fotos no livro: acima disso o celular pode travar ao gerar o PDF. */
export const BOOK_MAX_PHOTOS = 150;

export interface BookOptions {
  /** A espera: gestação e álbum da barriga. */
  pregnancy: boolean;
  /** O nascimento e o relato do parto. */
  birth: boolean;
  /** Mês a mês: foto do mês, momentos, primeiros alimentos, dentes, marcos e medidas. */
  months: boolean;
  /** Curvas de crescimento. */
  curves: boolean;
  /** Cartas já abertas. */
  letters: boolean;
}

export const DEFAULT_BOOK_OPTIONS: BookOptions = { pregnancy: true, birth: true, months: true, curves: true, letters: true };

export interface BookPhoto {
  /** Id na tabela de fotos. */
  id: number;
  caption?: string;
}

export type BookBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'item'; date: LocalDate | null; title: string; detail?: string | null }
  | { kind: 'photos'; photos: BookPhoto[] }
  | { kind: 'chart'; chart: Extract<ChartPart, { kind: 'chart' }> };

export interface BookChapter {
  id: string;
  title: string;
  subtitle?: string;
  blocks: BookBlock[];
}

export interface BookDocument {
  title: string;
  subtitle: string;
  coverPhotoId: number | null;
  chapters: BookChapter[];
  /** Linha de rodapé de todas as páginas. */
  footer: string;
  /** Fotos que ficaram de fora por causa do teto, se houve. */
  photosOmitted: number;
}

export interface BookInput {
  baby: Baby;
  today: LocalDate;
  options: BookOptions;
  /** Foto da capa escolhida (id); se não for dada ou não existir entre as fotos do livro, usa a do último mês. */
  coverPhotoId?: number | null;
  pregnancy?: Pregnancy | null;
  /** Fotos do álbum da barriga da gestação do bebê. */
  bellyPhotos: { week: number; photoId: number }[];
  moments: Moment[];
  /** Ids de foto de cada momento. */
  momentPhotos: Record<number, number[]>;
  milestones: MilestoneRecord[];
  feedings: Feeding[];
  teeth: Tooth[];
  growth: GrowthMeasurement[];
  letters: Letter[];
}

const FIRST_YEAR_MONTHS = 12;

const ordinalMonth = (index: number): string => (index === 0 ? 'Nascimento e 1º mês' : index >= FIRST_YEAR_MONTHS ? 'Primeiro aniversário' : `${index + 1}º mês`);

/** Em que mês de vida (0 a 12) cai uma data; antes do nascimento e depois do mês do primeiro aniversário não entra no mês a mês. */
function monthIndex(birth: LocalDate, date: LocalDate): number | null {
  if (date < birth) return null;
  const months = BabyAge.months(birth, date);
  return months > FIRST_YEAR_MONTHS ? null : months;
}

const sortByDate = <T extends { date: LocalDate | null }>(list: T[]): T[] => [...list].sort((a, b) => ((a.date ?? '') < (b.date ?? '') ? -1 : (a.date ?? '') > (b.date ?? '') ? 1 : 0));

function pregnancyChapter(input: BookInput): BookChapter | null {
  const { pregnancy, bellyPhotos } = input;
  if (!pregnancy && bellyPhotos.length === 0) return null;
  const blocks: BookBlock[] = [];
  if (pregnancy) {
    blocks.push({ kind: 'paragraph', text: `A data provável do parto era ${Formats.date(pregnancy.dueDate)}. O bebê nasceu em ${Formats.date(input.baby.birthDate)}.` });
  }
  if (bellyPhotos.length > 0) {
    blocks.push({ kind: 'paragraph', text: 'O álbum da barriga, semana a semana.' });
    const sorted = [...bellyPhotos].sort((a, b) => a.week - b.week);
    blocks.push({ kind: 'photos', photos: sorted.map((p) => ({ id: p.photoId, caption: weekLabel(p.week) })) });
  }
  return blocks.length === 0 ? null : { id: 'pregnancy', title: 'A espera', blocks };
}

function birthChapter(input: BookInput): BookChapter {
  const { baby } = input;
  const blocks: BookBlock[] = [];
  const when = `${Formats.date(baby.birthDate)}${baby.birthTime ? `, às ${baby.birthTime}` : ''}`;
  blocks.push({ kind: 'paragraph', text: `${baby.name} nasceu em ${when}.` });
  if (baby.gestationalWeeksAtBirth != null) blocks.push({ kind: 'paragraph', text: `Com ${baby.gestationalWeeksAtBirth} semanas de gestação.` });
  const story = birthStoryOf(input.moments)?.story;
  if (story) {
    for (const q of STORY_QUESTIONS) {
      const text = story[q.key];
      if (text) blocks.push({ kind: 'paragraph', text: `${q.label}\n${text}` });
    }
  }
  return { id: 'birth', title: 'O nascimento', blocks };
}

function monthChapters(input: BookInput): { chapters: BookChapter[]; coverCandidate: number | null } {
  const { baby } = input;
  const birth = baby.birthDate;
  const byMonth = new Map<number, BookBlock[]>();
  const add = (index: number | null, block: BookBlock) => {
    if (index === null) return;
    byMonth.set(index, [...(byMonth.get(index) ?? []), block]);
  };

  // Foto do mês e momentos (cada momento com as suas fotos).
  let coverCandidate: number | null = null;
  const photoMoments = input.moments.filter((m) => m.kind !== 'BIRTH_STORY').sort((a, b) => (a.dateTime < b.dateTime ? -1 : a.dateTime > b.dateTime ? 1 : 0));
  for (const m of photoMoments) {
    const index = monthIndex(birth, dateOf(m.dateTime));
    const photos = (input.momentPhotos[m.id!] ?? []).map((id) => ({ id, caption: m.kind === 'MONTHLY' ? monthTitle(m.month ?? 0) : undefined }));
    if (m.kind === 'MONTHLY') {
      if (photos.length > 0) coverCandidate = photos[0].id;
      if (photos.length > 0) add(index, { kind: 'photos', photos });
      continue;
    }
    add(index, { kind: 'item', date: dateOf(m.dateTime), title: m.title, detail: m.description ?? null });
    if (photos.length > 0) add(index, { kind: 'photos', photos });
  }

  for (const f of foodsIntroduced(input.feedings)) add(monthIndex(birth, f.first), { kind: 'item', date: f.first, title: `Primeira vez: ${f.food}` });
  for (const t of validTeeth(input.teeth)) add(monthIndex(birth, t.date), { kind: 'item', date: t.date, title: `Dente: ${toothName(t.code as ToothCode)}` });
  const defs = new Map(ALL_MILESTONES.map((m) => [m.key, m.text]));
  for (const m of input.milestones) {
    const text = defs.get(m.key);
    if (text) add(monthIndex(birth, m.achievedDate), { kind: 'item', date: m.achievedDate, title: `Marco: ${text}` });
  }
  for (const g of input.growth) {
    if (g.type !== 'WEIGHT' && g.type !== 'HEIGHT' && g.type !== 'HEAD_CIRCUMFERENCE') continue;
    add(monthIndex(birth, g.date), { kind: 'item', date: g.date, title: `${measurementLabel[g.type]}: ${Formats.measurement(g.type, g.value, g.value2)}` });
  }

  const chapters: BookChapter[] = [];
  for (let index = 0; index <= FIRST_YEAR_MONTHS; index++) {
    const blocks = byMonth.get(index);
    if (!blocks || blocks.length === 0) continue;
    // Fotos primeiro, depois os itens por data.
    const photos = blocks.filter((b) => b.kind === 'photos');
    const items = sortByDate(blocks.filter((b): b is Extract<BookBlock, { kind: 'item' }> => b.kind === 'item'));
    chapters.push({ id: `m${index}`, title: ordinalMonth(index), subtitle: index === 0 || index >= FIRST_YEAR_MONTHS ? undefined : `De ${monthTitle(index)} até ${monthTitle(index + 1)} de vida`, blocks: [...photos, ...items] });
  }
  return { chapters, coverCandidate };
}

function curvesChapter(input: BookInput): BookChapter | null {
  const parts = babyGrowthParts(input.baby, input.growth);
  const blocks: BookBlock[] = parts.map((p) => (p.kind === 'chart' ? { kind: 'chart', chart: p } : { kind: 'paragraph', text: p.text }));
  return blocks.length === 0 ? null : { id: 'curves', title: 'Como cresceu', blocks };
}

/** Só as cartas já abertas: carta lacrada ou pronta e ainda fechada continua surpresa. */
function lettersChapter(input: BookInput): BookChapter | null {
  const opened = input.letters.filter((l) => letterStatus(l, input.today) === 'OPENED').sort((a, b) => (a.writtenAt < b.writtenAt ? -1 : 1));
  if (opened.length === 0) return null;
  const blocks: BookBlock[] = [];
  for (const l of opened) {
    blocks.push({ kind: 'item', date: l.writtenAt, title: l.title });
    blocks.push({ kind: 'paragraph', text: l.text });
  }
  return { id: 'letters', title: 'Cartas', subtitle: 'Escritas para ele(a) abrir mais tarde', blocks };
}

/** Todos os ids de foto do livro, na ordem das páginas (capa primeiro). */
export function bookPhotoIds(book: BookDocument): number[] {
  const ids: number[] = [];
  if (book.coverPhotoId !== null) ids.push(book.coverPhotoId);
  for (const c of book.chapters) for (const b of c.blocks) if (b.kind === 'photos') for (const p of b.photos) ids.push(p.id);
  return ids;
}

/**
 * Tira fotos do fim do livro até caber no teto e devolve quantas ficaram de fora. A foto da capa nunca sai e não conta no teto
 * (o PDF a carrega uma vez só, mesmo aparecendo também no mês dela).
 */
function applyPhotoBudget(chapters: BookChapter[], cover: number | null, max: number): { chapters: BookChapter[]; omitted: number } {
  let left = Math.max(0, max);
  let omitted = 0;
  const out = chapters.map((c) => ({
    ...c,
    blocks: c.blocks.flatMap((b): BookBlock[] => {
      if (b.kind !== 'photos') return [b];
      const keep: BookPhoto[] = [];
      for (const p of b.photos) {
        if (p.id === cover) keep.push(p);
        else if (left > 0) {
          keep.push(p);
          left -= 1;
        } else omitted += 1;
      }
      return keep.length > 0 ? [{ kind: 'photos', photos: keep }] : [];
    }),
  }));
  return { chapters: out, omitted };
}

export function buildBook(input: BookInput): BookDocument {
  const { baby, options } = input;
  let chapters: BookChapter[] = [];
  let cover: number | null = null;

  if (options.pregnancy) {
    const c = pregnancyChapter(input);
    if (c) chapters.push(c);
  }
  if (options.birth) chapters.push(birthChapter(input));
  if (options.months) {
    const months = monthChapters(input);
    chapters.push(...months.chapters);
    cover = months.coverCandidate;
  }
  if (options.curves) {
    const c = curvesChapter(input);
    if (c) chapters.push(c);
  }
  if (options.letters) {
    const c = lettersChapter(input);
    if (c) chapters.push(c);
  }

  // A capa escolhida vale se a foto estiver no livro; senão, a do último mês com foto.
  const inBook = new Set(chapters.flatMap((c) => c.blocks.flatMap((b) => (b.kind === 'photos' ? b.photos.map((p) => p.id) : []))));
  if (input.coverPhotoId != null && inBook.has(input.coverPhotoId)) cover = input.coverPhotoId;
  const budget = applyPhotoBudget(chapters, cover, BOOK_MAX_PHOTOS);
  chapters = budget.chapters;
  if (cover !== null && !bookHasPhoto(chapters, cover)) cover = null;

  return {
    title: `O primeiro ano de ${baby.name}`,
    subtitle: `Nascido em ${Formats.date(baby.birthDate)}`,
    coverPhotoId: cover,
    chapters,
    footer: `${baby.name} · Crescer Bem`,
    photosOmitted: budget.omitted,
  };
}

const bookHasPhoto = (chapters: BookChapter[], id: number): boolean => chapters.some((c) => c.blocks.some((b) => b.kind === 'photos' && b.photos.some((p) => p.id === id)));
