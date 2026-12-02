// Textos do tour guiado e da tela de boas-vindas. Linguagem simples, para revisão de linguagem.

export interface TourStep {
  id: string;
  /** Tela que precisa estar aberta neste passo; null = fica onde está. */
  route: string | null;
  /** Valor de data-tour do elemento destacado; null = mensagem no centro da tela. */
  target: string | null;
  title: string;
  text: string;
  /** Se o elemento não existir (ex.: lista oculta), o passo é pulado. */
  optional?: boolean;
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'inicio',
    route: 'hoje',
    target: null,
    title: 'Vamos conhecer o Crescer Bem?',
    text: 'Em 1 minuto você vê onde fica cada coisa. Dá para pular quando quiser e ver de novo depois, em Ajustes.',
  },
  {
    id: 'hoje',
    route: 'hoje',
    target: 'resumo',
    title: 'Hoje',
    text: 'A idade do bebê e as últimas medidas. Toque no peso ou na altura para registrar medidas novas. Mais abaixo ficam os próximos compromissos e os registros do dia.',
  },
  {
    id: 'registrar',
    route: 'hoje',
    target: 'registrar',
    title: 'Registrar',
    text: 'Use este botão para registrar qualquer coisa: mamada, sintoma, medida, vacina, consulta, remédio ou um momento especial. A data e a hora já vêm preenchidas.',
  },
  {
    id: 'calendario',
    route: 'calendario',
    target: 'tab-calendario',
    title: 'Calendário',
    text: 'O mês inteiro, com marcadores coloridos. Toque num dia para ver o que aconteceu ou registrar algo naquela data.',
  },
  {
    id: 'bebe',
    route: 'bebe',
    target: 'tab-bebe',
    title: 'Bebê',
    text: 'Os dados do bebê, os gráficos de peso, altura e perímetro cefálico e os momentos especiais com fotos.',
  },
  {
    id: 'medidas',
    route: 'bebe',
    target: 'medidas',
    title: 'Medidas de uma vez',
    text: 'Peso, altura e perímetro cefálico no mesmo formulário: preencha só o que mediu e salve uma vez, com a mesma data.',
  },
  {
    id: 'marcos',
    route: 'bebe',
    target: 'marcos',
    title: 'Marcos do desenvolvimento',
    text: 'Marque o que o bebê já faz, por faixa de idade, com base na Caderneta da Criança. Serve para conversar com o pediatra e não é um diagnóstico.',
  },
  {
    id: 'saude',
    route: 'saude',
    target: 'tab-saude',
    title: 'Saúde',
    text: 'Vacinas com o calendário sugerido, consultas, remédios com horários e sintomas.',
  },
  {
    id: 'alimentacao',
    route: 'alimentacao',
    target: 'tab-alimentacao',
    title: 'Alimentação',
    text: 'Mamadas, fórmula e introdução alimentar, com o resumo do dia e os alimentos já experimentados.',
  },
  {
    id: 'relatorio',
    route: 'relatorio',
    target: 'tab-relatorio',
    title: 'Relatórios',
    text: 'Gráficos da evolução, a jornada da gestação ao primeiro ano e o PDF para levar ao pediatra. Você pode compartilhar a jornada (link só de leitura) ou o PDF. Nada sai do aparelho se você não escolher.',
  },
  {
    id: 'ajustes',
    route: null,
    target: 'ajustes',
    title: 'Ajustes',
    text: 'Lembretes no Google Agenda, cópia de segurança, tema e privacidade. O tour também fica aqui.',
  },
  {
    id: 'primeiros-passos',
    route: 'hoje',
    target: 'primeiros-passos',
    title: 'Primeiros passos',
    text: 'Esta lista ajuda nos primeiros cadastros. Cada item se marca sozinho quando você conclui. Bom começo!',
    optional: true,
  },
];

export const WELCOME_FEATURES: { icon: 'today' | 'vaccine' | 'scale' | 'report' | 'baby'; title: string; text: string }[] = [
  { icon: 'baby', title: 'Gestação', text: 'Semanas, data provável do parto, contador de contrações, lista da maternidade e, quando o bebê nascer, o cadastro dele já pronto.' },
  { icon: 'today', title: 'O dia a dia em poucos toques', text: 'Mamadas, sintomas, remédios e momentos especiais, com fotos.' },
  { icon: 'vaccine', title: 'Vacinas e consultas', text: 'Calendário de vacinas sugerido e, se você quiser, lembretes no Google Agenda.' },
  { icon: 'scale', title: 'Crescimento', text: 'Peso, altura e perímetro cefálico registrados de uma vez, com gráficos, e os marcos do desenvolvimento.' },
  { icon: 'report', title: 'Evolução e relatórios', text: 'Gráficos da evolução, a jornada em ordem (gestação, nascimento e primeiro ano) e um PDF do período, pronto para levar à consulta. Se quiser, compartilhe a jornada com a família.' },
];

export const WELCOME_STEPS: string[] = [
  'Cadastre a gestação (se o bebê ainda não nasceu) ou o bebê. Poucos dados bastam.',
  'Faça o tour de 1 minuto pelas telas.',
  'Siga os “Primeiros passos” na tela Hoje.',
];
