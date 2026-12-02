// Marcos do desenvolvimento do nascimento a 1 ano e meio.
//
// Fonte: Caderneta da Criança, Ministério da Saúde, 7ª edição (2024), "Acompanhando o desenvolvimento",
// tabelas "Marcos do Desenvolvimento do Nascimento aos 6 Meses" (p. 81) e "dos 6 Meses a 1 Ano e Meio" (p. 82).
// Os nomes dos marcos e o "como observar" seguem o texto da caderneta (só foram corrigidas as crases, ex.: "à boca").
// A caderneta não separa por área (motor, linguagem...): só traz a faixa de idade, e diz que "ao final da
// faixa etária, a criança deve ter atingido todos os marcos previstos".
// Aguarda revisão do profissional de saúde.

export interface MilestoneDef {
  key: string;
  /** Nome do marco, como na caderneta. */
  text: string;
  /** "Como pesquisar" da caderneta: o que observar. */
  how: string;
}

export interface MilestoneBand {
  id: string;
  /** Faixa de idade em meses: de [from] até [to]. */
  from: number;
  to: number;
  title: string;
  items: MilestoneDef[];
}

export const MILESTONES_SOURCE = 'Caderneta da Criança, Ministério da Saúde (7ª edição, 2024), “Acompanhando o desenvolvimento”, p. 81 e 82.';

const band = (from: number, to: number, title: string, items: MilestoneDef[]): MilestoneBand => ({ id: `${from}-${to}`, from, to, title, items });

