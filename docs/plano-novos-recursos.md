# Plano de novos recursos — Crescer Bem (versão web)

Pedido do responsável pelo produto em 03/12/2026 (tarefa 63 no orquestrador): planejar a implementação da lista de 50 ideias, **exceto** os itens 10 (licença-maternidade e direitos), 46 (bloqueio com PIN ou biometria), 49 (planilha) e 50 (registro por voz). Ficam **46 recursos**.

A versão web vem primeiro. O app Android acompanha depois, fase por fase (seção 17).

## 1. Resumo

- Os 46 recursos foram organizados em **uma fase de fundação e sete fases de entrega**. A fundação é obrigatória: lixeira, cronômetro, sincronização e links de ida e volta dependem dela.
- Depois da fundação, as fases 1 a 5 são independentes entre si (as exceções estão indicadas) e podem trocar de ordem. A fase 6 depende de decisões de privacidade. A fase 7 é experimental.
- **19 recursos** têm conteúdo de saúde e precisam da revisão da profissional (🩺). **3** envolvem nuvem (☁️): 42, 43 e 44. **1** é incerto e começa por um teste curto (40).
- Nada aqui muda a regra de que o app **não diagnostica**: ele organiza registros, mostra referências com fonte e orienta procurar a equipe de saúde.

| Fase | Tema | Recursos | Por que nesta ordem |
| ---: | --- | --- | --- |
| 0 | Fundação | 47 + infraestrutura comum | Tudo o que vem depois se apoia nela |
| 1 | Rotina do bebê | 19, 20, 21, 22, 23, 26, 27, 28 | É o que mais se registra no primeiro mês e ainda falta no app |
| 2 | Saúde, segurança e consultas | 9, 24, 36, 37, 38, 39, 41, 45, 48 | Usa os dados da fase 1 (resumo da consulta, modo babá) |
| 3 | Gestação | 1, 2, 3, 4, 5, 6, 7, 8 | Pode vir antes da fase 1 se as testadoras forem gestantes |
| 4 | Pós-parto e saúde da mãe | 11, 12, 13, 14, 15, 16, 17, 18 | Concentra os conteúdos mais sensíveis: depende mais da revisão |
| 5 | Desenvolvimento e memórias | 25, 29, 30, 31, 32, 33, 34, 35 | O livro (31) junta o que as outras fases criam |
| 6 | Lembretes, nuvem e compartilhamento | 42, 43, 44 | Muda a regra central de privacidade: precisa das decisões D3 e D4 |
| 7 | Experimental | 40 | Começa por um teste; pode ser cancelado |

Tamanhos usados no plano (relativos, para comparar): **P** pequeno, **M** médio, **G** grande.

## 2. Definição de pronto (vale para todo recurso)

Para não repetir em cada item, todo recurso só termina quando cumprir isto:

1. **Dados:** tabela ou campos novos numa nova versão do Dexie, com `uid`, `updatedAt` e `deletedAt` (fase 0). O tipo está no contrato dos tipos (F0.4), e por isso entra na cópia de segurança (com nova `BACKUP_VERSION`, aceitando cópias antigas), em "Apagar todos os dados", em "Apagar gestação e meus dados" ou na exclusão do bebê, na lixeira e na busca.
2. **Integrações, onde fizer sentido:** Hoje, Calendário, Google Agenda (títulos discretos por padrão), Jornada, Evolução, PDF e link de compartilhar. O link só leva dados com escolha explícita da mãe e com o campo desligado por padrão.
3. **Conteúdo:** texto clínico só com fonte oficial citada no arquivo (documento, edição, página e data da leitura) e status de revisão (F0.5). Sem fonte confiável, o app mostra só os números registrados.
4. **Privacidade:** nova seção em `docs/privacidade.md`. Se algum dado novo puder sair do aparelho, atualizar também `web/public/privacidade.html` e a data dela.
5. **Navegação:** tour, boas-vindas e primeiros passos são atualizados no fim da fase que mudou a navegação.
6. **Testes:** unidade para as regras (`domain/`), repositório, cópia de segurança de ida e volta e e2e do fluxo principal em celular e desktop, com axe sem violações e tela de 320 px. Quem mede largura fixa a fonte, porque o CI usa Linux.
7. **Entrega:** um commit por recurso (ou por grupo pequeno), `git push origin main`, conferência do run "Publicar versão web" e do job `publicar`, e a tarefa concluída no orquestrador (AGENTS.md).

## 3. Decisões pendentes

Nenhuma delas bloqueia a fase 0. A coluna "Bloqueia" diz a partir de quando a resposta é necessária.

| # | Decisão | Recomendação | Bloqueia |
| --- | --- | --- | --- |
| D1 | Ordem das fases | 0 → 1 → 2 → 3 → 4 → 5 → 6 → 7. Trocar a 3 para logo depois da 0 se as testadoras atuais forem gestantes | Fase 1 |
| D2 | Recursos que só vão ao ar depois da revisão de saúde | Segurar até a revisão: 11 (sinais do pós-parto), 12 (Edimburgo), 14 (sinais na mama), 15 (validade do leite), o aviso de cor das fezes do 20, as faixas do 2 e qualquer meta padrão do 8. Os demais vão ao ar como hoje, com a revisão pendente registrada | Fases 1 a 4 |
| D3 | Notificações (42) | Sem servidor: Google Agenda (ampliar o que pode ir) e notificações com o app aberto. Notificação de verdade com o app fechado fica para o Android, que faz isso no próprio aparelho. Servidor de push só se a Agenda não bastar | Fase 6 |
| D4 | Nuvem (43 e 44) | Seguir com tudo criptografado no aparelho com uma senha só da mãe, na pasta do Drive dela (escopo `drive.file`). Antes: revisão de privacidade, atualizar política e termos e incluir o escopo na verificação do Google. O 44 muda a decisão "só a mãe usa" (01/12/2026), que precisa ser revista | Fase 6 |
| D5 | Leitura da caderneta por foto (40) | Fazer primeiro um teste curto com cadernetas fictícias e decidir depois | Fase 7 |
| D6 | Navegação | "Alimentação" vira "Rotina". "Gestação" vira "Pós-parto" depois do nascimento. A mãe pode esconder ferramentas que não usa. Codex prototipa antes da fase 1 | Fase 1 |
| D7 | Limites de áudio e vídeo (33) | Áudio até 2 min, vídeo até 30 s e arquivo escolhido até 50 MB. A cópia de segurança avisa o tamanho e oferece a opção "sem vídeos" | Fase 5 |
| D8 | Plano de saúde e cartão SUS no cartão de emergência (38) | Plano de saúde e carteirinha opcionais, em texto livre. Cartão SUS fica fora: a política atual diz que o app não coleta esse dado | Fase 2 |
| D9 | QR code nos links (7 e 45) | Sim, com uma dependência pequena: é o jeito mais fácil de passar o link para o celular da babá | Fase 2 |

## 4. Fase 0 — Fundação

O que já existe e será reaproveitado: contadores (`trackers`), link da jornada (`share.ts`), PDF (`jspdf`), Evolução (`insights.ts`), Google Agenda (`calendar/`), checklist, sinais de atenção (`attentionSigns.ts`), criptografia da cópia (`backup/crypto.ts`) e fotos.

