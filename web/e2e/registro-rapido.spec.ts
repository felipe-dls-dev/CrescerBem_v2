import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, freshStart, goTab, openSection, register } from './helpers';

// Registro rápido em Hoje: os registros mais comuns em um toque. Dados fictícios.

const quick = (page: Page) => page.locator('section.card', { has: page.getByRole('heading', { name: 'Registro rápido' }) });

async function babyOnToday(page: Page) {
  await freshStart(page);
  await createBaby(page, 'Bebê Rápido');
  await goTab(page, 'Hoje');
}

test('mamou, xixi, cocô e dormiu/acordou em um toque, e tudo aparece nos registros de hoje', async ({ page }) => {
  await babyOnToday(page);
  const card = quick(page);
  await expect(card.getByRole('button', { name: 'Mamou' })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Remédio dado' })).toHaveCount(0); // sem dose agendada

  await card.getByRole('button', { name: 'Mamou' }).click();
  await expect(page.getByText('Mamada registrada.')).toBeVisible();
  await card.getByRole('button', { name: 'Xixi' }).click();
  await expect(page.getByText('Fralda registrada: Xixi.')).toBeVisible();
  await card.getByRole('button', { name: 'Cocô' }).click();
  await expect(page.getByText('Fralda registrada: Cocô.')).toBeVisible();

  // Dormiu vira Acordou; acordar grava o sono.
  await card.getByRole('button', { name: 'Dormiu' }).click();
  await expect(card.getByRole('button', { name: 'Acordou' })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Dormiu' })).toHaveCount(0);
  await card.getByRole('button', { name: 'Acordou' }).click();
  await expect(page.getByText(/^Sono salvo: /)).toBeVisible();
  await expect(card.getByRole('button', { name: 'Dormiu' })).toBeVisible();

  await openSection(page, 'Registros de hoje');
  await expect(page.getByText('4 registro(s)')).toBeVisible();
  for (const kind of ['Alimentação', 'Fralda', 'Sono']) {
    await expect(page.getByRole('link', { name: new RegExp(kind) }).first()).toBeVisible();
  }
});

test('"Detalhar" no aviso da mamada abre o registro para pôr o lado e a duração', async ({ page }) => {
  await babyOnToday(page);
  await quick(page).getByRole('button', { name: 'Mamou' }).click();
  await page.getByRole('button', { name: 'Detalhar' }).click();
  await expect(page.getByRole('heading', { name: 'Editar alimentação' })).toBeVisible();
  await expect(page.getByLabel(/^Duração em minutos/)).toHaveValue('');
});

test('"Remédio dado" aparece para uma dose agendada para agora e a marca como realizada', async ({ page }) => {
  await babyOnToday(page);
  await register(page, /^Agendar medicamento/);
  await page.getByLabel('Nome do medicamento').fill('Remédio Teste');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Medicamento salvo.')).toBeVisible();
  await expect(page).not.toHaveURL(/#\/form\//);

  await goTab(page, 'Hoje');
  const card = quick(page);
  const give = card.getByRole('button', { name: 'Remédio dado: Remédio Teste' });
  await expect(give).toBeVisible();
  await give.click();
  await expect(page.getByText('Dose registrada como realizada.')).toBeVisible();
  await expect(give).toHaveCount(0);
});

test('o registro rápido passa no axe e cabe em 320 px', async ({ page }) => {
  await babyOnToday(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await expect(quick(page)).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  // Alvos de toque de pelo menos 44 px.
  for (const name of ['Mamou', 'Xixi', 'Cocô', 'Dormiu']) {
    const box = await quick(page).getByRole('button', { name, exact: true }).boundingBox();
    expect(box!.height, name).toBeGreaterThanOrEqual(44);
  }
});

test('o perfil da mãe não tem o registro rápido do bebê', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Registro rápido' })).toHaveCount(0);
});

