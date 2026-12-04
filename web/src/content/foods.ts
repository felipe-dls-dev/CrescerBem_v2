// Catálogo de alimentos da introdução alimentar, por grupo.
//
// Fonte: Guia Alimentar para Crianças Brasileiras Menores de 2 Anos, Ministério da Saúde, 2019 (Brasília).
// Os grupos e os exemplos de alimentos seguem as seções "Grupo dos cereais", "Grupo das raízes e tubérculos",
// "Grupo dos feijões (leguminosas)", "Grupo dos legumes e verduras", "Grupo das frutas", "Grupo das carnes e ovos",
// "Grupo dos leites e queijos" e "Grupo de amendoim, castanhas e nozes". Os cuidados de cada grupo são o que o próprio
// guia diz nessas seções (reescritos em frases curtas). O guia não traz lista de "alimentos alergênicos" nem "dias de
// observação" para alimento novo: por isso o app não inventa nenhum. O que o guia diz sobre alergia está em
// FOODS_ALLERGY_TEXT, quase palavra por palavra.
// Aguarda revisão do profissional de saúde.

export interface FoodDef {
  /** Nome mostrado. */
  name: string;
  /** Outros nomes pelos quais a mãe pode ter escrito (a busca ignora acento e maiúsculas). */
  aliases?: string[];
  /** Mostrar um aviso de alergia ao lado do nome (só quando o guia diz que o alimento causa alergia). */
  allergyNote?: boolean;
}

export interface FoodGroup {
  key: string;
  title: string;
  /** Tipo de refeição a pré-selecionar ao anotar um alimento deste grupo. */
  feedingType: 'FRUIT' | 'SOLID_MEAL';
  foods: FoodDef[];
  /** O que o guia diz sobre este grupo, em frases curtas. */
  care: string[];
}

export const FOODS_SOURCE = 'Guia Alimentar para Crianças Brasileiras Menores de 2 Anos (Ministério da Saúde, 2019)';

export const FOODS_INTRO =
  'A partir dos 6 meses, o leite materno deve ser mantido, novos alimentos devem ser oferecidos e uma diversidade de cores, sabores, texturas e cheiros deve ser apresentada à criança.';

/** O que o guia diz sobre alergia (na seção sobre amamentação). */
export const FOODS_ALLERGY_TEXT = [
  'O alimento ingerido pela mãe que mais causa alergia na criança é o leite de vaca, mas outros alimentos também podem causar alergia.',
  'Presença de sangue nas fezes, refluxo e irritabilidade são alguns dos sinais de alergia na criança. Nesses casos, o mais importante é procurar o médico para o devido diagnóstico e tratamento.',
];

const f = (name: string, aliases: string[] = [], allergyNote = false): FoodDef => ({ name, aliases, allergyNote });