> **Andamento (03/12/2026):** F0.1 e F0.2 (lixeira) implementadas na tarefa 64. Duas mudanças em relação ao texto abaixo: (1) o `uid` e o `updatedAt` são postos por *hooks* do Dexie no próprio banco, e não por uma camada de gravação no repositório; (2) a lixeira **não** usa `deletedAt` nas linhas. Ela guarda uma cópia do registro e das fotos numa tabela `trash` e remove a linha original de verdade. Assim nenhuma consulta do app precisa filtrar "apagados", e o teste genérico "respeita a lixeira" deixa de ser necessário. Quando a sincronização (43) chegar, um item da lixeira funciona como a marca de exclusão (com o `uid` do registro).
>
> **Andamento (03/12/2026, 2ª entrega):** F0.3 (cronômetro: regras em `domain/timers.ts`, tabela `timers` na versão 5 do banco, que guarda só o que está contando e **não entra na cópia**), o teste-guarda de tabelas (`data/tables.test.ts`, a versão enxuta da F0.4: falha se uma tabela nova não for tratada em "apagar tudo", em "apagar o perfil" e na cópia) e o recurso 21 (cronômetro de mamada na aba Alimentação, com os minutos de cada peito). Faltam da fase 0: F0.4 completa (contrato único dos tipos), F0.5, F0.6, F0.7 e F0.8.
>
> **Andamento (03/12/2026, 3ª entrega):** recurso 19 (sono do bebê: tipo de registro `SLEEP`, tabela `sleeps` na versão 6 do banco, cópia na versão 5, cronômetro "Dormiu agora/Acordou", tela `#/sono` com os sonos do dia e o resumo de 7 dias, PDF, Hoje e Calendário) e a primeira parte da F0.6: a aba "Alimentação" virou **Rotina**. Ficou para depois, dentro da fase 1: o sono no resumo da consulta (37) e no gráfico de Evolução (o mesmo vale para as fraldas). **Atenção para as próximas entregas:** a migração de uma versão do banco só pode mexer nas tabelas que existiam naquela versão (aprendido na migração 3 para 4, que o teste de migração pegou).
>
> **Andamento (03/12/2026, 4ª entrega):** recurso 20 (fraldas: tipo `DIAPER`, tabela `diapers` na versão 7, cópia na versão 6, registro em um toque na aba Rotina, tela `#/fraldas`, PDF, Hoje e Calendário). O aviso das fezes claras usa o texto da Caderneta de Saúde da Criança (12ª edição, 2018, p. 29), lido no PDF oficial; ficou no ar com a revisão pendente, ao contrário do que o item D2 recomendava (detalhe em `privacidade.md`, seção 23).

### F0.1 Metadados em todos os registros (M)
- Campos `uid` (UUID), `updatedAt` e `deletedAt` (opcional) em todas as tabelas. É a versão 4 do Dexie, com um `upgrade` que preenche os registros existentes.
- Uma camada única de gravação no repositório (salvar e apagar) cuida desses campos. Nenhuma tela grava direto na tabela.
- Cópia de segurança na versão 4: aceita os campos novos e continua restaurando as versões 1 a 3.
- **Por quê:** a lixeira (47), a sincronização (43 e 44) e a importação por link (7 e 45) precisam de um identificador que não se repita entre aparelhos. O `id` numérico atual se repete.
- **Testes:** migração 3 → 4 com `fake-indexeddb` a partir de um banco de exemplo, e cópia v3 restaurada na v4.

### F0.2 Lixeira — item 47 (M)
- Apagar passa a ser "mover para a lixeira", com "Desfazer" no aviso. Os itens ficam 30 dias e aparecem em Ajustes → Lixeira, com "Restaurar" e "Apagar de vez". A limpeza automática roda ao abrir o app.
- Fotos ficam até a limpeza. "Apagar todos os dados", apagar o bebê e "Apagar gestação e meus dados" continuam apagando de verdade, sem lixeira.
- Todas as consultas do repositório ignoram o que está na lixeira. Um teste genérico confere isso para cada tipo do contrato (F0.4).
- Google Agenda: o evento sai quando o registro vai para a lixeira e volta se ele for restaurado.

### F0.3 Cronômetro reutilizável (M)
- Generaliza a técnica dos contadores: sessão com dono (mãe ou bebê), tipo, início, pausas e fim. Sobrevive a fechar o app, e só existe uma sessão aberta por tipo e dono.
- Um componente comum na tela: tempo grande, pausar, terminar e descartar, com leitura correta por leitor de tela (sem anunciar cada segundo).
- Base dos itens 16, 17, 19, 21 e 27. A tabela `trackers` ganha `babyId` (ou vira uma tabela `sessions`, a decidir na implementação), sem quebrar os contadores atuais.

### F0.4 Contrato dos tipos de registro (M)
- Um lugar só descreve cada tipo: tabela, dono, rótulo e ícone, rota do formulário, campos de texto (para a busca), regra da cópia de segurança e onde aparece (Hoje, Calendário, Agenda, Jornada, PDF e link).
- Os tipos novos já nascem no contrato. Os atuais migram aos poucos, começando pela cópia de segurança e pelo "apagar".
- Testes genéricos percorrem o contrato: todo tipo entra na cópia, some ao apagar o perfil, respeita a lixeira e aparece na busca. Assim um tipo novo não fica esquecido em lugar nenhum.
- Tipos novos entram no **fim** de `RECORD_TYPES`, porque a ordem é o ordinal (espelho do Kotlin).

### F0.5 Conteúdo com fonte e status de revisão (P)
- Os textos clínicos ficam em `web/src/content/` com fonte e status (`pendente` ou `revisado`, com a data).
- O comando `npm run revisao` gera um arquivo com tudo o que está pendente, pronto para a profissional de saúde.
- Os recursos que a D2 marcar como "só depois da revisão" ficam escondidos enquanto tiverem algum texto pendente.
- Fluxo: Fable (ou `qualquer`) redige com a fonte, a profissional revisa, Claude ajusta e marca como revisado.

### F0.6 Navegação e organização (M, Codex com Claude)
- Com cerca de 40 telas novas, a barra inferior não pode crescer. A proposta (decisão D6):
  - **Bebê:** "Alimentação" vira **Rotina**, com mamadas e alimentação, sono, fraldas, barriga para baixo e rotina diária.
  - **Mãe:** "Gestação" mostra a gestação até o nascimento e vira **Pós-parto** depois dele, com recuperação, humor, amamentação, ordenha, sono, assoalho pélvico e volta ao trabalho.
  - **Saúde** ganha exames, alergias, temperatura, perguntas para a consulta e "Contatos e emergência".
  - **Bebê** ganha dentes, cartas, mesversário e livro. **Gestação** ganha nomes, álbum da barriga e plano de parto.
  - **Personalizar:** a mãe esconde ferramentas que não usa, para Hoje não lotar.
- Codex faz o protótipo, Claude implementa e o tour é atualizado no fim de cada fase.

### F0.7 Pacote por link, de ida e volta (M)
- Generaliza o `share.ts` num envelope com tipo e versão, compactado e tratado como conteúdo não confiável (limites, validação campo a campo, teto de descompactação, texto exibido sempre como texto).
- Serve para **enviar** (jornada, votação de nomes, modo babá) e para **devolver** (notas do parceiro, registros da cuidadora), sem servidor.
- Toda importação passa por uma tela de conferência. Nada é gravado sem a mãe confirmar.
- QR code opcional (decisão D9).

### F0.8 Carregamento por partes (P)
- Divide o pacote por tela (`React.lazy`), para a primeira abertura continuar rápida com tantos recursos novos. O build passa a conferir um teto de tamanho para o pacote inicial.

## 5. Fase 1 — Rotina do bebê

### 21. Cronômetro de mamada (M · F0.3)
- Na mamada: "Começar" no peito esquerdo ou direito, pausar, trocar de lado e terminar. Vira um registro de mamada com a duração e o lado ("os dois" se trocou). Continua contando com o app fechado.
- **Dados:** `Feeding` ganha `leftMinutes` e `rightMinutes`, opcionais, cuja soma é `durationMinutes`.
- Hoje mostra "Última mamada há 2 h 10, peito direito". É só o último lado, sem recomendação.
- O atalho "Mamada" do ícone abre direto o cronômetro.
- **Testes:** somas, pausa e troca de lado na unidade. No e2e, o relógio simulado do Playwright (`page.clock`).

### 19. Sono do bebê (M · F0.3)
- "Dormiu" e "Acordou" com cronômetro, ou digitando os horários. O dia mostra as sonecas e a noite.
- **Dados:** tabela `sleeps` (dono, início, fim, observação). É a mesma do item 16 (mãe).
- Rotina → Sono: hoje e os últimos 7 dias. Evolução: horas por dia. Também entra no PDF e no resumo da consulta (37). Hoje mostra "Dormindo há 40 min" com o botão "Acordou".
- **Sem metas de horas:** não há fonte oficial simples. O texto de sono seguro reaproveita o do checklist, que já está na revisão.

### 20. Fraldas (M · 🩺)
- Xixi, cocô ou os dois, com a cor do cocô pela **cartela de cores das fezes da Caderneta da Criança**, a consistência e uma observação.
- **Dados:** tabela `diapers` (bebê, data e hora, xixi, cocô, cor, consistência, observação).
- **Aviso:** cor na faixa clara da cartela → orientar procurar o serviço de saúde, como a caderneta pede. As cores aparecem com nome, não só a cor (acessibilidade). O texto vai para a revisão e só vai ao ar depois dela (D2).
- Resumo do dia em Hoje, Evolução por dia, PDF e resumo da consulta. Quantidade esperada por dia só se houver fonte oficial.

