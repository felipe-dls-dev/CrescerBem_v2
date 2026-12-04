import { describe, expect, it } from 'vitest';
import { LETTER_LIMITS, SEALED_NOTE, cleanLetterText, cleanLetterTitle, letterErrors, letterStatus, lettersToOpen, openText, sortedLetters } from './letters';
import { VISIT_LIMITS, cleanGift, cleanWho, thanked, thanksText, toThank, visitErrors } from './visits';
import type { Letter, Visit } from './types';

const letter = (id: number, openOn: string, extra: Partial<Letter> = {}): Letter => ({ id, babyId: 1, writtenAt: '2026-11-19', openOn, title: `Carta ${id}`, text: 'Querido bebê...', ...extra });
const visit = (id: number, date: string, who: string, thankedFlag = false): Visit => ({ id, babyId: 1, date, who, thanked: thankedFlag });
const TODAY = '2027-08-19';

describe('cartas para o bebê', () => {
  it('situação: lacrada antes da data, pronta a partir dela, aberta depois que a mãe abriu', () => {
    expect(letterStatus(letter(1, '2027-08-20'), TODAY)).toBe('SEALED');
    expect(letterStatus(letter(2, '2027-08-19'), TODAY)).toBe('READY');
    expect(letterStatus(letter(3, '2027-01-01'), TODAY)).toBe('READY');
    expect(letterStatus(letter(4, '2027-01-01', { openedAt: '2027-08-01' }), TODAY)).toBe('OPENED');
    expect(letterStatus(letter(5, '2028-01-01', { openedAt: '2027-08-01' }), TODAY)).toBe('OPENED'); // aberta antes da hora, a pedido
  });

  it('só as prontas e ainda fechadas pedem para abrir, da que podia ter sido aberta há mais tempo', () => {
    const list = [letter(1, '2027-08-20'), letter(2, '2027-08-19'), letter(3, '2027-06-01'), letter(4, '2027-06-01', { openedAt: '2027-06-02' })];
    expect(lettersToOpen(list, TODAY).map((l) => l.id)).toEqual([3, 2]);
    expect(lettersToOpen([], TODAY)).toEqual([]);
  });

  it('o texto do dia de abrir', () => {
    expect(openText(letter(1, '2027-12-17'), TODAY)).toBe('Abre em 120 dias (17/12/2027)');
    expect(openText(letter(1, '2027-08-20'), TODAY)).toBe('Abre amanhã (20/08/2027)');
    expect(openText(letter(1, '2027-08-19'), TODAY)).toBe('Abre hoje (19/08/2027)');
    expect(openText(letter(1, '2027-08-01'), TODAY)).toBe('Podia ser aberta desde 01/08/2027');
    expect(openText(letter(1, '2027-08-01', { openedAt: '2027-08-10' }), TODAY)).toBe('Aberta em 10/08/2027');
  });

  it('o formulário exige título, texto e um dia de abrir depois de hoje (carta nova)', () => {
    expect(letterErrors({ title: 'Para o seu 1º ano', text: 'Oi', openOn: '2027-12-01' }, TODAY, true)).toEqual([]);
    expect(letterErrors({ title: ' ', text: ' ', openOn: '' }, TODAY, true)).toHaveLength(3);
    expect(letterErrors({ title: 'x', text: 'y', openOn: TODAY }, TODAY, true)[0]).toMatch(/depois de hoje/);
    expect(letterErrors({ title: 'x', text: 'y', openOn: '2027-01-01' }, TODAY, false)).toEqual([]); // editar uma carta antiga
  });

  it('limpa título e texto e ordena: prontas, lacradas (as que abrem antes primeiro) e abertas', () => {
    expect(cleanLetterTitle('  Para   você ')).toBe('Para você');
    expect(cleanLetterTitle('x'.repeat(200))!.length).toBe(LETTER_LIMITS.title);
    expect(cleanLetterText('a\n\n\n\nb')).toBe('a\n\nb');
    const list = [letter(1, '2028-01-01'), letter(2, '2027-09-01'), letter(3, '2027-01-01'), letter(4, '2027-01-01', { openedAt: '2027-02-01' })];
    expect(sortedLetters(list, TODAY).map((l) => l.id)).toEqual([3, 2, 1, 4]);
    expect(SEALED_NOTE).toMatch(/não é criptografia/);
  });
});

describe('visitas e presentes', () => {
  it('lista quem falta agradecer (a mais antiga primeiro) e as agradecidas (a mais recente primeiro)', () => {
    const list = [visit(1, '2026-09-05', 'Tia Ana'), visit(2, '2026-09-01', 'Vovó', true), visit(3, '2026-09-03', 'Prima Bia'), visit(4, '2026-09-10', 'Tio Zé', true)];
    expect(toThank(list).map((v) => v.who)).toEqual(['Prima Bia', 'Tia Ana']);
    expect(thanked(list).map((v) => v.who)).toEqual(['Tio Zé', 'Vovó']);
    expect(thanksText(0)).toBe('Todas as visitas já foram agradecidas.');
    expect(thanksText(1)).toBe('Falta agradecer 1 visita.');
    expect(thanksText(3)).toBe('Faltam agradecer 3 visitas.');
  });

  it('confere o formulário e limpa os textos', () => {
    expect(visitErrors({ who: 'Vovó', date: '2026-09-01' }, TODAY)).toEqual([]);
    expect(visitErrors({ who: ' ', date: '' }, TODAY)).toHaveLength(2);
    expect(visitErrors({ who: 'x', date: '2030-01-01' }, TODAY)[0]).toMatch(/futuro/);
    expect(cleanWho('  Tia   Ana ')).toBe('Tia Ana');
    expect(cleanWho('x'.repeat(200))!.length).toBe(VISIT_LIMITS.who);
    expect(cleanGift('  Macacão   azul ')).toBe('Macacão azul');
    expect(cleanGift('   ')).toBeNull();
  });
});