export const FOOD_GROUPS: FoodGroup[] = [
  {
    key: 'cereais',
    title: 'Cereais',
    feedingType: 'SOLID_MEAL',
    foods: [f('Arroz'), f('Arroz integral'), f('Aveia'), f('Centeio'), f('Milho'), f('Trigo'), f('Macarrão', ['massa', 'massas'])],
    care: [
      'Pães com poucos ingredientes (farinha de trigo, água, sal e levedura) podem ser dados em pequena quantidade. Os pães industrializados costumam ser ultraprocessados: leia a lista de ingredientes.',
    ],
  },
  {
    key: 'raizes',
    title: 'Raízes e tubérculos',
    feedingType: 'SOLID_MEAL',
    foods: [f('Batata', ['batata inglesa']), f('Batata-doce'), f('Batata-baroa', ['mandioquinha', 'batata salsa']), f('Cará'), f('Inhame'), f('Mandioca', ['aipim', 'macaxeira'])],
    care: ['Podem ser só cozidos ou entrar em purês, massas caseiras e farofas. Batata chips, batata palha e purê pronto são ultraprocessados e não devem ser oferecidos.'],
  },
  {
    key: 'feijoes',
    title: 'Feijões (leguminosas)',
    feedingType: 'SOLID_MEAL',
    foods: [f('Feijão'), f('Ervilha'), f('Grão-de-bico'), f('Soja'), f('Lentilha')],
    care: [
      'Pedaços de casca de feijão nas fezes são normais e não são motivo para deixar de oferecer o feijão (nem para dar só o caldo). Gases com feijão também não são motivo para deixar de oferecê-lo: deixar o feijão de molho antes de cozinhar ajuda.',
      'A partir dos 8 meses, a família pode observar se a criança já aceita o grão inteiro, sem amassar.',
    ],
  },
  {
    key: 'legumes',
    title: 'Legumes e verduras',
    feedingType: 'SOLID_MEAL',
    foods: [
      f('Abóbora', ['jerimum']),
      f('Abobrinha'),
      f('Berinjela'),
      f('Beterraba'),
      f('Cenoura'),
      f('Chuchu'),
      f('Ervilha-torta'),
      f('Jiló'),
      f('Maxixe'),
      f('Pepino'),
      f('Pimentão'),
      f('Quiabo'),
      f('Tomate'),
      f('Vagem'),
      f('Acelga'),
      f('Agrião'),
      f('Alface'),
      f('Almeirão'),
      f('Beldroega'),
      f('Brócolis'),
      f('Catalonha'),
      f('Chicória'),
      f('Couve'),
      f('Couve-flor'),
      f('Espinafre'),
      f('Jambu'),
      f('Mostarda'),
      f('Ora-pro-nóbis'),
      f('Repolho'),
      f('Taioba'),
    ],
    care: [
      'Legumes e verduras, nas mais diversas formas de preparo, devem ser oferecidos às crianças. Crus, só depois de higienizados e na consistência adequada: os mais duros podem ser oferecidos ralados ou em tirinhas conforme a criança cresce.',
      'A criança aceita mais quando a família também come. Verduras costumam ser menos aceitas, principalmente porque não costumam ser oferecidas.',
    ],
  },
  {
    key: 'frutas',
    title: 'Frutas',
    feedingType: 'FRUIT',
    foods: [
      f('Abacate'),
      f('Abacaxi'),
      f('Abiu'),
      f('Açaí'),
      f('Acerola'),
      f('Ameixa'),
      f('Amora'),
      f('Araçá'),
      f('Banana'),
      f('Cajá'),
      f('Caju'),
      f('Caqui'),
      f('Carambola'),
      f('Cereja'),
      f('Cupuaçu'),
      f('Figo'),
      f('Goiaba'),
      f('Graviola'),
      f('Jabuticaba'),
      f('Jaca'),
      f('Jenipapo'),
      f('Laranja'),
      f('Tangerina', ['bergamota', 'mexerica']),
      f('Lima'),
      f('Maçã'),
      f('Manga'),
      f('Mangaba'),
      f('Mamão'),
      f('Maracujá'),
      f('Melancia'),
      f('Melão'),
      f('Morango'),
      f('Pequi'),
      f('Pera', ['pêra']),
      f('Pêssego'),
      f('Pitanga'),
      f('Pomelo'),
      f('Romã'),
      f('Umbu'),
      f('Uva'),
    ],
    care: [
      'Todas as frutas podem ser oferecidas. Como as vitaminas e minerais variam de uma fruta para outra, é bom variar. As frutas devem ser oferecidas sem açúcar.',
      'Podem ser raspadas, amassadas com garfo ou em pedaços para a criança segurar com as mãos. Frutas pequenas ou com caroço, como uva e acerola, exigem mais atenção porque podem provocar engasgo: retire as sementes e corte em pedaços bem pequenos.',
      'Açaí: fique atento à origem, porque há risco de contaminação pelo parasita que transmite a doença de Chagas; o açaí deve ser branqueado ou pasteurizado.',
      'O guia recomenda não oferecer suco de fruta para criança menor de 1 ano, mesmo o feito só com a fruta: a fruta em pedaços é melhor.',
    ],
  },
  {
    key: 'carnes',
    title: 'Carnes e ovos',
    feedingType: 'SOLID_MEAL',
    foods: [
      f('Carne bovina', ['carne de boi', 'carne moida', 'boi', 'bovina']),
      f('Carne de porco', ['porco', 'suina', 'suino']),
      f('Frango', ['galinha', 'ave', 'aves']),
      f('Outras carnes (cordeiro, cabrito, coelho)', ['cordeiro', 'cabrito', 'coelho', 'bufalo']),
      f('Peixe', ['pescado', 'pescados']),
      f('Frutos do mar', ['camarao', 'marisco']),
      f('Ovo', ['ovos', 'gema', 'clara']),
      f('Fígado'),
      f('Outras vísceras (coração, moela, bucho)', ['coracao', 'moela', 'bucho', 'visceras', 'miudos']),
    ],
    care: [
      'Durante muito tempo se recomendou evitar carne de porco, peixe e clara de ovo no primeiro ano de vida. O guia diz que hoje já se sabe que eles não fazem mal à criança e que são boas fontes de nutrientes: a oferta desses alimentos está liberada a partir dos 6 meses.',
      'Carnes e ovos devem estar bem cozidos, nunca malpassados ou crus. No peixe, o principal cuidado é retirar com atenção todas as espinhas.',
    ],
  },
  {
    key: 'leites',
    title: 'Leites e queijos',
    feedingType: 'SOLID_MEAL',
    foods: [f('Leite de vaca', ['leite de cabra', 'leite de outros animais'], true), f('Iogurte natural', ['iogurte']), f('Coalhada'), f('Queijo')],
    care: [
      'O alimento desse grupo mais importante para a criança menor de 2 anos é o leite materno. Para quem é amamentada, não é necessário oferecer leite de vaca, de outros animais ou fórmulas infantis.',
      'Iogurtes devem ser naturais, sem açúcar. Achocolatado, iogurte adoçado ou colorido, bebidas lácteas e queijos tipo cheddar ou fundido são ultraprocessados e não devem ser oferecidos.',
    ],
  },
  {
    key: 'oleaginosas',
    title: 'Amendoim, castanhas e nozes',
    feedingType: 'SOLID_MEAL',
    foods: [f('Amêndoa'), f('Amendoim'), f('Avelã'), f('Castanha-de-caju'), f('Castanha-do-pará'), f('Castanha-de-baru'), f('Noz-pecã'), f('Pistache')],
    care: [
      'Por serem duros, podem causar engasgo e sufocamento: não são seguros inteiros. Triturados ou bem picados, podem ser oferecidos à criança.',
      'Castanhas com cobertura açucarada ou salgada não devem ser dadas, por causa do açúcar e do excesso de sal.',
    ],
  },
];