### 27. Tempo de barriga para baixo (P · F0.3 · 🩺)
- Cronômetro curto com o total do dia. Texto: só com o bebê acordado e com um adulto olhando, conforme a fonte da Caderneta da Criança.
- **Dados:** sessão do F0.3 com o tipo "barriga para baixo".

### 26. Curva de febre (M · 🩺)
- Registro rápido da temperatura (número e hora) e um gráfico do dia, com os horários dos remédios **já registrados** marcados por cima. **Não calcula dose nem sugere intervalo.**
- **Dados:** tabela `temperatures` (dono, data e hora, °C). O gráfico também lê a temperatura dos sintomas já registrados.
- Depois de salvar, aplica as regras atuais de `attentionSigns.ts` (37,8 °C, 38 °C, menos de 3 meses). Serve também para a mãe no pós-parto (item 11).

### 28. Rotina diária configurável (M)
- Hábitos por perfil (banho, passeio, leitura ou o que a mãe escrever) com marcação diária e histórico simples. As sugestões não têm conteúdo clínico: um remédio diário continua no módulo de remédios.
- **Dados:** `routineItems` (dono, texto, ordem, ativo, hora opcional) e `routineChecks` (item, data).
- Aparece em Hoje como uma lista do dia para marcar.

### 23. Registro em um toque (M · 19, 20, 21)
- Barra em Hoje com **Mamou** (abre o cronômetro já contando), **Fralda** (xixi ou cocô em um toque), **Dormiu/Acordou** e **Remédio** (marca como dada a próxima dose).
- Cada toque grava na hora e mostra "Desfazer" por alguns segundos e "Ajustar". A mãe escolhe até 4 botões. Os alvos de toque têm pelo menos 48 px.

### 22. Modo madrugada (M · Codex)
- Tema "noite": fundo preto, texto âmbar, sem animações e botões maiores. Liga na mão ou sozinho num horário (por exemplo, das 22 h às 6 h).
- **Dados:** `ThemeMode` ganha `NIGHT` e o horário. Também usa `theme.ts`, os tokens do CSS e `theme-color`, sem clarão branco ao trocar de tela.
- Contraste AA confirmado pelo axe: a paleta é escolhida para passar.

## 6. Fase 2 — Saúde, segurança e consultas

### 39. Alergias (P)
- Por perfil: tipo (remédio, alimento ou outro), o que causa, reação e observação.
- **Aviso** no formulário de remédio quando o nome bate com uma alergia (sem acento e sem diferença de maiúsculas, por "contém"). O mesmo vale para alimento novo.
- **Dados:** tabela `allergies`.
- Aparece em Saúde, no cartão de emergência, no PDF e no modo babá.
- O app não conclui que há alergia. Depois de uma reação registrada, só pergunta: "Quer registrar como alergia?".

### 24. Alimentos novos e possíveis alergênicos (M · 39 · 🩺)
- Catálogo de alimentos por grupo, tirado do **Guia Alimentar para Crianças Brasileiras Menores de 2 Anos** (MS, 2019). O app mostra o que já foi oferecido (pelas refeições marcadas como "primeira vez") e o que ainda falta experimentar.
- Os alimentos que mais causam alergia aparecem destacados, com a orientação do guia. "Dias de observação" só entram se a fonte disser.
- **Dados:** catálogo em `content/foods.ts`. `Feeding` ganha `foodKey`, opcional, para ligar a refeição ao catálogo.

### 41 + 9. Contatos úteis e maternidade escolhida (M)
- Contatos: pediatra, obstetra, maternidade, banco de leite, plano de saúde e outros. O telefone usa link `tel:`. O endereço tem "Como chegar", um link para o Google Maps que só sai do app quando a mãe toca. Não usa API.
- Números nacionais fixos, conferidos na fonte oficial na data da implementação: SAMU 192, Bombeiros 193, CVV 188, Disque Saúde 136.
- **Item 9:** a maternidade escolhida aparece em destaque na aba Gestação e no contador de contrações, com "Ligar" e "Como chegar".
- **Dados:** tabela `contacts`. São dados de terceiros (telefones de profissionais) e precisam ser registrados em `privacidade.md`.

### 38. Cartão de emergência (M · 39, 41)
- Uma tela por perfil: nome, idade, tipo sanguíneo, alergias, remédios em uso, condições (texto livre), contatos principais e números nacionais. Funciona sem internet e abre por Hoje ou por um novo atalho do ícone, "Emergência".
- PDF no tamanho de cartão, para imprimir e dobrar. Plano de saúde e cartão SUS conforme a decisão D8.

### 36. Perguntas para a consulta (M)
- A mãe anota uma dúvida a qualquer momento (botão em Hoje e em Saúde). As dúvidas aparecem na próxima consulta do perfil: em Hoje no dia e no formulário da consulta. Ao marcar a consulta como feita, ela anota a resposta de cada uma.
- **Dados:** tabela `questions` (dono, texto, data, consulta, resposta).
- Entram no PDF e no resumo (37). **Não vão para a Agenda**, porque são texto livre.

### 37. Resumo desde a última consulta (M · 36 · melhor depois da fase 1)
- Em Relatórios e no formulário da consulta. O período é automático, da última consulta feita até hoje.
- Mostra medidas e ganho de peso, mamadas, sono e fraldas por dia, sintomas e febre, remédios, vacinas, marcos novos e perguntas em aberto, na tela e num PDF de uma página.
- Reaproveita `report.ts`, `insights.ts` e o PDF atual como um novo modelo de relatório.

### 45. Modo babá (G · fase 1, 39, 41, F0.7)
- A mãe escolhe o que vai: últimas mamadas e sono, horários de remédio de hoje, alergias, contatos e recados. O app gera um link e, se aprovado na D9, um QR code, pela mesma técnica do link da jornada: nada passa por servidor.
- **Volta opcional:** quem cuida registra mamada, fralda, sono e remédio dado numa tela simples, sem cadastro, e devolve um link. A mãe abre, confere e importa.
- Aviso de que o link tem dados de saúde. A importação trata o conteúdo como não confiável.

### 48. Busca (M · F0.4)
- Procura em todos os registros por texto, sem acento e sem diferença de maiúsculas: remédios, vacinas, sintomas (pelo nome mostrado), alimentos, anotações, títulos, perguntas e contatos.
- Cada tipo declara seus campos no contrato. A busca varre em memória, o que cabe para um ano de dados, e agrupa os resultados por tipo, com link para cada registro. Ignora a lixeira.
- **Teste de desempenho:** 10 mil registros na unidade.

## 7. Fase 3 — Gestação

### 1. Exames do pré-natal (G · 🩺)
- Lista sugerida de exames por trimestre, da **Caderneta da Gestante** e dos **Cadernos de Atenção Básica nº 32**. A mãe adiciona como "a fazer".
- Cada exame tem data do pedido, data em que foi feito, resultado (texto ou número com unidade), laudo anexo (foto ou PDF) e observação.
- **Dados:** tabela `exams` (dono, nome, item do catálogo, categoria, datas, resultado, observação). A tabela de fotos passa a aceitar `application/pdf`, o que muda a validação da cópia e exige um visualizador.
- Aparece em Hoje, no Calendário e na Agenda (título discreto "Exame"), na Jornada (ultrassons), no PDF e na busca.
- **Não interpreta resultado.** O app não guarda nenhum valor de referência, porque os resultados variam por laboratório.
- **Extensão possível:** a mesma estrutura serve para os testes de triagem do bebê (pezinho, orelhinha, olhinho, coraçãozinho e linguinha).

### 3. Vacinas sugeridas da gestante (M · 🩺)
- O mesmo "Adicionar calendário sugerido" do bebê, no perfil da mãe. As vacinas indicadas na gestação vêm do **Calendário Nacional de Vacinação** (PNI), conferido no documento oficial na data da implementação: dTpa, hepatite B, influenza, covid-19 e, se confirmada, a vacina contra o VSR para gestantes.
- As datas sugeridas saem da semana de gestação (exemplo: dTpa a partir da semana indicada na fonte).
- A seção 11 de `privacidade.md` diz hoje que o calendário sugerido é só do bebê e precisa ser atualizada.

