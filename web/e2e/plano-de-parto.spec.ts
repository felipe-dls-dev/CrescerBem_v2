import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, freshStart, goTab } from './helpers';

// Plano de parto: modelo da Caderneta Brasileira da Gestante, escolhas da mãe e PDF para a maternidade. Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function pregnant(page: Page) {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-200));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
}

async function openPlan(page: Page) {
  await pregnant(page);
  await goTab(page, 'Gestação');
  await page.getByRole('link', { name: /Plano de parto/ }).click();
  await expect(page.getByRole('heading', { name: 'Plano de parto', level: 1 })).toBeVisible();
}

test('marcar escolhas do modelo, escrever, salvar e voltar depois; o aviso da caderneta aparece', async ({ page }) => {
  await openPlan(page);
  await expect(page.getByText(/O plano de parto é uma carta de intenções/)).toBeVisible();
  await expect(page.getByText('Nenhuma opção marcada.')).toBeVisible();
  for (const title of ['Durante o trabalho de parto', 'Durante o parto', 'Cuidados iniciais do bebê', 'Caso seja necessária uma cesariana', 'Placenta, contracepção e privacidade']) {
    await expect(page.getByRole('group', { name: title })).toBeVisible();
  }

  await expect(page.getByRole('button', { name: 'Salvar plano' })).toBeDisabled(); // nada mudou ainda
  await page.getByLabel('Desejo ter liberdade para movimentação.').check();
  await page.getByLabel(/^Desejo que meu bebê seja colocado imediatamente em meu colo/).check();
  await page.getByLabel(/^Acompanhante no trabalho de parto/).fill('Meu marido');
  await page.getByLabel(/^Doula, parteira/).fill('Doula Bia');
  await page.getByLabel(/^O que mais você quer que a equipe saiba/).fill('Gostaria de música baixa.');
  await expect(page.getByText('2 opções marcadas.')).toBeVisible();
  await expect(page.getByText('Há mudanças que ainda não foram salvas.')).toBeVisible();
  await page.getByRole('button', { name: 'Salvar plano' }).click();
  await expect(page.getByText('Plano de parto salvo.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Salvar plano' })).toBeDisabled();

  await page.reload();
  await expect(page.getByLabel('Desejo ter liberdade para movimentação.')).toBeChecked();
  await expect(page.getByLabel(/^Acompanhante no trabalho de parto/)).toHaveValue('Meu marido');
  await expect(page.getByLabel(/^Doula, parteira/)).toHaveValue('Doula Bia');
  await expect(page.getByText('2 opções marcadas.')).toBeVisible();
});

test('baixar o PDF salva o que está na tela; limpar pede confirmação', async ({ page }) => {
  await openPlan(page);
  await page.getByLabel('Desejo informações sobre o que vai acontecer/está acontecendo comigo durante o trabalho de parto.').check();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar o PDF do plano' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^plano-de-parto-gestante-\d{4}-\d{2}-\d{2}\.pdf$/);
  const fs = await import('node:fs/promises');
  const bytes = await fs.readFile((await download.path())!);
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
  await page.reload();
  await expect(page.getByText('1 opção marcada.')).toBeVisible(); // foi salvo junto

  await page.getByRole('button', { name: 'Limpar o plano' }).click();
  await expect(page.getByRole('dialog')).toContainText('serão apagados deste aparelho');
  await page.getByRole('dialog').getByRole('button', { name: 'Limpar' }).click();
  await expect(page.getByText('Plano de parto apagado.')).toBeVisible();
  await expect(page.getByText('Nenhuma opção marcada.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Limpar o plano' })).toBeDisabled();
});

test('o checklist da maternidade leva ao plano de parto', async ({ page }) => {
  await pregnant(page);
  await page.goto('/#/gestacao/checklist');
  await page.getByRole('link', { name: 'Abrir o plano de parto' }).click();
  await expect(page.getByRole('heading', { name: 'Plano de parto', level: 1 })).toBeVisible();
});

test('sem a gestação cadastrada a tela explica', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Plano');
  await page.goto('/#/plano-de-parto');
  await expect(page.getByText(/O plano de parto é da gestação/)).toBeVisible();
});

test('a tela passa no axe e cabe em 320 px, também com fonte larga', async ({ page }) => {
  await openPlan(page);
  await page.getByLabel(/^Acompanhante no trabalho de parto/).fill('Um acompanhante com um nome bem comprido para testar a quebra de linha');
  await page.getByLabel('Desejo ter liberdade para movimentação.').check();
  await page.setViewportSize({ width: 320, height: 640 });
  const run = async (where: string) => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
  };
  await run('plano');
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await run('plano, fonte larga');
});
