import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { clickSave, dayOffset, freshStart, goTab, openSection } from './helpers';

// Vacinas sugeridas da gestante e ganho de peso na gestação (Caderneta Brasileira da Gestante). Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function pregnant(page: Page, daysAgo = 150) {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-daysAgo));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
}

async function axeAndWidth(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
}

const weightCard = (page: Page) => page.locator('section.card', { has: page.getByRole('heading', { name: 'Ganho de peso', level: 2 }) });

test('vacinas da gestação: adicionar as sugeridas da caderneta, uma vez só, com as datas das semanas indicadas', async ({ page }) => {
  await pregnant(page);
  await goTab(page, 'Saúde');
  await expect(page.getByRole('button', { name: 'Adicionar vacinas da gestação' })).toBeVisible();
  await page.getByRole('button', { name: 'Adicionar vacinas da gestação' }).click();
  await expect(page.getByText('5 vacinas da gestação foram adicionadas.')).toBeVisible();

  await openSection(page, 'Outras vacinas');
  for (const name of ['dTpa (difteria, tétano e coqueluche)', 'VSR (vírus sincicial respiratório)', 'Influenza (gripe)', 'Covid-19', 'Hepatite B']) {
    await expect(page.getByText(name, { exact: false }).first()).toBeVisible();
  }
  // As com semana indicada têm data prevista; as demais mostram só a orientação da caderneta.
  await expect(page.getByText(/A partir da 20ª semana, a cada gestação/)).toBeVisible();
  await expect(page.getByText(/A partir da 28ª semana de gestação/)).toBeVisible();
  await expect(page.getByText(/Prevista para \d{2}\/\d{2}\/\d{4}/).first()).toBeVisible();
  await expect(page.getByText(/Em qualquer fase da gestação\. Se não tomar na gravidez, aplicar até 45 dias após o parto/)).toBeVisible();
  await expect(page.getByText(/febre amarela/i)).toBeVisible(); // as de situação específica ficam com a equipe
  await expect(page.getByText(/Caderneta Brasileira da Gestante/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Adicionar vacinas da gestação' }).click();
  await expect(page.getByText('As vacinas sugeridas da gestação já estão na lista.')).toBeVisible();
});

test('o bebê nesta fase: mostra o texto da caderneta para a fase da gestação, em Hoje e na aba Gestação', async ({ page }) => {
  await pregnant(page, 150); // 21 semanas e 3 dias: fase "Entre 20 e 24 semanas"
  const card = () => page.locator('section.card', { has: page.getByRole('heading', { name: 'O bebê nesta fase', level: 2 }) });
  await expect(card()).toContainText('Entre 20 e 24 semanas');
  await expect(card()).toContainText('Mede cerca de 26 cm e pesa em média 500 gramas');
  await expect(card()).toContainText('um mamão pequeno');
  await expect(card()).toContainText('Você está com 21 semanas completas');
  await expect(card()).toContainText('não semana a semana');
  await goTab(page, 'Gestação');
  await expect(card()).toContainText('Entre 20 e 24 semanas');
});

test('o bebê nesta fase: no começo da gestação e perto do fim', async ({ page }) => {
  await pregnant(page, 14); // 2 semanas
  await expect(page.getByText('Início da gestação (até 4 semanas)')).toBeVisible();
  await expect(page.getByText('um grão de arroz')).toBeVisible();
  await pregnant(page, 270); // 38 semanas e 4 dias
  await expect(page.getByText('De 37 a 42 semanas')).toBeVisible();
  await expect(page.getByText('uma melancia')).toBeVisible();
});

test('vacinas: o botão de calendário do bebê não aparece para a mãe', async ({ page }) => {
  await pregnant(page);
  await goTab(page, 'Saúde');
  await expect(page.getByRole('button', { name: 'Adicionar calendário sugerido' })).toHaveCount(0);
});

test('ganho de peso: pede o peso e a altura, mostra o IMC, a faixa da caderneta e o ganho até agora, sem dizer se está adequado', async ({ page }) => {
  await pregnant(page);
  await goTab(page, 'Gestação');
  await expect(weightCard(page)).toContainText('Informe o peso de antes da gestação e a altura');

  await page.getByRole('link', { name: 'Informar peso e altura' }).click();
  await page.getByLabel(/^Peso antes da gestação/).fill('60');
  await page.getByLabel(/^Altura, em cm/).fill('165');
  await clickSave(page);
  await goTab(page, 'Gestação');
  await expect(weightCard(page)).toContainText('IMC antes da gestação: 22,0');
  await expect(weightCard(page)).toContainText('Peso adequado (eutrofia)');
  await expect(weightCard(page)).toContainText('8,0 a 12,0 kg');
  await expect(weightCard(page)).toContainText('Registre o seu peso');

  await page.goto(`/#/form/GROWTH?preset=WEIGHT&date=${dayOffset(-2)}`);
  await page.getByLabel(/^(Peso|Valor) \(kg\)/).fill('64,5');
  await clickSave(page);
  await goTab(page, 'Gestação');
  await expect(weightCard(page)).toContainText('+4,5 kg');
  await expect(weightCard(page)).toContainText('64,5 kg');
  // O app descreve; não julga.
  await expect(weightCard(page)).not.toContainText(/adequado para|dentro da faixa|acima do|abaixo do/i);
  await expect(weightCard(page)).toContainText('Quem avalia o seu ganho de peso é a equipe do pré-natal');
  await expect(weightCard(page)).toContainText('200 g'); // taxa mínima semanal da classe "eutrofia"
});

test('ganho de peso: valores impossíveis são recusados e gêmeos ficam sem faixa', async ({ page }) => {
  await pregnant(page);
  await page.goto('/#/gestacao/editar');
  await page.getByLabel(/^Peso antes da gestação/).fill('5');
  await page.getByLabel(/^Altura, em cm/).fill('16');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(/Informe o peso em kg, entre 30 e 250/).first()).toBeVisible();
  await expect(page.getByText(/Informe a altura em cm, entre 120 e 220/).first()).toBeVisible();
  await page.getByLabel(/^Peso antes da gestação/).fill('70');
  await page.getByLabel(/^Altura, em cm/).fill('160');
  await page.getByRole('button', { name: 'Gêmeos', exact: true }).click();
  await clickSave(page);
  await goTab(page, 'Gestação');
  await expect(weightCard(page)).toContainText('IMC antes da gestação: 27,3');
  await expect(weightCard(page)).toContainText('Sobrepeso');
  await expect(weightCard(page)).toContainText('o instrumento não foi testado');
  await expect(weightCard(page)).not.toContainText('7,0 a 9,0 kg');
});

test('salvar os dados da gestação não apaga a observação do cartão de emergência', async ({ page }) => {
  await pregnant(page);
  await page.goto('/#/emergencia');
  await page.getByLabel(/^Condições e o que mais/).fill('Pressão alta na gestação');
  await page.getByRole('button', { name: 'Salvar observação' }).click();
  await page.goto('/#/gestacao/editar');
  await page.getByLabel(/^Altura, em cm/).fill('165');
  await clickSave(page);
  await page.goto('/#/emergencia');
  await expect(page.getByLabel(/^Condições e o que mais/)).toHaveValue('Pressão alta na gestação');
});

test('as telas passam no axe e cabem em 320 px, também com fonte larga', async ({ page }) => {
  await pregnant(page);
  await page.goto('/#/gestacao/editar');
  await page.getByLabel(/^Peso antes da gestação/).fill('60');
  await page.getByLabel(/^Altura, em cm/).fill('165');
  await clickSave(page);
  await goTab(page, 'Saúde');
  await page.getByRole('button', { name: 'Adicionar vacinas da gestação' }).click();
  await openSection(page, 'Outras vacinas');
  await page.setViewportSize({ width: 320, height: 640 });
  await axeAndWidth(page, 'vacinas da gestação');
  await goTab(page, 'Gestação');
  await expect(page.getByRole('heading', { name: 'O bebê nesta fase', level: 2 })).toBeVisible();
  await axeAndWidth(page, 'ganho de peso e fase do bebê');
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await axeAndWidth(page, 'ganho de peso, fonte larga');
  await goTab(page, 'Saúde');
  await axeAndWidth(page, 'vacinas, fonte larga');
});
