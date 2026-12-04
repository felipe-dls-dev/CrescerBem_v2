// Pós-parto (puerpério): o que a Caderneta Brasileira da Gestante diz sobre o corpo, os sinais de alerta, a amamentação, as
// emoções e o planejamento reprodutivo. O app NÃO acrescenta nada: o texto é o da caderneta, em frases curtas, e o app não
// diagnostica nem diz o que fazer além do que a caderneta diz (procurar o serviço de saúde). Aguarda revisão do profissional de saúde.
//
// Fonte: Caderneta Brasileira da Gestante, Ministério da Saúde, 2026: seção 4.1.4 (consultas no puerpério), 6.1 (seu corpo
// após o parto), 6.2 (sinais de alerta), 6.4 (amamentação), 6.5 (plano de pós-parto), 6.6 (planejamento sexual e
// reprodutivo) e 6.8 (emoções e saúde mental no pós-parto).

export const POSTPARTUM_SOURCE = 'Caderneta Brasileira da Gestante (Ministério da Saúde, 2026), Parte VI "Puerpério"';

export interface PostpartumBlock {
  title: string;
  /** Frases curtas, uma por item. */
  items: string[];
  /** Frase que vem antes da lista. */
  intro?: string;
}

/** 6.2: "Procure um serviço de saúde imediatamente se apresentar qualquer um dos sinais a seguir." */
export const ALERT_INTRO = 'Durante o puerpério, é importante estar atenta aos sinais do corpo. Procure um serviço de saúde imediatamente se apresentar qualquer um dos sinais a seguir.';

export const ALERT_SIGNS: PostpartumBlock[] = [
  {
    title: 'Sangramento e infecção',
    items: [
      'Sangramento intenso que encharca o absorvente rapidamente ou sangramento com mau cheiro.',
      'Febre (temperatura igual ou maior a 37,8 °C).',
      'Dor forte e persistente no abdome, na pelve, na cicatriz da cesariana ou nos pontos do períneo.',
      'Sinais de infecção: vermelhidão, inchaço, dor local, secreção ou mau cheiro na ferida operatória ou no períneo.',
    ],
  },
  {
    title: 'Pressão, circulação e respiração',
    items: [
      'Dor de cabeça forte ou diferente do habitual.',
      'Alterações na visão (embaçada, pontos luminosos, escurecimento).',
      'Inchaço repentino no rosto, mãos ou pernas.',
      'Pressão arterial elevada, medida ou suspeita.',
      'Dor no peito, falta de ar, palpitações ou sensação de desmaio.',
      'Dor, calor ou inchaço em uma das pernas, especialmente na panturrilha.',
    ],
  },
  {
    title: 'Estado geral e neurológico',
    items: ['Mal-estar intenso, tontura ou desmaio.', 'Convulsões.', 'Diminuição importante da urina, dificuldade ou dor para urinar.'],
  },
  {
    title: 'Saúde mental e emocional',
    items: ['Tristeza intensa, ansiedade excessiva, confusão mental, pensamentos de machucar a si mesma ou ao bebê, ou dificuldade para cuidar de si ou do bebê.'],
  },
];

/** 6.1: mudanças comuns no corpo. */
export const COMMON_CHANGES: PostpartumBlock = {
  title: 'O que é comum nos primeiros dias',
  intro: 'Após o parto, o corpo inicia um processo natural de recuperação. Muitas mudanças são esperadas, enquanto outras podem indicar a necessidade de atenção e acompanhamento pela equipe de saúde.',
  items: [
    'Sangramento vaginal (lóquios): é normal nos primeiros dias e vai diminuindo com o tempo, podendo durar cerca de 42 dias.',
    'Cólicas leves: o útero está se contraindo para voltar ao tamanho normal. Geralmente duram alguns dias.',
    'Sensibilidade, inchaço ou endurecimento das mamas: nos primeiros dias, é comum que as mamas fiquem mais cheias, quentes, sensíveis ou endurecidas, especialmente quando o leite começa a ser produzido.',
    'Dor ou desconforto na região dos pontos ou da cirurgia: é comum nos primeiros dias. Dor intensa ou que não melhora ao longo dos dias não é esperada e pode indicar necessidade de avaliação.',
    'Cansaço físico e alterações no sono.',
    'Medo ou dificuldade para evacuar nos primeiros dias, principalmente se houve pontos, dor na região anal ou hemorroidas.',
    'Ardência ao urinar: pode ocorrer nos primeiros dias. Procure um serviço de saúde se a ardência persistir, piorar ou vier acompanhada de dor intensa ou febre.',
  ],
};

export const CARE_TIPS: PostpartumBlock = {
  title: 'Cuidados importantes',
  items: [
    'Observe as mamas diariamente.',
    'Mantenha a pele limpa e seca.',
    'Evite roupas ou sutiãs muito apertados.',
    'Procure um serviço de saúde se sentir dor intensa, vermelhidão, febre ou áreas endurecidas dolorosas: você pode estar com alguma alteração na mama e é preciso agir rápido.',
    'Descanse sempre que possível.',
    'Mantenha uma alimentação adequada e boa hidratação.',
    'Cuide da higiene íntima e das cicatrizes, se houver.',
    'Aceite ajuda da parceria, da família ou de pessoas de apoio.',
  ],
};

