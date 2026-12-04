import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { dayOffset, freshStart, goTab } from './helpers';

// Volta ao trabalho: data, contagem, meta de estoque de leite (conta com o que a mãe digitou) e checklist. Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function pregnant(page: Page, daysAgo = 100) {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-daysAgo));
  await page.getByLabel(/^Como você quer ser chamada/).fill('Mãe Teste');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
}

async function openWork(page: Page) {
  await pregnant(page);
  await goTab(page, 'Saúde');
  await page.getByRole('link', { name: /Volta ao trabalho/ }).click();
  await expect(page.getByRole('heading', { name: 'Volta ao trabalho', level: 1 })).toBeVisible();
}

test('data e meta: a contagem de dias e a conta do estoque de leite, só com o que a mãe digitou', async ({ page }) => {
  await openWork(page);
  await expect(page.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  await page.getByLabel(/^Data da volta ao trabalho/).fill(dayOffset(20));
  await page.getByLabel(/^Meta de estoque de leite/).fill('800');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Salvo.')).toBeVisible();
  await expect(page.getByText('Faltam 20 dias para a volta ao trabalho.')).toBeVisible();
  await expect(page.getByText(/O Crescer Bem não sabe quanto leite o bebê precisa e não sugere meta/)).toBeVisible();
  await expect(page.getByText('Faltam 800 ml em 20 dias (cerca de 40 ml por dia).')).toBeVisible();

  // O estoque da tela Ordenha entra na conta.
  await page.goto('/#/leite');
  await page.getByRole('button', { name: 'Anotar ordenha' }).first().click();
  await page.getByRole('dialog').getByLabel(/^Quantos ml/).fill('300');
  await page.getByRole('dialog').getByRole('button', { name: 'Congelador ou freezer', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Ordenha salva.')).toBeVisible();
  await page.goto('/#/saude');
  await page.getByRole('link', { name: /Volta ao trabalho/ }).click();
  await expect(page.getByText('Faltam 500 ml em 20 dias (cerca de 25 ml por dia).')).toBeVisible();
  await expect(page.getByText(/No estoque agora: 300 ml/)).toBeVisible();

  // Fica depois de recarregar.
  await page.reload();
  await expect(page.getByLabel(/^Meta de estoque de leite/)).toHaveValue('800');
});

test('meta impossível é recusada; data que passou é avisada; sem meta não há conta', async ({ page }) => {
  await openWork(page);
  await page.getByLabel(/^Meta de estoque de leite/).fill('10');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(/Informe a meta em ml, de 50 a 60000/)).toBeVisible();
  await page.getByLabel(/^Meta de estoque de leite/).fill('');
  await page.getByLabel(/^Data da volta ao trabalho/).fill(dayOffset(-5));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Salvo.')).toBeVisible();
  await expect(page.getByText(/já passou/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Estoque de leite', level: 2 })).toHaveCount(0);
});

test('o checklist ganhou a lista "Volta ao trabalho", sem conteúdo jurídico', async ({ page }) => {
  await openWork(page);
  await page.getByRole('link', { name: 'Abrir o checklist' }).click();
  await expect(page.getByRole('heading', { name: 'Checklist da maternidade', level: 1 })).toBeVisible();
  await page.locator('summary', { hasText: 'Volta ao trabalho' }).click();
  await expect(page.getByLabel(/^Definir quem vai cuidar do bebê enquanto você trabalha/)).toBeVisible();
  await expect(page.getByLabel(/^Combinar com o trabalho um local e horários para ordenhar o leite/)).toBeVisible();
});

test('a tela passa no axe e cabe em 320 px, também com fonte larga', async ({ page }) => {
  await openWork(page);
  await page.getByLabel(/^Data da volta ao trabalho/).fill(dayOffset(30));
  await page.getByLabel(/^Meta de estoque de leite/).fill('1200');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Salvo.')).toBeVisible();
  await page.setViewportSize({ width: 320, height: 640 });
  const run = async (where: string) => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
  };
  await run('volta ao trabalho');
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await run('volta ao trabalho, fonte larga');
});
