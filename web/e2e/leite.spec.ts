import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { dayOffset, freshStart, goTab } from './helpers';

// Ordenha e estoque de leite materno: prazos do Guia Alimentar (geladeira 12 horas, congelador 15 dias). Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function openMilk(page: Page) {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await goTab(page, 'Saúde');
  await page.getByRole('link', { name: /Ordenha e estoque de leite/ }).click();
  await expect(page.getByRole('heading', { name: 'Ordenha e estoque', level: 1 })).toBeVisible();
}

async function addMilk(page: Page, ml: string, opts: { storage?: string; side?: string; date?: string; time?: string } = {}) {
  await page.getByRole('button', { name: 'Anotar ordenha' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/^Quantos ml/).fill(ml);
  if (opts.side) await dialog.getByRole('button', { name: opts.side, exact: true }).click();
  if (opts.storage) await dialog.getByRole('button', { name: opts.storage, exact: true }).click();
  if (opts.date) await dialog.getByLabel(/^Data da ordenha/).fill(opts.date);
  if (opts.time) await dialog.getByLabel('Hora').fill(opts.time);
  await dialog.getByRole('button', { name: 'Salvar' }).click();
}

const card = (page: Page, title: string) => page.locator('section.card', { has: page.getByRole('heading', { name: title, level: 2 }) });

test('anotar, ver o estoque com o que usar primeiro, dar baixa e voltar ao estoque', async ({ page }) => {
  await openMilk(page);
  await expect(card(page, 'No estoque')).toContainText('0 ml');
  await addMilk(page, '120', { storage: 'Geladeira', side: 'Peito esquerdo' });
  await expect(page.getByText('Ordenha salva.')).toBeVisible();
  await addMilk(page, '90', { storage: 'Congelador ou freezer', side: 'Os dois peitos' });
  await expect(card(page, 'No estoque')).toContainText('210 ml');
  await expect(card(page, 'No estoque')).toContainText('Geladeira: 120 ml · Congelador ou freezer: 90 ml');

  // A da geladeira vence antes: aparece primeiro, com o tempo que falta, e a lista diz "use primeiro".
  const use = card(page, 'Use primeiro');
  await expect(use.getByRole('listitem').first()).toContainText('Use primeiro');
  await expect(use.getByRole('listitem').first()).toContainText('120 ml · Peito esquerdo · Geladeira');
  await expect(use.getByRole('listitem').first()).toContainText(/vence em \d+ h/);
  await expect(use.getByRole('listitem').nth(1)).toContainText(/vence em 1[45] dias|vence em 14 dias/);
  await expect(card(page, 'No estoque')).toContainText('vence nas próximas 24 horas: use primeiro');

  // Dar baixa tira do estoque e vai para o histórico; dá para voltar atrás.
  await use.getByRole('button', { name: /^Usei.*120 ml/ }).click();
  await expect(page.getByText('Baixa dada no estoque.')).toBeVisible();
  await expect(card(page, 'No estoque')).toContainText('90 ml');
  await page.locator('summary', { hasText: 'Histórico' }).click();
  await expect(page.getByText('Usado', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Voltar ao estoque.*120 ml/ }).click();
  await expect(card(page, 'No estoque')).toContainText('210 ml');
});

test('o que venceu aparece à parte, pedindo para descartar (como o guia manda); uso imediato não entra no estoque', async ({ page }) => {
  await openMilk(page);
  await addMilk(page, '100', { storage: 'Geladeira', date: dayOffset(-1), time: '08:00' }); // venceu ontem às 20:00
  await expect(card(page, 'Venceram')).toBeVisible();
  await expect(card(page, 'Venceram')).toContainText('Segundo o guia, se o leite ultrapassar os prazos de armazenamento, deve ser descartado.');
  await expect(card(page, 'Venceram')).toContainText(/venceu há/);
  await expect(card(page, 'No estoque')).toContainText('0 ml');
  await card(page, 'Venceram').getByRole('button', { name: /^Descartei/ }).click();
  await expect(page.getByText('Marcado como descartado.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Venceram', level: 2 })).toHaveCount(0);

  await addMilk(page, '60', { storage: 'Uso imediato' });
  await expect(card(page, 'No estoque')).toContainText('0 ml');
  await page.locator('summary', { hasText: 'Histórico' }).click();
  await expect(page.getByText('Uso imediato', { exact: true }).first()).toBeVisible();
});

test('os ml precisam ser um valor possível; editar e apagar com confirmação', async ({ page }) => {
  await openMilk(page);
  await page.getByRole('button', { name: 'Anotar ordenha' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('dialog').getByText(/Informe os ml, de 1 a 1500/)).toBeVisible();
  await page.getByRole('dialog').getByLabel(/^Quantos ml/).fill('2000');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('dialog').getByText(/Informe os ml, de 1 a 1500/)).toBeVisible();
  await page.getByRole('dialog').getByLabel(/^Quantos ml/).fill('100');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(card(page, 'No estoque')).toContainText('100 ml');

  await page.getByRole('button', { name: /^Editar.*100 ml/ }).click();
  await page.getByRole('dialog').getByLabel(/^Quantos ml/).fill('130');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(card(page, 'No estoque')).toContainText('130 ml');

  await page.getByRole('button', { name: /^Editar.*130 ml/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar' }).click();
  await expect(page.getByRole('dialog')).toContainText('será apagada deste aparelho');
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar' }).click();
  await expect(page.getByText('Ordenha apagada.')).toBeVisible();
  await expect(card(page, 'No estoque')).toContainText('0 ml');
});

test('traz os prazos do Ministério da Saúde e não diz que o leite "está bom"', async ({ page }) => {
  await openMilk(page);
  await page.locator('summary', { hasText: 'Como guardar e oferecer' }).click();
  await expect(page.getByText(/congelador ou freezer por até 15 dias/)).toBeVisible();
  await expect(page.getByText(/prateleira mais próxima ao congelador da geladeira por até 12 horas/)).toBeVisible();
  await expect(page.getByText(/não deve ser fervido nem aquecido no micro-ondas/)).toBeVisible();
  await expect(page.getByText(/Guia Alimentar para Crianças Brasileiras Menores de 2 Anos, versão resumida/)).toBeVisible();
  await expect(page.getByText(/está bom para (beber|usar)|próprio para consumo/i)).toHaveCount(0);
});

test('a tela passa no axe e cabe em 320 px, também com fonte larga', async ({ page }) => {
  await openMilk(page);
  await addMilk(page, '120', { storage: 'Geladeira' });
  await addMilk(page, '90', { storage: 'Congelador ou freezer' });
  await addMilk(page, '100', { storage: 'Geladeira', date: dayOffset(-1), time: '08:00' });
  await page.locator('summary', { hasText: 'Como guardar e oferecer' }).click();
  await page.setViewportSize({ width: 320, height: 640 });
  const run = async (where: string) => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
  };
  await run('leite');
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await run('leite, fonte larga');
  await page.getByRole('button', { name: 'Anotar ordenha' }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await run('diálogo');
});
