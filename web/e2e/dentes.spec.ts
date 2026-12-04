import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, expectRowsReadable, freshStart, goTab, openSection } from './helpers';

// Dentes de leite: desenho da boca, lista dos 20 dentes, primeiro dente na Jornada. Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function check(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
}

test('marcar, mudar a data, desmarcar, pelo desenho e pela lista; o primeiro dente vai para a Jornada', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Dentes', dayOffset(-200));
  await goTab(page, 'Hoje');
  await page.getByRole('link', { name: /Dentes de leite/ }).click();
  await expect(page.getByRole('heading', { name: 'Dentes de leite', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Nenhum dente de leite marcado ainda.', level: 2 })).toBeVisible();
  await expect(page.getByText('Cada criança tem o seu tempo.').first()).toBeVisible();

  // Pela lista: o incisivo central inferior direito. A idade só aparece onde a fonte oficial diz.
  await openSection(page, 'Dentes de baixo');
  await expect(page.getByText('Ainda não apareceu. Costuma aparecer entre o 6º e o 8º mês.').first()).toBeVisible();
  await page.getByRole('button', { name: /^Marcar ?: ?Incisivo central inferior direito/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Incisivo central inferior direito' })).toBeVisible();

  // Datas inválidas: futura e antes do nascimento (o campo já limita, então a conferência é a do texto).
  await dialog.getByLabel(/^Dia em que apareceu/).fill(dayOffset(-300));
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog.getByText(/antes do nascimento/)).toBeVisible();
  await dialog.getByLabel(/^Dia em que apareceu/).fill(dayOffset(-5));
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Dente marcado.')).toBeVisible();
  await expect(page.getByRole('heading', { name: '1 de 20 dentes de leite.', level: 2 })).toBeVisible();
  await expect(page.getByText(/^Primeiro dente: /)).toBeVisible();
  await expect(page.getByText(/Apareceu em .*, com 6 meses/).first()).toBeVisible();

  // Pelo desenho: o incisivo central superior direito.
  await page.locator('ellipse[data-tooth="51"]').click();
  await expect(dialog.getByRole('heading', { name: 'Incisivo central superior direito' })).toBeVisible();
  await expect(dialog.getByText(/Costuma aparecer entre o 8º e o 10º mês/)).toBeVisible();
  await dialog.getByLabel(/^Dia em que apareceu/).fill(dayOffset(-3));
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: '2 de 20 dentes de leite.', level: 2 })).toBeVisible();
  // O primeiro continua sendo o mais antigo.
  await expect(page.getByText(/^Primeiro dente: /)).toContainText(dayOffset(-5).split('-').reverse().join('/'));

  // Fica depois de recarregar.
  await page.reload();
  await expect(page.getByRole('heading', { name: '2 de 20 dentes de leite.', level: 2 })).toBeVisible();

  // Aparece na Jornada.
  await page.goto('/#/bebe');
  await page.getByRole('link', { name: 'Ver a jornada' }).click();
  await expect(page.getByText('Primeiro dente', { exact: true })).toBeVisible();
  await expect(page.getByText('Incisivo central inferior direito', { exact: true })).toBeVisible();

  // Desmarcar pede confirmação.
  await page.goto('/#/dentes');
  await openSection(page, 'Dentes de baixo');
  await page.getByRole('button', { name: /^Desmarcar ?: ?Incisivo central inferior direito/ }).click();
  await expect(dialog).toContainText('será apagada');
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('heading', { name: '2 de 20 dentes de leite.', level: 2 })).toBeVisible();
  await page.getByRole('button', { name: /^Desmarcar ?: ?Incisivo central inferior direito/ }).click();
  await dialog.getByRole('button', { name: 'Desmarcar' }).click();
  await expect(page.getByText('Dente desmarcado.')).toBeVisible();
  await expect(page.getByRole('heading', { name: '1 de 20 dentes de leite.', level: 2 })).toBeVisible();
});

test('as fontes oficiais ficam à mão e a tela diz que não avalia', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Fontes', dayOffset(-100));
  await page.goto('/#/dentes');
  await openSection(page, 'O que dizem as fontes oficiais');
  await expect(page.getByText(/entre os 5 e os 6 meses/)).toBeVisible();
  await expect(page.getByText(/até o 16º mês/)).toBeVisible();
  await expect(page.getByText(/entre o aparecimento do primeiro dente e os 12 meses/)).toBeVisible();
  await expect(page.getByText(/não avalia se a criança está no tempo certo/)).toBeVisible();
});

test('a tela passa no axe e cabe em 320 px, também com fonte larga e com o diálogo aberto', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Dentes com um nome bem comprido para testar a quebra', dayOffset(-200));
  await page.goto('/#/dentes');
  await page.setViewportSize({ width: 320, height: 640 });
  await check(page, 'dentes vazio');
  await page.locator('ellipse[data-tooth="64"]').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Dente marcado.')).toBeVisible();
  await check(page, 'dentes com um dente');
  await openSection(page, 'Dentes de baixo');
  await openSection(page, 'O que dizem as fontes oficiais');
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await check(page, 'dentes, fonte larga');
  await expectRowsReadable(page, 'dentes, fonte larga');
  await page.getByRole('button', { name: /^Mudar a data ?: ?Primeiro molar superior esquerdo/ }).click();
  await check(page, 'dentes, diálogo');
});

test('só no perfil do bebê: a mãe recebe uma explicação', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await page.goto('/#/dentes');
  await expect(page.getByText(/Os dentes ficam no perfil do bebê/)).toBeVisible();
});
