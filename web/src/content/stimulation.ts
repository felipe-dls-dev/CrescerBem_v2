// Como estimular o desenvolvimento da criança, por faixa de idade. O texto é o da seção "Estimulando o desenvolvimento da criança
// com afeto" da Caderneta de Saúde da Criança, Ministério da Saúde (12ª edição, 2018), páginas 19 a 22, só com ajuste de redação
// para caber numa frase por item. Nada aqui é meta de desenvolvimento: são sugestões de brincadeira e de cuidado.
// REVISÃO DE SAÚDE: pendente (veja docs/privacidade.md).

export const STIMULATION_SOURCE = 'Caderneta de Saúde da Criança, Ministério da Saúde (12ª edição, 2018), páginas 19 a 22';

export interface StimulationItem {
  text: string;
  /** É uma brincadeira ou atividade para fazer junto (entra na "ideia do dia"); senão, é um cuidado ou uma orientação. */
  play: boolean;
}

export interface StimulationBand {
  id: string;
  title: string;
  /** Idade inicial, em meses completos (inclusive). */
  from: number;
  /** Idade final, em meses completos (exclusive). */
  to: number;
  items: StimulationItem[];
}

export const STIMULATION_BANDS: StimulationBand[] = [
  {
    id: 'm0',
    title: 'Do nascimento até 2 meses',
    from: 0,
    to: 2,
    items: [
      { text: 'Converse com o bebê buscando contato visual (olhos nos olhos). Pode falar de forma carinhosa: é assim que começam as primeiras conversas.', play: true },
      { text: 'Mostre objetos coloridos a uns 30 cm de distância do bebê.', play: true },
      { text: 'Deite o bebê de barriga para baixo, com você por perto, e chame a atenção dele com brinquedos ou com a sua voz, para ele tentar levantar a cabeça.', play: true },
      { text: 'Preste atenção no choro: ele muda conforme o que o bebê sente (fome, frio ou calor, dor, necessidade de aconchego).', play: false },
      { text: 'A ligação entre a mãe e o bebê é muito importante neste começo e deve ser fortalecida.', play: false },
    ],
  },
  {
    id: 'm2',
    title: 'De 2 a 4 meses',
    from: 2,
    to: 4,
    items: [
      { text: 'Brinque com o bebê conversando e olhando para ele.', play: true },
      { text: 'Ofereça objetos para ele pegar e tocar com as mãos.', play: true },
      { text: 'Coloque o bebê de bruços, apoiado nos braços, e brinque conversando ou mostrando brinquedos à frente dele.', play: true },
      { text: 'Observe que o bebê brinca com a voz e tenta “conversar”, falando “aaa”, “rrr”.', play: false },
    ],
  },
  {
    id: 'm4',
    title: 'De 4 a 6 meses',
    from: 4,
    to: 6,
    items: [
      { text: 'Ofereça brinquedos a pequenas distâncias, para ele ter a chance de alcançá-los.', play: true },
      { text: 'Faça sons fora do alcance da vista do bebê, para ele tentar localizar de onde vem o som, virando a cabeça.', play: true },
      { text: 'Estimule-o a rolar, mudando de posição (de barriga para baixo para barriga para cima), com brinquedos, palmas e outros recursos.', play: true },
      { text: 'Ao oferecer algo (comida, brinquedo), espere um pouco para ver a reação dele. Assim ele aprende a expressar aceitação, prazer e desconforto.', play: false },
      { text: 'Acostume o bebê a dormir mais à noite.', play: false },
    ],
  },
  {
    id: 'm6',
    title: 'De 6 a 9 meses',
    from: 6,
    to: 9,
    items: [
      { text: 'Dê brinquedos fáceis de segurar, para a criança treinar passar de uma mão para a outra.', play: true },
      { text: 'Converse bastante, cante e use palavras que ela possa repetir (“dadá”, “papá”).', play: true },
      { text: 'Coloque a criança no chão (esteira, colchonete) para ela se sentar, se arrastar e engatinhar.', play: true },
      { text: 'Dê atenção, mostrando que você está atento aos pedidos dela. Nesta idade ela procura chamar a atenção e obter aprovação.', play: false },
    ],
  },
  {
    id: 'm9',
    title: 'De 9 meses a 1 ano',
    from: 9,
    to: 12,
    items: [
      { text: 'Brinque com músicas e gestos (bater palmas, dar tchau), pedindo a resposta da criança.', play: true },
      {
        text: 'Deixe ao alcance da criança, sempre com um adulto por perto, objetos pequenos como tampinhas ou uma bolinha de papel, para ela pegar com o movimento de pinça (dois dedinhos). Muito cuidado para ela não colocar esses objetos na boca, no nariz ou nos ouvidos.',
        play: true,
      },
      { text: 'Converse com a criança e use livros com figuras.', play: true },
      { text: 'Deixe a criança no chão para ela poder se levantar e andar se apoiando.', play: true },
    ],
  },
  {
    id: 'm12',
    title: 'De 1 ano a 1 ano e 3 meses',
    from: 12,
    to: 15,
    items: [
      { text: 'Estimule o uso das palavras no lugar de gestos, com rimas, músicas e sons comuns da fala.', play: true },
      { text: 'Ofereça objetos de tamanhos diferentes, para a criança aprender a encaixar um no outro e a retirar.', play: true },
      { text: 'Crie oportunidades para ela se locomover com segurança e aprender a andar sozinha.', play: true },
      { text: 'Seja firme e claro, mostrando o que pode e o que não pode fazer.', play: false },
      { text: 'Afaste-se por períodos curtos, para ela não ter medo da sua ausência.', play: false },
    ],
  },
  {
    id: 'm15',
    title: 'De 1 ano e 3 meses a 1 ano e 6 meses',
    from: 15,
    to: 18,
    items: [
      { text: 'Conte pequenas histórias, ouça música com a criança e dance com ela.', play: true },
      { text: 'Dê ordens simples, como “dá um beijo na mamãe” ou “bate palminha”.', play: true },
      { text: 'Dê papel e giz de cera grosso, para ela começar os rabiscos. Isso estimula a criatividade.', play: true },
      { text: 'Crie oportunidades para a criança andar para a frente e também para trás (puxando um carrinho, por exemplo).', play: true },
      { text: 'Continue sendo claro e firme, para ela aprender a ter limites.', play: false },
    ],
  },
  {
    id: 'm18',
    title: 'De 1 ano e 6 meses a 2 anos',
    from: 18,
    to: 24,
    items: [
      { text: 'Estimule a criança a colocar e tirar a própria roupa, no começo com ajuda.', play: true },
      { text: 'Ofereça brinquedos de encaixe, que possam ser empilhados, e mostre como fazer.', play: true },
      { text: 'Mostre figuras em livros e revistas, falando os nomes.', play: true },
      { text: 'Brinque de chutar bola (fazer gol).', play: true },
      { text: 'Nesta idade a criança começa a juntar palavras e a falar frases simples, mostra vontade própria, testa limites e fala muito a palavra “não”.', play: false },
    ],
  },
  {
    id: 'm24',
    title: 'De 2 anos a 2 anos e 6 meses',
    from: 24,
    to: 30,
    items: [
      { text: 'Estimule a criança a brincar com outras crianças.', play: true },
      { text: 'Continue estimulando a independência nas atividades do dia a dia: se alimentar, tomar banho e se vestir.', play: false },
      { text: 'Comece a estimular o controle de fezes e urina em clima de brincadeira, sem pressão e sem repreender. Aos poucos, estimule o uso do sanitário.', play: false },
    ],
  },
  {
    id: 'm30',
    title: 'De 2 anos e 6 meses a 3 anos',
    from: 30,
    to: 36,
    items: [
      { text: 'Converse bastante e peça para a criança comentar sobre as brincadeiras dela e os nomes dos amigos.', play: true },
      { text: 'Deixe a criança ter contato com livros infantis, revistas, papel, lápis e giz de cera. Leia, conte historinhas, brinque de desenhar, recortar figuras e fazer colagem.', play: true },
      { text: 'Mostre figuras de animais, peças de roupa e objetos da casa e peça para ela falar sobre eles: o que fazem, para que servem (por exemplo: “quem mia?”).', play: true },
      { text: 'Brinque com bola, pedindo que a criança jogue na sua direção: assim começa uma brincadeira com duas ou mais pessoas.', play: true },
    ],
  },
];

/** Orientação da caderneta sobre dúvidas no desenvolvimento ("Percebendo alterações no desenvolvimento"). */
export const STIMULATION_CONCERN = [
  'Observe como a criança reage ao contato com as pessoas e com o ambiente: se responde ao olhar, à conversa e ao toque de quem cuida dela.',
  'Se a criança não age como você espera e o desenvolvimento dela causa dúvida ou ansiedade na família, converse com o profissional de saúde sobre isso.',
  'Quanto mais cedo um problema é identificado e tratado, melhor o resultado.',
] as const;

export const STIMULATION_DISCLAIMER = 'São sugestões de brincadeira e de cuidado, não metas. Cada criança tem o seu ritmo, e o app não avalia o desenvolvimento. A idade considerada é a do nascimento.';
