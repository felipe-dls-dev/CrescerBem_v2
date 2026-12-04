# Teste curto: ler a caderneta de vacinação por foto (item 40, decisão D5)

Data do teste: 04/12/2026. Tarefa 64 do orquestrador. Este documento é o resultado do "teste curto com cadernetas fictícias" que a D5 pede **antes** de decidir. **A decisão (seguir, simplificar ou cancelar) é do responsável pelo produto** e está no fim.

## O que se queria saber

Dá para o app ler uma foto da caderneta de vacinação e sugerir as vacinas, com data e lote, para a mãe só conferir? O plano pedia comparar duas opções:

1. **Leitura no próprio aparelho** (OCR no navegador, sem enviar a imagem a ninguém).
2. **Modelo de visão na nuvem**, que precisaria de um servidor para guardar a chave e enviaria a imagem da caderneta a terceiros.

## O que foi feito

- **18 cadernetas fictícias** (dados inventados, nenhuma caderneta de verdade), 6 em cada condição, geradas por `docs/spike-caderneta/make_cards.py`. Cada uma tem 8 linhas (vacina, dose, data, lote e unidade):
  - **A. Digitada e limpa:** tudo em letra de forma, imagem nítida.
  - **B. Manuscrita e limpa:** datas e lotes numa **fonte que imita letra à mão**, carimbo azul da unidade inclinado em cima da linha, imagem nítida.
  - **C. "Foto de celular":** como a B, mas inclinada, borrada, com ruído, sombra de um lado, imagem reduzida e JPEG forte.
- **OCR no aparelho:** `tesseract.js` 7 (o mesmo motor que rodaria no navegador), idioma português, `docs/spike-caderneta/run_ocr.mjs`. Para cada linha conferiu se o **nome da vacina**, a **data** (dd/mm/aa) e o **lote** aparecem no texto lido, exatamente como no gabarito.
- **Nuvem:** **não foi testada.** Exige uma chave, um servidor e enviar imagens a terceiros, o que depende da decisão de privacidade da D5. Nada foi enviado a lugar nenhum neste teste.

## Resultado (48 linhas por condição)

| Condição | Nome da vacina | Data certa | Lote certo | Linha toda certa |
| --- | --- | --- | --- | --- |
| A. Digitada e limpa | 48 de 48 (100%) | 48 de 48 (100%) | 43 de 48 (90%) | 43 de 48 (90%) |
| B. "Manuscrita" e limpa | 48 de 48 (100%) | 31 de 48 (65%) | 14 de 48 (29%) | 9 de 48 (19%) |
| C. "Foto de celular" | 32 de 48 (67%) | 26 de 48 (54%) | 8 de 48 (17%) | 7 de 48 (15%) |

Tempo: cerca de 1 segundo por imagem (num computador; num celular seria mais lento). Exemplos de erro de leitura: "D7/11/26" no lugar de "07/11/26", "1º dose" no lugar de "1ª dose", cabeçalho cortado e linhas faltando na condição C.

## Limites do teste (o que ele NÃO prova)

- A "letra à mão" é uma **fonte manuscrita**, bem mais regular que letra de gente de verdade: **a leitura real tende a ser pior**, não melhor.
- As cadernetas de verdade têm **adesivos de lote, carimbos que se sobrepõem, tabelas de formatos diferentes** (SUS, particular, versões antigas) e fotos tortas. O teste usou uma tabela só.
- Foram só 18 imagens e um motor de leitura. Outro motor ou outro pré-tratamento da imagem pode melhorar, mas dificilmente muda a ordem de grandeza na letra à mão.
- Não houve medida de memória nem de tempo em celular de entrada.

## Leitura do resultado

- **Texto digitado e nítido:** o OCR no aparelho funciona (nomes 100%, data 100%).
- **Data e lote à mão:** erra demais (lote certo em 17% a 29% das linhas; data em 54% a 65%). Um dígito trocado numa data de vacina é **pior do que um campo vazio**, porque parece certo. A mãe teria de conferir **todos os campos de todas as linhas** olhando a foto, e aí a leitura automática quase não poupa trabalho.
- **Privacidade:** a opção de nuvem manda a foto da caderneta (nome, datas e lotes da criança) a um terceiro e exige servidor, o que quebra a regra "tudo fica no aparelho" e pede política nova. Não vale correr esse risco por um ganho que, pelo teste do aparelho, já é pequeno.

## Recomendação (a decisão é do responsável pelo produto)

**Simplificar.** Não ler a foto automaticamente. Em vez disso, uma tela "Caderneta ao lado": a mãe guarda a(s) foto(s) da caderneta no aparelho (como as fotos dos momentos), vê a foto com zoom e, logo abaixo, a lista de vacinas do calendário do bebê com "Marcar como aplicada" e um campo de data, para **digitar olhando**. Reaproveita fotos e vacinas que já existem, não envia nada a ninguém e não pode errar em silêncio, porque quem digita é a mãe. Custo estimado: pequeno (uma tela e um dono de foto novo, como o álbum da barriga).

Alternativas:
- **Cancelar** o item 40 (o resultado acima já mostra que a leitura automática no aparelho não compensa).
- **Seguir com a nuvem:** só com decisão de privacidade, servidor, atualização da política e dos termos, e um teste novo com cadernetas fictícias **mais difíceis** e com o modelo de visão escolhido. Nada disso foi feito.

## Como repetir o teste

```
python docs/spike-caderneta/make_cards.py <pasta>/cards     # gera as 18 imagens e o gabarito (precisa do Pillow e de fontes do Windows)
cd <pasta> && npm install tesseract.js@7
node run_ocr.mjs                                             # lê as imagens de ./cards e imprime os percentuais
```
