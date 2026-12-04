import { expect, type Page } from '@playwright/test';

/** Data "AAAA-MM-DD" daqui a [days] dias (negativo = no passado), no fuso do navegador de teste. */
export function dayOffset(days: number): string {
  // O fuso é fixo (igual ao timezoneId do playwright.config): o relógio do Node
  // no CI é UTC e, depois das 21h em Brasília, "hoje" divergiria do navegador.
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const [y, m, dia] = hoje.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1, dia + days));
  return d.toISOString().slice(0, 10);
}

/**
 * Meio-dia de hoje no fuso do navegador de teste (São Paulo, UTC-3). Os testes que andam com o relógio começam aqui para que
 * 90 minutos ou 2 horas depois ainda seja o mesmo dia, seja qual for a hora em que o teste roda.
 */
export function middayToday(): Date {
  return new Date(`${dayOffset(0)}T12:00:00-03:00`);
}

/**
 * Abre o app com os dados limpos. Todos os dados usados nos testes são fictícios.
 * Por padrão os tours guiados (do bebê e da gestação) ficam como já vistos, para não cobrir as telas dos outros testes;
 * use { tour: true } para ver o app como uma pessoa que acabou de chegar.
 */
export async function freshStart(page: Page, opts: { tour?: boolean } = {}): Promise<void> {
  await page.goto('/');
  await page.evaluate(async (keepTour) => {
    localStorage.clear();
    if (!keepTour) {
      localStorage.setItem('crescerbem.tour', 'done');
      localStorage.setItem('crescerbem.tour.gestacao', 'done');
    }
    const dbs = await indexedDB.databases();
    await Promise.all(dbs.map((d) => new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase(d.name!);
      req.onsuccess = req.onerror = req.onblocked = () => resolve();
    })));
  }, opts.tour === true);
  await page.goto('/#/hoje');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Boas-vindas ao Crescer Bem' })).toBeVisible();
}

/** Cadastra um bebê fictício pelo formulário. */
export async function createBaby(page: Page, name = 'Bebê Teste', birth = dayOffset(-40), opts: { vaccines?: boolean } = {}): Promise<void> {
  await page.getByRole('link', { name: 'Cadastrar bebê' }).first().click();
  await page.getByLabel(/^Nome ou apelido/).fill(name);
  await page.getByLabel(/^Data de nascimento/).fill(birth);
  if (opts.vaccines === false) await page.getByLabel('Adicionar calendário de vacinas sugerido').uncheck();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(`${name} tem`)).toBeVisible();
}

/** Abre uma seção recolhida (<details>) pelo título. */
export async function openSection(page: Page, title: string): Promise<void> {
  const summary = page.locator('summary', { hasText: title }).first();
  const details = summary.locator('xpath=..');
  if ((await details.getAttribute('open')) === null) await summary.click();
}

export async function goTab(page: Page, label: string): Promise<void> {
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: label }).click();
}

export async function register(page: Page, label: string | RegExp): Promise<void> {
  await page.getByRole('button', { name: 'Registrar', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: label }).click();
}

/**
 * Clica em Salvar e espera o formulário voltar à tela anterior. Navegar antes disso faria o "voltar" do formulário
 * desfazer a navegação do teste. Compara com a URL do próprio formulário (e não com "qualquer formulário"), porque a
 * tela anterior também pode ser um formulário.
 */
export async function clickSave(page: Page): Promise<void> {
  const formUrl = page.url();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page).not.toHaveURL(formUrl);
}

/**
 * Nenhuma linha de lista pode ficar com o texto espremido (largura quase zero) por causa dos botões ao lado: com fonte larga, o
 * nome sumia da tela e o axe não percebe. Os botões devem passar para baixo do texto.
 */
export async function expectRowsReadable(page: Page, where: string): Promise<void> {
  const widths = await page.locator('.row .headline').evaluateAll((els) => els.filter((e) => e.getClientRects().length > 0).map((e) => Math.round(e.getBoundingClientRect().width)));
  expect(widths.length, `${where}: não há linhas para conferir`).toBeGreaterThan(0);
  expect(Math.min(...widths), `${where}: texto da linha espremido`).toBeGreaterThan(60);
}
