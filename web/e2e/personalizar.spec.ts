import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, freshStart, goTab } from './helpers';

// Personalizar Hoje (esconder atalhos) e a aba da mãe que vira "Pós-parto" depois do nascimento. Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function check(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
}

async function pregnant(page: Page, daysAgo = 270) {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-daysAgo));
  await page.getByLabel(/^Como você quer ser chamada/).fill('Mãe Teste');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
}

test('esconder um atalho de Hoje: some de Hoje, o cartão de emergência não se esconde, fica depois de recarregar e dá para mostrar de novo', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Personaliza', dayOffset(-40));
  await goTab(page, 'Hoje');
  await expect(page.getByRole('link', { name: /Dentes de leite/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Livro do primeiro ano/ })).toBeVisible();

  await page.goto('/#/ajustes');
  const card = page.locator('section.card', { has: page.getByRole('heading', { name: 'Ferramentas em Hoje' }) });
  await expect(card.getByLabel('Dentes de leite')).toBeChecked();
  await expect(card.getByLabel(/Cartão de emergência/)).toHaveCount(0); // não se esconde
  await expect(card.getByLabel('Meu sono')).toHaveCount(0); // é da mãe
  await card.getByLabel('Dentes de leite').uncheck();
  await card.getByLabel('Livro do primeiro ano').uncheck();

  await page.goto('/#/hoje');
  await expect(page.getByRole('link', { name: /Dentes de leite/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Livro do primeiro ano/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Cartão de emergência/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Foto do mês/ })).toBeVisible();

  // A tela continua existindo.
  await page.goto('/#/dentes');
  await expect(page.getByRole('heading', { name: 'Dentes de leite', level: 1 })).toBeVisible();

  // Fica depois de recarregar.
  await page.goto('/#/hoje');
  await page.reload();
  await expect(page.getByRole('link', { name: /Dentes de leite/ })).toHaveCount(0);

  await page.goto('/#/ajustes');
  await card.getByRole('button', { name: 'Mostrar todos de novo' }).click();
  await page.goto('/#/hoje');
  await expect(page.getByRole('link', { name: /Dentes de leite/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Livro do primeiro ano/ })).toBeVisible();
});

test('a mãe vê as ferramentas dela, não as do bebê, e esconder vale para o perfil dela', async ({ page }) => {
  await pregnant(page);
  await page.goto('/#/ajustes');
  const card = page.locator('section.card', { has: page.getByRole('heading', { name: 'Ferramentas em Hoje' }) });
  await expect(card.getByLabel('Meu sono')).toBeChecked();
  await expect(card.getByLabel('Pós-parto', { exact: true })).toBeChecked();
  await expect(card.getByLabel('Dentes de leite')).toHaveCount(0);
  await card.getByLabel('Meu sono').uncheck();
  await page.goto('/#/hoje');
  await expect(page.getByRole('link', { name: /Meu sono/ })).toHaveCount(0);
});

test('depois que o bebê nasce, a aba da mãe vira Pós-parto, com as ferramentas do pós-parto; antes, continua Gestação', async ({ page }) => {
  await pregnant(page);
  const nav = page.getByRole('navigation', { name: 'Principal' });
  await expect(nav.getByRole('link', { name: 'Gestação' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Pós-parto' })).toHaveCount(0);

  await page.goto('/#/gestacao/nasceu');
  await page.getByLabel(/^Nome ou apelido do bebê/).fill('Bebê Pós');
  await page.getByRole('button', { name: 'Cadastrar e começar' }).click();
  await expect(page.getByText('Bebê Pós nasceu hoje')).toBeVisible();
  await page.getByLabel('Perfil ativo').selectOption({ label: 'Mãe Teste (mãe)' });

  await expect(nav.getByRole('link', { name: 'Pós-parto' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Gestação' })).toHaveCount(0);
  await nav.getByRole('link', { name: 'Pós-parto' }).click();
  await expect(page.getByRole('heading', { name: 'Pós-parto', level: 1 })).toBeVisible();
  for (const name of [/O que esperar e sinais de alerta/, /Humor e bem-estar/, /Ordenha e estoque de leite/, /Meu sono/, /Assoalho pélvico/, /Volta ao trabalho/]) {
    await expect(page.getByRole('link', { name })).toBeVisible();
  }
  await expect(page).toHaveTitle(/^Pós-parto · Crescer Bem/);
  await page.getByRole('link', { name: /Humor e bem-estar/ }).click();
  await expect(page.getByRole('heading', { name: /Humor e bem-estar/, level: 1 })).toBeVisible();
});

test('as telas passam no axe e cabem em 320 px, também com fonte larga', async ({ page }) => {
  await pregnant(page);
  await page.goto('/#/gestacao/nasceu');
  await page.getByLabel(/^Nome ou apelido do bebê/).fill('Bebê Pós com um nome bem comprido para testar a quebra');
  await page.getByRole('button', { name: 'Cadastrar e começar' }).click();
  await page.getByLabel('Perfil ativo').selectOption({ label: 'Mãe Teste (mãe)' });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/#/gestacao');
  await expect(page.getByRole('heading', { name: 'Pós-parto', level: 1 })).toBeVisible();
  await check(page, 'pós-parto');
  await page.goto('/#/ajustes');
  await check(page, 'ajustes com ferramentas');
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await check(page, 'ajustes, fonte larga');
  await page.goto('/#/gestacao');
  await check(page, 'pós-parto, fonte larga');
});
