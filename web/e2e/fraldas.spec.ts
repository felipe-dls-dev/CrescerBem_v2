import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, freshStart, goTab, openSection, register } from './helpers';

// Fraldas: registro em um toque, formulário com cor das fezes, aviso das fezes claras, lixeira e acessibilidade. Dados fictícios.

async function babyOnRoutine(page: Page) {
  await freshStart(page);
  await createBaby(page, 'Bebê Fralda');
  await goTab(page, 'Rotina');
}

test('registro em um toque: xixi, cocô e os dois, com a contagem do dia e "Detalhar"', async ({ page }) => {
  await babyOnRoutine(page);
  const card = page.locator('section.card', { has: page.getByRole('heading', { name: 'Fraldas', level: 2 }) });
  await expect(card.getByText('Nenhuma troca registrada hoje.')).toBeVisible();
  await expect(card.getByText('Última fralda:')).toHaveCount(0);

  await card.getByRole('button', { name: 'Xixi', exact: true }).click();
  await expect(page.getByText('Fralda registrada: Xixi.')).toBeVisible();
  await card.getByRole('button', { name: 'Cocô', exact: true }).click();
  await expect(page.getByText('Fralda registrada: Cocô.')).toBeVisible();
  await card.getByRole('button', { name: 'Xixi e cocô', exact: true }).click();
  await expect(page.getByText('Fralda registrada: Xixi e cocô.')).toBeVisible();

  await expect(card.getByText('Hoje: 3 trocas (2 com xixi, 2 com cocô).')).toBeVisible();
  await expect(card.getByText(/Última fralda: agora há pouco \(xixi e cocô\)\./)).toBeVisible();

  // "Detalhar" no aviso abre o registro para pôr a cor.
  await page.getByRole('button', { name: 'Detalhar' }).click();
  await expect(page.getByRole('heading', { name: 'Editar fralda' })).toBeVisible();
  await expect(page.getByLabel('Xixi')).toBeChecked();
  await expect(page.getByLabel('Cocô')).toBeChecked();
});

test('formulário: cor e consistência só aparecem com cocô; salvar mostra a descrição', async ({ page }) => {
  await babyOnRoutine(page);
  await register(page, /^Fralda/);
  await expect(page.getByRole('heading', { name: 'Registrar fralda' })).toBeVisible();
  await expect(page.getByLabel('Xixi')).toBeChecked();
  await expect(page.getByText('Cor das fezes (opcional)')).toHaveCount(0);

  await page.getByLabel('Cocô').check();
  await expect(page.getByText('Cor das fezes (opcional)')).toBeVisible();
  await expect(page.getByText(/não é diarreia/)).toBeVisible();
  await page.getByRole('button', { name: 'Amarelada' }).click();
  await page.getByRole('button', { name: 'Pastosa' }).click();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Fralda salva: Xixi e cocô · amarelada · pastosa.')).toBeVisible();
  // Cor normal: nenhum aviso.
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('sem xixi nem cocô o formulário não salva, em linguagem simples', async ({ page }) => {
  await babyOnRoutine(page);
  await register(page, /^Fralda/);
  await page.getByLabel('Xixi').uncheck();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('alert').first()).toContainText('Marque xixi, cocô ou os dois.');
});

test('fezes claras: depois de salvar aparece o aviso da Caderneta, sem diagnóstico', async ({ page }) => {
  await babyOnRoutine(page);
  await register(page, /^Fralda/);
  await page.getByLabel('Xixi').uncheck();
  await page.getByLabel('Cocô').check();
  await page.getByRole('button', { name: /^Clara/ }).click();
  await page.getByRole('button', { name: 'Salvar' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Sinais que merecem atenção' })).toBeVisible();
  await expect(dialog).toContainText('Registro salvo.');
  await expect(dialog).toContainText('Caderneta de Saúde da Criança');
  await expect(dialog).toContainText('procurar com urgência o serviço de saúde');
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  await dialog.getByRole('button', { name: 'Entendi' }).click();
  await expect(page).not.toHaveURL(/#\/form\//);
});

test('tela Fraldas: trocas do dia, dia anterior, resumo de 7 dias, excluir com desfazer', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Fralda');
  const yesterday = dayOffset(-1);

  // Uma troca de ontem pelo formulário.
  await register(page, /^Fralda/);
  await page.getByLabel(/^Data/).fill(yesterday);
  await page.getByLabel(/^Hora/).fill('09:30');
  await page.getByLabel('Cocô').check();
  await page.getByRole('button', { name: 'Marrom' }).click();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(/^Fralda salva:/)).toBeVisible();

  await page.goto('/#/fraldas');
  await expect(page.getByRole('heading', { name: 'Fraldas', level: 1 })).toBeVisible();
  await expect(page.getByText('Nenhuma troca registrada neste dia.')).toBeVisible();
  await page.getByRole('button', { name: 'Dia anterior' }).click();
  await expect(page.getByText('1 troca: 1 com xixi e 1 com cocô.')).toBeVisible();
  await expect(page.getByRole('link', { name: /Abrir registro de fralda/ })).toContainText('Xixi e cocô · marrom');

  await openSection(page, 'Últimos 7 dias');
  await expect(page.getByText('1 (1 xixi, 1 cocô)')).toBeVisible();
  await expect(page.getByText('sem registro')).toHaveCount(6);

  // Excluir manda para a lixeira; o aviso tem "Desfazer".
  await page.getByRole('link', { name: /Abrir registro de fralda/ }).click();
  await page.getByRole('button', { name: 'Excluir' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click();
  await expect(page.getByText('Fralda excluída.')).toBeVisible();
  await expect(page).not.toHaveURL(/#\/form\//);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByText('Registro de volta.')).toBeVisible();
});

test('a tela Fraldas e o cartão da Rotina passam no axe e cabem em 320 px; a fralda aparece em Hoje', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Fralda');
  await page.setViewportSize({ width: 320, height: 640 });
  const run = async () => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  };
  await page.goto('/#/alimentacao');
  await run();
  await page.getByRole('button', { name: 'Cocô', exact: true }).click();
  await page.goto('/#/fraldas');
  await run();
  await page.goto('/#/hoje');
  await openSection(page, 'Registros de hoje');
  await expect(page.getByRole('link', { name: /Fralda/ }).first()).toBeVisible();
});
