import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { dayOffset, freshStart } from './helpers';

// Medidas das consultas de pré-natal: pressão arterial, altura uterina e batimentos do bebê. Dados fictícios.

async function expectAccessible(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const problems = results.violations.map((v) => `[${where}] ${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(problems, problems.join('\n')).toEqual([]);
}

async function pressure(page: Page, daysAgo: number, high: string, low: string) {
  await page.goto(`/#/form/GROWTH?preset=BLOOD_PRESSURE&date=${dayOffset(-daysAgo)}`);
  await page.getByLabel(/^Pressão máxima/).fill(high);
  await page.getByLabel(/^Pressão mínima/).fill(low);
  await page.getByRole('button', { name: 'Salvar' }).click();
}

async function simple(page: Page, preset: string, daysAgo: number, value: string) {
  await page.goto(`/#/form/GROWTH?preset=${preset}&date=${dayOffset(-daysAgo)}`);
  await page.getByLabel(/^Valor \(/).fill(value);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Medida salva.')).toBeVisible();
}

test('mãe registra pressão, altura uterina e batimentos; vê os gráficos, a Jornada e o PDF', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-150));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();

  // Pressão: dois campos, validação e aviso de digitação.
  await page.goto(`/#/form/GROWTH?preset=BLOOD_PRESSURE`);
  await expect(page.getByRole('button', { name: 'Pressão arterial', exact: true })).toBeVisible();
  await expectAccessible(page, 'form-pressao');
  await page.getByLabel(/^Pressão máxima/).fill('110');
  await page.getByLabel(/^Pressão mínima/).fill('120');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('alert').first()).toContainText('A pressão mínima precisa ser menor que a máxima');
  await page.getByLabel(/^Pressão máxima/).fill('12');
  await page.getByLabel(/^Pressão mínima/).fill('8');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('dialog')).toContainText('cmHg');
  await page.getByRole('dialog').getByRole('button', { name: 'Corrigir' }).click();

  // Pressões normais: salvam direto, sem aviso.
  await pressure(page, 100, '112', '72');
  await expect(page.getByText('Medida salva.')).toBeVisible();
  await pressure(page, 60, '118', '76');
  await expect(page.getByText('Medida salva.')).toBeVisible();

  // Pressão alta: salva e mostra a orientação do Ministério da Saúde.
  await pressure(page, 3, '146', '94');
  const alert = page.getByRole('dialog', { name: 'Pressão alta na gestação' });
  await expect(alert).toBeVisible();
  await expect(alert).toContainText('Medida salva.');
  await expect(alert).toContainText('140 × 90 mmHg');
  await expect(alert).toContainText('buscar atendimento imediatamente');
  await expect(alert).toContainText('192 (SAMU)');
  await expectAccessible(page, 'aviso-pressao-alta');
  await alert.getByRole('button', { name: 'Entendi' }).click();

  await simple(page, 'UTERINE_HEIGHT', 90, '20');
  await simple(page, 'UTERINE_HEIGHT', 5, '26');
  await simple(page, 'FETAL_HEART_RATE', 90, '150');
  await simple(page, 'FETAL_HEART_RATE', 5, '138');

  // Gráficos na aba Evolução.
  await page.goto('/#/relatorio');
  await expect(page.getByRole('heading', { name: 'Medidas das consultas' })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Gráfico de linha de pressão arterial, com 3 medidas, de 112\/72 mmHg a 146\/94 mmHg/ })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Gráfico de linha de altura uterina, com 2 medidas, de 20,0 cm a 26,0 cm/ })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Gráfico de linha de batimentos do bebê, com 2 medidas, de 150 bpm a 138 bpm/ })).toBeVisible();
  await expect(page.getByText(/A última pressão registrada está em 140 × 90 mmHg ou mais/)).toBeVisible();
  await expect(page.getByText('A faixa clara marca de 120 a 160 batimentos por minuto')).toBeVisible();
  await expect(page.getByText(/O último valor está entre 120 e 160 batimentos por minuto/)).toBeVisible();
  await expect(page.getByText('As linhas tracejadas marcam 140 e 90 mmHg')).toBeVisible();
  await page.getByText('Ver os dados em tabela').first().click();
  await expect(page.getByRole('table', { name: /^Pressão arterial por semana de gestação/ })).toContainText('146/94');
  await expectAccessible(page, 'evolucao-prenatal');

  // Jornada: as medidas aparecem com a pressão no formato máxima/mínima.
  await page.goto('/#/relatorio?aba=jornada');
  await expect(page.locator('details.section[open]').getByRole('link', { name: 'Pressão arterial: 146/94 mmHg' })).toBeVisible();

  // PDF com os gráficos das medidas (precisa gerar sem erro).
  await page.goto('/#/relatorio?aba=pdf');
  await page.getByRole('button', { name: 'Gerar PDF' }).click();
  await expect(page.getByText('Relatório pronto')).toBeVisible();
});
