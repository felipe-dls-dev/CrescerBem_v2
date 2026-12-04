import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, freshStart, goTab } from './helpers';

// Glicemia em casa: recurso opcional da gestante, com as metas que a equipe passou digitadas por ela. Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function pregnant(page: Page) {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-170));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
}

async function openGlucose(page: Page) {
  await pregnant(page);
  await goTab(page, 'Saúde');
  await page.getByRole('link', { name: /Glicemia em casa/ }).click();
  await expect(page.getByRole('heading', { name: 'Glicemia em casa', level: 1 })).toBeVisible();
}

async function addReading(page: Page, value: string, opts: { moment?: string; time?: string; note?: string } = {}) {
  await page.getByRole('button', { name: 'Anotar glicemia' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/^Valor/).fill(value);
  if (opts.moment) await dialog.getByRole('button', { name: opts.moment, exact: true }).click();
  if (opts.time) await dialog.getByLabel('Hora').fill(opts.time);
  if (opts.note) await dialog.getByLabel(/^Observação/).fill(opts.note);
  await dialog.getByRole('button', { name: 'Salvar' }).click();
}

test('é opcional: começa desligado, liga, e o que foi anotado continua se ela parar de acompanhar', async ({ page }) => {
  await openGlucose(page);
  await expect(page.getByText(/para quem a equipe do pré-natal pediu para medir a glicemia/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Anotar glicemia' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Acompanho a glicemia' }).click();
  await expect(page.getByRole('button', { name: 'Anotar glicemia' }).first()).toBeVisible();

  await addReading(page, '92', { time: '07:00' });
  await expect(page.getByText('Medida salva.')).toBeVisible();
  await page.getByRole('button', { name: 'Parar de acompanhar a glicemia' }).click();
  await expect(page.getByRole('button', { name: 'Acompanho a glicemia' })).toBeVisible();
  await page.getByRole('button', { name: 'Acompanho a glicemia' }).click();
  await expect(page.getByText('92 mg/dL · em jejum')).toBeVisible();
});

test('anotar, comparar só com as metas que ela digitou, resumir e mostrar no gráfico', async ({ page }) => {
  await openGlucose(page);
  await page.getByRole('button', { name: 'Acompanho a glicemia' }).click();

  // Sem meta anotada, nada é marcado.
  await addReading(page, '130', { time: '06:30' });
  await expect(page.getByText('130 mg/dL · em jejum')).toBeVisible();
  await expect(page.getByText(/Acima da meta/)).toHaveCount(0);

  // As metas são digitadas por ela: o app não traz padrão.
  await expect(page.getByLabel(/^Meta máxima: em jejum/)).toHaveValue('');
  await page.getByLabel(/^Meta máxima: em jejum/).fill('95');
  await page.getByLabel(/^Meta máxima: 1 hora depois da refeição/).fill('140');
  await page.getByRole('button', { name: 'Salvar metas' }).click();
  await expect(page.getByText('Metas salvas.')).toBeVisible();
  await expect(page.locator('.support', { hasText: 'Acima da meta que você anotou (95 mg/dL)' })).toBeVisible();

  await addReading(page, '90', { time: '07:30', note: 'depois de dormir bem' });
  await addReading(page, '150', { moment: '1 hora depois da refeição', time: '10:00' });
  await addReading(page, '120', { moment: '2 horas depois da refeição', time: '13:00' }); // sem meta para esse momento
  await expect(page.getByText('depois de dormir bem')).toBeVisible();

  const summary = page.locator('section.card', { has: page.getByRole('heading', { name: /^Últimos 14 dias/, level: 2 }) });
  await expect(summary).toContainText('Em jejum');
  await expect(summary).toContainText('2 medidas · menor 90 · maior 130 · média 110 mg/dL');
  await expect(summary).toContainText('1 acima da meta que você anotou (95 mg/dL)');
  await expect(summary).toContainText('2 horas depois da refeição');
  await expect(summary).toContainText('1 medida · menor 120 · maior 120 · média 120 mg/dL');
  await expect(summary.getByText(/acima da meta que você anotou \(\d+ mg\/dL\)/)).toHaveCount(2); // jejum e 1 h; a de 2 h não tem meta

  // O gráfico do momento mostra a linha da meta e tem a tabela com os mesmos dados.
  await expect(page.getByRole('heading', { name: 'Glicemia em jejum', level: 3 })).toBeVisible();
  await expect(page.getByText(/linha tracejada é a meta máxima que você anotou: 95 mg\/dL/)).toBeVisible();
  await page.locator('summary', { hasText: 'Ver os dados em tabela' }).click();
  await expect(page.getByRole('cell', { name: 'Acima' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Dentro' })).toBeVisible();
  await page.getByRole('button', { name: '2 horas depois da refeição', exact: true }).click();
  await expect(page.getByText(/Sem meta anotada para este momento/)).toBeVisible();
});

test('valor impossível é recusado; editar e apagar com confirmação; metas inválidas não salvam', async ({ page }) => {
  await openGlucose(page);
  await page.getByRole('button', { name: 'Acompanho a glicemia' }).click();
  await page.getByRole('button', { name: 'Anotar glicemia' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog.getByText('Digite o valor da glicemia em mg/dL.')).toBeVisible();
  await dialog.getByLabel(/^Valor/).fill('9,5');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog.getByText(/Use só números inteiros/)).toBeVisible();
  await dialog.getByLabel(/^Valor/).fill('900');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog.getByText(/Confira o valor/)).toBeVisible();
  await dialog.getByLabel(/^Valor/).fill('101');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('101 mg/dL · em jejum')).toBeVisible();

  await page.getByRole('button', { name: /^Editar medida/ }).click();
  await page.getByRole('dialog').getByLabel(/^Valor/).fill('99');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('99 mg/dL · em jejum')).toBeVisible();
  await expect(page.getByText('101 mg/dL')).toHaveCount(0);

  await page.getByRole('button', { name: /^Apagar medida/ }).click();
  await expect(page.getByRole('dialog')).toContainText('será apagada deste aparelho');
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar' }).click();
  await expect(page.getByText('Medida apagada.')).toBeVisible();
  await expect(page.getByText('Nenhuma medida neste dia.')).toBeVisible();

  await page.getByLabel(/^Meta máxima: em jejum/).fill('500');
  await page.getByRole('button', { name: 'Salvar metas' }).click();
  await expect(page.getByText(/Confira a meta/)).toBeVisible();
});

test('só no perfil da mãe: sem gestação a tela explica, e o PDF da mãe leva a glicemia', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Glicemia');
  await page.goto('/#/glicemia');
  await expect(page.getByText(/A glicemia em casa é da gestação/)).toBeVisible();

  await pregnant(page);
  await page.goto('/#/glicemia');
  await page.getByRole('button', { name: 'Acompanho a glicemia' }).click();
  await addReading(page, '92', { time: '07:00' });
  await expect(page.getByText('Medida salva.')).toBeVisible();
  await page.goto('/#/relatorio?aba=pdf');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Gerar PDF' }).click().then(() => page.getByRole('button', { name: 'Baixar' }).click())]);
  const fs = await import('node:fs/promises');
  const bytes = await fs.readFile((await download.path())!);
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
});

test('a tela passa no axe e cabe em 320 px, também com fonte larga', async ({ page }) => {
  await openGlucose(page);
  await page.getByRole('button', { name: 'Acompanho a glicemia' }).click();
  await page.getByLabel(/^Meta máxima: em jejum/).fill('95');
  await page.getByRole('button', { name: 'Salvar metas' }).click();
  await addReading(page, '100', { time: '07:00', note: 'uma observação bem comprida para conferir a quebra de linha em tela estreita' });
  await addReading(page, '88', { time: '08:00' });
  await page.setViewportSize({ width: 320, height: 640 });
  const run = async (where: string) => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
  };
  await run('glicemia');
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await run('glicemia, fonte larga');
  await page.getByRole('button', { name: 'Anotar glicemia' }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await run('diálogo');
});
