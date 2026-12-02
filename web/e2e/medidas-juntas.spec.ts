import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, freshStart, goTab, openSection } from './helpers';

// Peso, altura e perímetro cefálico do bebê no mesmo formulário. Dados fictícios.

async function expectAccessible(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const problems = results.violations.map((v) => `[${where}] ${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(problems, problems.join('\n')).toEqual([]);
}

const summaryOf = (page: Page, title: string) => page.locator('details.section', { has: page.locator('.title', { hasText: new RegExp(`^${title}$`) }) });

test('as três medidas do bebê num só formulário, com uma data e um aviso só', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Medidas', dayOffset(-60), { vaccines: false });
  await goTab(page, 'Bebê');

  await page.getByRole('link', { name: 'Registrar peso, altura e perímetro' }).click();
  await expect(page.getByRole('heading', { name: 'Novas medidas', level: 1 })).toBeVisible();
  const weight = page.getByLabel('Peso (kg)');
  const height = page.getByLabel('Altura (cm)');
  const head = page.getByLabel('Perímetro cefálico (cm)');
  await expectAccessible(page, 'medidas-juntas');

  // Nada preenchido: pede pelo menos uma.
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('alert')).toContainText('Preencha pelo menos uma medida');

  // Um número inválido é apontado pelo nome da medida, e nada é salvo.
  await weight.fill('abc');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('alert')).toContainText('Peso: informe só números');

  // Valores improváveis: um aviso só, listando todos; "Corrigir" volta ao formulário com o que foi digitado.
  await weight.fill('4250');
  await height.fill('5');
  await head.fill('36,0');
  await page.getByRole('button', { name: 'Salvar' }).click();
  const dialog = page.getByRole('dialog', { name: 'Confira os números' });
  await expect(dialog).toContainText('Confira se o valor está em quilos');
  await expect(dialog.getByRole('paragraph')).toHaveCount(2);
  await dialog.getByRole('button', { name: 'Corrigir' }).click();
  await expect(head).toHaveValue('36,0');

  await weight.fill('4,250');
  await height.fill('54,5');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('3 medidas salvas.')).toBeVisible();

  // As três aparecem, cada uma na sua seção, com a mesma data.
  await expect(summaryOf(page, 'Peso')).toContainText('4,250 kg');
  await expect(summaryOf(page, 'Altura')).toContainText('54,5 cm');
  await expect(summaryOf(page, 'Perímetro cefálico')).toContainText('36,0 cm');
  const dates = await page.locator('details.section summary .small-text').allInnerTexts();
  const day = dates.map((t) => t.match(/em (\d{2}\/\d{2}\/\d{4})/)?.[1]).filter(Boolean);
  expect(day).toHaveLength(3);
  expect(new Set(day).size).toBe(1);
});

test('registrar só uma medida: o atalho de cada seção abre o formulário e salva só ela', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Uma Medida', dayOffset(-60), { vaccines: false });

  // Aberto direto (ex.: atalho do ícone do app), o cursor já fica no campo da medida pedida.
  await page.goto('/#/form/GROWTH?preset=HEIGHT');
  await page.reload();
  await expect(page.getByLabel('Altura (cm)')).toBeFocused();

  await page.goto('/#/bebe');
  await openSection(page, 'Altura');
  await page.getByRole('link', { name: 'Nova medida de altura' }).click();
  await expect(page.getByRole('heading', { name: 'Novas medidas', level: 1 })).toBeVisible();
  await page.getByLabel('Altura (cm)').fill('55');
  await page.getByLabel('Data').fill(dayOffset(-3));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Medida salva.')).toBeVisible();
  await expect(summaryOf(page, 'Altura')).toContainText('55,0 cm');
  await expect(summaryOf(page, 'Peso')).toContainText('Sem registros');
  await expect(summaryOf(page, 'Perímetro cefálico')).toContainText('Sem registros');
});

test('editar uma medida continua individual, com o formulário de sempre', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Edita', dayOffset(-60), { vaccines: false });
  await page.goto('/#/form/GROWTH?preset=WEIGHT');
  await page.getByLabel('Peso (kg)').fill('4,0');
  await page.getByLabel('Altura (cm)').fill('52');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('2 medidas salvas.')).toBeVisible();

  await goTab(page, 'Bebê');
  await openSection(page, 'Peso');
  await page.getByRole('link', { name: /4,000 kg/ }).click();
  await expect(page.getByRole('heading', { name: 'Editar medida', level: 1 })).toBeVisible();
  await expect(page.getByLabel('Peso (kg)')).toHaveCount(0);
  await page.getByLabel('Valor (kg)').fill('4,1');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Medida salva.')).toBeVisible();
  await expect(summaryOf(page, 'Peso')).toContainText('4,100 kg');
  await expect(summaryOf(page, 'Altura')).toContainText('52,0 cm');
});
