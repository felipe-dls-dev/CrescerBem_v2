# Revisão de saúde dos textos do Crescer Bem

Gerado por `npm run revisao` em 2026-12-04. Não edite à mão: mude o cabeçalho do arquivo indicado e gere de novo.

O Crescer Bem não diagnostica nem recomenda tratamento. Os textos abaixo citam fontes oficiais; a profissional de saúde confere se a redação continua fiel à fonte e adequada para quem usa o app.

**Resumo:** 17 arquivo(s) com revisão pendente, 0 revisado(s).

## Pendentes

### `content/birthPlan.ts`

> Plano de parto: as opções que a mãe pode marcar, com o texto do modelo da Caderneta Brasileira da Gestante.
>
> Fonte: Caderneta Brasileira da Gestante, Ministério da Saúde, 2026, seção 5.1.4 "Preparando-se para o parto" (o modelo de
> plano de parto: "durante o trabalho de parto", "durante o parto", "cuidados iniciais do bebê", "caso seja necessária uma
> cesariana" e as opções finais) e seção 5.1.1 "Planejando o parto" (o que se pode incluir). As frases são as da caderneta,
> em primeira pessoa; o agrupamento das três últimas opções é do app. Nada foi acrescentado.
> Aguarda revisão do profissional de saúde.

### `content/exams.ts`

> Exames de rotina do pré-natal, por período, como a Caderneta Brasileira da Gestante lista.
>
> Fonte: Caderneta Brasileira da Gestante, Ministério da Saúde, 2026, seção 4.2.1 "Exames e cuidados de rotina que podem
> ser indicados no pré-natal" (e 4.2.2, os exames do pré-natal de alto risco). Os nomes e as condições são os da caderneta
> ("em casos suspeitos", "para gestantes com fator Rh negativo"...). O app NÃO guarda valores de referência: resultado é o
> que o laboratório entregou, e quem interpreta é a equipe. Aguarda revisão do profissional de saúde.

### `content/foods.ts`

> Catálogo de alimentos da introdução alimentar, por grupo.
>
> Fonte: Guia Alimentar para Crianças Brasileiras Menores de 2 Anos, Ministério da Saúde, 2019 (Brasília).
> Os grupos e os exemplos de alimentos seguem as seções "Grupo dos cereais", "Grupo das raízes e tubérculos",
> "Grupo dos feijões (leguminosas)", "Grupo dos legumes e verduras", "Grupo das frutas", "Grupo das carnes e ovos",
> "Grupo dos leites e queijos" e "Grupo de amendoim, castanhas e nozes". Os cuidados de cada grupo são o que o próprio
> guia diz nessas seções (reescritos em frases curtas). O guia não traz lista de "alimentos alergênicos" nem "dias de
> observação" para alimento novo: por isso o app não inventa nenhum. O que o guia diz sobre alergia está em
> FOODS_ALLERGY_TEXT, quase palavra por palavra.
> Aguarda revisão do profissional de saúde.

### `content/milestones.ts`

> Marcos do desenvolvimento do nascimento a 1 ano e meio.
>
> Fonte: Caderneta da Criança, Ministério da Saúde, 7ª edição (2024), "Acompanhando o desenvolvimento",
> tabelas "Marcos do Desenvolvimento do Nascimento aos 6 Meses" (p. 81) e "dos 6 Meses a 1 Ano e Meio" (p. 82).
> Os nomes dos marcos e o "como observar" seguem o texto da caderneta (só foram corrigidas as crases, ex.: "à boca").
> A caderneta não separa por área (motor, linguagem...): só traz a faixa de idade, e diz que "ao final da
> faixa etária, a criança deve ter atingido todos os marcos previstos".
> Aguarda revisão do profissional de saúde.

### `content/postpartum.ts`

> Pós-parto (puerpério): o que a Caderneta Brasileira da Gestante diz sobre o corpo, os sinais de alerta, a amamentação, as
> emoções e o planejamento reprodutivo. O app NÃO acrescenta nada: o texto é o da caderneta, em frases curtas, e o app não
> diagnostica nem diz o que fazer além do que a caderneta diz (procurar o serviço de saúde). Aguarda revisão do profissional de saúde.
>
> Fonte: Caderneta Brasileira da Gestante, Ministério da Saúde, 2026: seção 4.1.4 (consultas no puerpério), 6.1 (seu corpo
> após o parto), 6.2 (sinais de alerta), 6.4 (amamentação), 6.5 (plano de pós-parto), 6.6 (planejamento sexual e
> reprodutivo) e 6.8 (emoções e saúde mental no pós-parto).

### `content/pregnancyStages.ts`

> O bebê durante a gestação, por fase.
>
> Fonte: Caderneta Brasileira da Gestante, Ministério da Saúde, 2026, seção 2.2.2, "Conheça abaixo as principais
> características do bebê dentro do seu útero durante o desenvolvimento da gestação". A caderneta descreve o bebê por
> fases de semanas (não semana a semana), com o tamanho e a comparação com uma fruta; o app usa o texto da caderneta e
> mostra a fase em que a gestante está. Nada foi acrescentado. Aguarda revisão do profissional de saúde.

### `content/stimulation.ts`

> Como estimular o desenvolvimento da criança, por faixa de idade. O texto é o da seção "Estimulando o desenvolvimento da criança
> com afeto" da Caderneta de Saúde da Criança, Ministério da Saúde (12ª edição, 2018), páginas 19 a 22, só com ajuste de redação
> para caber numa frase por item. Nada aqui é meta de desenvolvimento: são sugestões de brincadeira e de cuidado.
> REVISÃO DE SAÚDE: pendente (veja docs/privacidade.md).

### `domain/activity.ts`

> Atividades cronometradas que viram registro: barriga para baixo (bebê) e exercício do assoalho pélvico (mãe).
> Só descrevem e somam o que foi registrado. Não há meta de tempo nem número de séries "certo".
>
> Fonte dos textos da barriga para baixo: Caderneta de Saúde da Criança, Ministério da Saúde, 12ª edição (2018):
>  - "O bebê nunca deve dormir de barriga para baixo (de bruços). Recomenda-se que ele durma de barriga para cima."
>  - "Para fortalecer os músculos do pescoço do bebê, deite-o com a barriga para baixo e chame sua atenção com
>    brinquedos ou chamando por ele, estimulando-o a levantar a cabeça. Isto o ajudará a sustentá-la."
> A Caderneta não traz duração recomendada, então o app não sugere nenhuma. Aguardam revisão do profissional de saúde.

### `domain/attentionSigns.ts`

> Sinais de atenção exibidos depois de registrar um sintoma.
>
> Isto NÃO é triagem nem diagnóstico: só destaca combinações em que vale procurar
> um profissional, sempre acompanhadas de Texts.ATTENTION_ADVICE.
> REVISÃO DE SAÚDE: pendente (sinais de atenção depois de registrar um sintoma; veja também docs/privacidade.md).

### `domain/birthStory.ts`

> Relato de parto: perguntas opcionais, todas puláveis, para a mãe guardar como foi o nascimento. Vira um momento do bebê
> (aparece na Jornada). O app só guarda o que ela escrever e não avalia nada: há partos difíceis, e a linguagem é acolhedora.
> REVISÃO DE SAÚDE: pendente (texto de apoio com a UBS e o CVV 188, conforme a seção 6.8.3 da Caderneta Brasileira da Gestante).

### `domain/diaper.ts`

> Fraldas: o que a troca foi (xixi, cocô ou os dois), o texto do registro, a contagem por dia e o aviso da cor das fezes.
>
> Fonte do aviso: Caderneta de Saúde da Criança, Ministério da Saúde, 12ª edição (2018), p. 29, "Sinais de perigo":
> "Fezes claras. Observe a cor das fezes da criança usando a escala de cores abaixo. Se a cor das fezes for
> suspeita, procure com urgência o serviço de saúde." E, nas orientações do recém-nascido: "Observe a cor das fezes
> do bebê. As fezes dos primeiros dias costumam ser escuras, ficando amareladas durante a primeira semana de vida.
> Podem também ser líquidas e, às vezes, esverdeadas. Se a criança está bem, isso não é diarreia."
> (A escala de cores é uma imagem do PDF; o app não a reproduz.) Aguardam revisão do profissional de saúde.
>
> Não há "quantidade esperada de fraldas por dia": nenhuma fonte oficial simples, então o app só conta o que foi registrado.

### `domain/milk.ts`

> Ordenha e estoque de leite materno: quando foi ordenhado, onde foi guardado, até quando vale e o que usar primeiro.
>
> Prazos (Ministério da Saúde, Guia Alimentar para Crianças Brasileiras Menores de 2 Anos, versão resumida, 2021, seção "Como
> guardar o leite retirado do peito"): o frasco guardado no congelador ou freezer vale por até 15 dias (para doar a um Banco
> de Leite Humano, o transporte deve ser antes desse prazo) e, na prateleira da geladeira mais próxima ao congelador, por até
> 12 horas; "se ultrapassar esses prazos de armazenamento, o leite deverá ser descartado". Quando vários leites são guardados
> no mesmo frasco, a validade conta a partir da data da primeira coleta. O leite descongelado não deve ser congelado de novo e
> deve ser usado em até 12 horas na geladeira. O app só calcula a validade com esses prazos e nunca diz que um leite "está bom".
> REVISÃO DE SAÚDE: pendente (prazos de armazenamento do leite e orientações de conservação, do guia citado acima).

### `domain/mood.ts`

> Humor e bem-estar da mãe: um registro diário curto (como está o humor, como está a energia e se precisou de ajuda), só para
> ela. O app NÃO diagnostica, não pontua e não tem questionário de depressão: só junta o que ela anota e, se ela disser que
> precisou de ajuda, mostra onde buscar (UBS, CVV 188, SAMU 192), como a Caderneta Brasileira da Gestante orienta.
> REVISÃO DE SAÚDE: pendente (texto de apoio quando a mãe diz que precisou de ajuda: UBS, CVV 188 e SAMU 192).

### `domain/prenatal.ts`

> Medidas das consultas de pré-natal (pressão arterial, altura uterina e batimentos do bebê).
>
> O app só mostra o que foi registrado. Os únicos números de referência são os que o Ministério da Saúde
> publica, com a fonte dita no texto. Nada aqui diagnostica: quem avalia é a equipe de saúde.
>
> Fontes (lidas nos documentos oficiais; os textos aguardam revisão do profissional de saúde):
>  - Caderneta Brasileira da Gestante, Ministério da Saúde, 2026 (CB26): p. 28, sinais de alerta ("pressão mais
>    alta que o habitual ou mais alta que 140 x 90 mmHg"); p. 41, "pressão alta: 14 por 9 ou mais (≥ 140 × 90 mmHg,
>    em duas medidas)" e "pressão muito alta: 16 por 11 ou mais (≥ 160 × 110 mmHg): situação de urgência".
>  - Cadernos de Atenção Básica nº 32, Atenção ao pré-natal de baixo risco, Ministério da Saúde, 2012 (CAB32):
>    seção 5.9.2, "é considerada normal a frequência cardíaca fetal entre 120 a 160 batimentos por minuto".

### `domain/teeth.ts`

> Dentes de leite: os 20 dentes (numeração FDI usada pelos dentistas), a data em que cada um apareceu e o primeiro dente para a
> Jornada. As idades vêm só de fontes oficiais; onde elas não dizem nada (caninos e segundos molares), o app não inventa idade.
>
> Fontes (conferidas em 04/12/2026):
> - Caderneta de Saúde da Criança, Ministério da Saúde (12ª edição, 2018), "Saúde bucal / Desenvolvimento dos dentes": o primeiro
>   dente de leite costuma aparecer aos 5 a 6 meses (pode haver alteração do sono, mais saliva, coceira na gengiva e irritabilidade);
>   o primeiro molar de leite aos 10 a 12 meses; aos 3 anos a criança já tem os 20 dentes de leite.
> - Linhas de Cuidado do Ministério da Saúde, "Saúde bucal": incisivos inferiores entre o 6º e o 8º mês, superiores entre o 8º e
>   o 10º; "o retardo na erupção não deve ser motivo de preocupação, pois ainda poderá ocorrer até o décimo sexto mês"; a primeira
>   consulta odontológica deve ser entre o primeiro dente e os 12 meses.
> REVISÃO DE SAÚDE: pendente (idades de erupção, aviso sobre o atraso, primeira consulta com o dentista e orientação de limpeza).

### `domain/trackers.ts`

> Contador de contrações e de movimentos do bebê: só medem e mostram. Quem avalia é a equipe de saúde.
>
> Regras e textos vêm do Ministério da Saúde, lidos nos documentos oficiais (aguardam revisão do profissional):
>  - Caderneta da Gestante, 6ª ed. rev., 2022, p. 30: procurar a maternidade "se a sua barriga endurecer a cada
>    5 minutos, por 30 segundos ou mais, permanecendo assim por mais de 1 hora"; e se houver perda de líquido pela
>    vagina, mesmo sem contrações.
>  - Caderneta Brasileira da Gestante, 2026 (CB26), p. 28: sinais de alerta, entre eles sangramento vaginal, dor
>    abdominal forte ou persistente e "diminuição ou ausência dos movimentos do bebê, especialmente se ficar mais
>    de 4 horas sem se mexer após as 20 semanas de gestação"; p. 50: as contrações de treinamento são irregulares
>    e curtas (cerca de 20 segundos).
>  - Manual de Gestação de Alto Risco, 2022, cap. 67.3: descreve a contagem de dez movimentos em uma hora, repetida
>    por mais uma hora, e diz que não há padronização. Cadernos de Atenção Básica nº 32, 2012, seção 5.9.3: a rotina
>    de avaliar a movimentação fetal não é recomendada. Por isso o app não impõe uma meta de contagem.

### `domain/weightGain.ts`

> Ganho de peso na gestação: IMC de antes da gestação, a classe e o ganho total até 40 semanas que a Caderneta Brasileira
> da Gestante indica para ela, e quanto já ganhou. Só descreve: não diz se o ganho está "adequado" ("a equipe avalia").
>
> Fonte (Caderneta Brasileira da Gestante, Ministério da Saúde, 2026): seção 4.5.2 (como a equipe avalia o ganho de peso:
> IMC antes da gravidez, classes de IMC, ganho = peso medido − peso antes) e Parte VIII, "Ganho de peso gestacional" (os
> gráficos semana a semana, de Kac et al., 2021, trazem o ganho recomendado até 40 semanas para cada classe e a taxa
> semanal mínima de quem já passou do máximo). Os gráficos semana a semana são imagens: o app não os reproduz.
> Aguarda revisão do profissional de saúde.

## Revisados

Nenhum ainda.

## Seções de `docs/privacidade.md` com revisão de saúde pendente

- 41. Glicemia em casa
- 44. Pós-parto, consultas do pós-parto e sono da mãe
- 46. Ordenha e estoque de leite
- 48. Exercício do assoalho pélvico
- 52. Dentes de leite
- 53. Brincadeiras por idade
