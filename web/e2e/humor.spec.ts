import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, freshStart, goTab } from './helpers';

// Humor e bem-estar da mãe: registro diário curto, só dela, sem teste nem diagnóstico. Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function openMood(page: Page) {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await goTab(page, 'Saúde');
  await page.getByRole('link', { name: /Humor e bem-estar/ }).click();
  await expect(page.getByRole('heading', { name: 'Humor e bem-estar', level: 1 })).toBeVisible();
}

test('registro de 10 segundos: humor com texto, energia, nota; guardar de novo no mesmo dia troca o registro', async ({ page }) => {
  await openMood(page);
  await expect(page.getByText(/Fica fora do PDF, dos links e da Agenda/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Salvar o dia' })).toBeDisabled();
  await expect(page.getByText('Escolha como está o humor para salvar.')).toBeVisible();

  await page.getByRole('button', { name: 'Mais ou menos', exact: true }).click();
  await page.getByRole('button', { name: 'Cansada', exact: true }).click();
  await page.getByLabel(/^Uma nota/).fill('Dormi pouco.');
  await page.getByRole('button', { name: 'Salvar o dia' }).click();
  await expect(page.getByText('Dia salvo.')).toBeVisible();
  await expect(page.getByText('Mais ou menos · Cansada')).toBeVisible();
  await expect(page.locator('.support', { hasText: 'Dormi pouco.' })).toBeVisible();
  await expect(page.getByText(/Você não precisa passar por isso sozinha/)).toHaveCount(0); // não pediu ajuda

  // Mudar de ideia no mesmo dia troca o registro (não cria um segundo).
  await page.getByRole('button', { name: 'Bem', exact: true }).click();
  await page.getByRole('button', { name: 'Salvar o dia' }).click();
  await expect(page.getByText('Bem · Cansada')).toBeVisible();
  await expect(page.getByText('Mais ou menos · Cansada')).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Bem', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('"Precisei de ajuda hoje" mostra onde buscar (UBS, CVV 188, SAMU 192) e leva aos sinais de alerta, sem diagnosticar', async ({ page }) => {
  await openMood(page);
  await page.getByRole('button', { name: 'Mal', exact: true }).click();
  await page.getByLabel('Precisei de ajuda hoje').check();
  await expect(page.getByRole('heading', { name: 'Você não precisa passar por isso sozinha' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'CVV 188: apoio emocional' })).toHaveAttribute('href', 'tel:188');
  await expect(page.getByRole('link', { name: 'SAMU 192: emergência' })).toHaveAttribute('href', 'tel:192');
  await expect(page.getByText(/Procure a UBS ou um serviço de saúde/)).toBeVisible();
  await page.getByRole('button', { name: 'Salvar o dia' }).click();
  await expect(page.getByText(/Mal · precisei de ajuda/)).toBeVisible();
  await expect(page.getByText(/dia\(s\) em que você precisou de ajuda/)).toBeVisible();
  await expect(page.getByText(/você tem depress|diagnóstico de/i)).toHaveCount(0);
  await page.getByRole('link', { name: 'Ver os sinais de alerta emocionais' }).click();
  await expect(page.getByRole('heading', { name: 'Pós-parto', level: 1 })).toBeVisible();
});

test('dias anteriores: voltar um dia, registrar e ver na lista; o dia seguinte não passa de hoje', async ({ page }) => {
  await openMood(page);
  await expect(page.getByRole('button', { name: 'Próximo dia' })).toBeDisabled();
  await page.getByRole('button', { name: 'Dia anterior' }).click();
  await page.getByRole('button', { name: 'Muito bem', exact: true }).click();
  await page.getByRole('button', { name: 'Salvar o dia' }).click();
  await expect(page.getByText('Dia salvo.')).toBeVisible();
  await expect(page.getByText('Muito bem', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Próximo dia' }).click();
  await expect(page.getByRole('heading', { name: 'Hoje', level: 2 })).toBeVisible();
});

test('é só da mãe: sem gestação ou no perfil do bebê a tela explica', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Humor');
  await page.goto('/#/humor');
  await expect(page.getByText(/O humor e bem-estar é do seu perfil/)).toBeVisible();
});

test('a tela passa no axe e cabe em 320 px, também com fonte larga', async ({ page }) => {
  await openMood(page);
  await page.getByRole('button', { name: 'Mal', exact: true }).click();
  await page.getByLabel('Precisei de ajuda hoje').check();
  await page.getByLabel(/^Uma nota/).fill('Uma nota bem comprida para conferir a quebra de linha em tela estreita com fonte larga.');
  await page.getByRole('button', { name: 'Salvar o dia' }).click();
  await expect(page.getByText('Dia salvo.')).toBeVisible();
  await page.setViewportSize({ width: 320, height: 640 });
  const run = async (where: string) => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
  };
  await run('humor');
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await run('humor, fonte larga');
});