### 2. Ganho de peso na gestação (M · 🩺)
- **Dados novos:** peso antes da gestação (na gestação) e altura (no perfil da mãe). Com eles, o app calcula o IMC de antes da gestação e mostra a faixa de ganho no gráfico de peso que já existe em Evolução.
- **Fonte:** as curvas brasileiras de ganho de peso adotadas na Caderneta da Gestante (Kac et al., 2021), conferidas no PDF oficial. Sem números confiáveis, o app mostra só o IMC e o ganho total, sem faixa.
- Não diz se o ganho é "adequado": mostra a faixa e orienta conversar com a equipe. Só vai ao ar com a faixa depois da revisão (D2).

### 8. Glicemia em casa (M · 🩺)
- Recurso que a mãe liga só se precisar ("Acompanho a glicemia").
- Medida em mg/dL, com hora e momento (jejum, antes da refeição, 1 h depois, 2 h depois ou outro).
- **Metas:** as que a equipe passou, digitadas pela mãe. Metas padrão só se a revisão aprovar uma fonte (D2).
- **Dados:** tabela `glucose` (dono, data e hora, valor, momento, observação). Não usa a tabela `growth`, que não tem hora.
- Gráfico por momento, com as metas dela e os valores fora da meta destacados. É uma comparação com a meta, não um diagnóstico.

### 4. O bebê nesta semana (M, com conteúdo G · 🩺)
- Cartão em Hoje e na aba Gestação com a semana atual, da 4ª à 42ª: tamanho aproximado e o que está se formando.
- **Conteúdo:** `content/pregnancyWeeks.ts`, com fonte por semana, escrito em linguagem simples por Fable e revisado pela profissional. O tamanho vai em cm e g, com fonte. A comparação com uma fruta é opcional, porque costuma ser imprecisa.
- Gestação de gêmeos: texto que não depende do número de bebês.

### 5. Plano de parto (M · 🩺)
- Perguntas guiadas, baseadas no modelo do Ministério da Saúde (conferir o da Caderneta da Gestante): acompanhante, ambiente, alimentação, posições, alívio da dor, procedimentos, contato pele a pele, amamentação na primeira hora, clampeamento do cordão e cesárea, se for o caso.
- **Dados:** tabela `birthPlans` (gestação, respostas e observações).
- PDF próprio, de 1 a 2 páginas, para levar à maternidade. O checklist ganha o item "Plano de parto impresso", ligado a ele.

### 6. Álbum da barriga (M)
- Uma foto por semana de gestação (o app sugere a atual), em grade. Duas semanas podem ser comparadas lado a lado, e o app monta uma colagem no aparelho para baixar ou compartilhar.
- **Dados:** fotos com o novo dono `BELLY` (no fim de `RECORD_TYPES`), ligadas à gestação e com o número da semana.
- A montagem de imagens em canvas criada aqui é reaproveitada no mesversário (30).

### 7. Lista de nomes (M · F0.7)
- Nomes com significado e origem digitados pela mãe (sem base externa), favoritos e notas.
- **Votação:** um link para o parceiro dar notas, sem servidor. A resposta volta por link, a mãe importa e as notas aparecem lado a lado.
- **Dados:** tabela `babyNames` (gestação, nome, significado, nota dela, nota do parceiro).
- No registro do nascimento, o nome favorito vem sugerido.

## 8. Fase 4 — Pós-parto e saúde da mãe

**Base comum:** o perfil da mãe entra na fase de pós-parto quando o nascimento é registrado, e Hoje passa a mostrar o dia do pós-parto. A aba muda conforme a decisão D6.

### 13. Consulta pós-parto (P · 🩺)
- Ao registrar o nascimento, o app sugere criar as consultas da mãe: a da primeira semana e a revisão pós-parto até 42 dias, conforme a Caderneta da Gestante. Os lembretes vão pela Agenda, como hoje.
- Texto sobre conversar com a equipe sobre planejamento reprodutivo.

### 11. Recuperação pós-parto (M · 🩺 · só depois da revisão)
- Registro rápido: sangramento (quantidade e cor), dor, cicatriz (cesárea ou períneo), febre (26) e mamas (14).
- **Dados:** novos sintomas da mãe em `SYMPTOMS`.
- **Sinais de alerta do pós-parto**, da Caderneta da Gestante: sangramento intenso, febre, secreção com mau cheiro, dor forte, falta de ar, dor ou inchaço na perna e pressão alta. É uma regra nova em `attentionSigns.ts` para a mãe, o que muda a seção 11 de `privacidade.md`.

### 14. Diário da amamentação (M · 🩺 · só depois da revisão)
- Sintomas das mamas da mãe: dor ao amamentar, fissura, mama empedrada, vermelhidão e febre.
- Orientação de pega e posição, e de quando buscar ajuda (banco de leite, UBS), com fonte do Ministério da Saúde.
- **Aviso:** mama vermelha com febre → procurar atendimento.
- Liga aos contatos (banco de leite) e tem um link externo para a Rede Brasileira de Bancos de Leite Humano.

### 15. Ordenha e estoque de leite (M · 🩺 · só depois da revisão)
- Registro da ordenha: hora, lado, volume e onde guardou (geladeira, congelador ou uso imediato).
- **Estoque:** validade calculada, ordem de "use primeiro" e aviso do que está vencendo. Uma mamada de leite materno na mamadeira pode dar baixa no estoque.
- **Validades:** da Rede Brasileira de Bancos de Leite Humano e da Anvisa, conferidas na fonte (por exemplo, geladeira em horas e congelador em dias).
- **Dados:** tabela `milkExpressions` (data e hora, lado, ml, onde guardou, usado em, descartado em).

### 16. Sono da mãe (P · 19)
- A mesma tela de sono, no perfil da mãe (`sleeps` com dono -1), com a média da semana e o maior bloco de sono.
- Sem metas. Um texto de apoio sugere conversar com a rede de apoio ou com a equipe se o cansaço pesar.

### 12. Humor e bem-estar (G · 🩺 · só depois da revisão)
- **Registro diário de 10 segundos:** humor (5 opções com texto, não só rostos), energia e "precisei de ajuda hoje?". Gráfico da semana visível só para ela.
- **Questionário de Edimburgo (EPDS), opcional,** na versão validada em português, com citação e permissão de uso conferidas.
- **Resultado:** não é diagnóstico. Acima do ponto de corte definido na revisão, o app orienta conversar com a equipe e mostra onde buscar ajuda (UBS, CAPS, CVV 188).
- **Pergunta 10 (pensamentos de se machucar):** qualquer resposta diferente de "nunca" abre uma tela de apoio imediato (CVV 188, SAMU 192), seja qual for a pontuação.
- **Privacidade reforçada:**
  - fora do PDF e do link por padrão;
  - nunca vai para a Agenda;
  - pode ser escondido da Evolução;
  - na sincronização, vai criptografado, como o resto.

### 17. Exercícios do assoalho pélvico (P · F0.3 · 🩺)
- Cronômetro guiado (contrair e relaxar) e contador de séries, com histórico dos dias. O lembrete vai pela Agenda, se ligada.
- Tempos e séries só da fonte revisada, ou os combinados com a equipe e digitados pela mãe.

### 18. Volta ao trabalho (M · 15)
- **Planejador:** data da volta e checklist próprio, uma lista nova no checklist (creche ou cuidador, adaptação, ordenha no trabalho).
- **Meta de estoque de leite até a data,** usando o item 15: "faltam X ml em Y dias".
- Contagem regressiva em Hoje nas semanas antes da volta.
- Sem conteúdo jurídico, porque o item 10 ficou fora.

## 9. Fase 5 — Desenvolvimento e memórias

### 35. Relato de parto (P · 🩺 no tom)
- Perguntas opcionais, todas puláveis, com texto livre: como começou, quem estava, o primeiro encontro e o que ela quer lembrar.
- Vira um momento especial na Jornada e entra no livro (31). **Dados:** `Moment` ganha `kind: 'BIRTH_STORY'`.
- Linguagem acolhedora, porque há partos difíceis. Passa por revisão de linguagem (Fable) e pela profissional.

### 32. Cartas para o bebê (M)
- Cartas com uma data para abrir (por exemplo, no 1º aniversário). Até lá, a carta fica "lacrada" e a tela mostra só o título e a data. Não é criptografia, e a tela diz isso.
- No dia, Hoje avisa que há uma carta para abrir.
- **Dados:** tabela `letters` (bebê, data em que foi escrita, data para abrir, título, texto).

