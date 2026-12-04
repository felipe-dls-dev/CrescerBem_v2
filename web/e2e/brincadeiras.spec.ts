import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, freshStart, goTab, openSection } from './helpers';

// Brincadeiras por idade e "ideia do dia" em Hoje (Caderneta de Saúde da Criança). Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function check(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
}

// As brincadeiras (não orientações) da faixa de 2 a 4 meses.
const PLAYS_2_TO_4 = [
  'Brinque com o bebê conversando e olhando para ele.',
  'Ofereça objetos para ele pegar e tocar com as mãos.',
  'Coloque o bebê de bruços, apoiado nos braços, e brinque conversando ou mostrando brinquedos à frente dele.',
];

test('Hoje traz a ideia do dia da faixa de idade e leva para a tela de brincadeiras', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Brinca', dayOffset(-70)); // 2 meses e alguns dias
  await goTab(page, 'Hoje');
  const card = page.locator('.card', { hasText: 'Ideia do dia' });
  await expect(card).toContainText('de 2 a 4 meses');
  const text = (await card.locator('p').nth(1).innerText()).trim();
  expect(PLAYS_2_TO_4).toContain(text);

  await card.getByRole('link', { name: 'Ver as brincadeiras desta idade' }).click();
  await expect(page.getByRole('heading', { name: 'Brincadeiras por idade', level: 1 })).toBeVisible();
  await expect(page.getByText(/não avalia o desenvolvimento/)).toBeVisible();
  await expect(page.getByText('Ideia de hoje', { exact: true })).toBeVisible();

  // A faixa atual vem aberta; as outras, fechadas.
  await expect(page.locator('summary', { hasText: 'De 2 a 4 meses' })).toContainText('Faixa atual');
  await expect(page.locator('li', { hasText: 'Ofereça objetos para ele pegar e tocar com as mãos.' })).toBeVisible();
  await expect(page.getByText(/Muito cuidado para ela não colocar/)).toBeHidden();

  // O aviso de segurança da caderneta continua junto da brincadeira com objetos pequenos.
  await openSection(page, 'De 9 meses a 1 ano');
  await expect(page.getByText(/sempre com um adulto por perto, objetos pequenos como tampinhas/)).toBeVisible();
  await expect(page.getByText(/Muito cuidado para ela não colocar esses objetos na boca, no nariz ou nos ouvidos/)).toBeVisible();

  await expect(page.getByText('Fonte: Caderneta de Saúde da Criança, Ministério da Saúde (12ª edição, 2018), páginas 19 a 22.')).toBeVisible();

  // Dúvida no desenvolvimento: texto da caderneta e atalho para os marcos.
  await openSection(page, 'Se tiver dúvida no desenvolvimento');
  await expect(page.getByText(/converse com o profissional de saúde/)).toBeVisible();
  await page.getByRole('link', { name: 'Ver os marcos do desenvolvimento' }).click();
  await expect(page.getByRole('heading', { name: 'Marcos do desenvolvimento', level: 1 })).toBeVisible();
});

test('os marcos do desenvolvimento apontam para as brincadeiras da idade', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Marcos', dayOffset(-70));
  await page.goto('/#/bebe/marcos');
  await page.getByRole('link', { name: /Brincadeiras para esta idade/ }).click();
  await expect(page.getByRole('heading', { name: 'Brincadeiras por idade', level: 1 })).toBeVisible();
});

test('depois dos 3 anos não há ideia do dia, e a tela explica; a mãe recebe uma explicação', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Grande', dayOffset(-1500));
  await goTab(page, 'Hoje');
  await expect(page.getByText('Ideia do dia')).toHaveCount(0);
  await page.goto('/#/brincadeiras');
  await expect(page.getByText(/A caderneta traz sugestões até os 3 anos/)).toBeVisible();

  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await page.goto('/#/brincadeiras');
  await expect(page.getByText(/As brincadeiras ficam no perfil do bebê/)).toBeVisible();
});

test('as telas passam no axe e cabem em 320 px, também com fonte larga', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Brinca com um nome bem comprido para testar a quebra', dayOffset(-300));
  await page.setViewportSize({ width: 320, height: 640 });
  await goTab(page, 'Hoje');
  await check(page, 'hoje com ideia do dia');
  await page.goto('/#/brincadeiras');
  await check(page, 'brincadeiras');
  await openSection(page, 'De 9 meses a 1 ano');
  await openSection(page, 'Se tiver dúvida no desenvolvimento');
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await check(page, 'brincadeiras, fonte larga');
  await page.goto('/#/bebe/marcos');
  await check(page, 'marcos com o atalho');
});
