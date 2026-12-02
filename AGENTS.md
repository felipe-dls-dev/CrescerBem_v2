# Crescer Bem — instruções para agentes

Este repositório abriga o aplicativo **Crescer Bem**, voltado ao acompanhamento da saúde de recém-nascidos.

## Objetivo do produto

Permitir que responsáveis registrem e acompanhem calendário de eventos, vacinas, peso, sintomas/mal-estar e outros marcos de saúde do bebê. O aplicativo não substitui acompanhamento médico.

## Colaboração via MCP

Fable, Codex, Claude e Antigravity usam o servidor MCP **orquestrador** como fonte de verdade do trabalho. Antes de qualquer alteração:

1. Consulte `painel` e leia mensagens não lidas.
2. Assuma uma tarefa com `assumir_tarefa`.
3. Reserve os arquivos com `reservar_arquivos` (a tarefa pode já reservá-los).
4. Registre decisões, progresso e bloqueios com `atualizar_tarefa` e `enviar_mensagem`.
5. Ao terminar, valide a alteração, revise o diff e use `concluir_tarefa` com resumo, validação e arquivos alterados.

Nunca edite arquivo reservado para outro agente. Caso seja necessário, envie uma mensagem ao responsável e aguarde a liberação ou um acordo explícito.

## Papéis preferenciais

| Agente | Foco principal |
| --- | --- |
| Fable | Produto, requisitos, voz da marca e conteúdo educativo em linguagem simples |
| Claude | Desenvolvimento de código, arquitetura, integrações e testes automatizados |
| Codex | Interface do aplicativo: componentes, design system, responsividade e acessibilidade na UI |
| Antigravity | QA: estratégia de testes, testes de fluxo, regressão, qualidade e reporte de falhas |

Os papéis orientam a divisão inicial; qualquer agente pode assumir uma tarefa disponível que esteja dentro de sua capacidade e sem conflito de arquivos. O orquestrador atualmente executa diretamente apenas Claude, Codex e Antigravity; o trabalho do Fable é registrado no quadro como `qualquer`, até que seu conector de execução seja configurado.

## Princípios do projeto

- Tratar dados de saúde infantil como sensíveis: coletar o mínimo necessário e não registrar dados reais em testes, exemplos ou logs.
- Sempre exibir informação de caráter educativo; alertas não devem diagnosticar nem substituir profissional de saúde.
- Projetar para uso rápido por responsáveis cansados: linguagem simples, acessibilidade e poucos passos.
- Manter segredos fora do repositório e fornecer apenas arquivos `.example` para configuração.

## Entrega: commit e envio ao GitHub

Decisão do responsável pelo produto (01/12/2026): **toda atualização da aplicação vai para o GitHub assim que estiver pronta**, sem esperar pedido.

1. Valide antes de enviar. Web (`web/`): `npm test`, `npm run build` e `npx playwright test`. Android: `gradlew testDebugUnitTest assembleDebug`.
2. Faça o commit só dos arquivos da alteração, com uma mensagem que diga o que mudou.
3. Envie para `origin main` (`git push origin main`). Nunca envie para o remoto `v1`: ele aponta para a versão 1, que está congelada.
4. Se a alteração tocar `web/`, acompanhe o fluxo "Publicar versão web" no GitHub Actions, que testa e publica no GitHub Pages. Se ele falhar, corrija antes de passar para outra tarefa.
   - Confira o resultado de **cada** push (o run e o job `publicar`), não só do último: em 02/12/2026 seis pushes seguidos ficaram sem publicar porque o e2e falhava só no servidor.
   - O CI roda em Linux, com uma fonte padrão mais larga que a do Windows. Teste e2e que mede largura ou corte de texto deve fixar a fonte (veja `web/e2e/navegacao.spec.ts`).
   - Sem `gh` instalado, use a API pública: `https://api.github.com/repos/felipe-dls-dev/CrescerBem_v2/actions/runs` e, para o erro do Playwright, `.../check-runs/<id do job>/annotations`.
5. Não envie alteração com teste falhando, nem arquivos com segredos (chave secreta do cliente OAuth, keystores, `local.properties`, `keystore.properties`).

## Padrão de handoff

Ao encerrar uma tarefa, informar no resumo:

- o que mudou;
- como foi validado;
- o commit enviado ao GitHub e o resultado da publicação;
- decisões que afetam outras partes;
- pendências, riscos ou próximos passos.

Consulte `docs/colaboracao-mcp.md` para o fluxo completo e `docs/backlog-inicial.md` para a divisão inicial do trabalho.
