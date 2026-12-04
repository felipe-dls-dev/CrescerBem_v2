// Textos do tour guiado e da tela de boas-vindas. Linguagem simples, para revisão de linguagem.

import type { TourKind } from '../data/prefs';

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

/** Tour do perfil de um bebê. */
const BABY_TOUR_STEPS: TourStep[] = [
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
    id: 'rapido',
    route: 'hoje',
    target: 'rapido',
    title: 'Registro rápido',
    text: 'Mamou, xixi, cocô, dormiu e acordou em um toque, e “Remédio dado” quando há uma dose agendada para agora. Depois dá para detalhar ou desfazer.',
  },
  {
    id: 'rotina-diaria',
    route: 'hoje',
    target: 'rotina-diaria',
    title: 'Rotina do dia',
    text: 'Escolha os hábitos do dia (banho, passeio, leitura…) e marque aqui o que já foi feito. Você monta e muda a lista quando quiser.',
  },
  {
    id: 'ferramentas-hoje',
    route: 'hoje',
    target: 'ferramentas-hoje',
    title: 'Mais ferramentas',
    text: 'Atalhos para buscar nos registros, o cartão de emergência, visitas e presentes, dentes, a foto do mês, o livro do primeiro ano, cartas para o bebê e o modo babá. Em Ajustes você esconde os que não usa.',
    optional: true,
  },
  {
    id: 'registrar',
    route: 'hoje',
    target: 'registrar',
    title: 'Registrar',
    text: 'Use este botão para registrar qualquer coisa: mamada, sono, fralda, sintoma, temperatura, medida, vacina, consulta, remédio ou um momento especial. A data e a hora já vêm preenchidas.',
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
    title: 'Rotina',
    text: 'Cronômetro da mamada, sono, fraldas e barriga para baixo, além de fórmula, introdução alimentar, o resumo do dia e os alimentos já experimentados.',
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
    text: 'Avisos neste aparelho, lembretes no Google Agenda, ferramentas de Hoje, cópia de segurança, tema e privacidade. O tour também fica aqui.',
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

/** Tour do perfil da mãe, durante a gestação (antes de o bebê nascer). */
const PREGNANCY_TOUR_STEPS: TourStep[] = [
  {
    id: 'inicio',
    route: 'hoje',
    target: null,
    title: 'Vamos conhecer a gestação no Crescer Bem?',
    text: 'Em 1 minuto você vê onde fica cada coisa. Dá para pular quando quiser e ver de novo depois, em Ajustes.',
  },
  {
    id: 'gestacao-hoje',
    route: 'hoje',
    target: 'gestacao',
    title: 'Sua gestação',
    text: 'A semana em que você está, o trimestre e quanto falta para o parto. Quando o bebê nascer, toque em “O bebê nasceu”.',
  },
  {
    id: 'ferramentas',
    route: 'hoje',
    target: 'ferramentas',
    title: 'Ferramentas da gestação',
    text: 'Contador de contrações, movimentos do bebê e lista da maternidade. Não substituem a orientação da sua equipe de saúde.',
  },
  {
    id: 'registrar',
    route: 'hoje',
    target: 'registrar',
    title: 'Registrar',
    text: 'Use este botão para registrar consulta, remédio, sintoma, vacina, um momento especial ou uma medida: peso, pressão, altura uterina e batimentos do bebê.',
  },
  {
    id: 'calendario',
    route: 'calendario',
    target: 'tab-calendario',
    title: 'Calendário',
    text: 'O mês inteiro, com marcadores coloridos. Toque num dia para ver o que aconteceu ou registrar algo naquela data, como uma consulta de pré-natal.',
  },
  {
    id: 'saude',
    route: 'saude',
    target: 'tab-saude',
    title: 'Saúde',
    text: 'Consultas, vacinas, remédios com horários e sintomas, tudo seu e só neste aparelho.',
  },
  {
    id: 'gestacao',
    route: 'gestacao',
    target: 'tab-gestacao',
    title: 'Gestação',
    text: 'Os dados da gestação, a data provável do parto e como ela foi calculada, o seu perfil, a jornada e as ferramentas. Aqui você também encerra o acompanhamento ou apaga os dados.',
  },
  {
    id: 'relatorio',
    route: 'relatorio',
    target: 'tab-relatorio',
    title: 'Relatórios',
    text: 'Gráficos do seu peso por semana de gestação e das medidas das consultas, a jornada da gestação e o PDF para levar ao pré-natal. Você pode compartilhar a jornada (link só de leitura) ou o PDF. Nada sai do aparelho se você não escolher.',
  },
  {
    id: 'ajustes',
    route: null,
    target: 'ajustes',
    title: 'Ajustes',
    text: 'Lembretes no Google Agenda, cópia de segurança, tema e privacidade. O tour também fica aqui.',
  },
];

export const TOUR_STEPS: Record<TourKind, TourStep[]> = { bebe: BABY_TOUR_STEPS, gestacao: PREGNANCY_TOUR_STEPS };

export const WELCOME_FEATURES: { icon: 'today' | 'vaccine' | 'scale' | 'report' | 'baby'; title: string; text: string }[] = [
  { icon: 'baby', title: 'Gestação', text: 'Semanas, data provável do parto, contador de contrações, lista da maternidade e, quando o bebê nascer, o cadastro dele já pronto.' },
  { icon: 'today', title: 'O dia a dia em poucos toques', text: 'Mamadas com cronômetro, sono, fraldas, temperatura, sintomas, remédios e momentos especiais, com fotos. A tela pode ficar escura, em âmbar, para a madrugada.' },
  { icon: 'vaccine', title: 'Vacinas e consultas', text: 'Calendário de vacinas sugerido e, se você quiser, lembretes no Google Agenda.' },
  { icon: 'scale', title: 'Crescimento', text: 'Peso, altura e perímetro cefálico registrados de uma vez, com gráficos, e os marcos do desenvolvimento.' },
  { icon: 'report', title: 'Evolução e relatórios', text: 'Gráficos da evolução, a jornada em ordem (gestação, nascimento e primeiro ano) e um PDF do período, pronto para levar à consulta. Se quiser, compartilhe a jornada com a família.' },
];

export const WELCOME_STEPS: string[] = [
  'Cadastre a gestação (se o bebê ainda não nasceu) ou o bebê. Poucos dados bastam.',
  'Faça o tour de 1 minuto pelas telas.',
  'Siga os “Primeiros passos” na tela Hoje.',
];