/** 6.4: amamentação. */
export const BREASTFEEDING: PostpartumBlock[] = [
  {
    title: 'Dificuldades comuns no início',
    intro: 'O leite humano é um alimento importante para a criança e, quando possível, é recomendado até os dois anos ou mais, sendo idealmente exclusivo até os seis meses de vida. Cada experiência de amamentação é única e deve ser respeitada. Nem todas as mães conseguem ou desejam amamentar, e pedir ajuda não é sinal de fracasso, mas de cuidado.',
    items: [
      'Dor ou desconforto ao amamentar.',
      'Rachaduras, feridas ou machucados nos mamilos.',
      'Mamas muito cheias, endurecidas ou doloridas.',
      'Insegurança sobre a quantidade de leite.',
      'Cansaço físico e emocional.',
    ],
  },
  {
    title: 'Quando procurar a UBS ou um serviço de referência',
    intro: 'Essas situações são frequentes no início e, na maioria das vezes, têm solução com orientação e apoio adequados. Ajustes na pega e na posição do bebê podem fazer muita diferença.',
    items: ['Houver dor intensa ou persistente ao amamentar.', 'Surgirem feridas, vermelhidão, endurecimento das mamas ou febre.', 'Aparecerem dúvidas sobre a alimentação do bebê.', 'Se sentir insegurança, muito cansaço ou sobrecarga.'],
  },
];

export const BREASTFEEDING_SUPPORT = 'Também é possível contar com o apoio da Rede de Bancos de Leite Humano, caso esteja disponível na sua região.';

/** 6.8: emoções e saúde mental. */
export const EMOTIONS_INTRO =
  'Após o parto, é comum que a atenção se concentre no bebê, mas o cuidado com você e com a forma como está se sentindo é igualmente importante. Podem surgir emoções diversas e até contraditórias, como alegria, medo, insegurança, dúvidas e ansiedade. Sentir cansaço, insegurança ou dificuldade não é fracasso.';

export const EMOTIONAL_ALERTS: PostpartumBlock = {
  title: 'Sinais de alerta emocionais',
  intro: 'Procure um serviço de saúde se perceber:',
  items: [
    'Tristeza intensa ou que não melhora.',
    'Ansiedade forte ou medo constante.',
    'Irritabilidade excessiva.',
    'Sentimento de desespero ou de que as coisas não vão melhorar.',
    'Mudanças bruscas de comportamento.',
    'Dificuldade de criar vínculo com o bebê.',
    'Isolamento ou falta de apoio.',
    'Sensação de culpa intensa ou incapacidade.',
    'Falta de planos para o futuro ou projetos de vida.',
    'Pensamentos de desvalorização da vida, vontade de se machucar.',
    'Uso frequente de álcool ou outras substâncias.',
    'Que está vivendo uma situação de violência.',
  ],
};

export const BABY_BLUES =
  'Baby blues: caracteriza-se por tristeza leve, choro fácil e maior sensibilidade emocional nos primeiros dias após o parto. É comum, transitório e, na maioria dos casos, melhora espontaneamente.';
export const POSTPARTUM_DEPRESSION =
  'Depressão pós-parto: envolve tristeza intensa e persistente, desânimo, sentimentos de culpa excessiva, ansiedade importante ou dificuldade para cuidar de si ou do bebê. Nesses casos, é necessário buscar acompanhamento em saúde mental e apoio multiprofissional.';
export const MEDICATION_NOTE = 'Se você já utilizava medicação ou realizava acompanhamento em saúde mental antes da gestação ou do parto, não interrompa o tratamento por conta própria. Converse com a equipe de saúde.';
export const MENTAL_HEALTH_ASK_FOR_HELP = 'O SUS oferece cuidado em saúde mental de forma gratuita, na UBS e em outros serviços da rede. Tudo começa com uma conversa, um espaço de escuta e sem julgamentos. Pedir ajuda é um direito.';

/** 6.5: o que conversar com a equipe antes de preencher o plano de pós-parto. */
export const POSTPARTUM_PLAN_TOPICS: PostpartumBlock = {
  title: 'Para conversar com a equipe de saúde',
  intro: 'O plano de pós-parto é um espaço para ajudar você e sua família a se organizarem para esse período, que vem cheio de mudanças no corpo, nas emoções e na rotina. Pode ser preenchido ainda na gestação e revisado depois do nascimento. Antes de preencher, converse com a equipe de saúde sobre:',
  items: [
    'Mudanças no corpo: o que é esperado e o que merece atenção.',
    'Emoções no pós-parto: é comum se sentir cansada, confusa ou sensível.',
    'Sinais de alerta: que sinais indicam que algo não está bem e quando procurar ajuda.',
    'Alimentação e hidratação, especialmente durante a amamentação.',
    'Cuidados com o corpo e recuperação: pontos, sangramento e o corpo após o parto.',
    'Sexualidade: quando retomar a vida sexual e que cuidados são importantes.',
    'Planejamento reprodutivo: que métodos podem ser usados no pós-parto e durante a amamentação.',
    'Amamentação e cuidados com o bebê.',
  ],
};

/** 6.6: contracepção no pós-parto. */
export const CONTRACEPTION: PostpartumBlock = {
  title: 'Planejamento sexual e reprodutivo',
  intro: 'O direito à informação sobre métodos contraceptivos e planejamento sexual e reprodutivo continua no pós-parto. É um momento importante para conversar com a equipe de saúde e escolher, com tranquilidade, o método mais adequado para você. Algumas possibilidades:',
  items: [
    'Métodos baseados nas mudanças do corpo, como a observação do ciclo.',
    'Métodos reversíveis de longa duração (Larc), como DIU e implantes.',
    'Métodos comportamentais, incluindo a amenorreia lactacional.',
    'Métodos de barreira, como preservativos (interno e externo).',
    'Métodos hormonais, em suas diferentes formas.',
  ],
};

/** 4.1.4: consultas no puerpério. */
export const POSTPARTUM_VISITS_NOTE =
  'No puerpério (pós-parto), o cuidado deve continuar. A caderneta recomenda pelo menos duas consultas, sendo uma na primeira semana após a saída da maternidade e outra em torno de 30 dias após o parto. As datas são sugestões: ajuste para as que a sua UBS marcar.';
