import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { clickSave, createBaby, dayOffset, freshStart } from './helpers';

// Modo babá: a mãe gera o link, a cuidadora abre (sem cadastro) e anota, devolve por outro link e a mãe confere e importa.
// Dois navegadores separados (dois "aparelhos"). Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

/** Um segundo aparelho: sem nenhum dado do Crescer Bem. */
async function newDevice(browser: Browser, page: Page): Promise<Page> {
  const viewport = page.viewportSize();
  const context = await browser.newContext({ baseURL: 'http://localhost:4173/', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', ...(viewport ? { viewport } : {}) });
  return context.newPage();
}

async function motherSetup(page: Page) {
  await freshStart(page);
  await createBaby(page, 'Bebê Babá', dayOffset(-120));
  await page.goto('/#/form/FEEDING?preset=SOLID_MEAL');
  await page.getByLabel('O que foi oferecido?').fill('Banana');
  await clickSave(page);
  await page.goto('/#/form/MEDICATION');
  await page.getByLabel('Nome do medicamento').fill('Vitamina D');
  await page.getByLabel('Horário previsto').fill('23:30');
  await clickSave(page);
  await page.goto('/#/alergias');
  await page.getByRole('button', { name: 'Alimento', exact: true }).click();
  await page.getByLabel(/^Nome/).fill('Ovo');
  await page.getByLabel(/^Reação/).fill('manchas na pele');
  await page.getByRole('button', { name: 'Adicionar' }).click();
  await expect(page.getByText('Alimento · reação: manchas na pele')).toBeVisible();
}

async function generateLink(page: Page, note: string): Promise<string> {
  await page.goto('/#/modo-baba');
  await expect(page.getByRole('heading', { name: 'Modo babá', level: 1 })).toBeVisible();
  const generate = page.getByRole('button', { name: 'Gerar link' });
  await expect(generate).toBeDisabled(); // antes de ler o aviso e confirmar
  await page.getByLabel('Recado (opcional)').fill(note);
  await page.getByLabel(/^Entendi e vou enviar só para quem cuida/).check();
  await generate.click();
  await expect(page.getByText('Link pronto.')).toBeVisible();
  const url = await page.locator('#pack-link').inputValue();
  expect(url).toContain('#/pacote?d=');
  // O QR code leva o mesmo link (feito no aparelho).
  await page.getByRole('button', { name: 'Mostrar o QR code' }).click();
  await expect(page.getByRole('img', { name: /^QR code do link/ })).toBeVisible();
  // Esconder recolhe o QR code (some da tela e do leitor de tela) e mostrar de novo traz ele de volta.
  await page.getByRole('button', { name: 'Esconder o QR code' }).click();
  await expect(page.getByRole('button', { name: 'Mostrar o QR code' })).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('img', { name: /^QR code do link/ })).toBeHidden();
  await page.getByRole('button', { name: 'Mostrar o QR code' }).click();
  await expect(page.getByRole('img', { name: /^QR code do link/ })).toBeVisible();
  return url;
}

test('da mãe para a cuidadora e de volta: a mãe confere e só entra o que ela marcar', async ({ page, browser }) => {
  const outside: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith('http://localhost')) outside.push(r.url());
  });
  await motherSetup(page);
  const link = await generateLink(page, 'A mamadeira fica na geladeira.');

  // --- Cuidadora: outro aparelho, sem cadastro ---
  const nanny = await newDevice(browser, page);
  nanny.on('request', (r) => {
    if (!r.url().startsWith('http://localhost')) outside.push(r.url());
  });
  await nanny.goto(link);
  await expect(nanny.getByRole('heading', { name: 'Cuidando de Bebê Babá', level: 1 })).toBeVisible();
  await expect(nanny.getByText('A mamadeira fica na geladeira.')).toBeVisible();
  await expect(nanny.getByRole('heading', { name: 'Alergias', level: 2 })).toBeVisible();
  await expect(nanny.getByText('Ovo', { exact: true })).toBeVisible();
  await expect(nanny.getByText(/manchas na pele/)).toBeVisible();
  await expect(nanny.getByRole('heading', { name: 'Remédios de hoje', level: 2 })).toBeVisible();
  await expect(nanny.getByText('23:30 · Vitamina D')).toBeVisible();
  await expect(nanny.getByRole('link', { name: /Emergência: ligar para o SAMU/ })).toHaveAttribute('href', 'tel:192');
  await nanny.locator('summary', { hasText: 'O que foi anotado antes' }).click();
  await expect(nanny.getByText(/Comida · Banana/)).toBeVisible();

  await nanny.getByRole('button', { name: /^Dei/ }).click();
  await expect(nanny.getByText('Você anotou que deu.')).toBeVisible();
  await nanny.getByRole('button', { name: 'Mamou no peito', exact: true }).click();
  await nanny.getByLabel('Quantos minutos (opcional)').fill('12');
  await nanny.getByRole('dialog').getByRole('button', { name: 'Anotar' }).click();
  await nanny.getByRole('button', { name: 'Trocou a fralda', exact: true }).click();
  await nanny.getByRole('dialog').getByLabel('Cocô').check();
  await nanny.getByRole('dialog').getByRole('button', { name: 'Anotar' }).click();
  await nanny.getByRole('button', { name: 'Dormiu', exact: true }).click();
  await nanny.getByLabel('Começou às').fill('00:10');
  await nanny.getByLabel('Terminou às').fill('00:40');
  await nanny.getByRole('dialog').getByRole('button', { name: 'Anotar' }).click();
  await expect(nanny.getByText('Mamou no peito · 12 min', { exact: true })).toBeVisible();
  await expect(nanny.getByText('Fralda: xixi e cocô', { exact: true })).toBeVisible();
  await expect(nanny.getByText('Remédio dado: Vitamina D', { exact: true })).toBeVisible();

  // As anotações sobrevivem a recarregar a página (ficam só neste aparelho).
  await nanny.reload();
  await expect(nanny.getByText('Mamou no peito · 12 min', { exact: true })).toBeVisible();

  await nanny.getByLabel('Seu nome (opcional)').fill('Tia Ana');
  await nanny.getByLabel('Recado para a mãe (opcional)').fill('Ele dormiu bem.');
  await nanny.getByRole('button', { name: 'Gerar link para devolver' }).click();
  await expect(nanny.locator('#pack-link')).toBeVisible();
  const back = await nanny.locator('#pack-link').inputValue();
  expect(back).toContain('#/pacote?d=');
  expect(back).not.toBe(link);

  // --- Mãe: cola o link recebido, confere e importa só parte ---
  await page.goto('/#/modo-baba');
  await page.getByLabel('Link recebido').fill(back);
  await page.getByRole('button', { name: 'Abrir para conferir' }).click();
  await expect(page.getByRole('heading', { name: 'Anotações de Tia Ana', level: 1 })).toBeVisible();
  await expect(page.getByText('Ele dormiu bem.')).toBeVisible();
  await expect(page.getByText('Este link não foi gerado neste aparelho')).toHaveCount(0); // foi gerado aqui
  await expect(page.getByText(/Nada foi salvo ainda/)).toBeVisible();
  // Ainda nada gravado: sem fraldas.
  await page.getByLabel(/Fralda: xixi e cocô/).uncheck();
  await expect(page.getByRole('button', { name: 'Importar 3 anotações' })).toBeVisible();
  await page.getByRole('button', { name: 'Importar 3 anotações' }).click();
  await expect(page.getByText('3 anotações importadas para Bebê Babá.')).toBeVisible();

  await page.goto('/#/fraldas');
  await expect(page.getByText('Nenhuma troca registrada neste dia.')).toBeVisible();
  await page.goto('/#/sono');
  await expect(page.getByText(/das 00:10 às 00:40/)).toBeVisible();
  await page.goto('/#/saude');
  await page.getByRole('tab', { name: 'Medicações' }).click();
  await expect(page.getByText('Histórico (1)')).toBeVisible();

  // Importar o mesmo link outra vez avisa e pede confirmação.
  await page.goto(back);
  await expect(page.getByText('Você já importou este link.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Importar \d+ anotações?$/ })).toBeDisabled();
  await page.getByLabel('Quero importar mesmo assim').check();
  await expect(page.getByRole('button', { name: /^Importar \d+ anotações?$/ })).toBeEnabled();

  expect(outside).toEqual([]);
  await nanny.context().close();
});