/** O que o guia manda não oferecer, para a criança menor de 2 anos. */
export const FOODS_AVOID: { title: string; text: string }[] = [
  { title: 'Açúcar', text: 'Nos dois primeiros anos de vida, frutas e bebidas não devem ser adoçadas com nenhum tipo de açúcar (branco, mascavo, de coco, melado, rapadura, xarope de milho). Adoçante também não é recomendado.' },
  { title: 'Mel', text: 'Não é recomendado oferecer mel à criança menor de 2 anos: ele tem os mesmos componentes do açúcar e há risco de contaminação por uma bactéria associada ao botulismo, a que a criança menor de 1 ano é menos resistente.' },
  { title: 'Pipoca', text: 'Não é seguro oferecer pipoca à criança menor de 2 anos: as cascas aumentam o risco de engasgo e sufocamento.' },
  { title: 'Ultraprocessados', text: 'Biscoitos recheados, salgadinhos, refrigerantes, sucos de caixinha, macarrão instantâneo, embutidos e outros ultraprocessados não devem ser oferecidos à criança.' },
  { title: 'Café, chá preto, mate, chocolate e refrigerante de cola', text: 'Têm cafeína, que é estimulante e pode deixar a criança agitada, e reduzem a absorção do cálcio. Não devem ser oferecidos.' },
];
