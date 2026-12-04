// Textos de privacidade, cópia de segurança e instalação da versão web do Crescer Bem.
// Linguagem simples, caráter educativo, sem diagnóstico. Escritos para revisão de linguagem (Fable).

export interface HelpSection {
  id: string;
  title: string;
  /** Parágrafos. */
  paragraphs?: string[];
  /** Passos numerados. */
  steps?: string[];
}

export const PRIVACY_SECTIONS: HelpSection[] = [
  {
    id: 'onde-ficam',
    title: 'Onde ficam os seus dados',
    paragraphs: [
      'Tudo o que você registra (bebê, vacinas, consultas, medidas, alimentação, sintomas e fotos) fica guardado só neste navegador, neste aparelho.',
      'O Crescer Bem não tem conta nem servidor próprio. Nada é enviado para fora, a não ser que você ligue os lembretes no Google Agenda ou compartilhe um link ou um PDF (veja abaixo). Não há anúncios nem programas de medição de uso.',
    ],
  },
  {
    id: 'google-agenda',
    title: 'Lembretes no Google Agenda (opcional)',
    paragraphs: [
      'Se você ligar essa opção em Ajustes, o Crescer Bem cria uma agenda chamada “Crescer Bem” na sua conta Google e coloca nela as consultas, vacinas e horários de remédios que você escolher. Os avisos chegam pelo Google Agenda.',
      'Esses compromissos vão direto deste aparelho para a sua conta Google e passam a ficar também nos servidores do Google. O Crescer Bem não tem servidor e não vê esses dados. O app só consegue mexer na agenda que ele mesmo cria; seus outros compromissos ficam fora do alcance dele.',
      'Por padrão, os eventos aparecem só como “Consulta”, “Vacina” ou “Remédio”, sem nomes. Fotos, sintomas, medidas e alimentação nunca são enviados.',
      'Para parar, toque em “Desligar e apagar a agenda” em Ajustes: a agenda “Crescer Bem” é apagada da sua conta.',
    ],
  },
  {
    id: 'compartilhar',
    title: 'Compartilhar a jornada e o PDF (por escolha sua)',
    paragraphs: [
      'Na Jornada, “Compartilhar a jornada” cria um link só de leitura com um resumo: títulos e datas, sem fotos, descrições, locais, profissionais, remédios, sintomas nem exames. As medidas só entram se você marcar. Os dados vão dentro do próprio link e não passam por servidor do Crescer Bem.',
      'Mesmo assim, quem tiver o link vê o resumo, e os aplicativos de mensagem guardam o que você enviar. O link é uma foto do dia em que foi criado e não atualiza sozinho. O PDF de Relatórios também só sai do aparelho se você tocar em “Compartilhar” ou enviar o arquivo por conta própria.',
    ],
  },
  {
    id: 'quem-ve',
    title: 'Quem consegue ver',
    paragraphs: [
      'Só quem usa este navegador, neste aparelho e com este perfil de usuário. Se mais pessoas usam o mesmo aparelho, elas também podem ver os registros.',
      'Dica: em aparelho compartilhado, use um perfil de usuário só seu ou faça uma cópia de segurança e apague os dados ao terminar.',
    ],
  },
  {
    id: 'risco-perda',
    title: 'Quando os dados podem se perder',
    paragraphs: [
      'Como não existe cópia na nuvem, os registros somem se você limpar os dados do site ou do navegador, desinstalar o navegador, trocar de aparelho ou usar uma janela anônima.',
      'Por isso, faça uma cópia de segurança de tempos em tempos. Ela é a única forma de guardar os dados fora deste navegador.',
    ],
  },
  {
    id: 'sem-sincronizacao',
    title: 'Aplicativo do celular e versão web',
    paragraphs: [
      'A versão web e o aplicativo de Android são separados e não trocam dados entre si. O que você registra em um não aparece no outro.',
    ],
  },
];

export const BACKUP_STEPS: HelpSection[] = [
  {
    id: 'fazer-copia',
    title: 'Como fazer uma cópia de segurança',
    steps: [
      'Abra Ajustes e vá até “Cópia de segurança”.',
      'Escolha uma senha com pelo menos 6 caracteres e repita para confirmar.',
      'Toque em “Salvar cópia de segurança”. Um arquivo é baixado no aparelho.',
      'Guarde o arquivo num lugar seguro, por exemplo um pen drive ou o seu e-mail pessoal.',
    ],
    paragraphs: [
      'A senha protege o arquivo. Se você esquecer a senha, não existe como recuperar a cópia. Anote a senha num lugar seguro.',
    ],
  },
  {
    id: 'restaurar-copia',
    title: 'Como restaurar uma cópia',
    steps: [
      'Abra Ajustes e vá até “Cópia de segurança”.',
      'Toque em “Restaurar de um arquivo” e escolha o arquivo salvo.',
      'Digite a senha da cópia.',
      'Confirme. Os dados que estão agora neste navegador serão trocados pelos da cópia.',
    ],
    paragraphs: ['Se a senha estiver errada ou o arquivo estiver danificado, nada é alterado.'],
  },
];

export const INSTALL_SECTIONS: HelpSection[] = [
  {
    id: 'instalar',
    title: 'Como instalar no aparelho',
    paragraphs: [
      'Você pode instalar o Crescer Bem como um aplicativo. Ele abre em tela cheia e funciona mesmo sem internet depois da primeira visita.',
    ],
    steps: [
      'No Chrome ou Edge (celular ou computador): toque em “Instalar no aparelho” em Ajustes, ou no menu do navegador escolha “Instalar app”.',
      'No iPhone ou iPad (Safari): toque no botão de compartilhar e escolha “Adicionar à Tela de Início”.',
    ],
  },
  {
    id: 'protecao',
    title: 'Proteção contra limpeza automática',
    paragraphs: [
      'Em Ajustes você pode pedir ao navegador para proteger os dados deste app contra limpeza automática quando o aparelho estiver com pouco espaço. Mesmo assim, a cópia de segurança continua sendo importante.',
    ],
  },
];

export const REMINDERS_NOTE =
  'O Crescer Bem não envia avisos sozinho. Para receber lembretes de consultas, vacinas e remédios, ligue o Google Agenda em Ajustes. Sem isso, confira os compromissos na tela Hoje.';

export const AGENDA_INTRO =
  'O Crescer Bem pode colocar consultas, vacinas, horários de remédios e, se você quiser, mesversários e o dia de abrir as cartas numa agenda chamada “Crescer Bem”, na sua conta Google. Os avisos chegam pelo Google Agenda, mesmo com o Crescer Bem fechado.';

export const AGENDA_CONSENT =
  'Ao conectar, esses compromissos passam a ficar também nos servidores do Google, conforme a política de privacidade do Google. O Crescer Bem não tem servidor: tudo vai direto deste aparelho para a sua conta, e o app só consegue mexer na agenda que ele mesmo cria. Fotos, sintomas, medidas e alimentação nunca são enviados. Você pode desligar quando quiser; ao desligar, a agenda “Crescer Bem” é apagada.';

export const NO_ALERTS_NOTE = 'O Crescer Bem não substitui o pediatra. Em caso de emergência, ligue 192 (SAMU).';
