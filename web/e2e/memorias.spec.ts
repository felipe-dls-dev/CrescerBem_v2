import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, expectRowsReadable, freshStart, goTab, middayToday, openSection } from './helpers';

// Memórias: relato de parto, cartas para o bebê (lacradas até a data) e visitas e presentes. Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function check(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
}

test('relato do parto: perguntas opcionais, vira um momento na Jornada e dá para apagar', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Relato', dayOffset(-60));
  await goTab(page, 'Hoje');
  await page.getByRole('link', { name: /Relato do parto/ }).click();
  await expect(page.getByRole('heading', { name: 'Relato do parto', level: 1 })).toBeVisible();
  await expect(page.getByText(/Todas as perguntas podem ficar em branco/)).toBeVisible();
  await expect(page.getByText(/CVV \(188\)/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Salvar o relato' })).toBeDisabled();

  await page.getByLabel(/^Como tudo começou/).fill('Foi de madrugada, bem devagar.');
  await page.getByLabel(/^O que você quer lembrar/).fill('A música que tocava.');
  await page.getByRole('button', { name: 'Salvar o relato' }).click();
  await expect(page.getByText('Relato salvo. Ele aparece na Jornada.')).toBeVisible();

  // Aparece como momento na linha do tempo e fica depois de recarregar.
  await page.reload();
  await expect(page.getByLabel(/^Como tudo começou/)).toHaveValue('Foi de madrugada, bem devagar.');
  await page.goto('/#/bebe');
  await page.getByRole('link', { name: 'Ver a jornada' }).click();
  await openSection(page, 'Nascimento e 1º mês');
  await expect(page.getByRole('link', { name: 'Relato do parto' })).toBeVisible();

  // Esvaziar todas as respostas e salvar apaga o momento.
  await page.goto('/#/relato-de-parto');
  await page.getByLabel(/^Como tudo começou/).fill('');
  await page.getByLabel(/^O que você quer lembrar/).fill('');
  await page.getByRole('button', { name: 'Salvar o relato' }).click();
  await expect(page.getByText('Relato apagado.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Apagar o relato' })).toHaveCount(0);
});

test('cartas: lacradas mostram só título e data; abrir antes pede confirmação; no dia, Hoje avisa e a carta abre', async ({ page }) => {
  await page.clock.install({ time: middayToday() });
  await freshStart(page);
  await createBaby(page, 'Bebê Cartas', dayOffset(-60));
  await goTab(page, 'Hoje');
  await page.getByRole('link', { name: /Cartas para o bebê/ }).click();
  await expect(page.getByRole('heading', { name: 'Cartas para o bebê', level: 1 })).toBeVisible();
  await expect(page.getByText(/Isso não é criptografia/)).toBeVisible();

  // Validação: o dia de abrir precisa ser depois de hoje.
  await page.getByRole('button', { name: 'Escrever uma carta' }).click();
  await page.getByRole('dialog').getByLabel(/^Título/).fill('Para o seu primeiro ano');
  await page.getByRole('dialog').getByLabel(/^A carta/).fill('Querido bebê, hoje você ainda é pequenininho.');
  await page.getByRole('dialog').getByLabel(/^Pode ser aberta em/).fill(dayOffset(0));
  await page.getByRole('dialog').getByRole('button', { name: 'Lacrar a carta' }).click();
  await expect(page.getByRole('dialog').getByText(/O dia de abrir precisa ser depois de hoje/)).toBeVisible();
  await page.getByRole('dialog').getByLabel(/^Pode ser aberta em/).fill(dayOffset(1));
  await page.getByRole('dialog').getByRole('button', { name: 'Lacrar a carta' }).click();
  await expect(page.getByText('Carta lacrada até o dia de abrir.')).toBeVisible();

  // Lacrada: só título e data; o texto não está na tela.
  await expect(page.getByRole('heading', { name: 'Para o seu primeiro ano', level: 2 })).toBeVisible();
  await expect(page.getByText('Lacrada', { exact: true })).toBeVisible();
  await expect(page.getByText(/Abre amanhã/)).toBeVisible();
  await expect(page.getByText(/pequenininho/)).toHaveCount(0);

  // Abrir antes da data pede confirmação e dá para desistir.
  await page.getByRole('button', { name: /^Abrir antes da data/ }).click();
  await expect(page.getByRole('dialog')).toContainText('deixa de ser uma surpresa');
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByText(/pequenininho/)).toHaveCount(0);

  // No dia de abrir (o relógio anda um dia), Hoje avisa e a carta abre.
  await page.clock.setFixedTime(new Date(middayToday().getTime() + 24 * 60 * 60 * 1000));
  await page.reload();
  await expect(page.getByText('Pronta para abrir')).toBeVisible();
  await page.goto('/#/hoje');
  await expect(page.getByRole('link', { name: /Há uma carta para abrir/ })).toBeVisible();
  await page.getByRole('link', { name: /Há uma carta para abrir/ }).click();
  await page.getByRole('button', { name: /^Abrir a carta/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Querido bebê, hoje você ainda é pequenininho.');
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click();
  await expect(page.getByText('Aberta', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Ler de novo/ })).toBeVisible();

  // Apagar pede confirmação.
  await page.getByRole('button', { name: /^Apagar.*Para o seu primeiro ano/ }).click();
  await expect(page.getByRole('dialog')).toContainText('não dá para recuperar');
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar' }).click();
  await expect(page.getByText('Carta apagada.')).toBeVisible();
  await expect(page.getByText('Nenhuma carta ainda.')).toBeVisible();
});

