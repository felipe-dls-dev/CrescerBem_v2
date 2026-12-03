import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, freshStart, goTab } from './helpers';

// Rotina diária: montar a lista de hábitos, marcar em Hoje e ver os últimos 7 dias. Dados fictícios.

const card = (page: Page) => page.locator('section.card', { has: page.getByRole('heading', { name: 'Rotina do dia', level: 2 }) });

async function babyOnToday(page: Page) {
  await freshStart(page);
  await createBaby(page, 'Bebê Rotina');
  await goTab(page, 'Hoje');
}

test('montar a rotina com uma ideia e um hábito próprio, e marcar em Hoje', async ({ page }) => {
  await babyOnToday(page);
  await expect(card(page).getByText(/Escolha os hábitos do dia/)).toBeVisible();
  await card(page).getByRole('link', { name: 'Montar a rotina' }).click();
  await expect(page.getByRole('heading', { name: 'Rotina do dia', level: 1 })).toBeVisible();
  await expect(page.getByText(/Remédios e vitaminas continuam em/)).toBeVisible();

  // Uma ideia pronta some das ideias depois de adicionada.
  await page.getByRole('group', { name: 'Ideias para começar' }).getByRole('button', { name: 'Banho' }).click();
  await expect(page.getByRole('group', { name: 'Ideias para começar' }).getByRole('button', { name: 'Banho' })).toHaveCount(0);
  // Um hábito próprio; repetido (sem diferença de maiúsculas) é recusado.
  await page.getByLabel(/^Hábito/).fill('Massagem');
  await page.getByRole('button', { name: 'Adicionar' }).click();
  await page.getByLabel(/^Hábito/).fill('massagem');
  await page.getByRole('button', { name: 'Adicionar' }).click();
  await expect(page.getByText('Digite um hábito que ainda não está na lista.')).toBeVisible();
  await expect(page.locator('ul li p', { hasText: 'Massagem' })).toHaveCount(1); // só uma vez na lista

  await page.goBack();
  await expect(card(page).getByText('0 de 2 feitos hoje.')).toBeVisible();
  await card(page).getByLabel('Banho').check();
  await expect(card(page).getByText('1 de 2 feitos hoje.')).toBeVisible();
  await card(page).getByLabel('Massagem').check();
  await expect(card(page).getByText('2 de 2 feitos hoje.')).toBeVisible();

  // As marcações ficam guardadas.
  await page.reload();
  await expect(card(page).getByText('2 de 2 feitos hoje.')).toBeVisible();
  await card(page).getByLabel('Banho').uncheck();
  await expect(card(page).getByText('1 de 2 feitos hoje.')).toBeVisible();
});

test('mudar a ordem, renomear, esconder e apagar com confirmação; os últimos 7 dias mostram o que foi marcado', async ({ page }) => {
  await babyOnToday(page);
  await page.goto('/#/rotina-diaria');
  for (const name of ['Banho', 'Passeio', 'Leitura']) {
    await page.getByLabel(/^Hábito/).fill(name);
    await page.getByRole('button', { name: 'Adicionar' }).click();
    await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
  }
  const titles = () => page.locator('ul li p').allTextContents();
  expect((await titles()).map((t) => t.trim())).toEqual(['Banho', 'Passeio', 'Leitura']);

  await page.getByRole('button', { name: 'Subir Leitura' }).click();
  await expect.poll(async () => (await titles()).map((t) => t.trim())).toEqual(['Banho', 'Leitura', 'Passeio']);
  await expect(page.getByRole('button', { name: 'Subir Banho' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Descer Passeio' })).toBeDisabled();

  // Renomear: nome de outro item é recusado.
  await page.getByRole('button', { name: 'Renomear Passeio' }).click();
  await page.getByRole('dialog').getByLabel(/^Hábito/).fill('banho');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Digite um nome que ainda não está na lista.')).toBeVisible();
  await page.getByRole('dialog').getByLabel(/^Hábito/).fill('Passeio de manhã');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Passeio de manhã', { exact: true }).first()).toBeVisible();

  // Esconder tira de Hoje e guarda o histórico.
  await page.getByRole('button', { name: 'Esconder Leitura' }).click();
  await expect(page.getByText('(escondido)')).toBeVisible();
  await page.goto('/#/hoje');
  await expect(card(page).getByLabel('Leitura')).toHaveCount(0);
  await card(page).getByLabel('Banho').check();
  await page.goto('/#/rotina-diaria');
  await expect(page.getByRole('row', { name: /^Banho/ }).getByText('feito', { exact: true })).toHaveCount(1);
  await expect(page.getByRole('row', { name: /^Leitura/ })).toBeVisible(); // escondido continua na tabela

  // Apagar avisa que leva o histórico.
  await page.getByRole('button', { name: 'Apagar Banho' }).click();
  await expect(page.getByRole('dialog')).toContainText('todo o histórico dele serão apagados');
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar' }).click();
  await expect(page.getByText('Hábito apagado.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Subir Banho' })).toHaveCount(0);
});

test('o perfil da mãe tem a própria rotina, com ideias próprias', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await card(page).getByRole('link', { name: 'Montar a rotina' }).click();
  await expect(page.getByText(/você quer acompanhar/)).toBeVisible();
  await page.getByRole('group', { name: 'Ideias para começar' }).getByRole('button', { name: 'Caminhada' }).click();
  await page.goBack();
  await card(page).getByLabel('Caminhada').check();
  await expect(card(page).getByText('1 de 1 feitos hoje.')).toBeVisible();
});

test('a tela e o cartão passam no axe e cabem em 320 px', async ({ page }) => {
  await babyOnToday(page);
  await page.setViewportSize({ width: 320, height: 640 });
  const run = async () => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  };
  await run(); // cartão vazio
  await page.goto('/#/rotina-diaria');
  await page.getByRole('group', { name: 'Ideias para começar' }).getByRole('button', { name: 'Banho' }).click();
  await page.getByRole('group', { name: 'Ideias para começar' }).getByRole('button', { name: 'Passeio ao ar livre' }).click();
  await run(); // tela com a lista e a tabela
  // Com uma fonte bem larga (o padrão do Linux do CI é mais largo que o do Windows) a tabela dos 7 dias ainda cabe, sem rolagem.
  await page.evaluate(() => document.body.style.setProperty('font-family', 'Verdana, "DejaVu Sans", sans-serif', 'important'));
  await run();
  await page.evaluate(() => document.body.style.removeProperty('font-family'));
  await page.goto('/#/hoje');
  await card(page).getByLabel('Banho').check();
  await run(); // cartão com a lista
});
