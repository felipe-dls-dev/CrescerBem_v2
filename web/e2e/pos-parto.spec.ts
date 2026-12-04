import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { dayOffset, freshStart, goTab } from './helpers';

// Pós-parto: o que a Caderneta Brasileira da Gestante diz, as duas consultas sugeridas e o dia do pós-parto. Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function pregnant(page: Page, daysAgo = 270) {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-daysAgo));
  await page.getByLabel(/^Como você quer ser chamada/).fill('Mãe Teste');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
}

async function giveBirth(page: Page, opts: { visits?: boolean } = {}) {
  await page.goto('/#/gestacao/nasceu');
  await page.getByLabel(/^Nome ou apelido do bebê/).fill('Bebê Pós');
  const visits = page.getByLabel('Marcar as duas consultas do pós-parto para mim');
  await expect(visits).toBeChecked(); // vem marcada
  if (opts.visits === false) await visits.uncheck();
  await page.getByRole('button', { name: 'Cadastrar e começar' }).click();
  await expect(page.getByText('Bebê Pós nasceu hoje')).toBeVisible();
}

async function asMother(page: Page) {
  await page.getByLabel('Perfil ativo').selectOption({ label: 'Mãe Teste (mãe)' });
}

test('ao registrar o nascimento, as duas consultas de pós-parto da caderneta entram na agenda da mãe, com datas para ajustar', async ({ page }) => {
  await pregnant(page);
  await giveBirth(page);
  await asMother(page);
  await goTab(page, 'Saúde');
  await page.getByRole('tab', { name: 'Consultas' }).click();
  await expect(page.getByText('Consulta do pós-parto (primeira semana)')).toBeVisible();
  await expect(page.getByText('Consulta do pós-parto (cerca de 30 dias)')).toBeVisible();
  await page.getByRole('link', { name: /Consulta do pós-parto \(primeira semana\)/ }).click();
  await expect(page.getByLabel(/^Motivo/)).toHaveValue(/planejamento reprodutivo/);
});

test('dá para não marcar as consultas', async ({ page }) => {
  await pregnant(page);
  await giveBirth(page, { visits: false });
  await asMother(page);
  await goTab(page, 'Saúde');
  await page.getByRole('tab', { name: 'Consultas' }).click();
  await expect(page.getByText(/Consulta do pós-parto/)).toHaveCount(0);
});

test('Hoje da mãe mostra o dia do pós-parto e leva ao conteúdo da caderneta, com os sinais de alerta e o 192', async ({ page }) => {
  await pregnant(page);
  await giveBirth(page);
  await asMother(page);
  await goTab(page, 'Hoje');
  await expect(page.getByRole('link', { name: /Pós-parto: dia 1/ })).toBeVisible();
  await page.getByRole('link', { name: /Pós-parto: dia 1/ }).click();
  await expect(page.getByRole('heading', { name: 'Pós-parto', level: 1 })).toBeVisible();
  await expect(page.getByText('Dia 1 do pós-parto.')).toBeVisible();
  await expect(page.getByText(/em torno de 30 dias após o parto/)).toBeVisible();

  await expect(page.getByRole('heading', { name: 'Sinais para procurar um serviço de saúde agora', level: 2 })).toBeVisible();
  await expect(page.getByText(/Febre \(temperatura igual ou maior a 37,8 °C\)/)).toBeVisible();
  await expect(page.getByText(/Dor, calor ou inchaço em uma das pernas, especialmente na panturrilha/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ligar para o SAMU (192)' })).toHaveAttribute('href', 'tel:192');

  // Os outros blocos abrem e trazem o texto da caderneta.
  await page.locator('summary', { hasText: 'Amamentação' }).click();
  await expect(page.getByText(/Pedir ajuda não é sinal de fracasso|pedir ajuda não é sinal de fracasso/i)).toBeVisible();
  await page.locator('summary', { hasText: 'Emoções e saúde mental' }).click();
  await expect(page.getByText(/Baby blues: caracteriza-se por tristeza leve/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'CVV 188: apoio emocional' })).toHaveAttribute('href', 'tel:188');
  await page.locator('summary', { hasText: 'Planejamento sexual e reprodutivo' }).click();
  await expect(page.getByText(/Métodos reversíveis de longa duração/)).toBeVisible();
  // O app não diagnostica.
  await expect(page.getByText(/você tem depress/i)).toHaveCount(0);

  // Os atalhos de registro levam às telas que já existem.
  await page.getByRole('link', { name: 'Temperatura', exact: true }).click();
  await expect(page.getByRole('heading', { name: /temperatura/i }).first()).toBeVisible();
});

test('depois de 60 dias a linha de Hoje some, mas o conteúdo continua em Saúde; antes do parto a tela serve de leitura', async ({ page }) => {
  await pregnant(page, 100);
  await goTab(page, 'Saúde');
  await page.getByRole('link', { name: /^Pós-parto/ }).click();
  await expect(page.getByRole('heading', { name: 'Pós-parto', level: 1 })).toBeVisible();
  await expect(page.getByText(/Dá para ler antes e consultar quando precisar/)).toBeVisible();
  await expect(page.getByText(/Dia \d+ do pós-parto/)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Sinais para procurar um serviço de saúde agora' })).toBeVisible();
});

test('o sono da mãe: a mesma tela do sono, sem metas, com o maior sono de uma vez e um texto de apoio', async ({ page }) => {
  await pregnant(page, 100);
  await page.goto('/#/sono');
  await expect(page.getByText(/Quando você dormir, toque em/)).toBeVisible();
  await page.getByRole('link', { name: 'Registrar sono' }).click();
  await page.getByLabel('Data em que dormiu').fill(dayOffset(-1));
  await page.getByLabel('Hora em que dormiu').fill('22:00');
  await page.getByLabel('Data em que acordou').fill(dayOffset(0));
  await page.getByLabel('Hora em que acordou').fill('02:00');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: 'Sono', level: 1 })).toBeVisible();
  await expect(page.getByText(/maior sono de uma vez: 4 h/)).toBeVisible();
  await expect(page.getByText(/sem metas/)).toBeVisible();
  await expect(page.getByText(/pedir ajuda não é fraqueza/)).toBeVisible();
  await expect(page.getByText(/Converse com o pediatra/)).toHaveCount(0);
  await page.goto('/#/saude');
  await expect(page.getByRole('link', { name: /Meu sono/ })).toBeVisible();
});

test('a tela passa no axe e cabe em 320 px, também com fonte larga', async ({ page }) => {
  await pregnant(page);
  await giveBirth(page);
  await asMother(page);
  await page.goto('/#/pos-parto');
  for (const title of ['O que é comum nos primeiros dias', 'Amamentação', 'Emoções e saúde mental', 'Plano de pós-parto', 'Planejamento sexual e reprodutivo']) await page.locator('summary', { hasText: title }).click();
  await page.setViewportSize({ width: 320, height: 640 });
  const run = async (where: string) => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
  };
  await run('pós-parto');
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await run('pós-parto, fonte larga');
});
