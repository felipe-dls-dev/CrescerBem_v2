import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { clickSave, createBaby, dayOffset, freshStart } from './helpers';

// Livro do primeiro ano: escolher capítulos, montar o PDF no aparelho e baixar. Fotos fictícias (um pixel).

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

async function check(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
}

/** A data de [n] meses atrás, no mesmo dia do mês (ou no último dia, se o mês for mais curto). */
function monthsAgo(n: number): string {
  const [y, m, d] = dayOffset(0).split('-').map(Number);
  const total = y * 12 + (m - 1) - n;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

/** Um bebê de 2 meses com a foto do mês guardada e um momento com texto. */
async function babyWithMemories(page: Page, name = 'Bebê Livro') {
  await freshStart(page);
  await createBaby(page, name, monthsAgo(2));
  await page.goto('/#/mesversario?mes=2');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /^(Escolher|Trocar) a foto$/ }).click();
  await (await chooser).setFiles({ name: 'mes.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByRole('img', { name: /^Cartão do mesversário/ })).toBeVisible();
  await page.getByRole('button', { name: 'Guardar nos momentos' }).click();
  await expect(page.getByText('Foto de 2 meses guardada nos momentos.')).toBeVisible();
  await page.goto(`/#/form/MOMENT?date=${dayOffset(-3)}`);
  await page.getByLabel('Título').fill('Primeiro passeio no parque');
  await clickSave(page);
  await expect(page.getByText('Momento salvo.')).toBeVisible();
}

test('escolher os capítulos muda o resumo; montar o livro mostra o progresso e baixa um PDF de verdade', async ({ page }) => {
  await babyWithMemories(page);
  await page.goto('/#/livro');
  await expect(page.getByRole('heading', { name: 'Livro do primeiro ano', level: 1 })).toBeVisible();
  await expect(page.getByText(/Cartas lacradas e nomes de visitas nunca entram|as lacradas continuam surpresa/)).toBeVisible();

  // Tudo vem ligado; a foto do mês e o nascimento entram.
  const summary = page.locator('.card', { hasText: 'Resumo' });
  await expect(summary).toContainText(/\d+ capítulo\(s\) e 1 foto\(s\)\./);
  const withAll = (await summary.getByRole('status').first().innerText()).trim();

  // Desligar "Mês a mês" tira a foto e o capítulo.
  await page.getByLabel(/^Mês a mês:/).uncheck();
  await expect(summary).toContainText('0 foto(s).');
  expect((await summary.getByRole('status').first().innerText()).trim()).not.toBe(withAll);
  await page.getByLabel(/^Mês a mês:/).check();
  await expect(summary).toContainText('1 foto(s).');

  // Sem nenhum capítulo o livro sairia só com a capa.
  for (const label of [/^A espera:/, /^O nascimento:/, /^Mês a mês:/, /^Como cresceu:/, /^Cartas:/]) await page.getByLabel(label).uncheck();
  await expect(summary).toContainText('Nenhum capítulo com conteúdo ainda');
  for (const label of [/^A espera:/, /^O nascimento:/, /^Mês a mês:/, /^Como cresceu:/, /^Cartas:/]) await page.getByLabel(label).check();

  await page.getByRole('button', { name: 'Montar o livro' }).click();
  const ready = page.locator('.card', { hasText: 'Livro pronto' });
  await expect(ready).toBeVisible({ timeout: 30_000 });
  await expect(ready).toContainText(/\d+ página\(s\)/);

  const download = page.waitForEvent('download');
  await ready.getByRole('button', { name: 'Baixar o PDF' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('livro-bebe-livro.pdf');
  const bytes = readFileSync((await file.path())!);
  expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  expect(bytes.length).toBeGreaterThan(2_000);

  // Mudar uma escolha invalida o PDF pronto.
  await page.getByLabel(/^Cartas:/).uncheck();
  await expect(page.locator('.card', { hasText: 'Livro pronto' })).toHaveCount(0);
});

test('só no perfil do bebê: a mãe recebe uma explicação', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await page.goto('/#/livro');
  await expect(page.getByText(/O livro do primeiro ano fica no perfil do bebê/)).toBeVisible();
});

test('a tela passa no axe e cabe em 320 px, também com fonte larga e com o livro pronto', async ({ page }) => {
  await babyWithMemories(page, 'Bebê Livro com um nome bem comprido para testar a quebra');
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/#/livro');
  await check(page, 'livro');
  await page.getByRole('button', { name: 'Montar o livro' }).click();
  await expect(page.locator('.card', { hasText: 'Livro pronto' })).toBeVisible({ timeout: 30_000 });
  await check(page, 'livro pronto');
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await check(page, 'livro, fonte larga');
});
