import { describe, expect, it } from 'vitest';
import { BIRTH_STORY_TITLE, STORY_MAX, STORY_QUESTIONS, STORY_SUPPORT, birthStoryOf, cleanStory, composeStory, isStoryEmpty, storyDateTime } from './birthStory';
import type { Moment } from './types';

describe('relato de parto', () => {
  it('quatro perguntas opcionais, e o apoio lembra a UBS e o CVV', () => {
    expect(STORY_QUESTIONS.map((q) => q.key)).toEqual(['started', 'who', 'meeting', 'remember']);
    expect(STORY_SUPPORT).toMatch(/UBS/);
    expect(STORY_SUPPORT).toMatch(/188/);
    expect(BIRTH_STORY_TITLE).toBe('Relato do parto');
  });

  it('limpa as respostas, descarta as vazias e corta no limite', () => {
    expect(cleanStory({ started: '  Foi   de madrugada. ', who: '   ', meeting: null, remember: undefined })).toEqual({ started: 'Foi de madrugada.' });
    expect(cleanStory({ remember: 'x'.repeat(2000) }).remember!.length).toBe(STORY_MAX);
    expect(cleanStory({})).toEqual({});
  });

  it('relato vazio é reconhecido, e o texto do momento junta as respostas com o título de cada pergunta, na ordem', () => {
    expect(isStoryEmpty({})).toBe(true);
    expect(isStoryEmpty(null)).toBe(true);
    expect(isStoryEmpty({ who: 'Meu marido' })).toBe(false);
    expect(composeStory({ remember: 'A música.', started: 'De madrugada.' })).toBe('Como tudo começou\nDe madrugada.\n\nO que você quer lembrar\nA música.');
  });

  it('acha o momento do relato entre os momentos do bebê e fixa a data no dia do nascimento', () => {
    const moments: Moment[] = [
      { id: 1, babyId: 1, dateTime: '2026-11-19T10:00', title: 'Passeio' },
      { id: 2, babyId: 1, dateTime: '2026-08-19T12:00', title: BIRTH_STORY_TITLE, kind: 'BIRTH_STORY', story: { who: 'x' } },
    ];
    expect(birthStoryOf(moments)!.id).toBe(2);
    expect(birthStoryOf([moments[0]])).toBeUndefined();
    expect(storyDateTime('2026-08-19')).toBe('2026-08-19T12:00');
    expect(storyDateTime('2026-08-19', '03:40')).toBe('2026-08-19T03:40');
    expect(storyDateTime('2026-08-19', 'abc')).toBe('2026-08-19T12:00');
  });
});
