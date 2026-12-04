// O bebê durante a gestação, por fase.
//
// Fonte: Caderneta Brasileira da Gestante, Ministério da Saúde, 2026, seção 2.2.2, "Conheça abaixo as principais
// características do bebê dentro do seu útero durante o desenvolvimento da gestação". A caderneta descreve o bebê por
// fases de semanas (não semana a semana), com o tamanho e a comparação com uma fruta; o app usa o texto da caderneta e
// mostra a fase em que a gestante está. Nada foi acrescentado. Aguarda revisão do profissional de saúde.

export interface PregnancyStage {
  /** Primeira semana de gestação (completa) em que esta fase é mostrada. */
  fromWeek: number;
  /** Como a caderneta chama a fase. */
  label: string;
  /** O que a caderneta diz do bebê. */
  text: string;
  /** Tamanho aproximado, quando a caderneta traz. */
  size: string | null;
  /** A comparação da caderneta ("um limão", "uma laranja"). */
  fruit: string;
}

export const PREGNANCY_STAGES_SOURCE = 'Caderneta Brasileira da Gestante (Ministério da Saúde, 2026), seção 2.2.2';

export const PREGNANCY_STAGES: PregnancyStage[] = [
  { fromWeek: 0, label: 'Início da gestação (até 4 semanas)', text: 'O bebê é bem pequeno, e começam a se formar braços, pernas, órgãos internos e o rosto.', size: null, fruit: 'um grão de arroz' },
  { fromWeek: 5, label: 'Até o final do 3º mês', text: 'O bebê já se movimenta, o cordão umbilical está formado e o coração pode ser ouvido no pré-natal.', size: null, fruit: 'um limão' },
  { fromWeek: 14, label: 'A partir de 14 semanas', text: 'Já é possível observar movimentos corporais no ultrassom.', size: null, fruit: 'uma laranja' },
  { fromWeek: 17, label: 'Entre 17 e 18 semanas', text: 'O bebê cresce.', size: 'Mede cerca de 17 a 20 cm e pesa entre 200 e 250 gramas.', fruit: 'uma manga' },
  { fromWeek: 20, label: 'Entre 20 e 24 semanas', text: 'Os movimentos ficam mais perceptíveis, com períodos de atividade e descanso.', size: 'Mede cerca de 26 cm e pesa em média 500 gramas.', fruit: 'um mamão pequeno' },
  {
    fromWeek: 25,
    label: 'Entre 25 e 32 semanas',
    text: 'O bebê cresce bastante, ganha peso, tem maior desenvolvimento do cérebro e dos pulmões e acumula gordura, o que ajuda a manter a temperatura após o nascimento.',
    size: 'Mede cerca de 34 a 43 cm e pesa entre 1 e 2 kg.',
    fruit: 'um abacaxi',
  },
  {
    fromWeek: 33,
    label: 'Entre 33 e 36 semanas',
    text: 'O bebê já tem os órgãos quase prontos para funcionar fora do útero, especialmente os pulmões, e costuma ficar com a cabeça para baixo.',
    size: 'Mede aproximadamente 44 a 48 cm e pesa entre 2,3 e 2,8 kg.',
    fruit: 'um melão',
  },
  { fromWeek: 37, label: 'De 37 a 42 semanas', text: 'O bebê está pronto para nascer, com os órgãos totalmente desenvolvidos.', size: 'Mede cerca de 48 a 52 cm e pesa entre 3 e 4 kg.', fruit: 'uma melancia' },
];
