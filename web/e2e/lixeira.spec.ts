import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, freshStart, goTab, openSection, register } from './helpers';

async function addMoment(page: Page, title: string) {
  await register(page, /^Momento/);
  await page.getByLabel('Título').fill(title);
  await page.getByRole('button', { name: 'Salvar' }).click();
}

/** Abre o momento pela aba Bebê, exclui e confirma. Deixa o aviso com "Desfazer" na tela. */
async function deleteMoment(page: Page, title: string) {
  await goTab(page, 'Bebê');
  await openSection(page, 'Momentos');
  await page.getByRole('link', { name: new RegExp(title) }).click();
  await page.getByRole('button', { name: 'Excluir' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click();
  await leftTheForm(page);
}

/** O formulário volta à tela anterior depois de excluir; navegar antes disso faria o "voltar" desfazer a navegação do teste. */
const leftTheForm = (page: Page) => expect(page).not.toHaveURL(/#\/form\//);

test.describe('Lixeira', () => {
  test.beforeEach(async ({ page }) => {
    await freshStart(page);
    await createBaby(page);
  });

  test('"Desfazer" no aviso devolve o registro', async ({ page }) => {
    await addMoment(page, 'Foi sem querer');
    await deleteMoment(page, 'Foi sem querer');
    await expect(page.getByText('Momento excluído.')).toBeVisible();
    await page.getByRole('button', { name: 'Desfazer' }).click();
    await expect(page.getByText('Registro de volta.')).toBeVisible();
    await goTab(page, 'Bebê');
    await openSection(page, 'Momentos');
    await expect(page.getByRole('link', { name: /Foi sem querer/ })).toBeVisible();
  });

  test('o texto de excluir avisa da lixeira, e Ajustes lista, restaura e apaga de vez', async ({ page }) => {
    await addMoment(page, 'Primeiro banho');
    await addMoment(page, 'Passeio no parque');

    await goTab(page, 'Bebê');
    await openSection(page, 'Momentos');
    await page.getByRole('link', { name: /Primeiro banho/ }).click();
    await page.getByRole('button', { name: 'Excluir' }).click();
    await expect(page.getByRole('dialog')).toContainText('lixeira');
    await page.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click();
    await leftTheForm(page);
    await deleteMoment(page, 'Passeio no parque');

    // Ajustes mostra quantos há e abre a lixeira.
    await page.goto('/#/ajustes');
    await expect(page.getByText('Há 2 registros nela.')).toBeVisible();
    await page.getByRole('link', { name: 'Abrir a lixeira' }).click();
    await expect(page.getByRole('heading', { name: 'Lixeira', level: 1 })).toBeVisible();
    await expect(page.getByText(/Primeiro banho \(/)).toBeVisible();
    await expect(page.getByText(/Passeio no parque \(/)).toBeVisible();
    await expect(page.getByText(/Some em 30 dias/).first()).toBeVisible();

    // Restaurar tira o item da lixeira e devolve o registro.
    await page.getByRole('button', { name: /^Restaurar Primeiro banho/ }).click();
    await expect(page.getByText('Registro restaurado.')).toBeVisible();
    await expect(page.getByText(/Primeiro banho \(/)).toHaveCount(0);

    // Apagar de vez pede confirmação e não tem volta.
    await page.getByRole('button', { name: /^Apagar de vez Passeio no parque/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Apagar de vez' }).click();
    await expect(page.getByText('A lixeira está vazia.')).toBeVisible();

    await page.goto('/#/bebe');
    await openSection(page, 'Momentos');
    await expect(page.getByRole('link', { name: /Primeiro banho/ })).toBeVisible();
    await expect(page.getByText('Passeio no parque')).toHaveCount(0);
  });

  test('esvaziar a lixeira pede confirmação', async ({ page }) => {
    await addMoment(page, 'Um');
    await deleteMoment(page, 'Um');
    await page.goto('/#/lixeira');
    await page.getByRole('button', { name: 'Esvaziar a lixeira' }).click();
    await expect(page.getByRole('dialog')).toContainText('1 registro(s)');
    await page.getByRole('dialog').getByRole('button', { name: 'Esvaziar' }).click();
    await expect(page.getByText('A lixeira está vazia.')).toBeVisible();
  });

  test('a tela da lixeira e o aviso com "Desfazer" passam no axe, também com 320 px', async ({ page }) => {
    await addMoment(page, 'Para o axe');
    await deleteMoment(page, 'Para o axe');
    const withToast = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(withToast.violations).toEqual([]);

    await page.goto('/#/lixeira');
    await expect(page.getByText(/Para o axe \(/)).toBeVisible();
    await page.setViewportSize({ width: 320, height: 640 });
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations).toEqual([]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);
  });
});
