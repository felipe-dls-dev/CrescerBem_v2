# Privacidade e dados sensíveis — Crescer Bem

Decisões da tarefa 14. Valem para o MVP e precisam de nova revisão antes de qualquer mudança que envie dados para fora do aparelho. A revisão final de segurança acontece na tarefa 23 (QA).

## 1. Coleta mínima

O aplicativo guarda apenas o que o responsável digita ou anexa. Nada é coletado automaticamente.

| Grupo | Dados | Obrigatório? |
| --- | --- | --- |
| Bebê | nome ou apelido, data de nascimento | sim |
| Bebê | sexo, hora do nascimento, tipo sanguíneo, observações, foto | não |
| Crescimento | data, tipo de medida, valor, local, observação | data, tipo e valor |
| Vacinas | nome, dose, data prevista ou aplicada, lote, local, reação, observação | nome e uma data |
| Consultas | título, data e hora, profissional, local, motivo, orientações | título e data |
| Sintomas | data e hora, sintomas, intensidade, temperatura, duração, o que foi feito | data e um sintoma |
| Alimentação | data e hora, tipo, lado, duração, quantidade, alimento, aceitação | data e tipo |
| Momentos | data e hora, título, descrição | data e título |
| Fotos | imagem e vínculo com o registro | não |

Não coletamos: nome dos pais, CPF, cartão SUS, endereço, telefone, e-mail, localização, contatos, identificadores de publicidade ou dados de uso (analytics).

## 2. Armazenamento

- Tudo fica **somente no aparelho**, em banco SQLite (Room) na área privada do aplicativo.
- Fotos são copiadas para a pasta privada do app (`files/photos`). Elas não aparecem na galeria do celular.
- PDFs gerados ficam na pasta privada do app (`files/reports`).
- Não existe conta, login, servidor, sincronização ou envio de dados no MVP.
- O aplicativo **não pede permissão de internet**.
- O backup automático do Android fica **desligado** (`allowBackup=false` e regras de extração vazias), para que dados de saúde não sejam copiados para a nuvem sem decisão explícita.

## 3. Permissões

| Recurso | Como funciona | Permissão |
| --- | --- | --- |
| Tirar foto | Abre o app de câmera do sistema, que grava direto no arquivo privado do Crescer Bem | nenhuma declarada pelo app |
| Escolher da galeria | Seletor de fotos do sistema (Photo Picker), que entrega só a imagem escolhida | nenhuma |
| Compartilhar PDF | Folha de compartilhamento do Android, com acesso temporário só ao arquivo | nenhuma |

O app não declara câmera, armazenamento, localização, contatos nem internet.

## 4. Retenção e exclusão

- Os dados ficam até o responsável apagar. Não há expiração automática.
- Excluir um registro remove também suas fotos (linha no banco e arquivo).
- Excluir um bebê remove todos os registros, fotos e o próprio cadastro, com confirmação.
- "Apagar todos os dados" em Ajustes limpa banco, fotos e PDFs gerados.
- Desinstalar o aplicativo apaga tudo, porque nada fica fora da área privada.

## 5. Exportação

- O único meio de exportar é o **relatório em PDF**, gerado localmente a pedido do responsável.
- O PDF só sai do aparelho quando o responsável toca em "Compartilhar" e escolhe o destino.
- Fotos no PDF ficam **desligadas por padrão**. O responsável liga se quiser.
- Todas as páginas trazem o aviso: "Registro feito pela família no Crescer Bem. Não substitui documentos médicos."

## 6. Conteúdo educativo e alertas

- Alertas nunca diagnosticam. Eles descrevem um sinal de atenção e orientam procurar um profissional.
- Texto padrão: "O Crescer Bem ajuda a organizar registros. Ele não substitui a avaliação de um profissional de saúde."
- O calendário vacinal sugerido é marcado como referência. A caderneta e o pediatra são a fonte oficial.

## 7. Riscos e mitigações

| Risco | Mitigação no MVP | Próximo passo |
| --- | --- | --- |
| Perda ou troca do aparelho apaga o histórico | Aviso em Ajustes; PDF como cópia | Backup local criptografado (P1) |
| Outra pessoa com o celular desbloqueado vê os dados | Dados só na área privada | Bloqueio do app por biometria (P2) |
| PDF compartilhado para destino errado | Compartilhar exige ação explícita; fotos desligadas por padrão | Revisar texto da tela de compartilhamento |
| Fotos com dados de terceiros (caderneta, receitas) | Ficam só no app, nunca na galeria | Orientar no texto de ajuda |
| Dado real em teste, log ou captura | Regras da seção 8 | Revisão no QA (tarefa 23) |
| Alerta interpretado como diagnóstico | Linguagem revisada e aviso fixo | QA de linguagem (tarefa 22) |

## 8. Regras para desenvolvimento e QA

1. Nunca usar dados reais de crianças em testes, exemplos, prints, issues ou documentação. Use nomes fictícios como "Bebê Teste".
2. Nunca registrar dados de saúde em `Log`, crash reports ou mensagens de erro.
3. Não adicionar bibliotecas de analytics, publicidade ou crash reporting sem nova revisão de privacidade.
4. Não adicionar a permissão de internet sem nova revisão de privacidade.
5. Arquivos temporários de foto descartados no formulário devem ser apagados.
6. Qualquer mudança nesta política exige registro no orquestrador e revisão do QA.

## 9. Versão web: lembretes no Google Agenda (opcional)

Decisão do responsável pelo produto em 01/12/2026 (tarefa 45 no orquestrador): nesta fase o app não precisa ser 100% offline. Vale só para a versão web; o app Android continua sem permissão de internet.

| Item | Como funciona |
| --- | --- |
| Padrão | Desligado. Sem ligar, a página não faz nenhuma requisição externa (teste e2e) |
| Consentimento | Explícito em Ajustes, com texto do que vai e para onde. Só depois dele o script de login do Google é carregado |
| O que vai | Consultas, vacinas previstas e horários de remédios que a mãe escolher: data, hora e título. Fotos, sintomas, medidas, alimentação e momentos nunca vão |
| Títulos | Discretos por padrão ("Consulta", "Vacina", "Remédio"). Nomes do bebê, da consulta, da vacina ou do remédio só se a mãe ligar "Mostrar detalhes" |
| Para onde | Uma agenda "Crescer Bem" criada na conta Google da mãe. Os dados vão direto do navegador para o Google: o Crescer Bem não tem servidor e não vê nada |
| Permissão pedida | `calendar.app.created`: criar a própria agenda e mexer só nela. O app não lê os outros compromissos da conta |
| Acesso | Token de cerca de 1 hora, só na memória da página. Sem token de renovação e sem nada guardado no Google Cloud do projeto |
| Guardado no aparelho | Em `localStorage`: id da agenda, opções e uma lista de chaves do tipo `VACCINE:12` com hash e horário. Nenhum dado de saúde |
| Exclusão | "Desligar e apagar a agenda" e "Apagar todos os dados" apagam a agenda inteira na conta Google e desfazem a autorização. Se o Google não responder, o app avisa e a mãe pode apagar pelo próprio Google Agenda |
| Rede | CSP limitada a `www.googleapis.com`, `oauth2.googleapis.com` e `accounts.google.com/gsi/` |

Riscos e mitigações:

- **Evento visível na tela de bloqueio ou em aparelhos ligados à conta**: títulos discretos por padrão.
- **Dados de saúde passam a ficar também com o Google**: consentimento explícito (LGPD, art. 11, I), lista fechada do que vai e desligamento que apaga a agenda.
- **Projeto do Google Cloud em modo de teste**: só contas cadastradas usam. Abrir a todos exige verificação do app pelo Google e uma política de privacidade publicada.

Revisão de privacidade pelo QA: pendente (tarefa criada no orquestrador).

## 10. Versão web: mãe e gestação

Dados novos (tarefa 49), guardados só no IndexedDB do navegador, como os demais: nome ou apelido da mãe e tipo sanguíneo (opcionais), apelido do bebê ainda não nascido, quantidade de bebês e as datas usadas no cálculo (última menstruação, ultrassom ou data provável do parto). Não se coleta documento, contato, endereço nem resultado de exame.

- Entram na cópia de segurança (versão 2 do arquivo; cópias antigas continuam restaurando) e em "Apagar todos os dados".
- "Apagar gestação e meus dados" apaga só a gestação e o perfil da mãe; os bebês já cadastrados continuam.
- Encerrar o acompanhamento mantém os dados no aparelho; a gestação deixa de aparecer em Hoje.
- Nenhum dado da gestação é enviado ao Google Agenda nesta versão.
- Conteúdo clínico (exames, sinais de alerta) só entra depois da revisão profissional. Revisão de privacidade pelo QA: pendente.

## 11. Versão web: registros da mãe

Decisão do responsável pelo produto (01/12/2026, tarefa 50): a mãe também mantém consultas, vacinas, remédios, sintomas, medidas (peso e altura), momentos e fotos, como o bebê.

- Os registros dela ficam no mesmo IndexedDB, com o dono "mãe" (`babyId = -1`). Não se mistura com o bebê: cada perfil só vê os seus.
- Entram na cópia de segurança, no relatório em PDF (escolhendo o perfil) e no Google Agenda, com as mesmas regras: títulos discretos por padrão, e "Mostrar detalhes" põe o nome dela e o tipo de compromisso.
- "Apagar gestação e meus dados" apaga também esses registros e fotos. Os do bebê continuam.
- Sinais de atenção e calendário de vacinas sugerido do bebê são só do bebê. A mãe tem o calendário sugerido **da gestação** (seção 38).
- Dados de saúde da mulher e de gestação são sensíveis: notificações e eventos de agenda continuam neutros por padrão. Revisão do QA: pendente.

## 12. Páginas públicas de privacidade e termos

Exigidas pelo Google para publicar o app OAuth (tarefa 51). São HTML estático, sem JavaScript, em `web/public/`: `privacidade.html` e `termos.html`, publicadas em `https://felipe-dls-dev.github.io/CrescerBem_v2/privacidade.html` e `.../termos.html`. O contato é o e-mail informado pelo responsável pelo produto (autorizado em 02/12/2026). Os links ficam na tela de boas-vindas (a página inicial), em Ajustes e em Privacidade e ajuda. Qualquer mudança nos dados tratados ou no Google Agenda exige atualizar essas páginas e a data delas. (A `privacidade.html` foi atualizada em 04/12/2026 para incluir os mesversários e o dia de abrir as cartas, opcionais; a `termos.html` não cita a lista de compromissos.) Revisão jurídica: pendente.

## 13. Relatórios de evolução

Gráficos calculados no aparelho a partir dos registros que já existem (tarefa 52). Nada novo é coletado nem enviado. As faixas de referência de crescimento são os padrões públicos da OMS, embutidos no app (`web/src/domain/whoStandards.ts`, fonte e data no cabeçalho do arquivo). Os textos só descrevem os números registrados e orientam conversar com a equipe de saúde; nunca diagnosticam.

O PDF (aba PDF) também leva esses gráficos (tarefa 53): curvas de crescimento do bebê e peso da mãe na gestação, desenhados no próprio aparelho, sem enviar nada. Por serem curvas, usam **todas as medidas do perfil desde o nascimento**, não só as do período escolhido; a tela avisa isso ao lado de "Crescimento" e o PDF repete no texto que acompanha o gráfico. Sem o sexo do bebê o PDF não desenha a curva (ela é diferente para meninos e meninas) e avisa em texto.

## 14. Jornada

Aba **Jornada** em Relatórios (tarefa 54): a história da família em ordem, da gestação ao primeiro ano do bebê. É montada no aparelho, na hora, a partir dos registros que já existem (`web/src/domain/journey.ts`); nada novo é coletado, gravado nem enviado.

- **O que entra:** marcos da gestação (começo, ultrassom de datação, início do 2º e do 3º trimestre, 37 semanas e data provável do parto), nascimento, e os registros de momentos, medidas, vacinas aplicadas, consultas feitas e alimentos novos. Vacinas e consultas futuras aparecem como "previstas" (vacinas só nos próximos 60 dias).
- **O que não entra, de propósito:** remédios, sintomas, mamadas do dia a dia, consultas canceladas e vacinas atrasadas. Isso fica em Evolução e nas abas de Saúde e Alimentação.
- **Texto:** só descreve datas e registros. As datas de trimestre e de 37 semanas são a conta de calendário da gestação (a mesma de `gestation.ts`); a tela diz que o acompanhamento é da equipe de saúde. A frase "a partir de 37 semanas o bebê é considerado a termo" e as datas de trimestre aguardam revisão do profissional de saúde.
- **Perfis:** a mãe vê a gestação e, depois do nascimento, o nascimento de cada bebê (gêmeos incluídos) e os registros dela; cada bebê vê a gestação de onde nasceu (só os marcos, sem os registros da mãe) e os meses de vida.

## 15. Medidas do pré-natal

