// Plano de parto: as opções que a mãe pode marcar, com o texto do modelo da Caderneta Brasileira da Gestante.
//
// Fonte: Caderneta Brasileira da Gestante, Ministério da Saúde, 2026, seção 5.1.4 "Preparando-se para o parto" (o modelo de
// plano de parto: "durante o trabalho de parto", "durante o parto", "cuidados iniciais do bebê", "caso seja necessária uma
// cesariana" e as opções finais) e seção 5.1.1 "Planejando o parto" (o que se pode incluir). As frases são as da caderneta,
// em primeira pessoa; o agrupamento das três últimas opções é do app. Nada foi acrescentado.
// Aguarda revisão do profissional de saúde.

export interface BirthPlanOption {
  key: string;
  text: string;
}

export interface BirthPlanGroup {
  key: string;
  title: string;
  options: BirthPlanOption[];
}

export const BIRTH_PLAN_SOURCE = 'Caderneta Brasileira da Gestante (Ministério da Saúde, 2026), seções 5.1.1 e 5.1.4';

/** O aviso da caderneta sobre o que é o plano de parto. */
export const BIRTH_PLAN_NOTE = 'O plano de parto é uma carta de intenções. Ele pode ser ajustado conforme a evolução do trabalho de parto e as condições de saúde da gestante e do bebê. Caso seja necessária alguma intervenção, a equipe de saúde deve informar e dialogar sobre os motivos. Não é um contrato e pode ser revisto a qualquer momento.';

const o = (key: string, text: string): BirthPlanOption => ({ key, text });

export const BIRTH_PLAN_GROUPS: BirthPlanGroup[] = [
  {
    key: 'labor',
    title: 'Durante o trabalho de parto',
    options: [
      o('labor-move', 'Desejo ter liberdade para movimentação.'),
      o('labor-equipment', 'Caso esteja disponível, gostaria de usar equipamentos como bola, banqueta (banquinho) e barras.'),
      o('labor-pics', 'Caso esteja disponível, gostaria de usar alguma das Práticas Integrativas e Complementares em Saúde (Pics), como aromaterapia, massagem, musicoterapia, auriculoterapia.'),
      o('labor-food', 'Desejo ter liberdade para me alimentar e tomar líquidos conforme minha vontade.'),
      o('labor-info', 'Desejo informações sobre o que vai acontecer/está acontecendo comigo durante o trabalho de parto.'),
      o('labor-monitor', 'Gostaria que a monitorização do meu bebê seja realizada nos intervalos adequados e preferencialmente na posição mais confortável para mim.'),
      o('labor-oxytocin', 'Caso seja necessário o uso de ocitocina ou outras medicações, peço que seja esclarecido e justificado o motivo, assim como explicados seus riscos e benefícios.'),
      o('labor-pain', 'Gostaria de receber medidas para alívio da dor como: massagem, exercícios pélvicos, banho quente, analgesia epidural e/ou raquianestesia, entre outras.'),
      o('labor-touch', 'Solicito a realização apenas dos exames de toque vaginal estritamente necessários.'),
      o('labor-notplanned', 'Estou ciente de que o trabalho de parto pode não se desenvolver como planejado. Caso isso aconteça, desejo receber informações em consulta com profissionais de saúde sobre todas as possibilidades relativas ao meu caso.'),
    ],
  },
  {
    key: 'birth',
    title: 'Durante o parto',
    options: [
      o('birth-position', 'Quero ter liberdade para escolher a posição em que desejo ter o bebê.'),
      o('birth-skin', 'Desejo que meu bebê seja colocado imediatamente em meu colo após o parto, e que permaneça em contato pele a pele comigo por pelo menos uma hora, garantindo a liberdade para amamentar.'),
      o('birth-episiotomy', 'Gostaria que não fosse realizada a episiotomia (corte realizado na região entre a vagina e o ânus). Quanto ao rompimento da bolsa amniótica, se necessário, desejo que eu e meu acompanhante tenhamos informações prévias sobre a realização do procedimento.'),
      o('birth-push', 'Desejo realizar força somente durante as contrações e de forma espontânea, em vez de ser conduzida durante o período expulsivo.'),
    ],
  },
  {
    key: 'baby',
    title: 'Cuidados iniciais do bebê',
    options: [
      o('baby-info', 'Desejo ser informada e orientada sobre os procedimentos a serem realizados no bebê após o nascimento.'),
      o('baby-stays', 'Desejo que o bebê permaneça todo tempo no quarto de parto comigo, mesmo durante exames e avaliações.'),
      o('baby-companion', 'Caso o bebê necessite de atendimento em outro espaço, meu (minha) acompanhante deverá acompanhá-lo todo tempo.'),
      o('baby-special', 'Caso eu ou o bebê precisemos de cuidados especiais após o nascimento, desejo receber informações compreensíveis e, sempre que possível, manter contato com meu bebê.'),
      o('baby-explain', 'Desejo receber explicações antes da realização de procedimentos com o bebê, sempre que possível.'),
    ],
  },
  {
    key: 'cesarean',
    title: 'Caso seja necessária uma cesariana',
    options: [
      o('cs-reasons', 'Desejo receber explicações compreensíveis sobre os motivos da indicação.'),
      o('cs-companion', 'Desejo que meu (minha) acompanhante esteja presente, se possível.'),
      o('cs-skin', 'Desejo contato pele a pele na sala de parto, se houver condições clínicas.'),
      o('cs-breastfeed', 'Desejo amamentar na primeira hora de vida, se possível.'),
      o('cs-baby-stays', 'Desejo que o bebê permaneça comigo após o nascimento, se não houver contraindicação.'),
      o('cs-postop', 'Desejo receber informações compreensíveis sobre os cuidados pós-operatórios.'),
    ],
  },
  {
    key: 'after',
    title: 'Placenta, contracepção e privacidade',
    options: [
      o('after-placenta', 'Desejo aguardar expulsão espontânea da placenta. Caso seja necessário adotar manejo ativo, desejo ser esclarecida e consultada previamente.'),
      o('after-contraception', 'Desejo iniciar método contraceptivo logo após a saída da placenta.'),
      o('after-privacy', 'Desejo que minha privacidade seja respeitada (porta fechada, menos pessoas circulando e receber explicações compreensíveis).'),
    ],
  },
];

/** Todas as chaves de opção do modelo. */
export const BIRTH_PLAN_KEYS: string[] = BIRTH_PLAN_GROUPS.flatMap((g) => g.options.map((x) => x.key));
