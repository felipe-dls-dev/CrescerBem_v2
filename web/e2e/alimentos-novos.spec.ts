import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { clickSave, createBaby, dayOffset, freshStart, goTab, openSection } from './helpers';

// Alimentos novos: o que já foi oferecido e o que falta, por grupo do Guia Alimentar. Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function feed(page: Page, food: string) {
  await page.goto('/#/form/FEEDING?preset=SOLID_MEAL');
  await page.getByLabel('O que foi oferecido?').fill(food);
  await clickSave(page);
}

const group = (page: Page, title: string) => page.locator('details.section', { has: page.locator('summary', { hasText: title }) });

test('chega pela Rotina e mostra o guia, o aviso de alergia e os grupos', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Alimentos', dayOffset(-200));
  await goTab(page, 'Rotina');
  await openSection(page, 'Alimentos já experimentados');
  await page.getByRole('link', { name: /Alimentos novos/ }).click();
  await expect(page.getByRole('heading', { name: 'Alimentos novos', level: 1 })).toBeVisible();
  await expect(page.getByText(/Bebê Alimentos já experimentou 0 de \d+ alimentos/)).toBeVisible();
  await expect(page.getByText(/A partir dos 6 meses, o leite materno deve ser mantido/)).toBeVisible();
  // O aviso de alergia é o texto do guia, sem prazos nem lista de "alergênicos" inventada.
  await expect(page.getByRole('heading', { name: 'Alergia alimentar', level: 2 })).toBeVisible();
  await expect(page.getByText(/O alimento ingerido pela mãe que mais causa alergia na criança é o leite de vaca/)).toBeVisible();
  await expect(page.getByText(/Presença de sangue nas fezes, refluxo e irritabilidade/)).toBeVisible();
  for (const title of ['Cereais', 'Raízes e tubérculos', 'Feijões (leguminosas)', 'Legumes e verduras', 'Frutas', 'Carnes e ovos', 'Leites e queijos', 'Amendoim, castanhas e nozes']) {
    await expect(page.locator('summary', { hasText: title })).toBeVisible();
  }
  await openSection(page, 'Carnes e ovos');
  await expect(group(page, 'Carnes e ovos')).toContainText('nunca malpassados ou crus');
  await openSection(page, 'Amendoim, castanhas e nozes');
  await expect(group(page, 'Amendoim, castanhas e nozes')).toContainText('não são seguros inteiros');
  await openSection(page, 'O que o guia manda não oferecer');
  await expect(page.getByText('Mel', { exact: true })).toBeVisible();
});

test('anotar um alimento novo pelo catálogo preenche a refeição e ele passa a aparecer como oferecido', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Alimentos', dayOffset(-200));
  await page.goto('/#/alimentos');
  await openSection(page, 'Frutas');
  await expect(group(page, 'Frutas')).toContainText('0 de ');
  await group(page, 'Frutas').getByRole('link', { name: 'Anotar Banana' }).click();
  // O formulário já vem com a fruta e a "primeira vez".
  await expect(page.getByLabel('Qual fruta?')).toHaveValue('Banana');
  await expect(page.getByLabel('Primeira vez com este alimento')).toBeChecked();
  await clickSave(page);
  // Voltou para o catálogo (a seção continua aberta?): confira o resumo.
  await expect(page.getByRole('heading', { name: 'Alimentos novos', level: 1 })).toBeVisible();
  await expect(page.getByText(/já experimentou 1 de \d+ alimentos/)).toBeVisible();
  await openSection(page, 'Frutas');
  await expect(group(page, 'Frutas')).toContainText('1 de ');
  await expect(group(page, 'Frutas')).toContainText('Oferecido pela primeira vez em');
  await expect(group(page, 'Frutas').getByRole('link', { name: 'Anotar Banana' })).toHaveCount(0);
  await expect(group(page, 'Frutas').getByRole('link', { name: 'Anotar Uva' })).toBeVisible();
});

test('reconhece alimentos escritos à mão, com acento ou sem, e separa o que não está no guia', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Alimentos', dayOffset(-200));
  await feed(page, 'Papinha de abobora com frango');
  await feed(page, 'Biscoito de polvilho');
  await page.goto('/#/alimentos');
  await expect(page.getByText(/já experimentou 2 de \d+ alimentos/)).toBeVisible();
  await openSection(page, 'Legumes e verduras');
  await expect(group(page, 'Legumes e verduras').locator('li', { hasText: 'Abóbora' })).toContainText('Oferecido pela primeira vez em');
  await openSection(page, 'Carnes e ovos');
  await expect(group(page, 'Carnes e ovos').locator('li', { hasText: 'Frango' })).toContainText('Oferecido pela primeira vez em');
  await openSection(page, 'Outros alimentos que você anotou');
  await expect(group(page, 'Outros alimentos que você anotou')).toContainText('Biscoito de polvilho');
});

test('o perfil da mãe explica que a tela é do bebê', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await page.goto('/#/alimentos');
  await expect(page.getByText(/Alimentos novos é para o bebê/)).toBeVisible();
});

test('a tela passa no axe e cabe em 320 px, também com fonte larga', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Alimentos com um nome bem comprido para testar', dayOffset(-200));
  await feed(page, 'Papinha de abóbora com frango');
  await feed(page, 'Um alimento fora da lista com um nome bem comprido para testar a quebra de linha');
  await page.goto('/#/alimentos');
  for (const title of ['Frutas', 'Leites e queijos', 'Outros alimentos que você anotou', 'O que o guia manda não oferecer']) await openSection(page, title);
  await page.setViewportSize({ width: 320, height: 640 });
  const run = async () => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  };
  await run();
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await run();
});