Pressão arterial (máxima e mínima), altura uterina e batimentos do bebê, registrados pela mãe em Registrar, Medida (tarefa 55). Ficam na mesma tabela das medidas (`growth`), no perfil da mãe; a pressão guarda a mínima em `value2`. Nada novo é enviado. Entram em Evolução, na Jornada, no PDF e na cópia de segurança (versão 3).

Os únicos números de referência são os do Ministério da Saúde, citados no texto da tela (`web/src/domain/prenatal.ts` guarda as fontes). Lidos nos PDFs oficiais em 02/12/2026:

- **Pressão:** `≥ 140 × 90 mmHg` é pressão alta e `≥ 160 × 110 mmHg` é urgência (Caderneta Brasileira da Gestante, 2026, p. 41); buscar atendimento imediato se a pressão estiver acima de 140 x 90 (p. 28). Depois de salvar uma pressão nessas faixas, o app mostra um aviso com a orientação e os sinais de alerta (dor de cabeça forte, alterações na visão, dor forte na região do estômago, inchaço repentino). A caderneta pede "duas medidas": o aviso manda repetir a medida em repouso.
- **Batimentos do bebê:** 120 a 160 por minuto é considerado normal (Cadernos de Atenção Básica nº 32, 2012, seção 5.9.2). A faixa aparece no gráfico e a frase diz se o último valor está dentro ou fora; quem avalia é a equipe.
- **Altura uterina:** sem faixa de referência. O Ministério da Saúde não publica valores numéricos por semana (a curva da caderneta de 2012 é só uma imagem; a de 2026 mudou para uma curva única). O app mostra só os valores registrados.
- **Avisos de digitação** (nunca bloqueiam): pressão em cmHg (ex.: 12 por 8), valores fora do comum. A pressão mínima precisa ser menor que a máxima.

Aguardam revisão do profissional de saúde: os textos do aviso de pressão alta e das frases sobre a última medida.

## 16. Contador de contrações e de movimentos do bebê

Duas ferramentas na aba Gestação e em Hoje (tarefa 56). Cada contagem fica na tabela `trackers` do IndexedDB deste aparelho, no perfil da mãe: enquanto está aberta, sobrevive a fechar o app; ao encerrar, vai para "Contagens anteriores" (a mãe pode apagar). Entram na cópia de segurança (versão 3) e em "Apagar todos os dados". Nada é enviado.

Só medem e mostram. Os textos vêm do Ministério da Saúde, lidos nos documentos oficiais em 02/12/2026 (a lista completa de fontes está em `web/src/domain/trackers.ts`):

- **Contrações:** a Caderneta da Gestante (6ª ed. rev., 2022, p. 30) manda procurar a maternidade "se a barriga endurecer a cada 5 minutos, por 30 segundos ou mais, permanecendo assim por mais de 1 hora" e em caso de perda de líquido pela vagina, mesmo sem contrações. O app usa exatamente essa regra (intervalo de começo a começo, com 30 s de folga para o toque no botão) e destaca o aviso quando a sequência passa de 1 hora. Não existe "5-1-1" no material brasileiro, e o app não usa.
- **Movimentos do bebê:** a Caderneta Brasileira da Gestante (2026, p. 28) lista a "diminuição ou ausência dos movimentos do bebê, especialmente se ficar mais de 4 horas sem se mexer após as 20 semanas" como sinal de alerta. O app mostra o aviso quando uma contagem aberta passa de 4 horas sem movimento. **Não impõe meta de contagem**: os materiais do Ministério variam (6 por hora, 10 em até 2 horas) e os Cadernos de Atenção Básica nº 32 dizem que a contagem de rotina não é recomendada em baixo risco. A tela diz isso e orienta procurar atendimento sempre que notar diminuição.
- **Quando procurar a maternidade:** lista fixa nas duas telas (contrações regulares, perda de líquido, sangramento, dor forte, menos movimentos, contrações regulares antes de 37 semanas), com as fontes e o SAMU (192). A frase "antes de 37 semanas, não espere" é uma cautela coerente com as fontes: nenhum material para gestantes traz número para isso.

Aguardam revisão do profissional de saúde: a folga de 30 s, a frase de antes de 37 semanas e os textos dos avisos.

## 17. Marcos do desenvolvimento

Lista do nascimento a 1 ano e meio, para a mãe marcar "já aconteceu" com a data (tarefa 57). Fica na tabela `milestones` do IndexedDB (só a chave do marco e a data, por bebê), entra na cópia de segurança (versão 3), sai junto com o bebê ao excluí-lo, aparece na Jornada e, se houver marcos marcados, numa seção do PDF ("Crescimento" marcado). Nada é enviado.

Fonte: **Caderneta da Criança**, Ministério da Saúde, 7ª edição (2024), "Acompanhando o desenvolvimento", p. 81 e 82 (`web/src/content/milestones.ts`). Os 32 marcos e o "como observar" seguem o texto da caderneta (só foram corrigidas crases). Conferi o texto e as faixas de idade nas páginas do PDF oficial: 0-1, 1-2, 2-4, 4-6, 6-9, 9-12, 12-15 e 15-18 meses. A caderneta não separa por área (motor, linguagem...); o app também não.

- **O que a caderneta diz e o app repete:** "ao final da faixa etária, a criança deve ter atingido todos os marcos previstos"; se faltar algum, quem classifica é o profissional. O app não classifica nada: só mostra "N sem registro" nas faixas já concluídas e manda conversar com o pediatra. Nunca usa "atraso".
- **Prematuros:** a faixa atual usa a idade corrigida, como a caderneta orienta (mesma conta das curvas da OMS).
- **PDF:** tabela dos marcos marcados e, das faixas concluídas, os que estão sem registro, com a frase de que podem já ter acontecido e não terem sido marcados.

Aguardam revisão do profissional de saúde: os textos de apoio e a forma de mostrar os marcos sem registro.

## 18. Checklist da maternidade e do enxoval

Quatro listas marcáveis (documentos, mala da mãe, mala do bebê, casa e enxoval) na aba Gestação e em Hoje (tarefa 58). Ficam na tabela `checklist` do IndexedDB, no perfil da mãe: as sugestões do catálogo (`web/src/content/checklist.ts`) só guardam o estado (marcada ou tirada), e os itens que a mãe acrescenta guardam o texto (até 160 caracteres). Entra na cópia de segurança (versão 3), em "Apagar todos os dados" e em "Apagar a gestação e o perfil da mãe". Nada é enviado.

São sugestões comuns, sem valor de regra: a tela diz para conferir a lista da maternidade. Dois itens têm base objetiva: a cadeirinha para levar o bebê de carro (o Código de Trânsito exige o dispositivo de retenção) e o lugar seguro para dormir (colchão firme, sem travesseiro, protetor ou brinquedos dentro, orientação usual de sono seguro). Esses dois textos aguardam revisão do profissional de saúde.

## 19. Compartilhar a jornada e o PDF, e atalhos do app instalado

**Por que não há acesso ao vivo para parceiro ou família:** isso exigiria um servidor com contas e quebraria a regra de que os registros ficam só no aparelho. A alternativa sem servidor, sempre por escolha da mãe, tem duas partes (tarefa 59).

- **Link de leitura da jornada** (`web/src/domain/share.ts`): Jornada, "Compartilhar a jornada". O aviso vem antes de gerar. O link é `.../#/ver?d=<retrato>`; tudo depois do `#` fica no navegador e nunca é enviado a servidor (nem ao GitHub Pages). O retrato é JSON compactado (deflate) em base64 de endereço. **Vai:** títulos e datas da jornada, idade ou semana de gestação e os textos fixos dos marcos do app. **Não vai:** fotos, descrições, locais, profissionais, remédios, sintomas. **Medidas** (peso, altura, pressão...) só se a mãe marcar, desligado por padrão. É uma foto do dia: não atualiza. Quem tem o link vê o conteúdo e os aplicativos de mensagem guardam o que é enviado; o aviso diz isso.
- **Quem abre o link** vê a jornada sem cadastro e sem gravar nada no aparelho. O conteúdo de um link é tratado como **não confiável**: tem limites (40 fases, 500 eventos, textos de até 200 caracteres, texto do link até 40 mil caracteres), as datas e os campos são conferidos, qualquer campo desconhecido é descartado, o conteúdo descompactado tem teto (recusa "bombas de compressão"), o texto só é exibido como texto (nunca como HTML) e não há links para registros. A tela avisa que o conteúdo não foi verificado pelo Crescer Bem. Link cortado ou de outro assunto mostra "Este link não abre".
- **PDF:** em Relatórios, depois de gerar, o botão "Compartilhar" usa a janela de compartilhar do aparelho (só aparece onde o aparelho sabe compartilhar arquivos), com o aviso de que o PDF tem dados de saúde. O arquivo continua sendo criado no aparelho.
- **Textos de privacidade atualizados:** resumo (Ajustes e boas-vindas), "Privacidade e ajuda" e a política pública `privacidade.html` (seção 3) passam a dizer que o app só envia algo para fora se a mãe ligar o Google Agenda **ou compartilhar um link ou um PDF**. A página pública mudou: vale uma nova leitura jurídica.
- **Atalhos do ícone** (`vite.config.ts`, manifesto): tocar e segurar o ícone do app instalado mostra Mamada, Remédio, Contrações, Medida e Momento, que abrem direto o formulário ou a ferramenta. Aparelhos mostram só os primeiros. O widget da tela inicial fica para a versão Android.

Aguardam revisão do profissional de saúde e jurídica: textos do aviso de compartilhar e a política pública.


## 20. Lixeira e identificadores dos registros

Primeira entrega do plano de novos recursos (`docs/plano-novos-recursos.md`, fase 0, tarefa 64). Nada novo é coletado nem enviado.

- **Lixeira:** excluir um momento, medida, vacina, consulta, sintoma, alimentação ou remédio não apaga na hora. O registro e as fotos dele vão para a lixeira, no mesmo IndexedDB do aparelho, e ficam **30 dias**. Logo depois de excluir há o botão "Desfazer", e em Ajustes → Lixeira a mãe restaura, apaga de vez um item ou esvazia tudo. Passados 30 dias, o item some sozinho quando o app abre.
- **O que continua definitivo, sem lixeira:** excluir o bebê (com dupla confirmação), "Apagar gestação e meus dados" e "Apagar todos os dados". Os três também esvaziam o que estava na lixeira do perfil apagado, para que nada fique para trás.
- **Dados de saúde ficam mais tempo no aparelho:** um registro excluído continua guardado por até 30 dias. O texto de excluir e a tela da lixeira dizem isso. Quem quer apagar já pode usar "Apagar de vez".
- **Cópia de segurança:** a lixeira não entra no arquivo, e restaurar uma cópia esvazia a lixeira. O que foi excluído não volta por um arquivo.
- **Google Agenda:** um registro na lixeira conta como excluído (o evento sai da agenda); ao restaurar, o evento volta a ser enviado.
- **Identificador e hora da gravação:** todo registro ganha um `uid` (texto aleatório, sem relação com nenhum dado pessoal) e o `updatedAt` (hora da última gravação). Ficam só no aparelho e entram na cópia de segurança, que passa para a **versão 4** (as cópias das versões 1 a 3 continuam restaurando). Servem à sincronização futura entre aparelhos (item 43 do plano), que só será ligada com consentimento e nova revisão de privacidade.
- Revisão de privacidade pelo QA: pendente.

## 21. Cronômetros e cronômetro da mamada

Segunda entrega do plano (fase 0, F0.3, e recurso 21; tarefa 64). Nada novo é coletado nem enviado.

- **Cronômetro reutilizável:** tabela `timers` do IndexedDB, com os horários de início, pausa e fim de cada cronômetro em andamento, do bebê ou da mãe. Só existe enquanto o cronômetro não termina: ao terminar, vira o registro de verdade (a mamada, e nas próximas entregas o sono, a barriga para baixo e os exercícios) e a linha some. Por isso **não entra na cópia de segurança**; entra em "Apagar todos os dados" e some junto com o bebê ou com o perfil da mãe.
- **Mamada cronometrada:** a mamada ganha, além do lado e dos minutos, os minutos de cada peito (`leftMinutes` e `rightMinutes`, opcionais). Entram na cópia de segurança (a versão do arquivo continua 4: são campos opcionais a mais, e cópias antigas restauram sem eles) e na tela da alimentação como "esquerdo 5 min e direito 3 min". Se a mãe mexer à mão no lado ou no total, os minutos por peito são descartados para não ficarem inconsistentes.
- A tela "Última mamada" mostra só o tempo desde a última mamada registrada e o peito; **não recomenda** qual peito usar nem quanto tempo.
- Revisão de privacidade pelo QA: pendente.

## 22. Sono do bebê

Recurso 19 do plano (tarefa 64). Nada novo é enviado.

