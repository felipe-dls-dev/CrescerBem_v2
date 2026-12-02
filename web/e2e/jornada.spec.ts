import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { dayOffset, freshStart, openSection } from './helpers';

// Jornada (linha do tempo da gestação ao primeiro ano). Todos os dados são fictícios.

async function expectAccessible(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const problems = results.violations.map((v) => `[${where}] ${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(problems, problems.join('\n')).toEqual([]);
}

async function weight(page: Page, daysAgo: number, kg: string) {
  await page.goto(`/#/form/GROWTH?preset=WEIGHT&date=${dayOffset(-daysAgo)}`);
  await page.getByLabel(/^(Peso|Valor) \(kg\)/).fill(kg);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Medida salva.')).toBeVisible();
}

async function moment(page: Page, daysAgo: number, title: string) {
  await page.goto(`/#/form/MOMENT?date=${dayOffset(-daysAgo)}`);
  await page.getByLabel('Título').fill(title);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Momento salvo.')).toBeVisible();
}

test('jornada da mãe: trimestres, marcos, registros com a semana de gestação e entrada pela tela Gestação', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-120));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await weight(page, 100, '58,0'); // 3 semanas de gestação: 1º trimestre
  await weight(page, 10, '62,0'); // 15 semanas e meia: 2º trimestre
  await moment(page, 5, 'Primeiro chute');

  // Entrada pela tela Gestação.
  await page.goto('/#/gestacao');
  await page.getByRole('link', { name: 'Ver a jornada' }).click();
  await expect(page.getByRole('tab', { name: 'Jornada', selected: true })).toBeVisible();

  // 17 semanas e 1 dia: a fase atual é o 2º trimestre e está aberta.
  await expect(page.locator('summary', { hasText: '2º trimestre' })).toContainText('Você está aqui');
  await expect(page.getByText('Começa o 2º trimestre')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Peso: 62,000 kg' })).toHaveAttribute('href', /#\/form\/GROWTH\?id=\d+/);
  await expect(page.getByRole('link', { name: 'Primeiro chute' })).toBeVisible();
  await expect(page.locator('details.section[open]').getByText(/semanas e \d+ dias? de gestação/).first()).toBeVisible();
  await expectAccessible(page, 'jornada-mae');

  // O 1º trimestre guarda o começo.
  await openSection(page, '1º trimestre');
  await expect(page.getByText('Começo da gestação')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Peso: 58,000 kg' })).toBeVisible();

  // O 3º trimestre guarda o que ainda vem, marcado como previsto.
  await openSection(page, '3º trimestre');
  await expect(page.getByText('Data provável do parto').first()).toBeVisible();
  await expect(page.getByText(/previsto/).first()).toBeVisible();
  await expect(page.getByText('Remédios, sintomas e a alimentação do dia a dia ficam em Evolução')).toBeVisible();
  await expectAccessible(page, 'jornada-mae-aberta');
});

test('jornada do bebê: nascimento, meses de vida, medidas e momentos; e a gestação antes do nascimento', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-280));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();

  // O bebê nasceu há 70 dias: a gestação tinha 210 dias nesse dia (30 semanas).
  await page.goto('/#/gestacao/nasceu');
  await page.getByLabel(/^Nome ou apelido do bebê/).fill('Bebê Jornada');
  await page.getByLabel(/^Data de nascimento/).fill(dayOffset(-70));
  await page.getByRole('button', { name: 'Cadastrar e começar' }).click();
  await expect(page.getByText('Bebê Jornada tem')).toBeVisible();
  await weight(page, 70, '3,4');
  await weight(page, 3, '5,9');
  await moment(page, 60, 'Primeiro sorriso');

  await page.goto('/#/bebe');
  await page.getByRole('link', { name: 'Ver a jornada' }).click();
  await expect(page.getByRole('tab', { name: 'Jornada', selected: true })).toBeVisible();

  // 70 dias = 2 meses e 9 dias: fase atual é o 3º mês.
  await expect(page.locator('summary', { hasText: '3º mês' })).toContainText('Você está aqui');
  await expect(page.getByRole('link', { name: 'Peso: 5,900 kg' })).toBeVisible();
  await expectAccessible(page, 'jornada-bebe');

  await openSection(page, 'Nascimento e 1º mês');
  await expect(page.getByText('Bebê Jornada nasceu')).toBeVisible();
  await expect(page.getByText('Com 30 semanas de gestação.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Peso: 3,400 kg' })).toBeVisible();
  await expect(page.getByText('dia do nascimento')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Primeiro sorriso' })).toBeVisible();

  // A gestação de onde ele nasceu vem antes, só com os marcos.
  await openSection(page, 'Gestação');
  await expect(page.getByText('Começo da gestação')).toBeVisible();
  await expect(page.getByText('Começa o 3º trimestre')).toBeVisible();
  await expectAccessible(page, 'jornada-bebe-completa');

  // Pelo seletor de perfil, a mãe vê o nascimento do bebê na jornada dela e a data provável não aparece.
  await page.getByLabel('Perfil', { exact: true }).selectOption({ label: 'Você (mãe)' });
  await openSection(page, 'Depois do nascimento');
  await expect(page.getByText('Nascimento de Bebê Jornada')).toBeVisible();
  await expect(page.getByText('Data provável do parto')).toHaveCount(0);
});
