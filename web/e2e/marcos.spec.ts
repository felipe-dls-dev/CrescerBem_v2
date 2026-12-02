import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { dayOffset, freshStart } from './helpers';

// Marcos do desenvolvimento (Caderneta da Criança). Todos os dados são fictícios.

async function expectAccessible(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const problems = results.violations.map((v) => `[${where}] ${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(problems, problems.join('\n')).toEqual([]);
}

async function baby(page: Page, name: string, daysOld: number) {
  await page.goto('/#/form/BABY');
  await page.getByLabel(/^Nome ou apelido/).fill(name);
  await page.getByLabel(/^Data de nascimento/).fill(dayOffset(-daysOld));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(`${name} tem`)).toBeVisible();
}

test('marcos: abrir pela aba Bebê, marcar com data, desmarcar, ver na Jornada e no PDF', async ({ page }) => {
  await freshStart(page);
  await baby(page, 'Bebê Marcos', 100); // 3 meses e pouco: faixa de 2 a 4 meses

  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Bebê' }).click();
  await page.getByRole('link', { name: 'Marcos do desenvolvimento' }).click();
  await expect(page.getByRole('heading', { name: 'Marcos do desenvolvimento', level: 1 })).toBeVisible();
  // Não é uma aba: a barra de baixo some, como nos formulários.
  await expect(page.getByRole('navigation', { name: 'Principal' })).toHaveCount(0);
  await expect(page.getByText(/quem avalia o desenvolvimento é ele/)).toBeVisible();

  // Faixa atual aberta, com o progresso; as outras fechadas.
  const band = page.locator('summary', { hasText: 'De 2 a 4 meses' });
  await expect(band).toContainText('Faixa atual');
  await expect(band).toContainText('0 de 4 marcos');
  await expect(page.locator('summary', { hasText: 'Do nascimento a 1 mês' })).toContainText('4 sem registro');
  await expectAccessible(page, 'marcos');

  // Marcar: a data começa em hoje e pode ser trocada.
  await page.getByRole('checkbox', { name: 'Segura objetos' }).check();
  await expect(band).toContainText('1 de 4 marcos');
  const dateField = page.getByLabel('Quando aconteceu: Segura objetos');
  await expect(dateField).toHaveValue(dayOffset(0));
  await dateField.fill(dayOffset(-5));
  await expect(dateField).toHaveValue(dayOffset(-5));
  await page.getByRole('checkbox', { name: 'Emite sons, ri alto' }).check();
  await expect(band).toContainText('2 de 4 marcos');

  // Como observar: texto da caderneta.
  await page.locator('.milestone', { hasText: 'Segura objetos' }).locator('summary', { hasText: 'Como observar' }).click();
  await expect(page.getByText(/Ofereça um objeto tocando no dorso da mão/)).toBeVisible();

  // Sobrevive a recarregar; desmarcar tira a data.
  await page.reload();
  await expect(page.locator('summary', { hasText: 'De 2 a 4 meses' })).toContainText('2 de 4 marcos');
  await expect(page.getByLabel('Quando aconteceu: Segura objetos')).toHaveValue(dayOffset(-5));
  await page.getByRole('checkbox', { name: 'Emite sons, ri alto' }).uncheck();
  await expect(page.locator('summary', { hasText: 'De 2 a 4 meses' })).toContainText('1 de 4 marcos');
  await expect(page.getByLabel('Quando aconteceu: Emite sons, ri alto')).toHaveCount(0);

  // Jornada: o marco aparece com a data e leva de volta para a lista.
  await page.goto('/#/relatorio?aba=jornada');
  const link = page.locator('details.section').getByRole('link', { name: 'Marco: Segura objetos' });
  await expect(link).toHaveAttribute('href', '#/bebe/marcos');
  await expectAccessible(page, 'jornada-com-marcos');

  // PDF com a seção de marcos (precisa gerar sem erro).
  await page.goto('/#/relatorio?aba=pdf');
  await page.getByRole('button', { name: 'Gerar PDF' }).click();
  await expect(page.getByText('Relatório pronto')).toBeVisible();
});

test('marcos de prematuro usam a idade corrigida e o aviso aparece', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-280));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  // Nasceu há 100 dias com 25 semanas (a gestação já tinha 180 dias): faltaram 15 semanas para as 40,
  // então a idade corrigida é 0 e a faixa atual é a primeira, não a de 2 a 4 meses de um bebê a termo.
  await page.goto('/#/gestacao/nasceu');
  await page.getByLabel(/^Nome ou apelido do bebê/).fill('Bebê Cedo');
  await page.getByLabel(/^Data de nascimento/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Cadastrar e começar' }).click();
  await expect(page.getByText('Bebê Cedo tem')).toBeVisible();
  await page.goto('/#/bebe/marcos');
  await expect(page.getByText(/Como o bebê nasceu com menos de 37 semanas/)).toBeVisible();
  await expect(page.locator('summary', { hasText: 'Do nascimento a 1 mês' })).toContainText('Faixa atual');
  await expect(page.locator('summary', { hasText: 'De 2 a 4 meses' })).not.toContainText('Faixa atual');
  await expectAccessible(page, 'marcos-prematuro');
});

test('sem bebê cadastrado a lista de marcos orienta cadastrar', async ({ page }) => {
  await freshStart(page);
  await page.goto('/#/bebe/marcos');
  await expect(page.getByRole('link', { name: 'Cadastrar bebê' })).toBeVisible();
});