export const MILESTONE_BANDS: MilestoneBand[] = [
  band(0, 1, 'Do nascimento a 1 mês', [
    { key: 'n-postura', text: 'Postura: pernas e braços fletidos, cabeça lateralizada', how: 'Deite a criança em superfície plana, de costas, com a barriga para cima; observe se seus braços e pernas ficam flexionados e sua cabeça lateralizada.' },
    { key: 'n-rosto', text: 'Observa um rosto', how: 'Posicione seu rosto a aproximadamente 30 cm acima do rosto da criança. Observe se a criança olha para você, de forma evidente.' },
    { key: 'n-som', text: 'Reage ao som', how: 'Fique atrás da criança e bata palmas ou balance um chocalho a cerca de 30 cm de cada orelha da criança e observe se ela reage ao estímulo sonoro com movimentos nos olhos ou mudança da expressão facial.' },
    { key: 'n-cabeca', text: 'Eleva a cabeça', how: 'Coloque a criança de bruços (barriga para baixo) e observe se ela levanta a cabeça, desencosta o queixo da superfície, sem virar para um dos lados.' },
  ]),
  band(1, 2, 'De 1 a 2 meses', [
    { key: '1-sorri', text: 'Sorri quando estimulada', how: 'Sorria e converse com a criança; não lhe faça cócegas ou toque sua face. Observe se ela responde com um sorriso.' },
    { key: '1-maos', text: 'Abre as mãos', how: 'Observe se em alguns momentos a criança abre as mãos espontaneamente.' },
    { key: '1-sons', text: 'Emite sons', how: 'Observe se a criança emite algum som, que não seja choro. Caso não seja observado pergunte ao acompanhante se faz em casa.' },
    { key: '1-membros', text: 'Movimenta os membros', how: 'Observe se a criança movimenta ativamente os membros superiores e inferiores.' },
  ]),
  band(2, 4, 'De 2 a 4 meses', [
    { key: '2-social', text: 'Responde ativamente ao contato social', how: 'Fique à frente do bebê e converse com ele. Observe se ele responde com sorriso e emissão de sons como se estivesse “conversando” com você. Pode pedir que a mãe o faça.' },
    { key: '2-segura', text: 'Segura objetos', how: 'Ofereça um objeto tocando no dorso da mão ou dedos da criança. Esta deverá abrir as mãos e segurar o objeto pelo menos por alguns segundos.' },
    { key: '2-ri', text: 'Emite sons, ri alto', how: 'Fique à frente da criança e converse com ela. Observe se ela emite sons (gugu, eeee etc.), veja se ela ri emitindo sons (gargalhada).' },
    { key: '2-antebracos', text: 'Levanta a cabeça e apoia-se nos antebraços, de bruços', how: 'Coloque a criança de bruços, numa superfície firme. Chame sua atenção a frente com objetos ou seu rosto e observe se ela levanta a cabeça apoiando-se nos antebraços.' },
  ]),
  band(4, 6, 'De 4 a 6 meses', [
    { key: '4-busca', text: 'Busca ativa de objetos', how: 'Coloque um objeto ao alcance da criança (sobre a mesa ou na palma de sua mão) chamando sua atenção para ele. Observe se ela tenta alcançá-lo.' },
    { key: '4-boca', text: 'Leva objetos à boca', how: 'Ofereça um objeto na mão da criança e observe se ela o leva à boca.' },
    { key: '4-localiza', text: 'Localiza o som', how: 'Faça um barulho suave (sino, chocalho etc.) próximo à orelha da criança e observe se ela vira a cabeça em direção ao objeto que produziu o som. Repita no lado oposto.' },
    { key: '4-rola', text: 'Muda de posição (rola)', how: 'Coloque a criança em superfície plana de barriga para cima. Incentive-a a virar para a posição de bruços.' },
  ]),
  band(6, 9, 'De 6 a 9 meses', [
    { key: '6-esconde', text: 'Brinca de esconde-achou', how: 'Coloque-se à frente da criança e brinque de aparecer e desaparecer, atrás de um pano ou de outra pessoa. Observe se a criança faz movimentos para procurá-lo quando desaparece, como tentar puxar o pano ou olhar atrás da outra pessoa.' },
    { key: '6-transfere', text: 'Transfere objetos de uma mão para outra', how: 'Ofereça um objeto para que a criança segure. Observe se ela o transfere de uma mão para outra. Se não fizer, ofereça outro objeto e observe se ela transfere o primeiro para outra mão.' },
    { key: '6-silabas', text: 'Duplica sílabas', how: 'Observe se a criança fala “papá”, “dadá”, “mamã”. Se não o fizer, pergunte à mãe se o faz em casa.' },
    { key: '6-senta', text: 'Senta-se sem apoio', how: 'Coloque a criança numa superfície firme, ofereça-lhe um objeto para que ela segure e observe se ela fica sentada sem o apoio das mãos para equilibrar-se.' },
  ]),
  band(9, 12, 'De 9 a 12 meses', [
    { key: '9-imita', text: 'Imita gestos', how: 'Faça algum gesto conhecido pela criança como bater palmas ou dar tchau e observe se ela o imita. Caso ela não o faça, peça à mãe para estimulá-la.' },
    { key: '9-pinca', text: 'Faz pinça', how: 'Coloque próximo à criança um objeto pequeno ou uma bolinha de papel. Chame atenção da criança para que ela o pegue. Observe se ao pegá-lo ela usa o movimento de pinça, com qualquer parte do polegar associado ao indicador.' },
    { key: '9-jargao', text: 'Produz “jargão”', how: 'Observe se a criança produz uma conversação incompreensível consigo mesma, com você ou com a mãe (jargão). Caso não seja possível observar, pergunte se ela o faz em casa.' },
    { key: '9-apoio', text: 'Anda com apoio', how: 'Observe se a criança consegue dar alguns passos com apoio.' },
  ]),
  band(12, 15, 'De 12 a 15 meses', [
    { key: '12-quer', text: 'Mostra o que quer', how: 'A criança indica o que quer sem que seja por meio do choro, podendo ser por meio de palavras ou sons, apontando ou estendendo a mão para alcançar. Considerar a informação do acompanhante.' },
    { key: '12-blocos', text: 'Coloca blocos na caneca', how: 'Coloque três blocos e a caneca sobre a mesa, em frente à criança. Estimule-a a colocar os blocos dentro da caneca, por meio de demonstração e fala. Observe se a criança consegue colocar pelo menos um bloco dentro da caneca e soltá-lo.' },
    { key: '12-palavra', text: 'Diz uma palavra', how: 'Observe se durante o atendimento a criança diz pelo menos uma palavra que não seja nome de membros da família ou de animais de estimação. Considere a informação do acompanhante.' },
    { key: '12-anda', text: 'Anda sem apoio', how: 'Observe se a criança já anda bem, com bom equilíbrio, sem se apoiar.' },
  ]),
  band(15, 18, 'De 15 a 18 meses', [
    { key: '15-colher', text: 'Usa colher ou garfo', how: 'A criança usa colher ou garfo, derramando pouco fora da boca. Considere a informação do acompanhante.' },
    { key: '15-torre', text: 'Constrói torre de 2 cubos', how: 'Observe se a criança consegue colocar um cubo sobre o outro sem que ele caia ao retirar sua mão.' },
    { key: '15-palavras', text: 'Fala 3 palavras', how: 'Observe se durante o atendimento a criança diz três palavras que não sejam nome de membros da família ou de animais de estimação. Considere a informação do acompanhante.' },
    { key: '15-tras', text: 'Anda para trás', how: 'Peça à criança para abrir uma porta ou gaveta e observe se ela dá dois passos para trás sem cair.' },
  ]),
];

export const ALL_MILESTONES: (MilestoneDef & { band: MilestoneBand })[] = MILESTONE_BANDS.flatMap((b) => b.items.map((i) => ({ ...i, band: b })));

export const MILESTONES_INTRO =
  'Cada criança tem o seu ritmo. A Caderneta da Criança (Ministério da Saúde) espera que, ao final de cada faixa de idade, a criança tenha alcançado os marcos dela. Marque aqui quando cada um acontecer. Se algum marco da faixa ainda não apareceu, leve esta lista ao pediatra na próxima consulta: quem avalia o desenvolvimento é ele.';

export const MILESTONES_PRETERM_NOTE =
  'Como o bebê nasceu com menos de 37 semanas, a faixa atual usa a idade corrigida, como a caderneta orienta para bebês prematuros.';
