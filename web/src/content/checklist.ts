// Sugestões para o checklist da maternidade e do enxoval. São itens comuns, não uma regra:
// cada maternidade costuma ter a sua lista e a mãe pode tirar, trocar e acrescentar itens.

import type { ChecklistList } from '../domain/types';

export interface ChecklistSuggestion {
  key: string;
  text: string;
}

export interface ChecklistListDef {
  list: ChecklistList;
  title: string;
  hint?: string;
  items: ChecklistSuggestion[];
}

export const CHECKLIST_DEFS: ChecklistListDef[] = [
  {
    list: 'DOCUMENTS',
    title: 'Documentos',
    hint: 'Deixe tudo junto numa pasta, fácil de pegar.',
    items: [
      { key: 'docs-id', text: 'Documento de identidade com foto (o seu e o de quem for acompanhar)' },
      { key: 'docs-caderneta', text: 'Caderneta da Gestante, com o pré-natal em dia' },
      { key: 'docs-exames', text: 'Exames do pré-natal e ultrassons' },
      { key: 'docs-sus', text: 'Cartão do SUS (e do plano de saúde, se tiver)' },
      { key: 'docs-plano', text: 'Plano de parto, se você fez um' },
      { key: 'docs-sangue', text: 'Cartão ou resultado do tipo sanguíneo' },
    ],
  },
  {
    list: 'MOTHER_BAG',
    title: 'Mala da mãe',
    hint: 'A maternidade costuma ter uma lista própria: confira com a sua.',
    items: [
      { key: 'mae-camisolas', text: 'Camisolas ou roupas confortáveis, de abrir na frente para amamentar' },
      { key: 'mae-absorventes', text: 'Absorventes grandes, próprios para depois do parto' },
      { key: 'mae-calcinhas', text: 'Calcinhas (descartáveis ou de algodão)' },
      { key: 'mae-sutia', text: 'Sutiã de amamentação' },
      { key: 'mae-chinelo', text: 'Chinelo e meias' },
      { key: 'mae-higiene', text: 'Itens de higiene (escova e creme dental, sabonete, xampu, toalha)' },
      { key: 'mae-lanche', text: 'Garrafa de água e um lanche leve' },
      { key: 'mae-carregador', text: 'Carregador do celular' },
      { key: 'mae-saida', text: 'Roupa confortável para a volta para casa' },
    ],
  },
  {
    list: 'BABY_BAG',
    title: 'Mala do bebê',
    items: [
      { key: 'bebe-bodies', text: 'Bodies e macacões do tamanho recém-nascido' },
      { key: 'bebe-meias', text: 'Meias, luvas e touca' },
      { key: 'bebe-manta', text: 'Manta ou cobertor leve' },
      { key: 'bebe-fraldas', text: 'Fraldas de recém-nascido' },
      { key: 'bebe-saida', text: 'Roupa para a saída da maternidade' },
      { key: 'bebe-cadeirinha', text: 'Cadeirinha para levar o bebê de carro (a lei exige o dispositivo de retenção)' },
    ],
  },
  {
    list: 'HOME',
    title: 'Casa e enxoval',
    items: [
      { key: 'casa-berco', text: 'Lugar seguro para o bebê dormir: berço ou moisés com colchão firme, sem travesseiro, protetor ou brinquedos dentro' },
      { key: 'casa-roupas', text: 'Roupinhas lavadas e separadas' },
      { key: 'casa-banho', text: 'Banheira e toalhas' },
      { key: 'casa-troca', text: 'Lugar para trocar fraldas' },
      { key: 'casa-higiene', text: 'Fraldas, lenços ou algodão, pomada para assaduras' },
      { key: 'casa-termometro', text: 'Termômetro' },
      { key: 'casa-carrinho', text: 'Carrinho ou outro jeito de passear' },
      { key: 'casa-contatos', text: 'Telefones à mão: maternidade, pediatra e a sua equipe do pré-natal' },
    ],
  },
  {
    list: 'WORK',
    title: 'Volta ao trabalho',
    hint: 'Itens para organizar a volta com calma. Tire o que não serve para você.',
    items: [
      { key: 'work-care', text: 'Definir quem vai cuidar do bebê enquanto você trabalha: creche, escola ou cuidador' },
      { key: 'work-adapt', text: 'Combinar o período de adaptação do bebê com quem vai cuidar dele' },
      { key: 'work-pump', text: 'Combinar com o trabalho um local e horários para ordenhar o leite' },
      { key: 'work-stock', text: 'Montar o estoque de leite (veja Ordenha e estoque)' },
      { key: 'work-offer', text: 'Combinar com quem vai cuidar do bebê como oferecer o leite (copo, colher ou mamadeira)' },
      { key: 'work-docs', text: 'Reunir os documentos e os combinados do trabalho (horários, licença)' },
    ],
  },
];

export const CHECKLIST_INTRO =
  'Itens comuns para a maternidade e a chegada do bebê. É só uma sugestão: tire o que não serve para você e acrescente o que faltar. A lista fica só neste aparelho.';
