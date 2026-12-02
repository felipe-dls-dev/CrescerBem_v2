import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { dayOffset, freshStart } from './helpers';

// Relatórios de evolução (gráficos). Todos os dados são fictícios.

async function expectAccessible(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const problems = results.violations.map((v) => `[${where}] ${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(problems, problems.join('\n')).toEqual([]);
}

async function weight(page: Page, daysAgo: number, kg: string) {
  await page.goto(`/#/form/GROWTH?preset=WEIGHT&date=${dayOffset(-daysAgo)}`);
  await page.getByLabel('Valor (kg)').fill(kg);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Medida salva.')).toBeVisible();
}

async function doneAppointment(page: Page, daysAgo: number) {
  await page.goto(`/#/form/APPOINTMENT?date=${dayOffset(-daysAgo)}`);
  await page.getByLabel('Consulta ou especialidade').fill('Consulta de rotina');
  await page.getByRole('button', { name: 'Sim, foi realizada' }).click();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Consulta salva.')).toBeVisible();
}

test('evolução da mãe: peso por semana de gestação, consultas, remédios, sintomas e constância', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-120));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();

  // Sem registros ainda: a tela explica o que fazer.
  await page.getByRole('link', { name: 'Relatórios' }).click();
  await expect(page.getByRole('heading', { name: 'Relatórios', level: 1 })).toBeVisible();
  await expect(page.getByText('Ainda não há registros.')).toBeVisible();
  await expect(page.getByText(/Registre pelo menos 2 medidas de peso/)).toBeVisible();

  await weight(page, 110, '60,0');
  await weight(page, 60, '62,0');
  await weight(page, 10, '64,5');
  await doneAppointment(page, 100);
  await doneAppointment(page, 30);
  // Remédio já passou da hora e não foi marcado: aparece como "sem registro".
  await page.goto(`/#/form/MEDICATION?date=${dayOffset(-2)}`);
  await page.getByLabel(/^Nome do medicamento/).fill('Ácido fólico');
  await page.getByRole('button', { name: 'Salvar' }).click();

  await page.goto('/#/relatorio');
  await expect(page.getByRole('heading', { name: 'Seu peso na gestação' })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Gráfico de linha do seu peso, com 3 medidas, de 60,0 kg a 64,5 kg/ })).toBeVisible();
  await expect(page.getByText(/\+4,5 kg em 14 semanas/)).toBeVisible();
  await expect(page.getByText('2 de 7')).toBeVisible();
  await expect(page.getByRole('progressbar', { name: '2 de 7 consultas realizadas durante a gestação' })).toBeVisible();
  await expect(page.getByText('Quanto ganhar de peso é uma orientação da sua equipe de saúde')).toBeVisible();

  // Os mesmos dados em tabela, para quem não enxerga o gráfico.
  await page.getByText('Ver os dados em tabela').first().click();
  await expect(page.getByRole('table', { name: 'Peso por semana de gestação' })).toContainText('64,5');

  await expect(page.getByRole('heading', { name: 'Remédios' })).toBeVisible();
  await expectAccessible(page, 'evolucao-mae');

  // Período e abas.
  await page.getByRole('button', { name: 'Últimos 7 dias' }).click();
  await expect(page.getByText(`${dayOffset(-6).split('-').reverse().join('/')} a`)).toBeVisible();
  await page.getByRole('tab', { name: 'PDF' }).click();
  await expect(page.getByRole('button', { name: 'Gerar PDF' })).toBeVisible();
  await page.getByRole('tab', { name: 'Evolução' }).click();
  await expect(page.getByRole('heading', { name: 'Seu peso na gestação' })).toBeVisible();
});

test('evolução do bebê: seções comuns aparecem e o perfil escolhido muda os gráficos', async ({ page }) => {
  await freshStart(page);
  await page.goto('/#/form/BABY');
  await page.getByLabel(/^Nome ou apelido/).fill('Bebê Teste');
  await page.getByLabel(/^Data de nascimento/).fill(dayOffset(-60));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Bebê Teste tem')).toBeVisible();
  await page.goto('/#/relatorio');
  await expect(page.getByRole('heading', { name: 'Remédios' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Seu peso na gestação' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Seus registros por semana' })).toBeVisible();
  await expectAccessible(page, 'evolucao-bebe');
});
