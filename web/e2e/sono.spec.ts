import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, freshStart, goTab, openSection, register, middayToday } from './helpers';

// Sono do bebê: cronômetro, registro à mão, lista do dia, resumo de 7 dias, lixeira e acessibilidade. Dados fictícios.

const DETAIL = /1 h 30 min · das \d\d:\d\d às \d\d:\d\d( de \d\d\/\d\d)? · (soneca|noite)/;

let base = 0;
let offset = 0;

async function advance(page: Page, seconds: number) {
  offset += seconds * 1000;
  await page.clock.setFixedTime(new Date(base + offset));
}

async function babyWithClock(page: Page) {
  await page.clock.install({ time: middayToday() });
  await freshStart(page);
  await createBaby(page, 'Bebê Sono');
  base = middayToday().getTime();
  offset = 0;
  await page.clock.setFixedTime(new Date(base));
}

/** Registra um sono à mão pelo formulário, com datas e horas completas. */
async function addSleep(page: Page, startDate: string, startTime: string, endDate: string, endTime: string, notes?: string) {
  await register(page, /^Sono/);
  await expect(page.getByRole('heading', { name: 'Registrar sono' })).toBeVisible();
  await page.getByLabel('Data em que dormiu').fill(startDate);
  await page.getByLabel('Hora em que dormiu').fill(startTime);
  await page.getByLabel('Data em que acordou').fill(endDate);
  await page.getByLabel('Hora em que acordou').fill(endTime);
  if (notes) await page.getByLabel(/^Observação/).fill(notes);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(/^Sono salvo:/)).toBeVisible();
}

test('cronômetro: dormiu agora, acordou, e o sono aparece na tela Sono e em Hoje', async ({ page }) => {
  await babyWithClock(page);
  await goTab(page, 'Rotina');
  await expect(page.getByRole('heading', { name: 'Sono', level: 2 })).toBeVisible();
  await expect(page.getByText('Último sono:')).toHaveCount(0);

  await page.getByRole('button', { name: 'Dormiu agora' }).click();
  await expect(page.getByTestId('sleep-clock')).toContainText('0:00');
  await advance(page, 90 * 60);
  await expect(page.getByTestId('sleep-clock')).toContainText('1:30:00');
  await expect(page.getByText(/Dormindo desde as \d\d:\d\d\./)).toBeVisible();

  await page.getByRole('button', { name: 'Acordou' }).click();
  await expect(page.getByText('Sono salvo: 1 h 30 min.')).toBeVisible();
  await expect(page.getByText(/Último sono:/)).toBeVisible();
  await expect(page.getByText('dormiu 1 h 30 min')).toBeVisible();

  // A tela Sono lista o registro do dia, com o total.
  await page.getByRole('link', { name: 'Ver o sono' }).click();
  await expect(page.getByRole('heading', { name: 'Sono', level: 1 })).toBeVisible();
  await expect(page.getByText('1 h 30 min em 1 registro.')).toBeVisible();
  await expect(page.getByRole('link', { name: /Abrir registro de sono/ })).toContainText(DETAIL);

  // Hoje também mostra o sono entre os registros do dia.
  await page.goto('/#/hoje');
  await openSection(page, 'Registros de hoje');
  await expect(page.getByRole('link', { name: /Sono/ }).first()).toBeVisible();
});

test('o sono em andamento sobrevive a recarregar a página e aparece também na tela Sono', async ({ page }) => {
  await babyWithClock(page);
  await goTab(page, 'Rotina');
  await page.getByRole('button', { name: 'Dormiu agora' }).click();
  await advance(page, 40 * 60);
  await expect(page.getByTestId('sleep-clock')).toContainText('40:00');

  await page.reload();
  await expect(page.getByTestId('sleep-clock')).toContainText('40:00');
  await page.goto('/#/sono');
  await expect(page.getByTestId('sleep-clock')).toContainText('40:00');
  await advance(page, 5 * 60);
  await expect(page.getByTestId('sleep-clock')).toContainText('45:00');
});

