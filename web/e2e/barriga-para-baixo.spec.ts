import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { clickSave, createBaby, freshStart, goTab, openSection, middayToday } from './helpers';

// Barriga para baixo: cronômetro curto, registro à mão, total do dia e textos da Caderneta. Dados fictícios.

let base = 0;
let offset = 0;

async function advance(page: Page, seconds: number) {
  offset += seconds * 1000;
  await page.clock.setFixedTime(new Date(base + offset));
}

async function babyOnRoutine(page: Page) {
  await page.clock.install({ time: middayToday() });
  await freshStart(page);
  await createBaby(page, 'Bebê Barriga');
  base = middayToday().getTime();
  offset = 0;
  await page.clock.setFixedTime(new Date(base));
  await goTab(page, 'Rotina');
}

const card = (page: Page) => page.locator('section.card', { has: page.getByRole('heading', { name: 'Barriga para baixo', level: 2 }) });

test('cronômetro: começar, terminar e o total do dia; sem tempo recomendado e com o aviso do sono', async ({ page }) => {
  await babyOnRoutine(page);
  await expect(card(page).getByText(/levantar a cabeça/)).toBeVisible();
  await expect(card(page).getByText(/nunca deve ficar de barriga para baixo/)).toBeVisible();
  await expect(card(page).getByText('Nenhuma sessão hoje.')).toBeVisible();

  await card(page).getByRole('button', { name: 'Começar' }).click();
  await expect(page.getByTestId('tummy-clock')).toContainText('0:00');
  await advance(page, 5 * 60);
  await expect(page.getByTestId('tummy-clock')).toContainText('5:00');
  await card(page).getByRole('button', { name: 'Terminar e salvar' }).click();
  await expect(page.getByText('Barriga para baixo salva: 5 min.')).toBeVisible();
  await expect(card(page).getByText('Hoje: 5 min em 1 sessão.')).toBeVisible();

  // Segunda sessão: o total soma.
  await card(page).getByRole('button', { name: 'Começar' }).click();
  await advance(page, 3 * 60);
  await card(page).getByRole('button', { name: 'Terminar e salvar' }).click();
  await expect(card(page).getByText('Hoje: 8 min em 2 sessões.')).toBeVisible();

  // Aparece em Hoje entre os registros do dia.
  await page.goto('/#/hoje');
  await openSection(page, 'Registros de hoje');
  await expect(page.getByRole('link', { name: /Barriga para baixo/ }).first()).toBeVisible();
});

test('a sessão em andamento sobrevive a recarregar; descartar pede confirmação', async ({ page }) => {
  await babyOnRoutine(page);
  await card(page).getByRole('button', { name: 'Começar' }).click();
  await advance(page, 2 * 60);
  await expect(page.getByTestId('tummy-clock')).toContainText('2:00');
  await page.reload();
  await expect(page.getByTestId('tummy-clock')).toContainText('2:00');
  await card(page).getByRole('button', { name: 'Descartar' }).click();
  await expect(page.getByRole('dialog')).toContainText('nada será registrado');
  await page.getByRole('dialog').getByRole('button', { name: 'Descartar' }).click();
  await expect(card(page).getByText('Nenhuma sessão hoje.')).toBeVisible();
});

test('registrar à mão, editar com erro de horas e excluir com desfazer', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Barriga');
  await goTab(page, 'Rotina');
  await card(page).getByRole('link', { name: 'Registrar uma sessão que já aconteceu' }).click();
  await expect(page.getByRole('heading', { name: 'Registrar: barriga para baixo' })).toBeVisible();
  await page.getByLabel('Hora em que começou').fill('09:00');
  await page.getByLabel('Hora em que terminou').fill('09:07');
  await clickSave(page);
  await expect(card(page).getByText('Hoje: 7 min em 1 sessão.')).toBeVisible();

  await page.goto('/#/hoje');
  await openSection(page, 'Registros de hoje');
  await page.getByRole('link', { name: /Barriga para baixo/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Editar: barriga para baixo' })).toBeVisible();
  await page.getByLabel('Hora em que terminou').fill('08:00');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('alert').first()).toContainText('O fim precisa ser depois do começo.');
  await page.getByLabel('Hora em que terminou').fill('09:10');
  await clickSave(page);

  await page.goto('/#/hoje');
  await openSection(page, 'Registros de hoje');
  await page.getByRole('link', { name: /Barriga para baixo/ }).first().click();
  await page.getByRole('button', { name: 'Excluir' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click();
  await expect(page.getByText('Registro excluído.')).toBeVisible();
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByText('Registro de volta.')).toBeVisible();
});

test('o cartão passa no axe, parado e com o cronômetro, e cabe em 320 px', async ({ page }) => {
  await babyOnRoutine(page);
  await page.setViewportSize({ width: 320, height: 640 });
  const run = async () => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  };
  await run();
  await card(page).getByRole('button', { name: 'Começar' }).click();
  await advance(page, 90);
  await expect(page.getByTestId('tummy-clock')).toContainText('1:30');
  await run();
});