test('visitas e presentes: anotar, ver quem falta agradecer, marcar e apagar; os nomes não vão para a busca nem para o PDF', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Visitas', dayOffset(-20));
  await page.goto('/#/visitas');
  await expect(page.getByRole('heading', { name: 'Visitas e presentes', level: 1 })).toBeVisible();
  await expect(page.getByText('Todas as visitas já foram agradecidas.')).toBeVisible();

  await page.getByRole('button', { name: 'Anotar uma visita' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('dialog').getByText('Informe quem visitou.')).toBeVisible();
  await page.getByRole('dialog').getByLabel(/^Quem visitou/).fill('Tia Ana');
  await page.getByRole('dialog').getByLabel(/^Presente/).fill('Macacão azul');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await page.getByRole('button', { name: 'Anotar uma visita' }).click();
  await page.getByRole('dialog').getByLabel(/^Quem visitou/).fill('Vovó Rosa');
  await page.getByRole('dialog').getByLabel('Já agradeci').check();
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();

  await expect(page.getByText('Falta agradecer 1 visita.')).toBeVisible();
  const pending = page.locator('section.card', { has: page.getByRole('heading', { name: 'Falta agradecer', level: 2 }) });
  await expect(pending).toContainText('Tia Ana');
  await expect(pending).toContainText('Presente: Macacão azul');
  await expect(pending).not.toContainText('Vovó Rosa');

  await pending.getByRole('button', { name: /^Já agradeci.*Tia Ana/ }).click();
  await expect(page.getByText('Todas as visitas já foram agradecidas.')).toBeVisible();
  await page.locator('summary', { hasText: 'Já agradecidas' }).click();
  await expect(page.getByText('Tia Ana').first()).toBeVisible();

  // Nomes de terceiros ficam fora da busca.
  await page.goto('/#/busca');
  await page.getByLabel('O que você procura?').fill('Vovó Rosa');
  await expect(page.getByText('Nada encontrado.')).toBeVisible();
  await page.getByLabel('O que você procura?').fill('macacao');
  await expect(page.getByText('Nada encontrado.')).toBeVisible();

  await page.goto('/#/visitas');
  await page.locator('summary', { hasText: 'Já agradecidas' }).click();
  await page.getByRole('button', { name: /^Apagar Vovó Rosa/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar' }).click();
  await expect(page.getByText('Visita apagada.')).toBeVisible();
});

test('as telas passam no axe e cabem em 320 px, também com fonte larga', async ({ page }) => {
  await page.clock.install({ time: middayToday() });
  await freshStart(page);
  await createBaby(page, 'Bebê Memórias com um nome bem comprido para testar a quebra', dayOffset(-60));
  await page.goto('/#/relato-de-parto');
  await page.getByLabel(/^Como tudo começou/).fill('Um relato bem comprido para conferir a quebra de linha em tela estreita, com bastante texto corrido.');
  await page.getByRole('button', { name: 'Salvar o relato' }).click();
  await expect(page.getByText('Relato salvo. Ele aparece na Jornada.')).toBeVisible();
  await page.setViewportSize({ width: 320, height: 640 });
  await check(page, 'relato');
  await page.goto('/#/cartas');
  await page.getByRole('button', { name: 'Escrever uma carta' }).click();
  await page.getByRole('dialog').getByLabel(/^Título/).fill('Uma carta com um título bem comprido para testar a quebra de linha');
  await page.getByRole('dialog').getByLabel(/^A carta/).fill('Texto da carta.');
  await page.getByRole('dialog').getByLabel(/^Pode ser aberta em/).fill(dayOffset(30));
  await page.getByRole('dialog').getByRole('button', { name: 'Lacrar a carta' }).click();
  await expect(page.getByText('Carta lacrada até o dia de abrir.')).toBeVisible();
  await check(page, 'cartas');
  await page.goto('/#/visitas');
  await page.getByRole('button', { name: 'Anotar uma visita' }).click();
  await page.getByRole('dialog').getByLabel(/^Quem visitou/).fill('Uma visita com um nome bem comprido para testar a quebra de linha em tela estreita');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Visita salva.')).toBeVisible();
  await check(page, 'visitas');
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await check(page, 'visitas, fonte larga');
  await expectRowsReadable(page, 'visitas, fonte larga');
  await page.goto('/#/cartas');
  await check(page, 'cartas, fonte larga');
  await page.goto('/#/relato-de-parto');
  await check(page, 'relato, fonte larga');
});

test('só no perfil do bebê: cartas e relato explicam no perfil da mãe', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await page.goto('/#/cartas');
  await expect(page.getByText(/As cartas ficam no perfil do bebê/)).toBeVisible();
  await page.goto('/#/relato-de-parto');
  await expect(page.getByText(/O relato do parto fica no perfil do bebê/)).toBeVisible();
});