test('links quebrados, cortados ou de outra coisa não abrem e não gravam nada', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Babá', dayOffset(-120));
  for (const bad of ['zAAAA', 'j', 'jeyJ2IjoxfQ', 'x!y']) {
    await page.goto(`/#/pacote?d=${bad}`);
    await expect(page.getByRole('heading', { name: 'Este link não abre' })).toBeVisible();
  }
  await page.goto('/#/pacote');
  await expect(page.getByRole('heading', { name: 'Este link não abre' })).toBeVisible();
  await page.goto('/#/modo-baba');
  await page.getByLabel('Link recebido').fill('isso não é um link');
  await page.getByRole('button', { name: 'Abrir para conferir' }).click();
  await expect(page.getByText(/não parece um link do Crescer Bem/)).toBeVisible();
});

test('quem recebe a devolução sem ter cadastrado o bebê é avisado', async ({ page, browser }) => {
  await motherSetup(page);
  const link = await generateLink(page, '');
  const nanny = await newDevice(browser, page);
  await nanny.goto(link);
  await nanny.getByRole('button', { name: 'Trocou a fralda', exact: true }).click();
  await nanny.getByRole('dialog').getByRole('button', { name: 'Anotar' }).click();
  await nanny.getByRole('button', { name: 'Gerar link para devolver' }).click();
  const back = await nanny.locator('#pack-link').inputValue();
  // Este aparelho (da cuidadora) não tem bebê: a tela pede o cadastro antes de importar.
  await nanny.goto(back);
  await expect(nanny.getByText('Para importar, cadastre o bebê neste aparelho primeiro.')).toBeVisible();
  await nanny.context().close();
});