### 34. Visitas e presentes (P)
- Quem visitou, quando, o presente e se já agradeceu, com a lista do que falta agradecer.
- **Dados:** tabela `visits`, no perfil da mãe. Os nomes de terceiros ficam registrados em `privacidade.md` e não vão para o link nem para o PDF por padrão.

### 25. Dentes (M · 🩺 · Codex)
- Mapa da boca em SVG com os 20 dentes de leite, para marcar a data de cada um, mais uma lista equivalente, acessível por teclado e leitor de tela.
- O primeiro dente vai para a Jornada. Ordem e idades típicas da Caderneta da Criança, com a frase "cada criança tem seu tempo".
- **Dados:** tabela `teeth` (bebê, código do dente, data).

### 29. Brincadeiras por mês (M · 🩺)
- Sugestões de como estimular, por faixa de idade dos marcos, do texto da **Caderneta da Criança** (conferir a seção e as páginas). Ficam ligadas à tela de marcos e a Hoje, como uma "ideia do dia".
- **Conteúdo:** `content/activities.ts`, com a página da fonte.

### 30. Mesversário (M · canvas do 6)
- No dia, Hoje sugere a foto do mês com moldura: nome, idade e, se a mãe quiser, peso e altura (desligados por padrão). São 3 modelos, com moldura desenhada pelo Codex.
- A imagem é gerada no aparelho para baixar ou compartilhar. As fotos viram momentos "N meses" (álbum mês a mês).
- A imagem só sai do aparelho quando a mãe compartilha. A geração descarta os metadados da foto (EXIF).

### 33. Áudio e vídeo nos momentos (G · D7)
- Gravar áudio e vídeo curto pelo navegador (`MediaRecorder`), ou escolher um arquivo, dentro dos limites da D7. Os arquivos tocam no momento e na Jornada.
- **Dados:** a tabela de fotos vira "mídia" e aceita `audio/*` e `video/*`. A validação da cópia muda junto.
- **Cópia de segurança:** fica grande, porque o base64 aumenta o arquivo em um terço. O app avisa o tamanho e oferece a opção "sem vídeos".
- `navigator.storage.persist()` evita que o navegador apague os dados sem aviso.
- PDF e livro não levam vídeo.
- **Riscos:** cota pequena de armazenamento no Safari do iPhone e memória ao gerar a cópia.

### 31. Livro do primeiro ano (G · 25, 30, 32, 35)
- PDF para imprimir: capa, gestação (álbum da barriga), nascimento e relato, mês a mês (foto do mesversário, marcos, momentos, primeiros alimentos, dentes e medidas), curvas e cartas. A mãe escolhe o que entra.
- Fotos em resolução de impressão, com teto para não travar o celular. A geração é feita em partes, com barra de progresso.
- **Teste:** geração com 300 fotos de exemplo (memória e tempo).

## 10. Fase 6 — Lembretes, nuvem e compartilhamento

### 42. Notificações (M sem servidor; G com servidor · ☁️ · D3)
- **Caminho recomendado:**
  - **Com o app aberto ou recém-usado:** notificações pelo service worker (cronômetro correndo, remédio na hora).
  - **Com o app fechado:** pelo Google Agenda, que já existe. A lista do que pode ir aumenta, com títulos discretos: exames, consultas do pós-parto, mesversário, cartas e rotina.
  - **No Android:** notificações locais de verdade, sem servidor.
- **Alternativa com servidor (Web Push):** exige guardar a inscrição do aparelho e os horários num servidor. Isso quebra a regra "sem servidor" e pede política de privacidade nova. Só se a D3 decidir assim.

### 43. Sincronizar entre aparelhos pelo Google Drive (G · F0.1, 47 · ☁️ · D4)
- Liga em Ajustes, com consentimento, como a Agenda.
- **Criptografia:** os dados são cifrados no aparelho com uma senha de sincronização que só a mãe sabe (reaproveita `crypto.ts`). O Google só guarda arquivos cifrados.
- **Onde:** uma pasta "Crescer Bem" no Drive da mãe. Com o escopo `drive.file`, o app só vê os arquivos que ele mesmo criou. Há arquivos por lote de registros e um por foto ou mídia (pelo `uid`), para não reenviar tudo.
- **Mesclagem:** registro a registro, pelo `uid`, vence o `updatedAt` mais novo. As exclusões viajam pela lixeira (`deletedAt`). Por isso a F0.1 e o 47 vêm antes.
- **Quando sincroniza:** ao abrir o app, depois de mudanças (agrupadas) e em "Sincronizar agora". O acesso do Google dura cerca de 1 h e não fica guardado, então às vezes a mãe precisa tocar para entrar de novo.
- **Agenda:** só um aparelho envia os eventos, para não duplicar. As chaves passam a usar o `uid`.
- **Senha esquecida:** a cópia na nuvem não abre mais. Os dados do aparelho continuam, e a tela avisa isso antes de ligar.
- **Privacidade:** muda a regra central ("tudo fica no aparelho"). Precisa de revisão de privacidade (QA), consentimento pela LGPD (art. 11, I), atualização de `privacidade.html` e dos termos, e inclusão do escopo na verificação do Google. A API do Drive usa o mesmo domínio já liberado na CSP (`www.googleapis.com`).

### 44. Acesso do parceiro ou da cuidadora (G · 43 · ☁️ · D4)
- Funciona em cima da sincronização. A mãe compartilha a pasta do Drive com a conta Google da outra pessoa (pelo app) e passa a senha de sincronização pessoalmente.
- A outra pessoa abre o Crescer Bem, entra com o Google e escolhe a pasta no seletor do Google (Google Picker), que o escopo `drive.file` exige. Isso adiciona domínios do Google na CSP e uma chave de API pública.
- **Papéis:** "só ver" ou "registrar", garantidos pelo próprio Drive (leitor ou editor).
- **Revogar:** tirar o compartilhamento e trocar a senha, o que cifra tudo de novo.
- Muda a decisão de 01/12/2026 ("só a mãe usa"), que precisa ser registrada no orquestrador. Sem nuvem, a alternativa é o modo babá (45).

## 11. Fase 7 — Experimental

### 40. Ler a caderneta de vacinação por foto (spike P; depois G · D5)
- **Teste curto primeiro,** só com cadernetas fictícias, comparando duas opções:
  - leitura no próprio aparelho, que lê mal letra à mão e carimbos;
  - modelo de visão na nuvem, que precisa de um servidor para a chave e envia a imagem da caderneta a terceiros (exige decisão de privacidade).
- **Se seguir:** a foto vira sugestões de vacina com data e lote, e a mãe confere uma por uma antes de salvar.
- **Saídas possíveis:**
  - seguir com a leitura;
  - simplificar (mostrar a foto ao lado do formulário, para digitar olhando);
  - cancelar.

## 12. Revisão de saúde: o que vai para a profissional

| Item | O que revisar | Fonte a conferir |
| --- | --- | --- |
| 1 | Lista de exames por trimestre | Caderneta da Gestante; Cadernos de Atenção Básica nº 32 |
| 2 | Faixas de ganho de peso | Curvas brasileiras adotadas na Caderneta da Gestante |
| 3 | Vacinas da gestante e semanas | Calendário Nacional de Vacinação (PNI), versão vigente |
| 4 | Textos das semanas 4 a 42 | Fonte a definir por Fable, com citação por semana |
| 5 | Perguntas do plano de parto | Modelo do Ministério da Saúde |
| 8 | Metas padrão (se houver) e textos | Ministério da Saúde |
| 11 | Sinais de alerta do pós-parto | Caderneta da Gestante |
| 12 | Edimburgo: versão, ponto de corte e textos de apoio | Versão validada em português; rede de apoio (CVV, CAPS) |
| 13 | Consultas sugeridas e texto de planejamento reprodutivo | Caderneta da Gestante |
| 14 | Pega, posição e sinais na mama | Ministério da Saúde; Rede Brasileira de Bancos de Leite Humano |
| 15 | Validade do leite ordenhado | Rede Brasileira de Bancos de Leite Humano; Anvisa |
| 17 | Exercícios do assoalho pélvico | Fonte revisada ou orientação da equipe |
| 20 | Cartela de cor das fezes e aviso | Caderneta da Criança |
| 24 | Alimentos e alergênicos | Guia Alimentar para Crianças Brasileiras Menores de 2 Anos |
| 25 | Ordem e idade dos dentes | Caderneta da Criança |
| 26 | Texto da curva de febre | Regras já existentes em `attentionSigns.ts` |
| 27 | Barriga para baixo | Caderneta da Criança |
| 29 | Brincadeiras por idade | Caderneta da Criança |
| 35 | Tom das perguntas do relato de parto | Revisão de linguagem |

