import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { dayOffset, freshStart, goTab, middayToday } from './helpers';

// Exercício do assoalho pélvico: cronômetro guiado com os tempos que a mãe digitar. Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function openPelvic(page: Page) {
  await page.clock.install({ time: middayToday() });
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await goTab(page, 'Saúde');
  await page.getByRole('link', { name: /Assoalho pélvico/ }).click();
  await expect(page.getByRole('heading', { name: 'Assoalho pélvico', level: 1 })).toBeVisible();
}

async function setTimes(page: Page, t: { contract: string; relax: string; reps: string; sets: string; rest: string }) {
  await page.getByLabel('Contrair, em segundos').fill(t.contract);
  await page.getByLabel('Relaxar, em segundos').fill(t.relax);
  await page.getByLabel('Repetições por série').fill(t.reps);
  await page.getByLabel('Séries', { exact: true }).fill(t.sets);
  await page.getByLabel('Descanso entre as séries, em segundos').fill(t.rest);
  await page.getByRole('button', { name: 'Salvar os tempos' }).click();
}

test('sem tempos digitados não dá para começar; o app não traz tempos prontos nem ensina a técnica', async ({ page }) => {
  await openPelvic(page);
  await expect(page.getByText(/não traz tempos recomendados nem ensina como fazer o exercício/)).toBeVisible();
  await expect(page.getByText(/Digite os tempos combinados com a sua equipe/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Começar a sessão' })).toHaveCount(0);
  await expect(page.getByLabel('Contrair, em segundos')).toHaveValue('');
  await expect(page.getByLabel('Repetições por série')).toHaveValue('');
});

test('tempos fora do limite ou vazios são recusados, campo a campo', async ({ page }) => {
  await openPelvic(page);
  await setTimes(page, { contract: '0', relax: '61', reps: '', sets: '2,5', rest: '301' });
  await expect(page.getByText(/Use um número inteiro de 1 a 60/).first()).toBeVisible();
  await expect(page.getByText(/Use um número inteiro de 1 a 50/)).toBeVisible();
  await expect(page.getByText(/Use um número inteiro de 1 a 20/)).toBeVisible();
  await expect(page.getByText(/Use um número inteiro de 0 a 300/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Começar a sessão' })).toHaveCount(0);
});

test('sessão guiada: contraia, relaxe, repita; ao terminar vira um registro do dia', async ({ page }) => {
  await openPelvic(page);
  await setTimes(page, { contract: '2', relax: '1', reps: '2', sets: '1', rest: '0' });
  await expect(page.getByText('Tempos salvos.')).toBeVisible();
  await expect(page.getByText(/1 série de 2 repetições: contrair 2 s e relaxar 1 s/)).toBeVisible();
  await expect(page.getByText('Nenhuma sessão hoje.')).toBeVisible();

  await page.getByRole('button', { name: 'Começar a sessão' }).click();
  await expect(page.getByTestId('pelvic-phase')).toHaveText('Contraia');
  await expect(page.getByText('Série 1 de 1 · repetição 1 de 2', { exact: true })).toBeVisible();
  await page.clock.runFor(2100);
  await expect(page.getByTestId('pelvic-phase')).toHaveText('Relaxe');
  await page.clock.runFor(1000);
  await expect(page.getByTestId('pelvic-phase')).toHaveText('Contraia');
  await expect(page.getByText('Série 1 de 1 · repetição 2 de 2', { exact: true })).toBeVisible();
  await page.clock.runFor(3500);
  await expect(page.getByText('Sessão terminada e salva.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Começar a sessão' })).toBeVisible();
  await expect(page.getByText('1 sessão hoje.')).toBeVisible();

  // Os tempos ficam depois de recarregar.
  await page.reload();
  await expect(page.getByLabel('Contrair, em segundos')).toHaveValue('2');
  await expect(page.getByText('1 sessão hoje.')).toBeVisible();
});

test('terminar antes salva o que foi feito; cancelar não salva nada', async ({ page }) => {
  await openPelvic(page);
  await setTimes(page, { contract: '5', relax: '5', reps: '10', sets: '3', rest: '30' });
  await page.getByRole('button', { name: 'Começar a sessão' }).click();
  await page.clock.runFor(3000);
  await page.getByRole('button', { name: 'Cancelar sem salvar' }).click();
  await expect(page.getByText('Nenhuma sessão hoje.')).toBeVisible();
  await page.getByRole('button', { name: 'Começar a sessão' }).click();
  await page.clock.runFor(8000);
  await page.getByRole('button', { name: 'Terminar agora e salvar' }).click();
  await expect(page.getByText('Sessão terminada e salva.')).toBeVisible();
  await expect(page.getByText('1 sessão hoje.')).toBeVisible();
});

test('só no perfil da mãe', async ({ page }) => {
  await freshStart(page);
  await page.goto('/#/assoalho-pelvico');
  await expect(page.getByText(/O exercício do assoalho pélvico é do seu perfil/)).toBeVisible();
});

test('a tela passa no axe e cabe em 320 px, também com fonte larga, parada e durante a sessão', async ({ page }) => {
  await openPelvic(page);
  await setTimes(page, { contract: '5', relax: '5', reps: '10', sets: '3', rest: '30' });
  await page.setViewportSize({ width: 320, height: 640 });
  const run = async (where: string) => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
  };
  await run('parada');
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await run('parada, fonte larga');
  await page.getByRole('button', { name: 'Começar a sessão' }).click();
  await expect(page.getByTestId('pelvic-phase')).toBeVisible();
  await run('durante a sessão, fonte larga');
});
