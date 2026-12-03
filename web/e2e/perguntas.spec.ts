import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { clickSave, createBaby, dayOffset, freshStart, goTab, register } from './helpers';

// Perguntas para a consulta: anotar, lembrar em Hoje e na consulta, responder, reabrir e apagar. Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function ask(page: Page, text: string) {
  await page.getByLabel(/^Pergunta/).first().fill(text);
  await page.getByRole('button', { name: 'Anotar', exact: true }).click();
}

async function openQuestions(page: Page) {
  await goTab(page, 'Saúde');
  await page.getByRole('link', { name: /Perguntas para a consulta/ }).click();
  await expect(page.getByRole('heading', { name: 'Perguntas para a consulta', level: 1 })).toBeVisible();
}

test('anotar, editar, responder, voltar para em aberto e apagar com confirmação', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Pergunta', dayOffset(-100));
  await goTab(page, 'Saúde');
  await expect(page.getByRole('link', { name: /Perguntas para a consulta/ })).toContainText('Anote as dúvidas');
  await page.getByRole('link', { name: /Perguntas para a consulta/ }).click();
  await expect(page.getByText('Nenhuma pergunta em aberto.')).toBeVisible();

  await ask(page, 'Posso dar água?');
  await ask(page, 'Quando começar a papinha?');
  await expect(page.getByText('Posso dar água?', { exact: true })).toBeVisible();
  await expect(page.getByText('Quando começar a papinha?', { exact: true })).toBeVisible();

  // Editar.
  await page.getByRole('button', { name: 'Editar: Posso dar água?' }).click();
  await page.getByRole('dialog').getByLabel(/^Pergunta/).fill('Posso dar água depois dos 6 meses?');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Posso dar água depois dos 6 meses?', { exact: true })).toBeVisible();

  // Responder: resposta vazia é recusada; com texto, vai para "Respondidas".
  await page.getByRole('button', { name: 'Responder: Quando começar a papinha?' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Digite a resposta.')).toBeVisible();
  await page.getByRole('dialog').getByLabel(/^Resposta/).fill('Aos 6 meses, com o pediatra.');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Respondidas (1)')).toBeVisible();
  await page.locator('summary', { hasText: 'Respondidas (1)' }).click();
  await expect(page.getByText('Aos 6 meses, com o pediatra.')).toBeVisible();

  // Voltar para em aberto apaga a resposta.
  await page.getByRole('button', { name: 'Voltar para em aberto: Quando começar a papinha?' }).click();
  await expect(page.getByRole('button', { name: 'Responder: Quando começar a papinha?' })).toBeVisible();
  await expect(page.getByText('Respondidas (1)')).toHaveCount(0);

  // Apagar pede confirmação.
  await page.getByRole('button', { name: 'Apagar: Quando começar a papinha?' }).click();
  await expect(page.getByRole('dialog')).toContainText('serão apagadas deste aparelho');
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar' }).click();
  await expect(page.getByText('Pergunta apagada.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Responder: Quando começar a papinha?' })).toHaveCount(0);
});

test('Hoje lembra as perguntas e, com consulta marcada para hoje, manda levá-las', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Pergunta', dayOffset(-100));
  const card = () => page.locator('section.card', { has: page.getByRole('heading', { name: 'Perguntas para a consulta', level: 2 }) });
  await goTab(page, 'Hoje');
  await expect(card()).toContainText('Anote as dúvidas quando elas surgirem');

  await page.goto('/#/perguntas');
  await ask(page, 'Posso dar água?');
  await ask(page, 'Tem problema o chupeta?');
  await page.goto('/#/hoje');
  await expect(card()).toContainText('2 perguntas para a consulta');
  await expect(card()).toContainText('Posso dar água?');
  await expect(card()).not.toContainText('Hoje tem consulta');

  // Uma consulta agendada para hoje (mais tarde) muda o aviso.
  await register(page, /^Consulta/);
  await page.getByLabel('Consulta ou especialidade').fill('Pediatra');
  await page.getByLabel(/^Horário/).fill('23:30');
  await clickSave(page);
  await goTab(page, 'Hoje');
  await expect(card()).toContainText('Hoje tem consulta. Leve estas perguntas:');
});

test('na consulta realizada, as respostas anotadas respondem as perguntas em aberto', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Pergunta', dayOffset(-100));
  await page.goto('/#/perguntas');
  await ask(page, 'Posso dar água?');
  await ask(page, 'E o chá?');

  await page.goto('/#/form/APPOINTMENT');
  await page.getByLabel('Consulta ou especialidade').fill('Pediatra');
  // Agendada: as perguntas aparecem só como lembrete, sem campos de resposta.
  await expect(page.getByRole('heading', { name: 'Suas perguntas' })).toBeVisible();
  await expect(page.getByText('Leve estas perguntas.')).toBeVisible();
  await expect(page.getByLabel(/^Resposta:/)).toHaveCount(0);
  // Realizada: aparecem os campos.
  await page.getByRole('button', { name: 'Realizada', exact: true }).click();
  await page.getByLabel('Resposta: Posso dar água?').fill('Só depois dos 6 meses.');
  await clickSave(page);

  await page.goto('/#/perguntas');
  await expect(page.getByText('Respondidas (1)')).toBeVisible();
  await page.locator('summary', { hasText: 'Respondidas (1)' }).click();
  await expect(page.getByText('Só depois dos 6 meses.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Responder: E o chá?' })).toBeVisible(); // a outra continua em aberto
});

test('o perfil da mãe tem as próprias perguntas', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await openQuestions(page);
  await ask(page, 'Posso viajar de avião?');
  await expect(page.getByText('Posso viajar de avião?', { exact: true })).toBeVisible();
});

test('a tela e o cartão passam no axe e cabem em 320 px, também com fonte larga', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Pergunta', dayOffset(-100));
  await page.goto('/#/perguntas');
  await ask(page, 'Uma pergunta bem comprida para conferir a quebra de linha em telas estreitas e com fonte larga?');
  await ask(page, 'Outra dúvida');
  await page.getByRole('button', { name: /^Responder: Outra dúvida/ }).click();
  await page.getByRole('dialog').getByLabel(/^Resposta/).fill('Resposta anotada.');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await page.setViewportSize({ width: 320, height: 640 });
  const run = async () => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  };
  await run();
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await run();
  await page.goto('/#/hoje');
  await run();
});