test('descartar o cronômetro pede confirmação e não registra nada', async ({ page }) => {
  await babyWithClock(page);
  await goTab(page, 'Rotina');
  await page.getByRole('button', { name: 'Dormiu agora' }).click();
  await page.getByRole('button', { name: 'Descartar' }).click();
  await expect(page.getByRole('dialog')).toContainText('nada será registrado');
  await page.getByRole('dialog').getByRole('button', { name: 'Descartar' }).click();
  await expect(page.getByRole('button', { name: 'Dormiu agora' })).toBeVisible();
  await page.goto('/#/sono');
  await expect(page.getByText('Nenhum sono registrado neste dia.')).toBeVisible();
});

test('registro à mão: noite que passa da meia-noite, edição, erro de datas e lixeira com desfazer', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Sono');
  const yesterday = dayOffset(-1);
  const today = dayOffset(0);

  await addSleep(page, yesterday, '21:30', today, '06:15', 'acordou duas vezes');
  await page.goto('/#/sono');
  // A noite conta no dia em que começou (ontem).
  await expect(page.getByText('Nenhum sono registrado neste dia.')).toBeVisible();
  await page.getByRole('button', { name: 'Dia anterior' }).click();
  await expect(page.getByText('8 h 45 min em 1 registro.')).toBeVisible();
  await expect(page.getByRole('link', { name: /Abrir registro de sono/ })).toContainText(/8 h 45 min · das 21:30 às 06:15 de \d\d\/\d\d · noite/);

  // Editar: fim antes do começo dá erro em linguagem simples.
  await page.getByRole('link', { name: /Abrir registro de sono/ }).click();
  await expect(page.getByRole('heading', { name: 'Editar sono' })).toBeVisible();
  await expect(page.getByLabel(/^Observação/)).toHaveValue('acordou duas vezes');
  await page.getByLabel('Data em que acordou').fill(yesterday);
  await page.getByLabel('Hora em que acordou').fill('20:00');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('alert').first()).toContainText('O fim do sono precisa ser depois do começo.');
  await page.getByLabel('Data em que acordou').fill(today);
  await page.getByLabel('Hora em que acordou').fill('07:15');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(/^Sono salvo:/)).toBeVisible();

  // Excluir manda para a lixeira e o aviso tem "Desfazer".
  await page.goto('/#/sono');
  await page.getByRole('button', { name: 'Dia anterior' }).click();
  await page.getByRole('link', { name: /Abrir registro de sono/ }).click();
  await page.getByRole('button', { name: 'Excluir' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click();
  await expect(page.getByText('Sono excluído.')).toBeVisible();
  await expect(page).not.toHaveURL(/#\/form\//);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByText('Registro de volta.')).toBeVisible();
  await page.goto('/#/sono');
  await page.getByRole('button', { name: 'Dia anterior' }).click();
  await expect(page.getByText('9 h 45 min em 1 registro.')).toBeVisible();
});

test('resumo dos últimos 7 dias: total por dia e média só dos dias com registro', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Sono');
  await addSleep(page, dayOffset(-1), '13:00', dayOffset(-1), '15:00');
  await addSleep(page, dayOffset(-3), '13:00', dayOffset(-3), '14:00');
  await page.goto('/#/sono');
  await openSection(page, 'Últimos 7 dias');
  await expect(page.getByText('Média nos dias com registro: 1 h 30 min')).toBeVisible();
  await expect(page.getByText('2 h 00 min (1)')).toBeVisible();
  await expect(page.getByText('1 h 00 min (1)')).toBeVisible();
  await expect(page.getByText('sem registro')).toHaveCount(5);
});

test('a tela Sono (parada e com o cronômetro) passa no axe e cabe em 320 px; o sono aparece na legenda do calendário', async ({ page }) => {
  await babyWithClock(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/#/sono');
  const run = async () => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  };
  await run();
  await page.getByRole('button', { name: 'Dormiu agora' }).click();
  await advance(page, 3700);
  await expect(page.getByTestId('sleep-clock')).toContainText('1:01:40');
  await run();
  await page.goto('/#/calendario');
  await expect(page.getByText('Sono', { exact: true }).first()).toBeVisible();
});