- **Dado novo:** o período de sono (hora em que dormiu, hora em que acordou e observação opcional), do bebê ou, mais adiante, da mãe. Fica na tabela `sleeps` do IndexedDB (versão 6 do banco), com `uid` e `updatedAt` como os demais registros.
- **Cronômetro:** "Dormiu agora" usa o cronômetro reutilizável (seção 21). Ao tocar em "Acordou", o período vira o registro e o cronômetro some. Sono de menos de 1 minuto conta como 1 minuto.
- **Entra em:** cópia de segurança (**versão 5** do arquivo; as versões 1 a 4 continuam restaurando, sem sono), lixeira (30 dias, com "Desfazer"), Hoje, Calendário, relatório em PDF (seção "Sono", com o total e a tabela do período), exclusão do bebê e "Apagar todos os dados". **Não** entra na Jornada (como as mamadas, por ser rotina), nem no Google Agenda, nem no link de compartilhar.
- **Textos:** só descrevem o que foi registrado. "Soneca" e "noite" são rótulos pela hora em que o sono começou (a partir das 19h até as 5h59 é "noite"), não uma regra clínica. **Não há meta de horas nem comparação com o "normal"**; a tela manda conversar com o pediatra. A média dos 7 dias conta só os dias com registro (dia sem registro não é "dia sem sono"), e cada sono conta no dia em que começou.
- **Navegação:** a aba "Alimentação" passou a se chamar **Rotina** (o endereço interno continua `alimentacao`) e ganhou o cartão do sono; a tela completa é `#/sono`. O perfil da mãe ainda não tem sono (chega com o pós-parto).
- Revisão de privacidade pelo QA: pendente.

## 23. Fraldas

Recurso 20 do plano (tarefa 64). Nada novo é enviado.

- **Dado novo:** cada troca de fralda (data e hora, xixi, cocô, cor e consistência das fezes, observação), na tabela `diapers` do IndexedDB (versão 7 do banco), com `uid` e `updatedAt`. Entra na cópia de segurança (**versão 6**; as versões 1 a 5 continuam restaurando, sem fraldas), na lixeira, em Hoje, no Calendário, no relatório em PDF (seção "Fraldas", com a contagem e a tabela), na exclusão do bebê e em "Apagar todos os dados". Não entra na Jornada, no Google Agenda nem no link de compartilhar.
- **Registro em um toque:** na aba Rotina, "Xixi", "Cocô" e "Xixi e cocô" gravam a troca na hora (com "Detalhar" no aviso para pôr a cor e a hora). Pela tela Fraldas (`#/fraldas`) há as trocas do dia, o dia anterior e a contagem dos últimos 7 dias.
- **Aviso das fezes claras:** vem da **Caderneta de Saúde da Criança, Ministério da Saúde, 12ª edição (2018), p. 29**, "Sinais de perigo": "Fezes claras. Observe a cor das fezes da criança usando a escala de cores abaixo. Se a cor das fezes for suspeita, procure com urgência o serviço de saúde." Ao salvar uma troca com cocô de cor "Clara (esbranquiçada ou acinzentada)", o app mostra esse aviso numa janela, com o texto padrão de que não substitui o profissional. A escala de cores da Caderneta é uma imagem; **o app não a reproduz e não diz qual cor é suspeita**: só repete a orientação. As demais cores (escura, amarelada, esverdeada, marrom) não geram aviso, e o formulário traz a nota da Caderneta: as fezes dos primeiros dias são escuras, ficam amareladas na primeira semana, podem ser líquidas e, às vezes, esverdeadas, e isso não é diarreia se a criança está bem.
- **Não há "quantidade esperada" de fraldas por dia** (nenhuma fonte oficial simples): o app só conta o que foi registrado.
- **Aguardam revisão do profissional de saúde:** o texto do aviso das fezes claras e a nota das cores. A edição citada é a 12ª (2018); a revisão deve conferir com a edição vigente da Caderneta. (Divergência do plano: o plano previa segurar este aviso até a revisão; foi mantido porque o texto é o da própria Caderneta e o aviso só repete a orientação oficial. Para desligar, basta `diaperAttention` devolver `null`.)
- Revisão de privacidade pelo QA: pendente.

## 24. Registro rápido em Hoje

Recurso 23 do plano (tarefa 64). Nenhum dado novo: só atalhos que gravam os registros que já existiam.

