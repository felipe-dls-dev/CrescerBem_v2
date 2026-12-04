import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { dayOffset, freshStart, openSection } from './helpers';

// Checklist da maternidade e do enxoval. Todos os dados são fictícios.

async function expectAccessible(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const problems = results.violations.map((v) => `[${where}] ${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(problems, problems.join('\n')).toEqual([]);
}

test('checklist: marcar, acrescentar, tirar e trazer de volta, com progresso; sobrevive a recarregar', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-200));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();

  // Entrada pelo cartão de ferramentas em Hoje.
  await page.getByRole('link', { name: /Checklist da maternidade/ }).click();
  await expect(page.getByRole('heading', { name: 'Checklist da maternidade', level: 1 })).toBeVisible();
  await expect(page.getByText('É só uma sugestão: tire o que não serve para você')).toBeVisible();
  const total = page.locator('.card', { hasText: 'itens prontos' });
  await expect(total).toContainText('0 de 35');
  await expect(page.locator('summary', { hasText: 'Documentos' })).toContainText('0 de 6');
  await expectAccessible(page, 'checklist-vazio');

  // Marcar (aparece na hora) e ver o progresso.
  await page.getByRole('checkbox', { name: /^Documento de identidade com foto/ }).check();
  await expect(total).toContainText('1 de 35');
  await expect(page.locator('summary', { hasText: 'Documentos' })).toContainText('1 de 6');

  // Acrescentar um item próprio em "Casa e enxoval".
  await openSection(page, 'Casa e enxoval');
  const input = page.getByLabel('Novo item: Casa e enxoval');
  await expect(page.getByRole('button', { name: 'Adicionar' }).last()).toBeDisabled();
  await input.fill('Pintar o quarto do bebê');
  await input.press('Enter');
  await expect(page.getByRole('checkbox', { name: 'Pintar o quarto do bebê' })).toBeVisible();
  await expect(input).toHaveValue('');
  await expect(total).toContainText('1 de 36');
  await page.getByRole('checkbox', { name: 'Pintar o quarto do bebê' }).check();
  await expect(total).toContainText('2 de 36');

  // Tirar uma sugestão e um item próprio.
  await page.getByRole('button', { name: /^Tirar da lista: Termômetro/ }).click();
  await expect(page.getByRole('checkbox', { name: 'Termômetro' })).toHaveCount(0);
  await expect(total).toContainText('2 de 35');
  await page.getByRole('button', { name: 'Tirar da lista: Pintar o quarto do bebê' }).click();
  await expect(page.getByRole('checkbox', { name: 'Pintar o quarto do bebê' })).toHaveCount(0);
  await expect(total).toContainText('1 de 34');

  // Recarregar mantém tudo.
  await page.reload();
  await expect(page.locator('.card', { hasText: 'itens prontos' })).toContainText('1 de 34');
  await openSection(page, 'Documentos');
  await expect(page.getByRole('checkbox', { name: /^Documento de identidade com foto/ })).toBeChecked();

  // Trazer de volta as sugestões tiradas.
  await page.getByRole('button', { name: /^Trazer de volta as sugestões que tirei \(1\)/ }).click();
  await openSection(page, 'Casa e enxoval');
  await expect(page.getByRole('checkbox', { name: 'Termômetro' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Trazer de volta/ })).toHaveCount(0);
  await expect(page.locator('.card', { hasText: 'itens prontos' })).toContainText('1 de 35');
  await expectAccessible(page, 'checklist-completo');
});

test('o checklist também abre pela aba Gestação', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Gestação' }).click();
  await page.getByRole('link', { name: /Checklist da maternidade/ }).click();
  await expect(page.getByRole('heading', { name: 'Checklist da maternidade', level: 1 })).toBeVisible();
});
