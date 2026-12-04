// Relato de parto: perguntas opcionais, todas puláveis, para a mãe guardar como foi o nascimento. Vira um momento do bebê
// (aparece na Jornada). O app só guarda o que ela escrever e não avalia nada: há partos difíceis, e a linguagem é acolhedora.
// REVISÃO DE SAÚDE: pendente (texto de apoio com a UBS e o CVV 188, conforme a seção 6.8.3 da Caderneta Brasileira da Gestante).

import { dateOf } from './dates';
import type { BirthStory, LocalDate, LocalDateTime, Moment } from './types';

export const STORY_MAX = 800;
export const BIRTH_STORY_TITLE = 'Relato do parto';

export type StoryKey = keyof BirthStory;

export const STORY_QUESTIONS: { key: StoryKey; label: string; hint: string }[] = [
  { key: 'started', label: 'Como tudo começou', hint: 'O que você sentiu, como foi o caminho até a maternidade, o que aconteceu primeiro.' },
  { key: 'who', label: 'Quem estava com você', hint: 'Quem acompanhou, quem cuidou de você, quem você lembra com carinho.' },
  { key: 'meeting', label: 'O primeiro encontro', hint: 'O primeiro olhar, o primeiro colo, o que vocês disseram.' },
  { key: 'remember', label: 'O que você quer lembrar', hint: 'Uma frase, um cheiro, uma música, um detalhe que não quer esquecer.' },
];

export const STORY_INTRO =
  'Escreva só o que quiser, do seu jeito. Todas as perguntas podem ficar em branco e dá para voltar depois. Cada parto é único: alguns são tranquilos e outros foram difíceis, e os dois cabem aqui.';

/** Se lembrar for pesado, a caderneta lembra que o SUS acolhe a experiência do parto (seção 6.8.3). */
export const STORY_SUPPORT =
  'Se lembrar do parto trouxer sofrimento, saiba que o SUS oferece espaço de escuta, sem julgamentos, para elaborar a experiência do parto: procure a UBS. Em momentos difíceis, o CVV (188) atende 24 horas.';

const clean = (text: string | null | undefined): string | null => {
  const value = (text ?? '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, STORY_MAX).trim();
  return value === '' ? null : value;
};

/** Só as respostas que existem, limpas e cortadas no limite. */
export function cleanStory(input: Partial<Record<StoryKey, string | null | undefined>>): BirthStory {
  const story: BirthStory = {};
  for (const { key } of STORY_QUESTIONS) {
    const value = clean(input[key]);
    if (value) story[key] = value;
  }
  return story;
}

export const isStoryEmpty = (story: BirthStory | null | undefined): boolean => !story || STORY_QUESTIONS.every(({ key }) => !story[key]);

/** O texto do momento: cada resposta com o título da pergunta. */
export function composeStory(story: BirthStory): string {
  return STORY_QUESTIONS.filter(({ key }) => story[key])
    .map(({ key, label }) => `${label}\n${story[key]}`)
    .join('\n\n');
}

/** O momento do relato de um bebê, ou undefined. */
export const birthStoryOf = (moments: Moment[]): Moment | undefined => moments.find((m) => m.kind === 'BIRTH_STORY');

/** Quando o relato fica na Jornada: o dia do nascimento, ao meio-dia (ou na hora do nascimento, se ela informou). */
export const storyDateTime = (birthDate: LocalDate, birthTime?: string | null): LocalDateTime => `${dateOf(birthDate)}T${birthTime && /^\d{2}:\d{2}$/.test(birthTime) ? birthTime : '12:00'}`;
