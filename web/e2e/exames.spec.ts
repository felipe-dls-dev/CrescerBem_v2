import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { clickSave, createBaby, dayOffset, freshStart, goTab, openSection } from './helpers';

// Exames do pré-natal: lista da mãe e exames de rotina da Caderneta Brasileira da Gestante. Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function openExams(page: Page) {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await goTab(page, 'Saúde');
  await page.getByRole('link', { name: /Exames do pré-natal/ }).click();
  await expect(page.getByRole('heading', { name: 'Exames do pré-natal', level: 1 })).toBeVisible();
}

const group = (page: Page, title: string) => page.locator('details.section', { has: page.locator('summary', { hasText: title }) });

test('a caderneta lista os exames por fase; adicionar à lista, completar com data e resultado e ver na lista', async ({ page }) => {
  await openExams(page);
  await expect(page.getByText(/não interpreta resultados nem traz valores de referência/)).toBeVisible();
  await expect(page.getByText('Nenhum exame ainda.')).toBeVisible();
  for (const title of ['1º trimestre ou 1ª consulta de pré-natal', '2º trimestre', '3º trimestre', 'No parto ou pós-parto imediato', 'Quando a equipe indicar', 'Pré-natal de alto risco']) {
    await expect(page.locator('summary', { hasText: title })).toBeVisible();
  }

  await openSection(page, '1º trimestre ou 1ª consulta de pré-natal');
  const t1 = group(page, '1º trimestre ou 1ª consulta de pré-natal');
  await expect(t1).toContainText('0 de 15 na sua lista');
  await expect(t1).toContainText('O teste de Coombs indireto é para gestantes com fator Rh negativo');
  await t1.getByRole('button', { name: /^Adicionar à lista.*Hemograma/ }).click();
  await expect(page.getByText(/Exame adicionado à sua lista/)).toBeVisible();
  await expect(t1).toContainText('1 de 15 na sua lista');
  await expect(t1).toContainText('Na sua lista: a fazer');
  await expect(page.getByRole('listitem').filter({ hasText: 'Hemograma (hemoglobina e hematócrito)' }).first()).toContainText('A fazer');

  // Abre o exame, completa e salva.
  await t1.getByRole('link', { name: /^Abrir.*Hemograma/ }).click();
  await expect(page.getByRole('heading', { name: 'Editar exame' })).toBeVisible();
  await expect(page.getByLabel(/^Exame( \*)?$/)).toHaveValue('Hemograma (hemoglobina e hematócrito)');
  await page.getByLabel(/^Data do pedido/).fill(dayOffset(-5));
  await page.getByLabel(/^Data em que foi feito/).fill(dayOffset(-2));
  await page.getByLabel(/^Resultado/).fill('Hemoglobina 12 g/dL (como no laudo)');
  await clickSave(page);
  await expect(page.getByText('Exame salvo.')).toBeVisible();
  await expect(page.getByText(/Feito em \d{2}\/\d{2}\/\d{4} · resultado anotado/)).toBeVisible();
});

test('exame próprio: nome obrigatório, datas em ordem; excluir com desfazer', async ({ page }) => {
  await openExams(page);
  await page.getByRole('link', { name: 'Novo exame' }).click();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Informe o nome do exame.').first()).toBeVisible();
  await page.getByLabel(/^Exame( \*)?$/).fill('Ultrassom morfológico');
  await page.getByLabel(/^Data do pedido/).fill(dayOffset(-1));
  await page.getByLabel(/^Data em que foi feito/).fill(dayOffset(-3));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(/antes do pedido/).first()).toBeVisible();
  await page.getByLabel(/^Data em que foi feito/).fill('');
  await clickSave(page);
  await expect(page.getByText(/Pedido em \d{2}\/\d{2}\/\d{4}/)).toBeVisible();

  await page.getByRole('link', { name: /Ultrassom morfológico/ }).first().click();
  await page.getByRole('button', { name: 'Excluir' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click();
  await expect(page.getByText('Exame excluído.')).toBeVisible();
  await expect(page.getByText('Nenhum exame ainda.')).toBeVisible();
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByText(/Ultrassom morfológico/).first()).toBeVisible();
});

test('só no perfil da mãe: sem gestação a tela explica', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Exames');
  await page.goto('/#/exames');
  await expect(page.getByText(/Os exames do pré-natal são da gestação/)).toBeVisible();
});

test('a tela passa no axe e cabe em 320 px, também com fonte larga', async ({ page }) => {
  await openExams(page);
  await openSection(page, '1º trimestre ou 1ª consulta de pré-natal');
  await group(page, '1º trimestre ou 1ª consulta de pré-natal').getByRole('button', { name: /^Adicionar à lista.*Teste rápido de gravidez/ }).click();
  await openSection(page, 'Quando a equipe indicar');
  await page.setViewportSize({ width: 320, height: 640 });
  const run = async (where: string) => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
  };
  await run('exames');
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await run('exames, fonte larga');
  await page.getByRole('link', { name: 'Novo exame' }).click();
  await expect(page.getByRole('heading', { name: 'Novo exame' })).toBeVisible();
  await run('formulário do exame, fonte larga');
});