O comando `npm run revisao` (F0.5) junta tudo isso num arquivo só, fase por fase.

## 13. Privacidade: o que muda

- **Categorias novas de dados de saúde,** todas só no aparelho até a fase 6: glicemia, humor, exames e laudos, alergias, sono, fraldas, temperatura, ordenha e assoalho pélvico. Cada uma ganha uma seção em `privacidade.md`.
- **Dados de terceiros:** contatos de profissionais (41), nomes de visitantes (34) e a conta Google do parceiro (44). Ficam no mínimo necessário e fora do link e do PDF por padrão.
- **O que pode sair do aparelho, sempre por ação da mãe:** imagem do mesversário (30), colagem da barriga (6), links de nomes (7) e do modo babá (45), PDFs (5, 31, 37, 38) e, na fase 6, a sincronização cifrada (43 e 44). Cada um exige aviso antes de sair e a política pública atualizada.
- **Humor e Edimburgo (12):** tratamento reforçado, descrito no item 12 da seção 8.
- **Fase 6:** a seção "Tudo fica no aparelho" muda de verdade. Antes de publicar: revisão do QA, revisão jurídica da política e dos termos, e a verificação do Google com os escopos novos.

## 14. Banco de dados: versões previstas

| Versão Dexie | Fase | Mudança |
| ---: | --- | --- |
| 4 | 0 | `uid`, `updatedAt` e `deletedAt` em todas as tabelas; cronômetro com dono |
| 5 | 1 | `sleeps`, `diapers`, `temperatures`, `routineItems`, `routineChecks`; `Feeding` com `leftMinutes` e `rightMinutes` |
| 6 | 2 | `allergies`, `contacts`, `questions`; `Feeding` com `foodKey` |
| 7 | 3 | `exams`, `birthPlans`, `babyNames`, `glucose`; peso antes da gestação e altura da mãe; anexo em PDF; dono `BELLY` |
| 8 | 4 | `milkExpressions`; sintomas da mãe no pós-parto; lista "volta ao trabalho" no checklist |
| 9 | 5 | `letters`, `visits`, `teeth`; `Moment.kind`; mídia de áudio e vídeo |

Cada versão aumenta `BACKUP_VERSION` e continua restaurando as cópias antigas. O app Android (Room) recebe as mesmas tabelas quando a fase for portada.

## 15. Divisão do trabalho no orquestrador

As tarefas de cada fase são criadas no orquestrador quando a fase começar, uma por recurso, com dependências. Mesmo padrão de `docs/backlog-inicial.md`.

| Quem | O quê |
| --- | --- |
| Claude | Fundação, dados, regras, telas, integrações e testes automatizados |
| Codex | Protótipo da navegação (F0.6), modo madrugada (22), mapa dos dentes (25), molduras do mesversário (30) e revisão visual e de acessibilidade ao fim de cada fase |
| Antigravity | QA ao fim de cada fase (regressão, axe, 320 px, cópia de ida e volta, apagar tudo, migração do banco) e revisão de privacidade da fase 6 |
| Fable (como `qualquer`) | Textos e fontes dos conteúdos (4, 5, 12, 24, 29, 35) em linguagem simples |
| Profissional de saúde | Revisão da seção 12 |
| Responsável pelo produto | Decisões D1 a D9, revisão jurídica e configuração do Google Cloud (escopo do Drive e verificação) |

## 16. Riscos

| Risco | Mitigação |
| --- | --- |
| Migração do banco estragar dados reais | Teste de migração para cada versão com banco de exemplo. Aviso para fazer uma cópia de segurança antes de grandes atualizações. `upgrade` do Dexie sem apagar nada |
| Conteúdo clínico errado | Fonte oficial obrigatória, status de revisão, recursos de risco escondidos até a revisão (D2) e linguagem que nunca diagnostica |
| App lotado e confuso | Navegação da F0.6, "Personalizar" e tour atualizado por fase |
| Primeira abertura lenta | Carregamento por partes (F0.8) e teto de tamanho no build |
| Armazenamento do navegador cheio (fotos e vídeos) | Limites da D7, `storage.persist()`, aviso de espaço e cópia "sem vídeos" |
| Suíte e2e lenta no CI | Regras testadas na unidade; e2e só do fluxo principal de cada recurso |
| Conflito na sincronização | `uid` e `updatedAt` desde a fase 0; mesclagem testada com dois bancos simulados |
| Link de ida e volta adulterado | Conteúdo não confiável, validação campo a campo e tela de conferência antes de importar |

## 17. Android

O app Android fica para depois das fases web, porta fase por fase. Três recursos ganham com o nativo: notificações locais sem servidor (42), widget na tela inicial com os botões do registro em um toque (23) e cronômetros na notificação (19 e 21).
>
> **Andamento (03/12/2026, 5ª entrega):** recurso 23 (registro rápido em Hoje: Mamou, Xixi, Cocô, Dormiu/Acordou e Remédio dado). Botões fixos; a escolha dos 4 botões pela mãe ficou como evolução. O passo do tour para o cartão ainda não foi escrito (o tour da fase 1 é atualizado quando a fase fechar).
>
> **Andamento (03/12/2026, 6ª entrega):** recurso 26 (curva de febre: tipo `TEMPERATURE`, tabela `temperatures` na versão 8, cópia na versão 7, formulário com os sinais de atenção que já existiam, tela `#/temperatura` com gráfico do dia e doses já dadas, PDF, Hoje e Calendário; serve ao bebê e à mãe). Sem dose, sem intervalo e sem número clínico novo.
>
> **Andamento (03/12/2026, 7ª entrega):** recurso 27 (barriga para baixo: tipo genérico `ACTIVITY` com `kind` `TUMMY_TIME` e `PELVIC_FLOOR`, tabela `activities` na versão 9, cópia na versão 8, cartão na aba Rotina com cronômetro, texto da Caderneta e total do dia, PDF, Hoje e Calendário). O tipo genérico já serve ao recurso 17.

