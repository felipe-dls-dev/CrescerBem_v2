import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, freshStart, goTab, openSection } from './helpers';

// Mesversário: sugestão em Hoje, foto do mês com moldura, cartão para baixar e momento "N meses". Fotos fictícias (um pixel).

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

async function choosePhoto(page: Page) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /^(Escolher|Trocar) a foto$/ }).click();
  await (await chooser).setFiles({ name: 'mes.png', mimeType: 'image/png', buffer: PNG });
}

test('no mesversário, Hoje sugere a foto; o cartão sai com a moldura escolhida, baixa e vira o momento "2 meses"', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Mês', monthsAgo(2));
  await goTab(page, 'Hoje');
  await expect(page.getByText(/completa 2 meses!|completou 2 meses em/)).toBeVisible();
  await page.getByRole('link', { name: 'Fazer a foto do mês' }).click();
  await expect(page.getByRole('heading', { name: 'Foto do mês', level: 1 })).toBeVisible();
  await expect(page.getByLabel('Mês', { exact: true })).toHaveValue('2');

  // Peso e altura vêm desligados.
  await expect(page.getByLabel(/^Mostrar o peso/)).not.toBeChecked();
  await expect(page.getByLabel(/^Mostrar a altura/)).not.toBeChecked();

  await choosePhoto(page);
  const card = page.getByRole('img', { name: 'Cartão do mesversário de Bebê Mês, 2 meses' });
  await expect(card).toBeVisible();
  const first = await card.getAttribute('src');

  // Outra moldura refaz o cartão.
  await page.getByRole('button', { name: 'Colorido' }).click();
  await expect.poll(async () => card.getAttribute('src')).not.toBe(first);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar a imagem' }).click();
  expect((await download).suggestedFilename()).toBe('bebe-mes-2-meses.jpg');

  await page.getByRole('button', { name: 'Guardar nos momentos' }).click();
  await expect(page.getByText('Foto de 2 meses guardada nos momentos.')).toBeVisible();
  await expect(page.getByText('1 de 12')).toBeVisible();
  await openSection(page, 'Álbum mês a mês');
  await expect(page.getByRole('button', { name: '2 meses: com foto' })).toBeVisible();

  // Guardar de novo troca a foto: continua um só momento.
  await page.getByRole('button', { name: 'Guardar nos momentos' }).click();
  await expect(page.getByText('1 de 12')).toBeVisible();

  // Hoje não sugere mais, e o momento aparece na Jornada.
  await page.goto('/#/hoje');
  await expect(page.getByText('Mesversário', { exact: true })).toHaveCount(0);
  await page.goto('/#/bebe');
  await page.getByRole('link', { name: 'Ver a jornada' }).click();
  await expect(page.getByRole('link', { name: /^2 meses/ })).toHaveCount(1);
});

test('fora do mesversário Hoje não sugere nada, mas dá para fazer a foto de qualquer mês pela tela', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Sem Festa', dayOffset(-10));
  await goTab(page, 'Hoje');
  await expect(page.getByText('Mesversário', { exact: true })).toHaveCount(0);
  await page.goto('/#/mesversario');
  await expect(page.getByRole('heading', { name: 'Foto do mês', level: 1 })).toBeVisible();
  await page.getByLabel('Mês', { exact: true }).selectOption({ label: '5 meses' });
  await choosePhoto(page);
  await expect(page.getByRole('img', { name: 'Cartão do mesversário de Bebê Sem Festa, 5 meses' })).toBeVisible();
  // O endereço com um mês inválido volta ao padrão.
  await page.goto('/#/mesversario?mes=99');
  await page.reload();
  await expect(page.getByLabel('Mês', { exact: true })).toHaveValue('1');
});

test('só no perfil do bebê: a mãe recebe uma explicação', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await page.goto('/#/mesversario');
  await expect(page.getByText(/A foto do mês fica no perfil do bebê/)).toBeVisible();
});

test('as telas passam no axe e cabem em 320 px, também com fonte larga e com o cartão pronto', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Mês com um nome bem comprido para testar a quebra', monthsAgo(3));
  await page.setViewportSize({ width: 320, height: 640 });
  await goTab(page, 'Hoje');
  await check(page, 'hoje com mesversário');
  await page.goto('/#/mesversario');
  await check(page, 'mesversário vazio');
  await choosePhoto(page);
  await expect(page.getByRole('img', { name: /^Cartão do mesversário/ })).toBeVisible();
  await check(page, 'mesversário com cartão');
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await check(page, 'mesversário, fonte larga');
});
