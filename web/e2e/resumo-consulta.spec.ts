import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { clickSave, createBaby, dayOffset, freshStart, goTab } from './helpers';

// Resumo desde a última consulta: período automático, escolha da consulta de partida, PDF e dentro do formulário.
// Todos os dados são fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function doneAppointment(page: Page, daysAgo: number, title: string, guidance?: string) {
  await page.goto(`/#/form/APPOINTMENT?date=${dayOffset(-daysAgo)}`);
  await page.getByLabel('Consulta ou especialidade').fill(title);
  await page.getByRole('button', { name: 'Sim, foi realizada' }).click();
  if (guidance) await page.getByLabel('Orientações recebidas').fill(guidance);
  await clickSave(page);
}

async function weight(page: Page, daysAgo: number, kg: string) {
  await page.goto(`/#/form/GROWTH?preset=WEIGHT&date=${dayOffset(-daysAgo)}`);
  await page.getByLabel(/^(Peso|Valor) \(kg\)/).fill(kg);
  await clickSave(page);
  await expect(page.getByText('Medida salva.')).toBeVisible();
}

async function ask(page: Page, text: string) {
  await page.goto('/#/perguntas');
  await page.getByLabel(/^Pergunta/).first().fill(text);
  await page.getByRole('button', { name: 'Anotar', exact: true }).click();
  await expect(page.getByText(text, { exact: true })).toBeVisible();
}

const section = (page: Page, title: string) => page.locator('section.card', { has: page.getByRole('heading', { name: title, level: 3 }) });

test('sem consulta realizada, cobre os últimos 30 dias e explica; o atalho de Saúde leva até ele', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Resumo', dayOffset(-100));
  await goTab(page, 'Saúde');
  await page.getByRole('link', { name: /resumo desde a última consulta/i }).click();
  await expect(page.getByRole('heading', { name: 'Relatórios', level: 1 })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Consulta' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Resumo dos últimos 30 dias', level: 2 })).toBeVisible();
  await expect(section(page, 'Período')).toContainText('Nenhuma consulta realizada');
  await expect(section(page, 'Medidas')).toContainText('Nenhuma medida anotada depois da consulta.');
  await expect(page.getByLabel('Contar a partir da consulta')).toHaveCount(0);
});

test('com consulta realizada: mostra só o que veio depois, com as orientações, o ganho de peso e as perguntas', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Resumo', dayOffset(-100));
  await weight(page, 12, '5,000'); // antes da consulta
  await doneAppointment(page, 6, 'Pediatra', 'Vitamina D todo dia');
  await weight(page, 0, '5,300');
  await page.goto('/#/form/HEALTH_EVENT');
  await page.getByRole('button', { name: 'Cólica', exact: true }).click();
  await clickSave(page);
  await ask(page, 'Posso dar água?');

  await page.goto('/#/relatorio?aba=consulta');
  await expect(page.getByRole('heading', { name: 'Resumo desde a última consulta', level: 2 })).toBeVisible();
  await expect(page.getByText(/^Desde a consulta de \d{2}\/\d{2}\/\d{4} até hoje/)).toBeVisible();
  await expect(section(page, 'Na última consulta')).toContainText('Pediatra');
  await expect(section(page, 'Na última consulta')).toContainText('Orientações anotadas: Vitamina D todo dia');
  await expect(section(page, 'Medidas')).toContainText('Peso');
  await expect(section(page, 'Medidas')).toContainText('+300 g');
  await expect(section(page, 'Sintomas e temperatura')).toContainText('1 ocorrência anotada');
  await expect(section(page, 'Sintomas e temperatura')).toContainText('Cólica');
  await expect(section(page, 'Perguntas para a próxima consulta')).toContainText('Posso dar água?');
  await expect(section(page, 'Remédios')).toContainText('Nenhum remédio anotado');
  // Com uma só consulta feita, não há o que escolher.
  await expect(page.getByLabel('Contar a partir da consulta')).toHaveCount(0);
});