- No perfil do bebê, Hoje ganha o cartão **Registro rápido**: **Mamou** (mamada agora, sem lado nem duração, para detalhar depois), **Xixi**, **Cocô**, **Dormiu**/**Acordou** (liga e desliga o cronômetro do sono) e, quando há uma dose **já agendada pela mãe** entre 1 hora à frente e 24 horas atrás, **Remédio dado: nome**, que marca essa dose como realizada agora. O app **não sugere remédio, dose nem intervalo**: só marca o que a mãe agendou.
- Cada toque grava na hora e mostra um aviso com **Detalhar** ou **Editar**; para desfazer, o registro vai para a lixeira como qualquer outro (seção 20).
- O conjunto de botões é fixo (a ideia de a mãe escolher até 4 ficou para depois). O perfil da mãe não tem o cartão.
- Nada é enviado. Revisão de privacidade pelo QA: pendente.

## 25. Temperatura e curva de febre

Recurso 26 do plano (tarefa 64). Nada novo é enviado.

- **Dado novo:** a medida de temperatura (data e hora, °C na axila, observação), do bebê ou da mãe, na tabela `temperatures` do IndexedDB (versão 8 do banco), com `uid` e `updatedAt`. Entra na cópia de segurança (**versão 7**; as versões 1 a 6 continuam restaurando, sem temperaturas), na lixeira, em Hoje, no Calendário, no relatório em PDF (seção "Temperatura"), na exclusão do bebê e em "Apagar todos os dados". Não entra na Jornada, no Google Agenda nem no link de compartilhar.
- **Curva do dia** (`#/temperatura`, por Saúde → Sintomas → "Curva de temperatura"): gráfico das medidas do dia, com as temperaturas já registradas nos sintomas, e marcas embaixo nas doses de remédio **já registradas como dadas**, no horário em que foram dadas. Doses só agendadas ou puladas não aparecem. O gráfico tem texto equivalente (a lista de medidas e a frase com os remédios dados).
- **O app não calcula dose, não sugere intervalo entre doses e não diz que "é febre".** A tela diz isso. A linha tracejada em 37,8 °C é o limite que o app já usava nos sinais de atenção (`attentionSigns.ts`, "FEVER_CELSIUS").
- **Sinais de atenção:** depois de salvar, valem os mesmos de um sintoma com aquela temperatura (38 °C ou mais, menos de 35,5 °C e, no bebê com menos de 3 meses, febre), sempre com o texto educativo. Para a mãe valem só os limites de temperatura (sem a regra da idade). Valor fora de 34 a 43 °C pede confirmação (como nos sintomas). Esses limites já estavam no app e na revisão; nenhum número novo foi introduzido.
- Útil também para a mãe no pós-parto (a febre é um dos sinais que o plano trata no item 11, que aguarda a revisão de saúde).
- Revisão de privacidade pelo QA: pendente.

## 26. Barriga para baixo (atividades cronometradas)

Recurso 27 do plano (tarefa 64). Nada novo é enviado.

- **Dado novo:** a sessão de atividade (tipo, começo, fim, observação), na tabela `activities` do IndexedDB (versão 9 do banco), com `uid` e `updatedAt`. O tipo "atividade" é genérico de propósito: hoje só existe **barriga para baixo** (bebê); o **exercício do assoalho pélvico** (recurso 17, mãe) usará a mesma tabela. Entra na cópia de segurança (**versão 8**; as versões 1 a 7 continuam restaurando, sem atividades), na lixeira, em Hoje, no Calendário, no relatório em PDF (seção "Atividades", com o total e a tabela), na exclusão do bebê e em "Apagar todos os dados". Não entra na Jornada, no Google Agenda nem no link de compartilhar.
- **Cronômetro:** na aba Rotina, "Começar" liga o cronômetro (o mesmo da seção 21) e "Terminar e salvar" grava a sessão; também dá para registrar uma sessão que já aconteceu. O cartão mostra o total do dia ("Hoje: 8 min em 2 sessões").
- **Textos (Caderneta de Saúde da Criança, Ministério da Saúde, 12ª edição, 2018):** "Para fortalecer os músculos do pescoço do bebê, deite-o com a barriga para baixo e chame sua atenção com brinquedos ou chamando por ele, estimulando-o a levantar a cabeça" e "O bebê nunca deve dormir de barriga para baixo (de bruços). Recomenda-se que ele durma de barriga para cima". Os dois aparecem no cartão. A Caderneta **não traz duração recomendada**, então o app **não sugere tempo nem meta**; o teste automático garante que os textos não tragam número de minutos ou de vezes. O plano falava em "só com o bebê acordado e com um adulto olhando": isso **não está** no trecho da Caderneta que li, então não foi escrito como orientação oficial.
- **Aguardam revisão do profissional de saúde:** os dois textos acima e a conferência com a edição vigente da Caderneta.
- Revisão de privacidade pelo QA: pendente.


## 27. Rotina diária

Recurso 28 do plano (tarefa 64). Nada é enviado.

- **Dados novos:** os hábitos que a mãe escreve (texto de até 60 letras, ordem, ativo ou escondido) e as marcações por dia, nas tabelas `routineItems` e `routineChecks` do IndexedDB (versão 10 do banco), com `uid` e `updatedAt`. São do bebê ou da mãe (cada perfil tem a sua lista, até 20 hábitos). Entram na cópia de segurança (**versão 9**; as versões 1 a 8 continuam restaurando, sem rotina; uma marcação sem o item correspondente faz a cópia ser recusada), em "Apagar todos os dados" e somem junto com o bebê ou com o perfil da mãe. **Não vão para a lixeira**: apagar um hábito pede confirmação e avisa que leva o histórico (para só tirar de Hoje, há "Esconder"). Não entram no PDF, na Jornada, na Agenda nem no link de compartilhar.
- **Onde aparece:** o cartão "Rotina do dia" em Hoje (bebê e mãe) para marcar o que já foi feito, e a tela `#/rotina-diaria` para acrescentar, renomear, mudar a ordem, esconder e apagar, com a tabela dos últimos 7 dias (também com texto para leitor de tela).
- **Conteúdo:** texto livre da mãe. As ideias para começar são só texto, sem conteúdo de saúde (um teste automático garante que não citam remédio, vitamina ou dose). Remédios e vitaminas continuam em Saúde → Medicações, com horário e histórico.
- Revisão de privacidade pelo QA: pendente.

## 28. Modo madrugada

Recurso 22 do plano (tarefa 64). Só aparência; nenhum dado de saúde.

- **O que é:** um tema a mais ("Madrugada"): fundo preto, texto âmbar, sem animações, botões maiores (56 px) e cores discretas, para mamadas e trocas no escuro. Em Ajustes → Aparência, escolhe-se o tema e dá para **ligar sozinho num horário** (padrão 22:00 às 06:00; a janela pode passar da meia-noite; começo igual ao fim nunca liga). O botão do topo ("Sair do modo madrugada") volta ao tema de sempre e, se a madrugada tinha ligado pelo horário, desliga o horário com um aviso.
- **Guardado só no aparelho** (localStorage, como o tema): o tema escolhido e o horário (ligado, começo, fim). Nada é enviado; as preferências não entram na cópia de segurança.
- **Acessibilidade:** a varredura do axe (WCAG 2.2 AA) roda em todas as telas nos três temas (claro, escuro e madrugada), inclusive nas telas novas.
- Revisão de privacidade pelo QA: não se aplica (sem dados).


## 29. Alergias

Recurso 39 do plano (tarefa 65). Nada é enviado.

- **Dado novo:** a lista de alergias do perfil, do bebê ou da mãe: o que causa (remédio, alimento ou outra), o nome (até 60 letras) e, se a mãe quiser, a reação (até 120 letras). Fica na tabela `allergies` do IndexedDB (versão 11 do banco), com `uid` e `updatedAt`. Entra na cópia de segurança (**versão 10**; as versões 1 a 9 continuam restaurando, sem alergias), em "Apagar todos os dados" e some junto com o bebê ou com o perfil da mãe. Não tem lixeira (lista curta, com confirmação ao apagar). Não entra no Google Agenda nem no link de compartilhar.
- **Onde:** Saúde → "Cuidados e segurança" → Alergias (`#/alergias`): anotar, editar e apagar.
- **Aviso:** ao salvar um **remédio** ou um **alimento** cujo nome contém o de uma alergia anotada do mesmo tipo (ou "Outra"), sem diferença de maiúsculas ou acentos (e também se a mãe digitou só o começo do nome), o app abre o aviso "Possível alergia": "Foi anotada alergia a X. Confira com o pediatra ou o profissional de saúde antes de usar (ou oferecer). O app só repete o que foi anotado." A mãe pode **corrigir** ou **salvar mesmo assim**. Textos de menos de 3 letras não disparam o aviso.
- **O app não conclui nada:** nunca diz que "é alergia", nem o que fazer. Depois de salvar uma alimentação com **reação** a um alimento que ainda não está na lista, apenas **pergunta** "Anotar como alergia?" (o texto repete que quem avalia é o profissional de saúde); "Agora não" só salva a alimentação.
- **PDF:** a seção "Alergias anotadas" entra em qualquer relatório do perfil (de qualquer período), logo depois do resumo, para o profissional vê-las.
- **Aguardam revisão do profissional de saúde:** o texto do aviso e o da pergunta.
- Revisão de privacidade pelo QA: pendente.


## 30. Contatos úteis e maternidade escolhida

Recursos 41 e 9 do plano (tarefa 65).

- **Dado novo, de terceiros:** a lista de contatos de saúde da **família** (não de um perfil): tipo (pediatra, obstetra, maternidade, banco de leite, plano de saúde, outro), nome (até 80 letras), telefone, endereço e observação (opcionais), e a marca da **maternidade escolhida** (só uma). São nomes e telefones de profissionais, ou seja, dados de outras pessoas: o texto da tela pede para anotar só o necessário. Ficam na tabela `contacts` do IndexedDB (versão 12 do banco), com `uid` e `updatedAt`. Entram na cópia de segurança (**versão 11**; as versões 1 a 10 continuam restaurando, sem contatos) e em "Apagar todos os dados". **Não** somem ao excluir um bebê nem ao apagar a gestação e o perfil da mãe, porque são da família (a mãe apaga contato por contato, com confirmação). Não entram no PDF, na Jornada, no Google Agenda nem no link de compartilhar.
- **Ligar e mapa só quando a mãe toca:** "Ligar" é um link `tel:` (abre o discador do aparelho; o app não liga sozinho) e "Como chegar" é um link para o Google Maps com o endereço, aberto em outra aba (`rel="noopener noreferrer"`). **O endereço só vai para o Google no momento em que a mãe toca** no botão; a página, sozinha, continua sem nenhuma requisição externa (teste automático). Sem API, sem chave e sem permissão de localização.
- **Telefones nacionais** (conferidos em 03/12/2026): 192 SAMU, 193 Bombeiros, 136 Disque Saúde e 188 apoio emocional. Fontes: página do SAMU 192 do Ministério da Saúde (https://www.gov.br/saude/pt-br/composicao/saes/samu-192) e a lista de Serviços de Utilidade Pública e de Emergência da Anatel (https://www.gov.br/anatel/pt-br/regulado/numeracao/codigos-nacionais/servicos-de-utilidade-publica-e-de-emergencia). Observação: a Anatel lista o 188 como "Linha da Vida", do Ministério da Saúde, e o serviço é atendido pelo CVV (Centro de Valorização da Vida); o app rotula como "Apoio emocional (CVV)". Se o Ministério mudar a operação do 188, o rótulo deve acompanhar.
- **Maternidade escolhida (item 9):** o contato do tipo "Maternidade" marcado como escolhido aparece em destaque, com Ligar e Como chegar, na aba **Gestação** e no **contador de contrações**, onde a mãe mais precisa dele. Escolher outra maternidade tira a escolha da anterior; mudar o tipo do contato tira a escolha.
- Revisão de privacidade pelo QA: pendente.


## 31. Cartão de emergência

Recurso 38 do plano (tarefa 65). Só reúne o que a mãe já anotou; nada é enviado.

- **O que é:** uma tela (`#/emergencia`, por Saúde → Cartão de emergência ou pelo card em Hoje) com a ficha curta do perfil, para mostrar a quem for atender: nome (e idade, no bebê), tipo sanguíneo, **alergias anotadas**, **remédios com doses agendadas** (de 24 horas atrás a 14 dias à frente, um por nome; não é a lista de "remédios em uso" do médico, e a tela diz isso), uma **observação livre** (até 400 letras, para condições e o que mais importar) e os **contatos**: no bebê, pediatra, plano de saúde e banco de leite; na mãe, obstetra, a **maternidade escolhida** para o parto e plano de saúde. Mais os telefones nacionais (seção 30) e um botão para ligar para o SAMU (192). Funciona sem internet.
- **Plano de saúde e carteirinha:** vão como um contato do tipo "Plano de saúde", com o número da carteirinha na observação do contato (texto livre). O **cartão SUS não é coletado** (a política do app diz que não se coleta esse número); se a mãe quiser, pode escrevê-lo na observação, por conta dela.
- **Dados novos:** só a observação livre, num campo opcional do bebê e da mãe (`emergencyNote`), sem tabela nova. Entra na cópia de segurança (**versão 12**; as versões 1 a 11 continuam restaurando, sem o campo) e some com o perfil. O restante vem de dados que já existiam.
- **O app não afirma o que não sabe:** sem alergia anotada, o cartão diz "Nenhuma alergia anotada no app", e **não** "sem alergias"; sem tipo sanguíneo, "não informado".
- **PDF para imprimir** (`report/emergencyPdf.ts`): uma folha A4 com a ficha dentro de uma moldura tracejada (linha de corte), desenhada no aparelho, com "Feito pela família no Crescer Bem... Não substitui documentos médicos: confira os dados antes de usar". Baixa no aparelho e, onde o aparelho sabe compartilhar arquivos, pode ser compartilhado, com o aviso de que tem dados de saúde.
- **Ficou de fora de propósito:** o atalho do ícone do app instalado ("Emergência") do plano. O manifesto já tem 5 atalhos e os aparelhos mostram só os primeiros; um 6º ficaria escondido. Fica para decidir com o responsável pelo produto qual atalho sai.
- **Aguardam revisão do profissional de saúde:** os textos da tela (principalmente "não é a lista de remédios em uso do médico").
- Revisão de privacidade pelo QA: pendente.


## 32. Perguntas para a consulta

Recurso 36 do plano (tarefa 65). Nada é enviado.

- **Dado novo:** as perguntas que a mãe anota para o profissional (texto livre de até 200 letras, a data em que foi anotada e, quando respondida, o texto da resposta de até 400 letras, a data e a consulta), do bebê ou da mãe (até 100 por perfil). Ficam na tabela `questions` do IndexedDB (versão 13 do banco), com `uid` e `updatedAt`. Entram na cópia de segurança (**versão 13**; as versões 1 a 12 continuam restaurando, sem perguntas), em "Apagar todos os dados" e somem junto com o bebê ou com o perfil da mãe. Não têm lixeira (apagar pede confirmação). **Não vão para o Google Agenda** (são texto livre, possivelmente sensível) **nem para o link de compartilhar**.
- **Onde aparecem:** a tela `#/perguntas` (Saúde → Perguntas para a consulta); um cartão em Hoje, que no dia de uma consulta agendada diz "Hoje tem consulta. Leve estas perguntas"; e uma seção "Suas perguntas" no formulário de consulta: com a consulta agendada, só como lembrete; marcada como **Realizada**, com um campo de resposta por pergunta (opcional), que vira a resposta ao salvar.
- **PDF:** as perguntas **em aberto** entram sempre em "Perguntas para a consulta" (é o que a mãe quer levar), e as **respondidas** só as do período, em "Perguntas respondidas".
- **O app não responde nada e não interpreta a pergunta**: a tela diz que quem responde é o profissional de saúde.
- Revisão de privacidade pelo QA: pendente.


## 33. Busca nos registros

Recurso 48 do plano (tarefa 65). Nenhum dado novo e nada é enviado: a busca roda no aparelho, em memória.

- **O que faz:** a tela `#/busca` (Hoje → "Buscar nos registros") procura um texto nos registros do **perfil ativo** (bebê ou mãe): remédios, vacinas, consultas, sintomas, alimentação, momentos, medidas, sono, fraldas, temperatura, atividades, perguntas e respostas, alergias, hábitos da rotina, e também nos **contatos** da família (nome, tipo, telefone, endereço e observação). Não há diferença de acento nem de maiúsculas ("maca" acha "Maçã"); com mais de uma palavra, **todas** precisam aparecer. Busca de menos de 2 letras não procura nada.
- **Resultados:** do mais recente para o mais antigo (alergias, contatos e hábitos, que não têm data, vão no fim), até 100 (a tela diz quantos achou). Tocar abre o registro (ou a tela da lista, para alergias, contatos, perguntas e hábitos).
- **O que não entra:** o que está na **lixeira** (é uma tabela à parte; volta a ser achado quando restaurado) e os registros de **outro perfil**. Fotos e áudio não são pesquisados.
- **Desempenho:** teste automático com 10 mil registros (cerca de um ano de uso intenso) responde em milissegundos; o índice é refeito na memória quando os dados mudam. Nada é guardado em disco a mais.
- Revisão de privacidade pelo QA: não se aplica (sem dados novos).


## 34. Resumo desde a última consulta

Recurso 37 do plano (tarefa 65). Nenhum dado novo é guardado: o resumo é montado na hora, no aparelho, com o que já foi anotado.

- **O que faz:** a aba "Consulta" de Relatórios (e o bloco "Resumo desde a última consulta" dentro do formulário de uma consulta agendada, fechado até a mãe abrir) junta o que foi anotado **depois da última consulta marcada como "Realizada"**: orientações dessa consulta, medidas (a última até o dia da consulta contra a última de agora, com a diferença e a média de peso por semana), alimentação (médias por dia e alimentos novos), sono, fraldas, sintomas e temperatura (maior valor anotado), remédios (dadas, puladas, sem registro), vacinas aplicadas, marcos novos, alergias, perguntas em aberto e respondidas, e a próxima consulta agendada.
- **Período:** do dia da consulta até hoje. Sem nenhuma consulta realizada, cobre os últimos 30 dias e diz isso. Com mais de uma consulta feita, a mãe pode escolher outra como ponto de partida (as 6 mais recentes).
- **O que o texto faz e não faz:** só descreve (totais, médias, maior valor). Não diz se algo está normal, não manda ligar nem recomenda nada. Os textos fixos são só rótulos e avisos de método (por exemplo, o que significa "Sem registro" nas doses).
- **PDF:** o botão "Baixar o PDF do resumo" gera o arquivo no aparelho, com o mesmo gerador do relatório de acompanhamento (o gerador só é carregado quando ela pede). O PDF tem dados de saúde: ao compartilhar, a tela avisa para escolher com cuidado o destinatário. Um mês típico cabe em até 2 páginas (teste automático).
- **O que sai do aparelho:** nada, a não ser que ela baixe ou compartilhe o PDF por conta própria.
- Revisão de privacidade pelo QA: não se aplica a dados novos; a revisão de saúde dos rótulos fica pendente com os demais textos clínicos.


## 35. Alimentos novos

Recurso 24 do plano (tarefa 65). Nenhum dado novo é guardado e nada sai do aparelho: a tela `#/alimentos` cruza o que a mãe já anotou na alimentação (campo "O que foi oferecido?") com um catálogo que vem junto do app.

- **O que faz:** mostra, por grupo do Guia Alimentar (cereais, raízes e tubérculos, feijões, legumes e verduras, frutas, carnes e ovos, leites e queijos, amendoim/castanhas/nozes), quais alimentos já foram oferecidos (com a primeira data e quantas vezes) e quais ainda não, com um botão "Anotar" que abre a alimentação já com o alimento e "primeira vez" marcados. O que a mãe escreveu e não está no catálogo aparece em "Outros alimentos que você anotou". Não há campo novo no registro: o reconhecimento é feito pelo texto, sem acento e sem diferença de maiúsculas (e com apelidos como "jerimum" e "aipim"), então registros antigos também contam.
- **Fonte do conteúdo:** *Guia Alimentar para Crianças Brasileiras Menores de 2 Anos*, Ministério da Saúde, 2019. A lista de alimentos e os cuidados de cada grupo seguem as seções de cada grupo do guia; a lista "O que o guia manda não oferecer" (açúcar, mel, pipoca, ultraprocessados, bebidas com cafeína) vem das seções correspondentes. O PDF foi lido por completo na cópia hospedada pela Fiocruz (Portal de Boas Práticas); o texto do PDF tem uma fonte com codificação quebrada em vários trechos, que foi decodificada à mão, e **só entraram frases cujos números estavam legíveis ou que o contexto confirma**.
- **O que o app NÃO faz, de propósito:** o guia não traz lista de "alimentos alergênicos" para a introdução alimentar nem "dias de observação" entre um alimento novo e outro, então o app **não inventa nenhum**. O destaque de alergia usa só o que o guia diz (na parte sobre amamentação): "o alimento ingerido pela mãe que mais causa alergia na criança é o leite de vaca, mas outros alimentos também podem causar alergia", e os sinais que ele cita (sangue nas fezes, refluxo, irritabilidade), com a orientação de procurar o médico. O leite de vaca recebe só um lembrete para ler esse aviso.
- **Perfil da mãe:** a tela explica que é do bebê.
- Revisão de privacidade pelo QA: não se aplica a dados novos. **Revisão de saúde pendente** para os textos de cuidado de cada grupo e para o aviso de alergia.


## 36. Pacote por link e modo babá

Recursos F0.7 e 45 do plano (tarefa 65). Duas partes: a base, que é o "pacote por link de ida e volta" (um envelope genérico que a lista de nomes também vai usar), e o modo babá, que é o primeiro uso dele.

**O pacote por link (F0.7)**
- **O que é:** um link `.../#/pacote?d=<texto>` que leva dados **dentro do próprio endereço**. Tudo depois do `#` fica no navegador e **nunca é enviado a servidor**, nem ao do Crescer Bem. O texto é um JSON compactado (deflate) em base64, com `{versão, tipo, conteúdo}`. O link da jornada compartilhada (`#/ver?d=`) continua funcionando como antes (usa o mesmo codificador, em `domain/linkCodec.ts`).
- **O que vem de um link nunca é confiável.** Tetos de tamanho (30 mil letras no link e 100 KB depois de descompactar, para barrar arquivo "bomba"), versão e tipo conhecidos, e **cada campo conferido** (tipo, tamanho, data e hora que existem, números dentro de faixa, telefone só com dígitos e símbolos de telefone). Qualquer campo fora do formato anula o pacote inteiro. Todo texto aparece como texto (nunca como HTML). Há testes automáticos com links quebrados, cortados, de outra versão, de outro tipo e com conteúdo inflado.
- **Nada é gravado sem confirmação:** abrir um link só mostra o conteúdo. Para guardar algo, a pessoa precisa de uma tela de conferência e de um toque.

**Modo babá (45)**
- **Quem usa:** a mãe, no perfil do bebê (Hoje → Modo babá). No perfil da mãe a tela explica que é do bebê.
- **Ida:** a mãe escolhe o que vai no resumo: últimas mamadas e refeições (6), últimos sonos (4), remédios agendados para hoje, alergias, contatos (um a um; **o nome e o telefone vão no link**) e um recado de até 400 letras. Uma lista que ela não marca **não vai e nem aparece** para quem recebe; uma lista marcada e vazia aparece como "nada anotado". Para gerar, ela lê o aviso e marca "Entendi e vou enviar só para quem cuida do bebê". Sai um link e, se couber (até 1.800 letras), um **QR code feito no aparelho** (biblioteca `qrcode-generator`, MIT, empacotada e carregada só quando ela toca em "Mostrar o QR code").
- **Quem cuida:** abre o link no celular, **sem cadastro e sem instalar nada**, e vê o recado, as alergias, os remédios de hoje, o que foi anotado antes e os contatos, com o 192 sempre à mão. Pode anotar mamada, mamadeira, comida, água, fralda e sono, e marcar "Dei" nos remédios. **O app não calcula dose nem horário.** As anotações ficam só no aparelho dela (localStorage, até 80) até ela gerar o link de devolução; ela pode limpá-las depois.
- **Volta:** o link de devolução leva as anotações, o nome (opcional) e um recado. A mãe abre, escolhe o perfil, vê cada anotação com uma caixa para marcar (anotações com data no futuro ou sono impossível aparecem sem caixa e com o motivo) e só então importa. Cada registro importado leva a observação "Anotado por <nome> (modo babá)". A dose marcada "Dei" passa a "Realizada" na dose agendada correspondente (mesmo nome e horário); sem correspondência, vira uma dose realizada nova.
- **Proteções na volta:** aviso se o link **não foi gerado neste aparelho** (guarda-se só o código do pacote e o perfil, no localStorage, para reconhecer); aviso e confirmação se o **mesmo link já foi importado** (guarda-se um resumo de 32 bits do texto, para não repetir registros sem querer); aviso se o nome do bebê no link é diferente do perfil escolhido.
- **O que sai do aparelho:** só o que a mãe gera e envia por conta própria. O link tem dados de saúde do bebê; os aplicativos de mensagem guardam o que é enviado e qualquer pessoa com o link vê o conteúdo. A tela diz isso antes de gerar e a cuidadora é avisada de novo ao devolver.
- Revisão de privacidade pelo QA: **pendente** (dados de saúde e telefones de terceiros que passam por link). Revisão de saúde dos textos: pendente.


## 37. Lista de nomes

Recurso 7 do plano (tarefa 65). Tabela nova `babyNames` (banco na versão 14, cópia de segurança na versão 14; cópias antigas continuam restaurando e a lista fica vazia). É do **perfil da mãe**: precisa da gestação cadastrada, e some junto com "Apagar dados da mãe" e "Apagar todos os dados".

- **O que guarda:** nome (até 40 letras), significado (200), origem (60) e uma observação só dela (200), tudo **digitado por ela** (o app não traz base de nomes nem diz o que um nome significa); se é favorito; e, se vier de uma votação, a **nota de 1 a 5 do parceiro** e uma frase (200). Limite de 100 nomes, sem repetir (sem diferença de acento ou de maiúsculas). Não vai para a lixeira (é uma lista leve, com confirmação ao apagar).
- **Votação por link (usa o pacote por link, seção 36):** a mãe gera um link com os nomes (até 30; só os favoritos, se quiser), com **nome, significado e origem**. **Não vão no link:** a observação dela, a marca de favorito e a nota do parceiro. Antes de gerar ela lê o aviso e marca "Entendi e vou enviar só para quem eu quero que veja". Quem abre vê a lista **sem cadastro**, dá uma nota de 1 a 5 (e uma frase, se quiser) e **devolve por outro link**. As notas ficam só no aparelho de quem votou (localStorage) até serem devolvidas.
- **Volta:** a mãe abre o link (ou cola em "Receber as notas"), vê cada nota numa caixa de marcar e só então guarda. Notas de nomes que não estão (mais) na lista aparecem sem caixa. Há os mesmos avisos do modo babá: link que **não foi gerado neste aparelho** e link **já guardado** (guarda-se só o código do pacote e um resumo de 32 bits do texto, no localStorage).
- **Nascimento:** no cadastro "O bebê nasceu", os nomes favoritos aparecem como sugestão (um toque preenche o campo do nome).
- **O que sai do aparelho:** só o que a mãe gera e envia. A lista tem nomes que talvez ainda sejam segredo; os aplicativos de mensagem guardam o que é enviado.
- Revisão de privacidade pelo QA: pendente (dados novos de uma gestação; envio por link).


## 38. Vacinas sugeridas da gestante

Recurso 3 do plano (tarefa 65). Nenhum dado novo além de vacinas comuns no perfil da mãe (tabela `vaccines`, `babyId` = perfil da mãe). Na aba Saúde → Vacinas do perfil da mãe, com uma gestação em andamento, aparece "Adicionar vacinas da gestação".

- **Fonte:** *Caderneta Brasileira da Gestante* (Ministério da Saúde, 2026), seção 4.3 "Vacinas no pré-natal", lida no PDF oficial do gov.br. A lista traz as vacinas que valem para toda gestante: **dTpa** (a partir da 20ª semana, a cada gestação), **VSR** (a partir da 28ª semana, dose única a cada gestação), **influenza** (uma dose por temporada, em qualquer fase), **Covid-19** (1 dose a cada gestação, após 6 meses da última) e **hepatite B** (completar o esquema de 3 doses; se não der tempo, até 45 dias após o parto). Cada uma leva a observação da caderneta.
- **Datas:** só as duas que a caderneta liga a uma semana ganham data prevista (a semana de gestação contada pela data provável do parto, 280 dias). As demais ficam sem data, só com a orientação.
- **O que o app NÃO faz:** não decide quem precisa de quê. DT (para quem tomou só uma dose antes), febre amarela e raiva (situações específicas) ficam só num texto "a equipe avalia". A lista é editável e a caderneta de vacinação da mãe continua sendo a referência.
- Não repete o que já existe (mesmo nome e dose). Revisão de saúde do texto das observações: pendente.


## 39. Ganho de peso na gestação

Recurso 2 do plano (tarefa 65). Dois campos opcionais novos, **só neste aparelho**: o **peso de antes da gestação** (na gestação, em kg) e a **altura** (no perfil da mãe, em cm). Cópia de segurança na versão 15 (cópias antigas continuam restaurando); apagar a gestação ou o perfil da mãe apaga os dois.

- **O que mostra (aba Gestação → "Ganho de peso"):** o **IMC de antes da gestação** e a classe (baixo peso < 18,5; adequado de 18,5 a < 25; sobrepeso de 25 a < 30; obesidade 30 ou mais), o **ganho total que a caderneta indica até 40 semanas** para essa classe (baixo peso 9,7 a 12,2 kg; eutrofia 8 a 12 kg; sobrepeso 7 a 9 kg; obesidade 5 a 7,2 kg) e o **ganho até agora** (último peso registrado menos o peso de antes), com a semana pela regra de arredondamento da caderneta.
- **Fonte:** *Caderneta Brasileira da Gestante* (Ministério da Saúde, 2026), seção 4.5.2 e Parte VIII "Ganho de peso gestacional" (gráficos de Kac et al., 2021). Os números acima são os títulos dos quatro gráficos, lidos no PDF; **a faixa semana a semana está nas imagens dos gráficos e o app não a reproduz**. O texto também cita a taxa mínima de ganho por semana para quem já passou do máximo (242, 200, 175 e 125 g por classe), que o app mostra.
- **O que o app NÃO faz:** não diz se o ganho está "adequado", "acima" ou "abaixo" (a tela diz que quem avalia é a equipe do pré-natal). Em **gêmeos** não mostra a faixa (a caderneta diz que o instrumento não foi testado em gestações múltiplas nem em adolescentes).
- **Outra correção:** salvar "Dados da gestação" passou a preservar o resto do perfil da mãe (antes, a observação do cartão de emergência era apagada ao salvar).
- Revisão de saúde dos números e dos textos: **pendente** (o plano pedia revisão antes de mostrar a faixa; o app mostra a faixa total com o aviso de que a equipe avalia).


## 40. O bebê nesta fase

Recurso 4 do plano (tarefa 65). Nenhum dado novo: um cartão em Hoje e na aba Gestação (perfil da mãe, com gestação em andamento) mostra o texto da caderneta para a fase em que ela está.

- **Fonte:** *Caderneta Brasileira da Gestante* (Ministério da Saúde, 2026), seção 2.2.2, que descreve o bebê por **fases de semanas** (até 4 semanas; até o fim do 3º mês; a partir de 14; 17 a 18; 20 a 24; 25 a 32; 33 a 36; 37 a 42), com o tamanho (cm e g) e a comparação com uma fruta. O app usa o texto da caderneta, sem acrescentar nada.
- **Divergência do plano:** o plano falava em um cartão por semana (da 4ª à 42ª). A fonte oficial só descreve por fases, e o app **não inventa** o que falta: as semanas entre duas fases descritas (por exemplo, a 19ª) mostram a fase anterior, com o nome dela, e o cartão diz que a caderneta descreve por fases e que os tamanhos são aproximados.
- A semana é a de gestação completa pela data provável do parto (280 dias). Revisão de saúde dos textos: pendente.


## 41. Glicemia em casa

Recurso 8 do plano (tarefa 65). Tabela nova `glucose` (banco na versão 15, cópia de segurança na versão 16; cópias antigas continuam restaurando e a tabela fica vazia), do **perfil da mãe**: precisa da gestação cadastrada, some com "Apagar dados da mãe" e "Apagar todos os dados", entra na cópia de segurança.

- **É opcional:** a tela começa desligada e explica que é para quem a equipe do pré-natal pediu para medir a glicemia em casa; a mãe liga em "Acompanho a glicemia" (guardado no perfil dela: `tracksGlucose`). Desligar não apaga nada.
- **O que guarda:** cada medida em **mg/dL** (inteiro, de 20 a 600), o momento (em jejum, antes da refeição, 1 h depois, 2 h depois ou outro), data e hora e uma observação (200 letras). Sem lixeira (lista leve, com confirmação ao apagar).
- **Metas:** são **as que a equipe passou, digitadas pela mãe** (valor máximo por momento, de 40 a 300 mg/dL; em branco = sem meta). **O app não traz meta padrão**: o plano só permitia metas padrão com fonte aprovada em revisão, e a Caderneta Brasileira da Gestante (2026) não traz metas de glicemia caseira. Guardadas no perfil da mãe (`glucoseTargets`).
- **O que mostra:** as medidas do dia, o resumo dos últimos 14 dias por momento (quantas, menor, maior, média e quantas passaram da meta que ela anotou) e um gráfico por momento com a linha da meta e a tabela com os mesmos dados. **É uma comparação com a meta dela, não um diagnóstico**: o texto fala "acima da meta que você anotou"; sem meta para o momento, nada é marcado.
- **PDF:** o relatório da mãe ganha a seção "Glicemia em casa" quando ela acompanha e há medidas no período (com as metas dela e "(acima)" quando passou). O bebê nunca leva glicemia.
- **O que sai do aparelho:** nada, a não ser o PDF que ela baixar ou compartilhar. Fica fora da busca por enquanto (a busca lê os tipos de registro; a glicemia não é um deles).
- Revisão de saúde dos textos: pendente.


## 42. Plano de parto

Recurso 5 do plano (tarefa 65). Tabela nova `birthPlans` (banco na versão 16, cópia de segurança na versão 17; cópias antigas continuam restaurando e o plano fica vazio), um registro por perfil da mãe: precisa da gestação cadastrada, some com "Apagar dados da mãe" e "Apagar todos os dados", entra na cópia de segurança.

- **O que guarda:** como ela prefere ser chamada, o acompanhante, a doula/parteira/enfermeira obstétrica (até 120 letras cada), as **opções marcadas** do modelo e um texto livre (600 letras). São dados pessoais e de saúde reprodutiva; ficam só neste aparelho.
- **Fonte do modelo:** *Caderneta Brasileira da Gestante* (Ministério da Saúde, 2026), seções 5.1.1 e 5.1.4: as **28 opções** são as frases do modelo da caderneta (durante o trabalho de parto, durante o parto, cuidados iniciais do bebê, caso seja necessária uma cesariana e as opções finais sobre placenta, contracepção e privacidade), em primeira pessoa, sem acréscimos. O agrupamento das três últimas é do app. A tela e o PDF trazem o aviso da caderneta: "o plano de parto é uma carta de intenções", "não é um contrato" e pode ser ajustado.
- **O que o app NÃO faz:** não sugere o que marcar, não diz que escolha é melhor e não promete que a maternidade vai seguir o plano. Só junta o que ela marcou e escreveu.
- **PDF:** o botão "Baixar o PDF do plano" salva o que está na tela e gera o arquivo no aparelho (um parágrafo por opção marcada, nos grupos do modelo, mais o que ela escreveu; o gerador só é carregado quando ela pede). O PDF tem dados pessoais: ao compartilhar, a tela avisa para escolher com cuidado o destinatário.
- **Checklist da maternidade:** o item "Plano de parto, se você fez um" ganhou o link "Abrir o plano de parto".
- Revisão de saúde dos textos do modelo e da divisão em grupos: pendente.


## 43. Exames do pré-natal

Recurso 1 do plano (tarefa 65). Tabela nova `exams` (banco na versão 17, cópia de segurança na versão 18; cópias antigas continuam restaurando e a tabela fica vazia) e um novo tipo de registro, `EXAM`, no perfil da mãe: precisa da gestação cadastrada, vai para a **lixeira** (com as fotos) quando excluído, some com "Apagar dados da mãe" e "Apagar todos os dados" e entra na cópia de segurança.

- **O que guarda:** nome (120 letras), fase da gestação, data do pedido, data em que foi feito, o **resultado** como o laboratório entregou (600 letras, texto livre da mãe), uma observação (400) e **fotos do pedido ou do laudo** (a mesma regra das outras fotos: ficam só no aparelho e a mãe escolhe se vão no PDF). São dados de saúde.
- **Fonte da lista de sugestões:** *Caderneta Brasileira da Gestante* (Ministério da Saúde, 2026), seção 4.2: os exames de rotina de cada fase (1º trimestre ou 1ª consulta com 15, 2º trimestre com 4, 3º trimestre com 8 e parto/pós-parto imediato com 4), os que a equipe pede "por indicação clínica" (7) e os complementares do pré-natal de alto risco (6), com as condições da caderneta ("para gestantes com fator Rh negativo", "idealmente entre 7 e 12 semanas"...). A mãe adiciona à lista com um toque, como "a fazer".
- **O que o app NÃO faz:** **não interpreta resultado e não guarda valores de referência** (variam de laboratório para laboratório); o texto do resultado é só o que ela copiou do laudo. Não decide quais exames ela precisa: quem pede é a equipe (a tela repete isso).
- **Onde aparece:** em Saúde e na aba Gestação (atalho "Exames do pré-natal"); no Calendário e em Hoje, com título "Exame: nome" (data de realização ou, se ainda não foi feito, a do pedido; exames sem data não entram); no PDF, na seção "Exames do pré-natal" (período pela mesma data) com o aviso de que o app não interpreta; e na busca.
- **Divergências do plano:** (1) **só fotos (imagens)**, não PDF: aceitar arquivo PDF exigiria mudar a validação das fotos e criar um visualizador, e fica para depois; (2) **não vai para o Google Agenda** (o plano previa um título discreto "Exame"; a sincronização da Agenda não foi estendida); (3) a Jornada não mostra exames.
- Revisão de privacidade pelo QA: pendente (dados de saúde com fotos). Revisão de saúde dos textos: pendente.


## 44. Pós-parto, consultas do pós-parto e sono da mãe

Itens 11, 13, 14 e 16 do plano (tarefa 64), a partir da *Caderneta Brasileira da Gestante* (Ministério da Saúde, 2026), Parte VI "Puerpério". Nenhuma tabela nova.

- **Tela "Pós-parto" (`#/pos-parto`):** em Saúde (perfil da mãe) e na aba Gestação; Hoje mostra "Pós-parto: dia N" nos 60 dias depois do parto. É **o texto da caderneta, sem acréscimos**: os sinais para procurar um serviço de saúde agora (seção 6.2: sangramento e infecção, pressão/circulação/respiração, estado geral e neurológico, saúde mental; febre a partir de 37,8 °C), o que é comum nos primeiros dias e os cuidados (6.1), amamentação (dificuldades comuns, quando procurar a UBS e a Rede de Bancos de Leite Humano, 6.4), emoções e saúde mental (baby blues x depressão, sinais de alerta emocionais e onde buscar ajuda, 6.8), o que conversar com a equipe no plano de pós-parto (6.5) e planejamento sexual e reprodutivo (6.6). Tem o 192 e o CVV 188 à mão e atalhos para registrar temperatura, pressão e sintoma pelas telas que já existem.
- **O que o app NÃO faz:** não diagnostica, não pontua e não diz "você tem" nada: só mostra a lista e manda procurar o serviço de saúde, como a caderneta. **Não foi criada uma regra automática nova** em `attentionSigns.ts` para a mãe (o plano previa): a regra de febre já existente (37,8 °C) já vale para ela e o resto fica como lista, porque a caderneta não dá limites numéricos para os outros sinais.
- **Divergências do plano:** (1) o "registro rápido de recuperação" (sangramento, dor, cicatriz) e o "diário da amamentação" **não viraram tabelas nem novos sintomas**: a mãe usa os registros de sintoma e temperatura que já existem; (2) a consulta de revisão é **"em torno de 30 dias após o parto"**, como na caderneta de 2026 (o plano falava em até 42 dias).
- **Consultas do pós-parto (item 13):** no cadastro "O bebê nasceu", a opção, **marcada por padrão**, "Marcar as duas consultas do pós-parto para mim" cria duas consultas agendadas no perfil da mãe: uma 7 dias depois do parto (primeira semana depois da saída da maternidade) e outra 30 dias depois, às 9h, com o motivo "boa hora para tirar dúvidas sobre o corpo, as emoções, a amamentação e o planejamento reprodutivo". **As datas são sugestões** (a tela diz para ajustar às que a UBS marcar). Vão para a Agenda do Google como qualquer consulta, se ela ligou a Agenda.
- **Sono da mãe (item 16):** a tela de sono passou a abrir também no perfil da mãe (antes caía em Hoje), com a média da semana e **o maior sono de uma vez**, sem metas, e um texto de apoio ("se o cansaço pesar, converse com a sua rede de apoio ou com a equipe de saúde"). Atalho "Meu sono" em Saúde. Os registros usam a tabela `sleeps` com o dono da mãe, que já entrava na cópia de segurança e no PDF.
- Revisão de saúde dos textos: pendente (são os da caderneta, em frases curtas).


## 45. Humor e bem-estar

Item 12 do plano, **versão reduzida** (tarefa 64). Tabela nova `moods` (banco na versão 18, cópia de segurança na versão 19; cópias antigas continuam restaurando e a tabela fica vazia), do **perfil da mãe**: um registro por dia, some com "Apagar dados da mãe" e "Apagar todos os dados" e entra na cópia de segurança.

- **O que guarda:** o humor (5 opções com texto: muito bem, bem, mais ou menos, mal, muito mal), a energia (opcional: com energia, cansada, muito cansada), "precisei de ajuda hoje" e uma nota (300 letras). Guardar de novo no mesmo dia troca o registro. São dados sensíveis.
- **Privacidade reforçada:** o registro é **só dela**: **fica fora do PDF, da busca, dos links (jornada, modo babá, nomes), da Agenda e da lixeira** (testes automáticos conferem o relatório e a busca). Não há integração com a Evolução. Só sai do aparelho dentro da cópia de segurança, que ela exporta e pode proteger com senha.
- **O que o app NÃO faz:** não é questionário, não pontua e não diagnostica. **O questionário de Edimburgo (EPDS) não foi incluído**: o plano exigia a versão validada em português com citação e permissão de uso conferidas, e isso não foi verificado; fica para quando houver essa confirmação e a revisão de saúde. Por isso também não há a "pergunta 10" nem ponto de corte.
- **Quando ela marca "precisei de ajuda hoje":** a tela mostra "Você não precisa passar por isso sozinha" com o texto do SUS da caderneta (6.8.3), o CVV 188 e o SAMU 192, o link para os sinais de alerta emocionais (tela de Pós-parto) e os contatos úteis.
- Revisão de privacidade pelo QA: pendente (dado sensível de saúde mental). Revisão de saúde dos textos: pendente.


## 46. Ordenha e estoque de leite

Item 15 do plano (tarefa 64). Tabela nova `milkExpressions` (banco na versão 19, cópia de segurança na versão 20; cópias antigas continuam restaurando e a tabela fica vazia), do **perfil da mãe**: some com "Apagar dados da mãe" e "Apagar todos os dados", entra na cópia de segurança, **não entra no PDF nem na busca** (testes automáticos conferem) e não tem lixeira (lista leve, com confirmação ao apagar).

- **O que guarda:** data e hora da ordenha, o lado (esquerdo, direito ou os dois), os **ml** (inteiro de 1 a 1.500), **onde guardou** (geladeira, congelador ou freezer, ou uso imediato), uma observação (200 letras) e, depois, quando foi usada ou descartada.
- **Prazos (conferidos na fonte oficial):** *Guia Alimentar para Crianças Brasileiras Menores de 2 Anos, versão resumida* (Ministério da Saúde, 2021), seção "Como guardar o leite retirado do peito": **congelador ou freezer, até 15 dias** (para doar a um Banco de Leite Humano, transportar antes desse prazo) e, na **prateleira da geladeira mais próxima ao congelador, até 12 horas**; "se ultrapassar esses prazos de armazenamento, o leite deverá ser descartado". Para os números foi lida a versão resumida, porque o PDF completo tem a fonte quebrada e os números sumiram do texto extraído. O texto "como guardar e oferecer" da tela é o do guia (etiqueta com a data, validade contada da primeira coleta quando se junta no mesmo frasco, descongelar em banho-maria com o fogo apagado, não ferver nem aquecer no micro-ondas, não congelar de novo e usar em até 12 horas na geladeira).
- **O que mostra:** o estoque (ml total, na geladeira e no congelador), a lista "use primeiro" (vence antes primeiro) com o tempo que falta, um aviso do que vence nas próximas 24 horas (limite do app para ordenar a lista, não é recomendação clínica), o que venceu à parte, pedindo para descartar (como o guia manda), e o histórico (usadas, descartadas e de uso imediato).
- **O que o app NÃO faz:** não diz que um leite "está bom" nem "próprio para consumo": só calcula a validade pelos prazos do guia e manda descartar o vencido. **Divergência do plano:** dar baixa pela mamada de leite materno na mamadeira **não é automático** (a mamada é do bebê e o estoque é da mãe): a baixa é manual ("Usei").
- Revisão de saúde dos textos: pendente (são os do guia).


## 47. Volta ao trabalho

Item 18 do plano (tarefa 64). Dois campos opcionais novos no perfil da mãe, **só neste aparelho**: a **data da volta** e a **meta de estoque de leite** em ml (cópia de segurança na versão 21; cópias antigas continuam restaurando). Apagar o perfil da mãe apaga os dois.

- **O que faz:** a tela "Volta ao trabalho" (Saúde, perfil da mãe) guarda a data, mostra a contagem ("Faltam N dias para a volta ao trabalho", também em Hoje nos 60 dias antes) e, se ela digitou uma meta, faz a conta com o estoque da tela Ordenha e estoque: "faltam X ml em Y dias (cerca de Z ml por dia)". O checklist da maternidade ganhou a lista **"Volta ao trabalho"** (creche ou cuidador, adaptação, ordenha no trabalho, estoque de leite, como oferecer o leite, documentos e combinados).
- **O que o app NÃO faz:** **não sabe quanto leite o bebê precisa e não sugere meta**: a meta é só o número que ela digitar (a tela diz isso). **Sem conteúdo jurídico** (o item 10 do plano ficou de fora): os itens do checklist são só de organização.
- Revisão de privacidade pelo QA: não se aplica a dado novo sensível (uma data e um número).


## 48. Exercício do assoalho pélvico

Item 17 do plano (tarefa 64). **Nenhuma tabela nova**: as sessões terminadas viram registros do tipo `ACTIVITY` (o mesmo da "barriga para baixo" do bebê), com `kind` `PELVIC_FLOOR` no perfil da mãe, que já entram na cópia de segurança, na lixeira, no PDF e na busca como qualquer atividade. A configuração (tempos, repetições e séries) fica **só neste aparelho** (`localStorage`), conferida de novo ao ler.

- **O que faz:** um cronômetro guiado (Saúde → Assoalho pélvico, perfil da mãe): mostra "Contraia", "Relaxe" e "Descanse" com a contagem de segundos, a série e a repetição, uma barra de progresso, avisa cada troca de passo para leitor de tela (sem repetir a cada segundo) e vibra levemente se o aparelho deixar. Ao acabar o último passo a sessão é salva sozinha; "Terminar agora e salvar" salva o que foi feito até ali e "Cancelar sem salvar" não grava nada. O histórico mostra as sessões por dia.
- **Os tempos são só os que a mãe digitar** (contrair, relaxar, repetições, séries e descanso, cada um com limites de bom senso: 1 a 60 s, 1 a 50 repetições, 1 a 20 séries, até 300 s de descanso). **O app não traz valores recomendados e não ensina a técnica**: a Caderneta Brasileira da Gestante (2026) não trata do exercício do assoalho pélvico, então o texto manda pedir a orientação à equipe de saúde (UBS, fisioterapeuta ou equipe multiprofissional). Sem tempos digitados não dá para começar.
- **Divergência do plano:** o lembrete pela Agenda do Google não foi criado (a Agenda só leva consultas, vacinas e remédios).
- Revisão de saúde dos textos: pendente (são avisos curtos, sem conteúdo clínico próprio).


## 49. Relato do parto

Item 35 do plano (tarefa 64). **Nenhuma tabela nova**: o relato é **um momento** do bebê (`moments`) com os campos novos opcionais `kind` (`BIRTH_STORY`) e `story` (as respostas), que já entra na cópia de segurança, na Jornada e na busca. Só existe um por bebê, na data do nascimento.

- **O que guarda:** respostas em texto a quatro perguntas abertas (como tudo começou, quem estava, o primeiro encontro, o que quer lembrar), cada uma com limite de tamanho. **Todas podem ficar em branco**; salvar com tudo vazio apaga o momento (apagamento definitivo, sem lixeira, porque é o próprio texto dela).
- **Cuidado com o tema:** a tela avisa que o relato é só dela e que, se lembrar do parto trouxer sofrimento, ela pode procurar a UBS ou ligar para o CVV (188). Não há pergunta clínica, nota nem comparação.
- **O que o app NÃO faz:** não analisa o texto e não manda para fora do aparelho. Como é um momento, ele se comporta como os outros momentos: **aparece na Jornada (um trecho do texto), no PDF do relatório e na busca**; no link compartilhado da Jornada vai **só o título** "Relato do parto", nunca o texto. Quem não quiser o texto no PDF, não preenche. Cópia antiga (sem `kind`/`story`) continua restaurando.
- Revisão de saúde dos textos: não se aplica (as perguntas não trazem conteúdo clínico).


## 50. Cartas para o bebê

Item 32 do plano (tarefa 64). Tabela nova `letters` (versão 20 do banco, cópia na versão 23; cópias antigas continuam restaurando e esvaziam a tabela). **Divergência do plano:** cada carta pertence ao **bebê** (`babyId`), não à mãe, para quem só tem o bebê cadastrado também poder usar.

- **O que guarda:** título, texto, dia de escrever, **dia de abrir** (precisa ser depois de hoje ao lacrar) e, quando abre, o dia em que abriu.
- **Lacrada de verdade só na tela:** até o dia de abrir, a lista mostra **só o título e a data**; o texto não aparece em lugar nenhum da interface. **Isto não é criptografia** e a tela diz isso: quem tiver o aparelho desbloqueado ou a cópia de segurança consegue ler o texto. Abrir antes da data pede confirmação ("deixa de ser uma surpresa"). Quando chega o dia, a tela Hoje mostra "Há uma carta para abrir".
- **O que o app NÃO faz:** a carta **não vai para o PDF, para a busca, para os links nem para a Agenda do Google**; só para a cópia de segurança (como todo o resto do aparelho). Apagar pede confirmação e não tem lixeira. Excluir o bebê leva as cartas dele.
- Revisão de privacidade pelo QA: pendente (texto livre e pessoal; a cópia de segurança leva o texto sem proteção extra).


## 51. Visitas e presentes

Item 34 do plano (tarefa 64). Tabela nova `visits` (versão 20 do banco, cópia na versão 23). **Divergência do plano:** pertence ao **bebê**, não à mãe.

- **O que guarda:** quem visitou (nome ou apelido), a data, o presente (opcional), uma observação (opcional) e se **já agradeceu**. A tela destaca "Falta agradecer" com a lista de quem ainda não foi agradecido.
- **São nomes de pessoas de fora, que não sabem que estão no app.** Por isso os nomes ficam **só neste aparelho e na cópia de segurança**: não vão para o PDF, para a busca, para os links nem para a Agenda. Apagar a visita é definitivo (sem lixeira); excluir o bebê leva as visitas dele.
- Revisão de privacidade pelo QA: pendente (dados de terceiros; vale conferir se o texto da tela basta para a mãe entender onde ficam).



## 52. Dentes de leite

Item 25 do plano (tarefa 64). Tabela nova `teeth` (versão 21 do banco, cópia de segurança na versão 24; cópias antigas continuam restaurando e esvaziam a tabela). Um registro por dente e por bebê: o **código FDI** (51 a 55, 61 a 65, 71 a 75 e 81 a 85, os 20 dentes de leite) e a **data** em que apareceu. Excluir o bebê leva os dentes dele.

- **O que faz:** a tela "Dentes de leite" (Hoje, perfil do bebê) mostra um desenho da boca e a lista dos 20 dentes, de cima e de baixo, com botões para marcar a data, mudar a data e desmarcar (com confirmação). O **primeiro dente** aparece na Jornada ("Primeiro dente", com o nome do dente). Quem usa teclado ou leitor de tela faz tudo pela lista: o desenho é uma imagem com texto equivalente.
- **Fontes (conferidas em 04/12/2026):** *Caderneta de Saúde da Criança* (Ministério da Saúde, 12ª edição, 2018), "Saúde bucal": primeiro dente de leite aos **5 a 6 meses** (com possível alteração do sono, mais saliva, coceira na gengiva e irritabilidade), primeiro molar de leite aos **10 a 12 meses**, os **20 dentes aos 3 anos**, e a orientação de limpeza (escova pequena de cerdas macias, menos que um grão de arroz de creme dental com flúor, duas vezes ao dia). *Linhas de Cuidado* do Ministério da Saúde (puericultura, "Saúde bucal"): incisivos inferiores entre o 6º e o 8º mês, superiores entre o 8º e o 10º, "o retardo na erupção não deve ser motivo de preocupação, pois ainda poderá ocorrer até o décimo sexto mês" e a primeira consulta odontológica entre o primeiro dente e os 12 meses. A página das Linhas de Cuidado foi lida por um agente auxiliar e conferida contra a busca; vale reconferir o trecho na revisão de saúde.
- **O que o app NÃO faz:** **caninos e segundos molares ficam sem idade**, porque as fontes lidas não trazem; o app não inventa. **Não avalia se a criança está no tempo certo**, não alerta por atraso e não faz diagnóstico: a tela diz que cada criança tem o seu tempo e manda conversar com a equipe de saúde ou o dentista em caso de dúvida. O dente não é um registro de linha do tempo: não vai para Hoje, Calendário, lixeira, PDF do relatório nem busca; desmarcar apaga a data (sem lixeira).
- **Divergência do plano:** o desenho é simples (20 elipses em dois arcos), sem a ordem típica completa de erupção, pelo motivo acima.
- Revisão de saúde dos textos: pendente (são os trechos oficiais acima, parafraseados).



## 53. Brincadeiras por idade

Item 29 do plano (tarefa 64). **Nenhuma tabela nova e nenhum dado novo guardado**: é conteúdo fixo do app (`content/stimulation.ts`), sem coleta.

- **Fonte (conferida em 04/12/2026):** *Caderneta de Saúde da Criança*, Ministério da Saúde (12ª edição, 2018), seção "Estimulando o desenvolvimento da criança com afeto", **páginas 19 a 22**, em 10 faixas de idade: do nascimento a 2 meses, 2 a 4, 4 a 6, 6 a 9, 9 meses a 1 ano, 1 ano a 1 ano e 3 meses, 1 ano e 3 a 1 ano e 6, 1 ano e 6 a 2 anos, 2 anos a 2 anos e 6 meses e 2 anos e 6 meses a 3 anos. O texto da caderneta foi só ajustado de redação para caber numa frase por item. O **aviso de segurança** da brincadeira com objetos pequenos ("sempre com um adulto por perto... muito cuidado para ela não colocar esses objetos na boca, no nariz ou nos ouvidos") fica junto da brincadeira, e um teste confere isso. A seção "Se tiver dúvida no desenvolvimento" traz as orientações da caderneta ("converse com o profissional de saúde").
- **O que faz:** a tela "Brincadeiras por idade" mostra a faixa atual aberta e as outras fechadas, e o cartão "Ideia do dia" em Hoje (perfil do bebê, até os 3 anos) sugere uma brincadeira da faixa. A ideia **não sorteia**: anda uma por dia pelas brincadeiras da faixa e é a mesma o dia inteiro. Só entram na ideia do dia as brincadeiras, não as orientações de cuidado ("seja firme e claro", controle de fezes e urina). A tela de Marcos do desenvolvimento ganhou um atalho para cá.
- **O que o app NÃO faz:** **não são metas e o app não avalia o desenvolvimento**; a tela diz que cada criança tem o seu ritmo. A idade usada é a **do nascimento** (a caderneta não pede idade corrigida para as brincadeiras). Depois dos 3 anos a caderneta não traz mais sugestões: a ideia do dia some e a tela avisa.
- Revisão de saúde dos textos: **pendente** (são os da caderneta, com ajuste de redação).


## 54. Álbum da barriga

Item 6 do plano (tarefa 64). **Nenhuma tabela nova**: as fotos usam a tabela de fotos que já existe, com o novo dono `BELLY` (no fim de `RECORD_TYPES`), no perfil da mãe. O `ownerId` junta a gestação e a semana (gestação × 100 + semana), assim duas gestações não se misturam. Cópia de segurança na versão 25 (cópias antigas continuam restaurando).

- **O que faz:** uma foto por semana de gestação (da 4ª à 42ª), em grade; a semana atual vem destacada. Dá para trocar e remover (com confirmação), **comparar duas semanas lado a lado** e **montar uma colagem** (das duas semanas ou do álbum todo) para baixar ou compartilhar.
- **Privacidade:** é foto do corpo da mãe, então a tela repete que as fotos ficam só neste aparelho. Ao escolher a foto, o app a reduz (lado maior de 1.600 px) e a **regrava do zero como JPEG, o que descarta os metadados da câmera (como a localização)**. A colagem é desenhada **no aparelho** (canvas), só quando a mãe pede, com no máximo 4.096 px de lado; a imagem só sai do aparelho se ela baixar ou compartilhar. Nada é enviado a servidor.
- **Onde NÃO aparece:** não é registro de linha do tempo, então não vai para Hoje, Calendário, busca, PDF do relatório, Jornada, links nem Agenda do Google, e **não passa pela lixeira** (remover apaga a foto na hora, depois de confirmar). Entra na cópia de segurança como as outras fotos (e sai com "Apagar todos os dados" e ao apagar o perfil da mãe). Excluir o perfil da mãe leva o álbum.
- **Divergência do plano:** o app guarda **uma foto por semana** (trocar substitui), não várias.
- Revisão de privacidade pelo QA: **pendente** (foto do corpo; a cópia de segurança leva as fotos sem proteção extra, como as outras).


## 55. Foto do mês (mesversário)

Item 30 do plano (tarefa 64). **Nenhuma tabela nova**: a foto do mês é **um momento** do bebê (`moments`) com os campos novos opcionais `kind` = `MONTHLY` e `month` (1 a 12), mais a foto anexada ao momento, como qualquer outra. Cópia de segurança na versão 25.

- **O que faz:** no dia do mesversário (de 1 a 12 meses) e **nos 7 dias seguintes**, Hoje mostra "Hoje <nome> completa N meses!" com o atalho "Fazer a foto do mês" (some quando a foto daquele mês já foi guardada). A tela deixa escolher o mês, a foto e **uma entre 3 molduras** (suave, colorido, estrelas), mostra o cartão pronto (foto, "N meses" e o nome) e oferece **baixar, compartilhar e "Guardar nos momentos"**. Guardar cria o momento "N meses" na data do mesversário (aparece na Jornada) e **guardar de novo troca a foto**: só há um por mês. O "Álbum mês a mês" mostra os 12 meses com a miniatura de cada um. Quem nasceu num dia que não existe no mês (31) tem o mesversário no último dia do mês.
- **Peso e altura vêm desligados:** só entram no cartão se a mãe marcar, e usam a última medida registrada (a caixa mostra o valor que entraria; sem medida registrada, a opção avisa).
- **Privacidade:** a imagem do cartão é gerada **no aparelho** e só sai se a mãe baixar ou compartilhar; a foto é reduzida e regravada do zero (sem os metadados da câmera, como a localização). O momento guardado guarda a **foto original reduzida**, não o cartão com a moldura.
- **O que o app NÃO faz:** não manda a imagem para lugar nenhum, não publica e não sugere o cartão depois dos 12 meses. As molduras são desenhadas pelo próprio app (código), não por designer (a ideia do plano de molduras desenhadas à mão ficou de fora).
- Revisão de privacidade pelo QA: **pendente** (foto de bebê; mesmo tratamento das fotos dos momentos).



## 56. Livro do primeiro ano

Item 31 do plano (tarefa 64). **Nenhuma tabela nova e nenhum dado novo guardado**: o livro é um PDF montado sob demanda com o que a mãe já registrou, e não fica guardado no app.

- **O que faz:** a tela "Livro do primeiro ano" (Hoje, perfil do bebê) deixa ligar ou desligar cinco capítulos: **A espera** (data provável do parto e álbum da barriga), **O nascimento** (data, hora, semanas de gestação e o relato do parto), **Mês a mês** (foto do mês, momentos com as fotos, primeiros alimentos, dentes, marcos e peso, altura e perímetro cefálico), **Como cresceu** (as curvas de crescimento do relatório, com a referência da OMS; precisam do sexo do bebê) e **Cartas**. A foto da capa é a do último mês com foto, ou a que ela escolher entre as fotos do mês. Um resumo mostra quantos capítulos e fotos entram; "Montar o livro" mostra uma barra de progresso (uma foto por vez) e, no fim, oferece **baixar o PDF** e **compartilhar**.
- **Privacidade:** o PDF é montado **no aparelho** (jsPDF, dentro do app), só quando a mãe pede, e só sai daqui se ela baixar ou compartilhar. Nada é enviado a servidor. **Cartas lacradas e as que já chegaram ao dia mas ainda não foram abertas nunca entram**: só as já abertas (a carta continua surpresa). **Nomes de visitas nunca entram.** O capítulo "A espera" **inclui as fotos do álbum da barriga**, que são fotos do corpo da mãe: a opção diz isso e dá para desligá-la. O livro é do bebê: nada do perfil da mãe (glicemia, humor, ordenha) entra.
- **Limites:** no máximo **150 fotos** por livro (a da capa não conta), cada uma com o lado maior de 1.100 px, carregadas uma a uma com um respiro entre elas para o celular não travar; o que passar disso fica de fora e a tela avisa quantas. O teste com **300 fotos de exemplo** gera o livro com 150 em cerca de 3 s (fotos de 1 pixel: o tempo real no celular depende de decodificar as fotos e **não foi medido num aparelho**).
- **Divergências do plano:** não há escolha de meses dentro do capítulo; o teto de 150 fotos e a capa automática foram decisões desta entrega; o PDF é montado de uma vez no fim (só o carregamento das fotos é em partes, com a barra de progresso). As curvas são as do relatório (referência educativa da OMS, 0 a 24 meses).
- Revisão de privacidade pelo QA: **pendente** (o PDF reúne fotos e textos pessoais num arquivo que a mãe pode compartilhar).



## 57. Áudio e vídeo nos momentos

Item 33 do plano (tarefa 64, decisão D7). **Nenhuma tabela nova**: o arquivo fica na tabela de fotos (`photos`, campo `blob`), com o dono `MOMENT`, e o tipo vem do próprio arquivo (`audio/*`, `video/*`). A cópia de segurança (versão 25) passou a aceitar `audio/*` e `video/*` no campo `mime`, inclusive com o codec ("audio/webm;codecs=opus"), e continua recusando qualquer outro tipo.

- **O que faz:** no formulário de **momento** (e só nele): "Gravar áudio" (até **2 minutos**), "Gravar vídeo" (até **30 segundos**) e "Escolher áudio ou vídeo" (arquivo de até **50 MB**). A gravação usa o gravador do próprio navegador (`MediaRecorder`), mostra a prévia da câmera, um relógio e **para sozinha no limite**; antes de usar dá para ouvir ou ver a gravação, gravar de novo ou cancelar. Ao reabrir o momento, o áudio e o vídeo tocam ali mesmo, e dá para remover.
- **Privacidade:** a câmera e o microfone **só são pedidos ao navegador quando a mãe toca em gravar** (e são desligados ao fechar), e a gravação **fica só neste aparelho**: nada vai a servidor. Áudio e vídeo **não entram no PDF do relatório, no livro do primeiro ano, na busca, nos links nem na Agenda**. Entram na **cópia de segurança**, e a tela de Ajustes oferece **"Não incluir os vídeos"** (só aparece quando há vídeo guardado; os vídeos continuam no aparelho) e mostra o tamanho do arquivo da cópia, avisando quando ele está grande por causa dos vídeos. O momento com áudio ou vídeo vai para a lixeira e volta com tudo.
- **Espaço:** ao salvar áudio ou vídeo o app pede ao navegador que **não apague os dados sozinhos** (`storage.persist()`), e o formulário avisa quando o espaço do navegador está acabando (80% de uso ou menos de 200 MB livres).
- **O que NÃO foi verificado:** o comportamento da **cota pequena de armazenamento do Safari no iPhone** e o **uso de memória ao gerar uma cópia com muito vídeo** (o arquivo é montado em memória, em base64, um terço maior que o original) não foram medidos em aparelho real; a opção "sem vídeos" existe por isso. O formato gravado é o do navegador (webm na maioria, mp4 no Safari): uma cópia com webm restaurada num navegador que não toca webm guarda o arquivo mas não consegue tocá-lo.
- **Divergências do plano:** a **Jornada não toca** o áudio nem o vídeo (só o momento, ao ser reaberto); a cópia não é gerada em partes.
- Revisão de privacidade pelo QA: **pendente** (voz e imagem de pessoas, inclusive do bebê, num arquivo de cópia sem proteção extra além da senha da cópia).



## 58. Avisos: neste aparelho e no Google Agenda (mesversário e cartas)

Item 42 do plano (tarefa 64, decisão D3: **sem servidor**). Nenhuma tabela nova e **nenhum envio a servidor novo**. Duas partes:

**Avisos neste aparelho (Ajustes → Avisos neste aparelho).** Opcional, desligado por padrão. Ao ligar, o navegador pede a permissão de avisos. Enquanto o app está **aberto ou foi usado há pouco**, ele confere a cada 30 segundos (e ao voltar para a tela) e avisa **a dose na hora** (até 60 minutos depois do horário) e **a consulta quando falta 2 horas ou menos**. Cada lembrete avisa **uma vez só**: o app guarda, neste aparelho, só uma chave e o dia (por 3 dias; nenhum dado de saúde). Os avisos são **discretos**: dizem só "Remédio" ou "Consulta", sem o nome do bebê, do remédio, da dose nem do local, porque aparecem na tela de bloqueio. **Limite que a tela diz com todas as letras:** o navegador não deixa um site agendar avisos com o app fechado (isso exigiria um servidor de push, que a D3 descartou); com o app fechado, quem avisa é o Google Agenda. O "cronômetro correndo" do plano ficou de fora: não há aviso útil sem um limite de tempo que não tem fonte oficial.

**Google Agenda (opcional): dois tipos de evento novos.** Em Ajustes, com a Agenda ligada, aparecem as opções **Mesversários** (de 1 a 12 meses de cada bebê, evento de dia inteiro, aviso às 18h da véspera, título "Mesversário") e **Cartas para o bebê** (só o **dia de abrir** cada carta ainda fechada, aviso às 18h da véspera, título "Carta"). **Vêm desligadas**, inclusive para quem já usava a Agenda (não recebem nada sem escolher). **O título e o texto da carta nunca vão para a agenda, nem com "Mostrar detalhes nos eventos" ligado** (só "Carta para <bebê>"); um teste confere isso. O consentimento da Agenda não muda: o que vai e o que não vai continua escrito na tela de ligar.

- **Divergências do plano:** (1) **exames** não vão para a Agenda porque o exame do app não tem data marcada (só a data do pedido e a data em que foi feito); (2) as **consultas do pós-parto** já vão, porque são consultas comuns; (3) a **rotina** não vai: são hábitos repetidos todos os dias e inundariam a agenda; (4) a notificação do **Android com o app fechado** depende de um app nativo e não existe na versão web.
- Revisão de privacidade pelo QA: **pendente** (o título discreto aparece na tela de bloqueio; a carta só revela o dia de abrir).



## 59. Personalizar Hoje, aba Pós-parto, sono e fraldas na Evolução, exames na Jornada

Sobras da fase 0 e da fase 1 do plano (tarefa 64). **Nenhuma tabela nova e nenhum dado novo saindo do aparelho.**

- **Ferramentas em Hoje (F0.6).** Ajustes → "Ferramentas em Hoje" deixa esconder os atalhos de Hoje que a pessoa não usa (busca, visitas, dentes, livro, foto do mês, cartas, relato, modo babá; e, no perfil da mãe, pós-parto, volta ao trabalho e meu sono). A escolha fica **só neste aparelho** (`localStorage`, chave `crescerbem.ferramentasOcultas`: uma lista de nomes de atalhos, nenhum dado de saúde) e some com "Apagar todos os dados". Esconder só tira o atalho de Hoje: a tela continua existindo. **O cartão de emergência não se esconde.**
- **Aba "Pós-parto" (F0.6, decisão D6).** No perfil da mãe, depois que o bebê nasceu e sem outra gestação em curso, a aba "Gestação" passa a se chamar "Pós-parto" e mostra os atalhos do pós-parto (o que esperar e sinais de alerta, humor, ordenha, sono, assoalho pélvico e volta ao trabalho). As telas são as mesmas de Saúde; o endereço da aba continua `#/gestacao`. Só reorganização: nenhum texto clínico novo.
- **Sono e fraldas na Evolução (fase 1).** Duas seções novas na aba Evolução do bebê: horas de sono por dia e trocas de fralda por dia (7 ou 30 dias), com a tabela equivalente e a média nos dias com registro. **Sem metas**: a tela diz que o app não tem meta de horas de sono nem de trocas. A **temperatura** ficou de fora da Evolução: a curva do dia já tem tela própria.
- **Exames na Jornada.** Os exames do pré-natal **já feitos** aparecem na Jornada da mãe com o **nome e o dia**; o **resultado que ela anotou não aparece** (um teste confere). O **link compartilhado da Jornada não leva os exames** (nem o nome nem o dia: o nome do exame já diz muito sobre a saúde de quem fez; um teste confere), e a tela de compartilhar passou a dizer isso.
- **Atalho do ícone do app (PWA).** "Cartão de emergência" entrou entre os quatro primeiros atalhos de tocar e segurar o ícone do app instalado.
- **Passo novo no tour do bebê:** "Mais ferramentas" (os atalhos de Hoje e como escondê-los).
- **Carregamento por partes (F0.8).** As telas e os formulários viraram pedaços do pacote, carregados só quando abertos; o pacote inicial caiu de 1,2 MB para cerca de 480 kB (de 396 para 163 kB compactado). O build confere um teto (`scripts/check-bundle.mjs`) e falha se o pacote inicial voltar a engordar. Tudo continua funcionando sem internet (o service worker guarda os pedaços).
- **Revisão de saúde (F0.5).** `npm run revisao` gera `docs/revisao-saude.md` com todos os textos clínicos pendentes de revisão e as fontes, para a profissional de saúde. Cada arquivo de conteúdo (e os de domínio com texto clínico) traz no cabeçalho a linha `REVISÃO DE SAÚDE: pendente` (ou `revisado em AAAA-MM-DD por Nome`), e um teste falha se um arquivo que cita fonte de saúde não disser em que pé está a revisão. **Ao ser revisado, o arquivo troca a linha e o documento é gerado de novo.**
- **Contrato dos tipos de registro (F0.4).** Um teste percorre todos os tipos de registro com data e confere, para cada um: guardar, ir para a lixeira, voltar, entrar na cópia de segurança, aparecer na contagem do relatório e sumir junto com o bebê. Um tipo novo sem exemplo no teste não compila.
- Revisão de privacidade pelo QA: não se aplica (preferências locais e reorganização).