>
> **Andamento (03/12/2026, 8ª entrega):** fecha a fase 1. Recurso 28 (rotina diária: tabelas `routineItems` e `routineChecks` na versão 10, cópia na versão 9, cartão em Hoje com marcação imediata, tela `#/rotina-diaria` com a tabela de 7 dias; botões fixos, sem lixeira por ser lista leve) e recurso 22 (modo madrugada: tema `NIGHT`, horário automático, botão do topo para sair). O tour do bebê ganhou os passos "Registro rápido" e "Rotina do dia" (14 passos) e a varredura de acessibilidade passou a rodar em três temas e em todas as telas novas. O sono, as fraldas, a temperatura e as atividades ainda não entram no resumo de evolução nem no resumo da consulta (37).
>
> **Andamento (03/12/2026, 9ª entrega, fase 2 começa):** recurso 39 (alergias: tabela `allergies` na versão 11, cópia na versão 10, tela `#/alergias`, atalho em Saúde, aviso "Possível alergia" ao salvar remédio ou alimento de mesmo nome, pergunta "Anotar como alergia?" depois de uma reação, seção no PDF). Fica a lista de revisão de saúde (seção 12) com o texto do aviso e o da pergunta.
>
> **Andamento (03/12/2026, 10ª entrega):** itens 41 e 9 (contatos úteis e maternidade escolhida: tabela `contacts` na versão 12, cópia na versão 11, tela `#/contatos`, atalho em Saúde, telefones nacionais 192/193/188/136 conferidos, ligar e mapa só por toque, cartão da maternidade na Gestação e no contador de contrações). Os contatos são da família: não somem ao excluir um bebê. Falta ligar o contato aos recursos 38 (cartão de emergência) e 45 (modo babá).
>
> **Andamento (03/12/2026, 11ª entrega):** recurso 38 (cartão de emergência: tela `#/emergencia`, PDF A4 com moldura tracejada, campo opcional `emergencyNote` no bebê e na mãe, cópia na versão 12, atalhos em Saúde e em Hoje). Plano de saúde e carteirinha vão como contato; cartão SUS fica de fora (decisão D8). O atalho do ícone do app instalado ficou de fora: o manifesto já tem 5 atalhos e um 6º ficaria escondido; decisão para o responsável pelo produto.
>
> **Andamento (03/12/2026, 12ª entrega):** recurso 36 (perguntas para a consulta: tabela `questions` na versão 13, cópia na versão 13, tela `#/perguntas`, cartão em Hoje, respostas anotadas no formulário da consulta, seção no PDF; não vão para a Agenda). Falta para fechar a fase 2: 48 (busca), 37 (resumo desde a última consulta), 24 (alimentos novos) e 45 (modo babá, que depende do link de ida e volta, F0.7).
>
> **Andamento (03/12/2026, 13ª entrega):** recurso 48 (busca: `domain/search.ts`, tela `#/busca`, entrada em Hoje; pesquisa o perfil ativo e os contatos, sem acento e com várias palavras, em memória, 10 mil registros em milissegundos; a lixeira fica de fora). Sem tabela nova: o "contrato de tipos" completo (F0.4) continua pendente, e a busca já lê cada tipo pelas funções de linha do tempo que existem. Faltam da fase 2: 37 (resumo desde a última consulta), 24 (alimentos novos) e 45 (modo babá, que depende do link de ida e volta, F0.7).
>
> **Andamento (03/12/2026, 14ª entrega):** recurso 37 (resumo desde a última consulta: `domain/visitSummary.ts` monta um `ReportDocument`, então a tela e o PDF usam o mesmo conteúdo e o gerador de PDF existente; aba "Consulta" em Relatórios, atalho em Saúde e bloco recolhido no formulário da consulta agendada). Sem tabela nova. Divergências: o PDF é "curto" (até 2 páginas num mês típico) e não de uma página; o gráfico de evolução ainda não inclui sono, fraldas e temperatura (só o resumo e o PDF). Faltam da fase 2: 24 (alimentos novos) e 45 (modo babá, que depende do link de ida e volta, F0.7).
>
> **Andamento (03/12/2026, 15ª entrega):** recurso 24 (alimentos novos: `content/foods.ts` com o catálogo do Guia Alimentar 2019 por grupo, `domain/foods.ts`, tela `#/alimentos` com o que já foi oferecido e o que falta, botão "Anotar" que preenche a alimentação, aviso de alergia com o texto do guia). Divergências do plano: (1) **não há campo `foodKey` no registro**: o reconhecimento é pelo texto (sem acento, com apelidos), assim os registros antigos também contam e não mudou o banco; (2) o guia **não traz** lista de alimentos alergênicos nem dias de observação, então nenhum dos dois foi criado (só o aviso de alergia, com as palavras do guia). Falta da fase 2: 45 (modo babá, que depende do link de ida e volta, F0.7).
>
> **Andamento (03/12/2026, 16ª entrega):** F0.7 (pacote por link de ida e volta: `domain/linkCodec.ts` com o codificador do link, `domain/pack.ts` com o envelope `{versão, tipo, conteúdo}` e a conferência, `domain/packFields.ts`; rota `#/pacote`; o link da jornada continua funcionando) e recurso 45 (modo babá: `domain/caregiver.ts`, tela da mãe `#/modo-baba` em Hoje, tela de quem cuida e tela de conferência da devolução; QR code feito no aparelho com a biblioteca `qrcode-generator`, D9 adotada). Sem tabela nova e sem mudança na cópia de segurança. Divergência: as anotações de quem cuida ficam no aparelho dela (localStorage), não em tabela; recados da cuidadora aparecem na conferência mas não viram momento. **Fecha a fase 2.** Falta da fase 0: F0.4 completa, F0.5, F0.6 (resto) e F0.8.
>
> **Andamento (04/12/2026, 17ª entrega):** recurso 7 (lista de nomes: tabela `babyNames` na versão 14, cópia na versão 14, tela `#/nomes` em Gestação, votação do parceiro pelo pacote por link com os tipos `names` e `names-vote`, conferência antes de guardar, favoritos sugeridos no cadastro do nascimento). Sem lixeira (lista leve). Faltam da fase 3: 6 (álbum da barriga), 8 (glicemia), 1 (exames), 5 (plano de parto), 3 (vacinas da gestante), 2 (ganho de peso) e 4 (o bebê nesta semana); os quatro últimos dependem de fonte oficial lida.
>
> **Andamento (04/12/2026, 18ª entrega):** recursos 3 (vacinas sugeridas da gestante, a partir da seção 4.3 da Caderneta Brasileira da Gestante 2026) e 2 (ganho de peso: IMC de antes da gestação, classe, faixa total até 40 semanas e ganho até agora; dois campos opcionais novos, cópia na versão 15). **A caderneta oficial de 2026 está no gov.br em PDF limpo** (`pdftotext -raw` separa bem as colunas das tabelas) e passa a ser a fonte dos itens 1, 4 e 5 e da fase 4. Divergências: (3) só as vacinas que valem para toda gestante entram como sugestão; DT, febre amarela e raiva ficam como texto; (2) a faixa **semana a semana** não é reproduzida (são imagens), só o total até 40 semanas, e o plano pedia segurar a faixa até a revisão: foi ao ar com a revisão pendente, sem dizer "adequado". Faltam da fase 3: 4 (bebê nesta fase, a caderneta descreve por faixas de semanas e não por semana), 8, 1, 5 e 6.
>
> **Andamento (04/12/2026, 18ª entrega, continuação):** recurso 4 ("o bebê nesta fase": `content/pregnancyStages.ts` com as 8 fases da seção 2.2.2 da caderneta, cartão em Hoje e na aba Gestação). Divergência: a fonte descreve por fases de semanas, não semana a semana; o app não completa as semanas que faltam. Faltam da fase 3: 8 (glicemia), 1 (exames), 5 (plano de parto) e 6 (álbum da barriga).
>
> **Andamento (04/12/2026, 19ª entrega):** recurso 8 (glicemia em casa: tabela `glucose` na versão 15 do banco, cópia na versão 16, tela `#/glicemia` ligada em Saúde no perfil da mãe, metas digitadas por ela, gráfico por momento, seção no PDF da mãe). Divergência: **sem metas padrão** (a caderneta não traz metas de glicemia caseira e a D2 exigia fonte aprovada); a glicemia não é um tipo de registro de linha do tempo, então não aparece em Hoje, Calendário nem na busca. Faltam da fase 3: 1 (exames), 5 (plano de parto) e 6 (álbum da barriga).
>
> **Andamento (04/12/2026, 20ª entrega):** recurso 5 (plano de parto: tabela `birthPlans` na versão 16 do banco, cópia na versão 17, tela `#/plano-de-parto` ligada à aba Gestação e ao checklist, PDF próprio). O modelo é o da seção 5.1.4 da Caderneta Brasileira da Gestante 2026, com as 28 frases da caderneta e o aviso "carta de intenções". Faltam da fase 3: 1 (exames do pré-natal) e 6 (álbum da barriga).
>
> **Andamento (04/12/2026, 21ª entrega):** recurso 1 (exames do pré-natal: tabela `exams` na versão 17, cópia na versão 18, tipo de registro `EXAM` com lixeira, fotos do laudo, Hoje, Calendário, PDF e busca; lista de sugestões da seção 4.2 da Caderneta Brasileira da Gestante; sem interpretar resultado). Divergências: só fotos de imagem (sem PDF), fora do Google Agenda e da Jornada. Falta da fase 3: 6 (álbum da barriga). Também nesta rodada (sem nota própria): 8 (glicemia) e 5 (plano de parto), já descritas acima.
>
> **Andamento (04/12/2026, 22ª entrega):** fase 4, parte 1, a partir da seção 6 da Caderneta Brasileira da Gestante 2026: 13 (duas consultas de pós-parto sugeridas ao registrar o nascimento), 11 e 14 (tela "Pós-parto" com os sinais de alerta, o que é comum, a amamentação e o plano de pós-parto, como texto da caderneta, sem tabela nova), 16 (sono da mãe, com o maior sono de uma vez) e 12 em versão reduzida (humor e bem-estar: tabela `moods` na versão 18 do banco, cópia na versão 19, fora do PDF, da busca, dos links e da Agenda; **sem o questionário de Edimburgo**, por falta de confirmação de versão validada e permissão de uso). Divergências: o "registro rápido de recuperação" e o "diário da amamentação" usam os sintomas e a temperatura que já existem; a revisão do pós-parto é "em torno de 30 dias" (caderneta 2026). Também nesta rodada: os testes que andam com o relógio passaram a começar ao meio-dia (falhavam entre 22h30 e meia-noite de São Paulo, quando 90 minutos depois já era outro dia). Faltam da fase 4: 15 (ordenha e estoque), 17 (assoalho pélvico) e 18 (volta ao trabalho).
>
> **Andamento (04/12/2026, 23ª entrega):** 15 (ordenha e estoque de leite: tabela `milkExpressions` na versão 19 do banco, cópia na versão 20; prazos conferidos na versão resumida do Guia Alimentar de menores de 2 anos: geladeira 12 horas, congelador 15 dias) e 18 (volta ao trabalho: data, contagem em Hoje, meta de estoque digitada pela mãe, lista nova no checklist; cópia na versão 21). Divergência no 15: a baixa pela mamada na mamadeira é manual. Faltam da fase 4: 17 (assoalho pélvico, só com tempos digitados pela mãe).
>
> **Andamento (04/12/2026, 24ª entrega):** 17 (exercício do assoalho pélvico: cronômetro guiado com os tempos digitados pela mãe, sem tabela nova: a sessão vira `ACTIVITY` `PELVIC_FLOOR`). **Fecha a fase 4**, exceto o questionário de Edimburgo do item 12 (aguarda confirmação da versão validada e da permissão de uso). Divergência: sem lembrete pela Agenda. Falta da fase 3: 6 (álbum da barriga). Faltam as fases 5 (25, 29-35), 6 (42-44), 7 (40) e o que sobrou da fase 0 (F0.4, F0.5, F0.6, F0.8).
>
> **Andamento (04/12/2026, 25ª entrega):** fase 5, parte 1: 35 (relato do parto, um momento do bebê com `kind`/`story`, sem tabela nova), 32 (cartas para o bebê, lacradas só na tela: tabela `letters`), 34 (visitas e presentes: tabela `visits`) e 25 (dentes de leite: tabela `teeth`, desenho da boca em SVG mais lista equivalente, primeiro dente na Jornada; fontes: Caderneta de Saúde da Criança 2018 e Linhas de Cuidado, sem idade para caninos e segundos molares). Banco na versão 21, cópia de segurança na versão 24. Divergências: cartas e visitas pertencem ao **bebê**, não à mãe, para quem só tem o bebê cadastrado também usar; o desenho dos dentes não traz a ordem completa de erupção (as fontes lidas não trazem). Cartas e nomes de visitas ficam fora do PDF, da busca, dos links e da Agenda. Também nesta rodada: o e2e do checklist passou a esperar os 35 itens (a lista "Volta ao trabalho" da 23ª entrega tinha deixado o CI vermelho; a suíte completa agora roda antes de cada envio). Faltam da fase 5: 29 (brincadeiras por mês, texto já lido na Caderneta da Criança, págs. 19 a 22), 30 (mesversário), 31 (livro do primeiro ano), 33 (áudio e vídeo); da fase 3: 6 (álbum da barriga).
>
> **Andamento (04/12/2026, 26ª entrega):** fase 5, parte 2, e item 6 da fase 3: 29 (brincadeiras por idade e "ideia do dia" em Hoje, a partir das páginas 19 a 22 da Caderneta de Saúde da Criança 2018; sem tabela nova), 6 (álbum da barriga: fotos com o novo dono `BELLY`, uma por semana, comparar duas semanas e colagem no canvas, sem tabela nova), 30 (foto do mês: momento `MONTHLY` com as molduras suave, colorido e estrelas, peso e altura desligados por padrão) e 31 (livro do primeiro ano: PDF para imprimir com capa, a espera, o nascimento e o relato, mês a mês, curvas e cartas já abertas; teto de 150 fotos; gerado no aparelho, só sob pedido). A montagem em canvas do item 6 (`domain/collage.ts`, `ui/collageCanvas.ts`) foi reaproveitada pelo 30, e o desenhista de PDF do relatório foi aberto (`Renderer` exportado, métodos `protected`) para o livro herdar texto, gráficos e rodapé. Cópia de segurança na versão 25. **Fecha a fase 3 e a fase 5.** Divergências: uma foto por semana no álbum (trocar substitui); molduras desenhadas por código, não por designer; brincadeiras pela idade do nascimento; o livro não escolhe meses dentro do capítulo e não foi medido num celular real. **Defeito achado pelo CI e corrigido:** com fonte larga (a do Linux do CI), os botões da direita de uma linha de lista (`.row .trail`) espremiam o texto até largura zero e o nome sumia da tela (o axe não percebe); a linha agora quebra e os botões vão para baixo do texto, em todas as telas, e os testes de fonte larga conferem a largura do texto (`expectRowsReadable`). Também nesta rodada, o item 33 (áudio e vídeo nos momentos, pela D7: gravar áudio até 2 min e vídeo até 30 s com `MediaRecorder` ou escolher arquivo até 50 MB; sem tabela nova, na tabela de fotos; cópia "sem vídeos" e aviso de espaço; só no formulário de momento). **Não verificado em aparelho real:** a cota do Safari no iPhone e a memória ao gerar cópia com muito vídeo; a Jornada não toca a mídia. Faltam: fase 6 (42-44), fase 7 (40) e o que sobrou da fase 0 (F0.4, F0.5, F0.6, F0.8).
>
> **Andamento (04/12/2026, 27ª entrega):** item 42 (notificações) pela D3, sem servidor: **avisos neste aparelho** (remédio na hora e consulta daqui a 2 horas, só com o app aberto ou usado há pouco, títulos discretos, uma vez por lembrete; opcional em Ajustes) e **Google Agenda com mais dois tipos de evento** (mesversários e o dia de abrir cada carta, opcionais, desligados por padrão, título "Mesversário" e "Carta", sem o título nem o texto da carta; `privacidade.html` atualizada). Divergências: exames não vão para a Agenda (o exame não tem data marcada), a rotina não vai (hábitos diários inundariam a agenda), o "cronômetro correndo" não avisa (sem limite com fonte oficial) e **não há aviso com o app fechado na web** (o navegador não permite sem servidor de push; no Android seria um app nativo). **Itens 43 e 44 (nuvem e acesso do parceiro ou da cuidadora) NÃO foram implementados de propósito:** a D4 exige antes revisão de privacidade, atualização da política e dos termos, inclusão do escopo na verificação do Google e a revisão da decisão "só a mãe usa" (01/12/2026); nada disso é decisão que o código possa tomar. Faltam: 40 (teste da caderneta por foto), e o que sobrou da fase 0 (F0.4, F0.5, F0.6, F0.8).
>
> **Andamento (04/12/2026, 28ª entrega):** sobras da fase 0 e da fase 1: **F0.8** (telas e formulários carregados por partes: o pacote inicial caiu de 1,2 MB para cerca de 480 kB, com teto conferido no build), **F0.5** (`npm run revisao` gera `docs/revisao-saude.md` com os 17 arquivos de texto clínico pendentes e as fontes; um teste exige o marcador de revisão), **F0.4** (teste de contrato percorrendo todos os tipos de registro: guardar, lixeira, cópia, relatório, apagar), **F0.6** (Ajustes → Ferramentas em Hoje, e a aba da mãe que vira **Pós-parto** depois do nascimento), sono e fraldas na **Evolução**, exames feitos na **Jornada** (fora do link compartilhado), atalho **Cartão de emergência** no ícone do app e passo novo no tour. **Item 40 (spike):** o teste curto com 18 cadernetas fictícias mostrou que o OCR no aparelho lê bem texto digitado (data 100%) mas erra data e lote manuscritos (lote certo em 17% a 29% das linhas); resultado, limites e recomendação em `docs/spike-caderneta-vacinacao.md`. **A decisão do item 40 (simplificar, cancelar ou seguir com a nuvem) é do responsável pelo produto; recomendo simplificar** (tela "Caderneta ao lado": foto com zoom e as vacinas do calendário para marcar digitando). **Pendências que dependem de gente:** revisão de saúde de todos os textos (`docs/revisao-saude.md`), revisão de privacidade pelo QA (seções 49 a 59), revisão jurídica, OAuth do Google, a decisão da D4 (itens 43 e 44, não implementados) e o item 12 (Edimburgo) por falta de confirmação da versão validada e da permissão de uso. **Não há mais item do plano para implementar sem decisão de alguém.**