test('com duas consultas feitas, dá para contar a partir da mais antiga', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Resumo', dayOffset(-100));
  await doneAppointment(page, 20, 'Dermatologista');
  await doneAppointment(page, 5, 'Pediatra');
  await weight(page, 15, '4,800');
  await weight(page, 0, '5,300');
  await page.goto('/#/relatorio?aba=consulta');
  await expect(section(page, 'Na última consulta')).toContainText('Pediatra');
  // O peso de 15 dias atrás é "da consulta" para a de 5 dias atrás, então a diferença é de 4,800 para 5,300.
  await expect(section(page, 'Medidas')).toContainText('+500 g');
  const select = page.getByLabel('Contar a partir da consulta');
  await expect(select).toBeVisible();
  await select.selectOption({ label: `${dayOffset(-20).split('-').reverse().join('/')} - Dermatologista` });
  await expect(section(page, 'Na última consulta')).toContainText('Dermatologista');
  // Desde a consulta de 20 dias atrás não havia medida anterior para comparar: aparece "-" e as duas medidas são novas.
  await expect(section(page, 'Medidas')).not.toContainText('+500 g');
  await expect(section(page, 'Medidas')).toContainText('Na consulta: -');
});

test('baixa o PDF do resumo', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Ana-Júlia', dayOffset(-100));
  await doneAppointment(page, 6, 'Pediatra');
  await page.goto('/#/relatorio?aba=consulta');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar o PDF do resumo' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^resumo-consulta-bebe-ana-julia-\d{4}-\d{2}-\d{2}\.pdf$/);
  const fs = await import('node:fs/promises');
  const bytes = await fs.readFile((await download.path())!);
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
});

test('no formulário de uma consulta agendada, o resumo abre sem sair da tela', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Resumo', dayOffset(-100));
  await doneAppointment(page, 6, 'Pediatra', 'Vitamina D todo dia');
  await page.goto('/#/form/APPOINTMENT');
  await page.getByLabel('Consulta ou especialidade').fill('Retorno');
  const details = page.locator('details.section', { hasText: 'Resumo desde a última consulta' });
  await expect(details).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Na última consulta', level: 3 })).toHaveCount(0); // fechado: nada carregado
  await details.locator('summary').click();
  await expect(section(page, 'Na última consulta')).toContainText('Vitamina D todo dia');
  // O que a mãe já digitou continua lá.
  await expect(page.getByLabel('Consulta ou especialidade')).toHaveValue('Retorno');
  // Marcada como realizada, o resumo some (ela está registrando o que aconteceu, não se preparando).
  await page.getByRole('button', { name: 'Realizada', exact: true }).click();
  await expect(details).toHaveCount(0);
});

test('o perfil da mãe tem o próprio resumo, sem as seções do bebê', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await doneAppointment(page, 6, 'Pré-natal');
  await page.goto('/#/relatorio?aba=consulta');
  await expect(page.getByText(/^Mãe: /)).toBeVisible();
  await expect(section(page, 'Na última consulta')).toContainText('Pré-natal');
  await expect(page.getByRole('heading', { name: 'Fraldas', level: 3 })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Alimentação', level: 3 })).toHaveCount(0);
});

test('a tela passa no axe e cabe em 320 px, também com fonte larga', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Resumo com um nome bem comprido para testar', dayOffset(-100));
  await weight(page, 12, '5,000');
  await doneAppointment(page, 6, 'Consulta de puericultura com a pediatra', 'Vitamina D todo dia e retorno em um mês com exames de rotina');
  await weight(page, 0, '5,300');
  await page.goto('/#/form/HEALTH_EVENT');
  await page.getByRole('button', { name: 'Cólica', exact: true }).click();
  await clickSave(page);
  await ask(page, 'Posso dar água para o bebê depois dos seis meses de vida?');
  await page.goto('/#/relatorio?aba=consulta');
  await expect(section(page, 'Medidas')).toContainText('+300 g');
  await page.setViewportSize({ width: 320, height: 640 });
  const run = async () => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  };
  await run();
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await run();
});