test('o perfil da mãe explica que o modo babá é do bebê', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await page.goto('/#/modo-baba');
  await expect(page.getByText(/O modo babá é para o bebê/)).toBeVisible();
});

test('o resumo só leva o que foi escolhido: sem marcar nada, a cuidadora não vê remédios, alergias nem mamadas', async ({ page, browser }) => {
  await motherSetup(page);
  await page.goto('/#/modo-baba');
  for (const label of [/^Últimas mamadas e refeições/, /^Últimos sonos/, /^Remédios agendados para hoje/, /^Alergias/]) await page.getByLabel(label).uncheck();
  await page.getByLabel(/^Entendi e vou enviar/).check();
  await page.getByRole('button', { name: 'Gerar link' }).click();
  const link = await page.locator('#pack-link').inputValue();
  const nanny = await newDevice(browser, page);
  await nanny.goto(link);
  await expect(nanny.getByRole('heading', { name: 'Cuidando de Bebê Babá', level: 1 })).toBeVisible();
  for (const title of ['Alergias', 'Remédios de hoje']) await expect(nanny.getByRole('heading', { name: title, level: 2 })).toHaveCount(0);
  await expect(nanny.locator('summary', { hasText: 'O que foi anotado antes' })).toHaveCount(0);
  await expect(nanny.getByText('Ovo')).toHaveCount(0);
  await nanny.context().close();
});

test('as telas passam no axe e cabem em 320 px, também com fonte larga', async ({ page, browser }) => {
  await motherSetup(page);
  const link = await generateLink(page, 'Recado bem comprido para testar a quebra de linha em tela estreita, com bastante texto corrido.');
  await page.setViewportSize({ width: 320, height: 640 });
  const check = async (p: Page, where: string) => {
    const results = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
  };
  await check(page, 'mãe (gerar)');
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await check(page, 'mãe (gerar), fonte larga');

  const nanny = await newDevice(browser, page);
  await nanny.setViewportSize({ width: 320, height: 640 });
  await nanny.goto(link);
  await expect(nanny.getByRole('heading', { name: 'Cuidando de Bebê Babá', level: 1 })).toBeVisible();
  await nanny.locator('summary', { hasText: 'O que foi anotado antes' }).click();
  await nanny.getByRole('button', { name: 'Trocou a fralda', exact: true }).click();
  await nanny.getByRole('dialog').getByRole('button', { name: 'Anotar' }).click();
  await nanny.getByRole('button', { name: 'Gerar link para devolver' }).click();
  await expect(nanny.locator('#pack-link')).toBeVisible();
  await check(nanny, 'cuidadora');
  await nanny.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await check(nanny, 'cuidadora, fonte larga');
  const back = await nanny.locator('#pack-link').inputValue();
  await nanny.context().close();

  await page.goto(back);
  await expect(page.getByRole('heading', { name: /^Anotações de / })).toBeVisible();
  await check(page, 'mãe (conferir)');
});
