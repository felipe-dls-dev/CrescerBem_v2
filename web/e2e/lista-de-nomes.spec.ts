import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { dayOffset, freshStart } from './helpers';

// Lista de nomes: anotar, favoritar, editar, apagar e a votação do parceiro por link (dois aparelhos). Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function pregnant(page: Page) {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
}

async function newDevice(browser: Browser, page: Page): Promise<Page> {
  const viewport = page.viewportSize();
  const context = await browser.newContext({ baseURL: 'http://localhost:4173/', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', ...(viewport ? { viewport } : {}) });
  return context.newPage();
}

async function addName(page: Page, name: string, extra: { meaning?: string; origin?: string; note?: string } = {}) {
  await page.getByRole('button', { name: 'Novo nome' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/^Nome/).fill(name);
  if (extra.meaning) await dialog.getByLabel(/^Significado/).fill(extra.meaning);
  if (extra.origin) await dialog.getByLabel(/^Origem/).fill(extra.origin);
  if (extra.note) await dialog.getByLabel(/^Observação/).fill(extra.note);
  await dialog.getByRole('button', { name: 'Salvar' }).click();
}

const card = (page: Page, name: string) => page.locator('section.card', { has: page.getByRole('heading', { name: new RegExp(`^${name}`), level: 2 }) });

async function generateVote(page: Page, opts: { onlyFavorites?: boolean } = {}): Promise<string> {
  await page.goto('/#/nomes');
  await page.reload(); // começa com o aviso ainda não confirmado
  if (opts.onlyFavorites) await page.getByLabel('Mandar só os favoritos').check();
  const generate = page.getByRole('button', { name: 'Gerar link da votação' });
  await expect(generate).toBeDisabled();
  await page.getByLabel(/^Entendi e vou enviar só para quem eu quero/).check();
  await generate.click();
  await expect(page.getByText('Link pronto.')).toBeVisible();
  return page.locator('#pack-link').inputValue();
}

test('anotar, favoritar, editar e apagar nomes; o mesmo nome não entra duas vezes', async ({ page }) => {
  await pregnant(page);
  await page.getByRole('link', { name: /Lista de nomes/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Lista de nomes', level: 1 })).toBeVisible();
  await expect(page.getByText('Nenhum nome ainda.')).toBeVisible();

  await addName(page, 'Helena', { meaning: 'luz', origin: 'grega', note: 'nome da minha avó' });
  await addName(page, 'Cecília');
  await expect(card(page, 'Helena')).toContainText('Significado: luz');
  await expect(card(page, 'Helena')).toContainText('Origem: grega');
  await expect(card(page, 'Helena')).toContainText('Observação: nome da minha avó');

  // Repetido (sem acento nem maiúsculas) é recusado.
  await page.getByRole('button', { name: 'Novo nome' }).click();
  await page.getByRole('dialog').getByLabel(/^Nome/).fill('cecilia');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Esse nome já está na lista.')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();

  // Favorito sobe para o começo da lista.
  await page.getByRole('button', { name: /^Marcar como favorito.*Cecília/ }).click();
  await expect(page.locator('section.card h2').first()).toContainText('Cecília');
  await expect(card(page, 'Cecília')).toContainText('favorito');
  await expect(page.getByRole('button', { name: /^Favorito.*Cecília/ })).toHaveAttribute('aria-pressed', 'true');

  // Editar mantém o resto; apagar pede confirmação.
  await page.getByRole('button', { name: /^Editar Helena/ }).click();
  await page.getByRole('dialog').getByLabel(/^Nome/).fill('Helena Maria');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(card(page, 'Helena Maria')).toContainText('Significado: luz');
  await page.getByRole('button', { name: /^Apagar Helena Maria/ }).click();
  await expect(page.getByRole('dialog')).toContainText('sai da lista');
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar' }).click();
  await expect(page.getByText('Nome apagado.')).toBeVisible();
  await expect(card(page, 'Helena Maria')).toHaveCount(0);

  // Fica depois de recarregar.
  await page.reload();
  await expect(card(page, 'Cecília')).toBeVisible();
});

test('votação: o parceiro dá notas sem cadastro, devolve por link e a mãe confere e guarda só o que marcar', async ({ page, browser }) => {
  const outside: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith('http://localhost')) outside.push(r.url());
  });
  await pregnant(page);
  await page.goto('/#/nomes');
  await addName(page, 'Helena', { meaning: 'luz', origin: 'grega', note: 'nome da minha avó' });
  await addName(page, 'Cecília', { meaning: 'cega, em latim' });
  await page.getByRole('button', { name: /^Marcar como favorito.*Helena/ }).click();
  const link = await generateVote(page);

  // --- Parceiro: outro aparelho, sem cadastro ---
  const partner = await newDevice(browser, page);
  partner.on('request', (r) => {
    if (!r.url().startsWith('http://localhost')) outside.push(r.url());
  });
  await partner.goto(link);
  await expect(partner.getByRole('heading', { name: 'Lista de nomes', level: 1 })).toBeVisible();
  await expect(partner.getByText('Significado: luz')).toBeVisible();
  await expect(partner.getByText('Origem: grega')).toBeVisible();
  // O que é só da mãe não vai: observação e favorito.
  await expect(partner.getByText('nome da minha avó')).toHaveCount(0);
  await expect(partner.getByText(/favorito/i)).toHaveCount(0);

  await partner.getByRole('button', { name: '5 de 5 para Helena' }).click();
  await expect(partner.getByRole('button', { name: '5 de 5 para Helena' })).toHaveAttribute('aria-pressed', 'true');
  await partner.getByLabel('Uma frase sobre Helena (opcional)').fill('amei');
  await partner.getByRole('button', { name: '2 de 5 para Cecília' }).click();
  // As notas sobrevivem a recarregar.
  await partner.reload();
  await expect(partner.getByRole('button', { name: '5 de 5 para Helena' })).toHaveAttribute('aria-pressed', 'true');
  await expect(partner.getByLabel('Uma frase sobre Helena (opcional)')).toHaveValue('amei');
  await partner.getByLabel('Seu nome (opcional)').fill('Pai');
  await partner.getByRole('button', { name: 'Gerar link das notas' }).click();
  const back = await partner.locator('#pack-link').inputValue();
  expect(back).toContain('#/pacote?d=');

  // --- Mãe: cola o link, confere e guarda só a nota da Helena ---
  await page.goto('/#/nomes');
  await page.getByLabel('Link recebido').fill(back);
  await page.getByRole('button', { name: 'Abrir para conferir' }).click();
  await expect(page.getByRole('heading', { name: 'Notas de Pai', level: 1 })).toBeVisible();
  await expect(page.getByText(/Nada foi salvo ainda/)).toBeVisible();
  await expect(page.getByText('Este link não foi gerado neste aparelho')).toHaveCount(0);
  await page.getByLabel(/^Cecília: nota 2 de 5/).uncheck();
  await expect(page.getByRole('button', { name: 'Guardar 1 nota' })).toBeVisible();
  await page.getByRole('button', { name: 'Guardar 1 nota' }).click();
  await expect(page.getByText('1 nota guardada.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Lista de nomes', level: 1 })).toBeVisible();
  await expect(card(page, 'Helena')).toContainText('Nota do parceiro: 5 de 5');
  await expect(card(page, 'Helena')).toContainText('amei');
  await expect(card(page, 'Cecília')).not.toContainText('Nota do parceiro');

  // O mesmo link outra vez avisa e pede confirmação.
  await page.goto(back);
  await expect(page.getByText('Você já guardou as notas deste link.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Guardar \d+ notas?$/ })).toBeDisabled();
  await page.getByLabel('Quero guardar mesmo assim').check();
  await expect(page.getByRole('button', { name: /^Guardar \d+ notas?$/ })).toBeEnabled();

  expect(outside).toEqual([]);
  await partner.context().close();
});

test('só os favoritos vão no link; sem favoritos o app explica; nome que não está na lista não vira nota', async ({ page, browser }) => {
  await pregnant(page);
  await page.goto('/#/nomes');
  await addName(page, 'Helena');
  await addName(page, 'Cecília');
  await page.getByRole('button', { name: /^Marcar como favorito.*Cecília/ }).click();

  // Sem nenhum favorito marcado, "só os favoritos" avisa em vez de gerar.
  await page.goto('/#/nomes');
  await page.getByRole('button', { name: /^Favorito.*Cecília/ }).click(); // desmarca
  await page.getByLabel('Mandar só os favoritos').check();
  await page.getByLabel(/^Entendi e vou enviar/).check();
  await page.getByRole('button', { name: 'Gerar link da votação' }).click();
  await expect(page.getByText(/Marque pelo menos um nome como favorito/)).toBeVisible();

  await page.getByRole('button', { name: /^Marcar como favorito.*Cecília/ }).click();
  await page.getByRole('button', { name: 'Gerar link da votação' }).click();
  const link = await page.locator('#pack-link').inputValue();
  const partner = await newDevice(browser, page);
  await partner.goto(link);
  await expect(partner.getByRole('heading', { name: 'Cecília', level: 2 })).toBeVisible();
  await expect(partner.getByRole('heading', { name: 'Helena', level: 2 })).toHaveCount(0);
  await partner.context().close();

  // Apagou o nome depois de mandar: a nota dele aparece sem caixa de marcar.
  const full = await generateVote(page);
  const p2 = await newDevice(browser, page);
  await p2.goto(full);
  await p2.getByRole('button', { name: '4 de 5 para Helena' }).click();
  await p2.getByRole('button', { name: 'Gerar link das notas' }).click();
  const back = await p2.locator('#pack-link').inputValue();
  await p2.context().close();
  await page.goto('/#/nomes');
  await page.getByRole('button', { name: /^Apagar Helena/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar' }).click();
  await page.goto(back);
  await expect(page.getByText('Não pode ser guardada: esse nome não está na sua lista.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Guardar 0 notas$/ })).toBeDisabled();
});

test('no cadastro do nascimento os favoritos vêm como sugestão', async ({ page }) => {
  await pregnant(page);
  await page.goto('/#/nomes');
  await addName(page, 'Helena');
  await page.getByRole('button', { name: /^Marcar como favorito.*Helena/ }).click();
  await page.goto('/#/gestacao/nasceu');
  await expect(page.getByText('Nomes favoritos da sua lista')).toBeVisible();
  await page.getByRole('button', { name: 'Helena', exact: true }).click();
  await expect(page.getByLabel('Nome ou apelido do bebê')).toHaveValue('Helena');
});

test('sem a gestação cadastrada a tela explica; links ruins não abrem', async ({ page }) => {
  await freshStart(page);
  await page.goto('/#/nomes');
  await expect(page.getByText(/A lista de nomes é da gestação/)).toBeVisible();
  await page.goto('/#/pacote?d=zAAAA');
  await expect(page.getByRole('heading', { name: 'Este link não abre' })).toBeVisible();
});

test('as telas passam no axe e cabem em 320 px, também com fonte larga', async ({ page, browser }) => {
  await pregnant(page);
  await page.goto('/#/nomes');
  await addName(page, 'Maria Helena de Albuquerque e Silva Pereira', { meaning: 'um significado bem comprido para testar a quebra de linha em tela estreita', origin: 'origem comprida para testar', note: 'observação comprida só para testar' });
  await addName(page, 'Cecília');
  await page.getByRole('button', { name: /^Marcar como favorito.*Cecília/ }).click();
  const link = await generateVote(page);
  await page.setViewportSize({ width: 320, height: 640 });
  const check = async (p: Page, where: string) => {
    const results = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
  };
  await check(page, 'lista');
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await check(page, 'lista, fonte larga');

  const partner = await newDevice(browser, page);
  await partner.setViewportSize({ width: 320, height: 640 });
  await partner.goto(link);
  await partner.getByRole('button', { name: /^3 de 5 para Cecília/ }).click();
  await partner.getByRole('button', { name: 'Gerar link das notas' }).click();
  await expect(partner.locator('#pack-link')).toBeVisible();
  await check(partner, 'votação');
  await partner.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await check(partner, 'votação, fonte larga');
  const back = await partner.locator('#pack-link').inputValue();
  await partner.context().close();

  await page.goto(back);
  await expect(page.getByRole('heading', { name: /^Notas de / })).toBeVisible();
  await check(page, 'conferência');
});
