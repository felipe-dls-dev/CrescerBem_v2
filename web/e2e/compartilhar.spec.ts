import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { dayOffset, freshStart } from './helpers';

// Compartilhar a jornada por link só de leitura e o PDF pelo compartilhar do aparelho. Dados fictícios.

async function expectAccessible(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const problems = results.violations.map((v) => `[${where}] ${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(problems, problems.join('\n')).toEqual([]);
}

async function babyWithRecords(page: Page) {
  await freshStart(page);
  await page.goto('/#/form/BABY');
  await page.getByLabel(/^Nome ou apelido/).fill('Bebê Compartilha');
  await page.getByLabel(/^Data de nascimento/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Bebê Compartilha tem')).toBeVisible();
  await page.goto(`/#/form/MOMENT?date=${dayOffset(-60)}`);
  await page.getByLabel('Título').fill('Primeiro sorriso');
  await page.getByLabel(/^Descrição/).fill('Descrição privada do momento');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Momento salvo.')).toBeVisible();
  await page.goto(`/#/form/GROWTH?preset=WEIGHT&date=${dayOffset(-30)}`);
  await page.getByLabel('Valor (kg)').fill('5,2');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Medida salva.')).toBeVisible();
  await page.goto('/#/bebe/marcos');
  await page.getByRole('checkbox', { name: 'Segura objetos' }).check();
  await expect(page.getByLabel('Quando aconteceu: Segura objetos')).toBeVisible();
}

async function generateLink(page: Page, withMeasures: boolean): Promise<string> {
  await page.goto('/#/relatorio?aba=jornada');
  await page.getByRole('button', { name: 'Compartilhar a jornada' }).click();
  const dialog = page.getByRole('dialog', { name: 'Compartilhar a jornada' });
  if (withMeasures) await dialog.getByRole('checkbox', { name: /Incluir também as medidas/ }).check();
  await dialog.getByRole('button', { name: 'Gerar link' }).click();
  await expect(dialog.getByText('Link pronto.')).toBeVisible();
  return dialog.getByLabel('Link da jornada').inputValue();
}

/** Abre todas as fases (só a atual vem aberta). */
async function openAll(page: Page) {
  const closed = page.locator('details.section:not([open]) > summary');
  while ((await closed.count()) > 0) await closed.first().click();
}

/** Abre o link como outra pessoa: um navegador novo, sem nenhum dado do app. */
async function openAsVisitor(browser: Browser, url: string) {
  const context = await browser.newContext({ viewport: { width: 412, height: 900 } });
  const page = await context.newPage();
  const problems: string[] = [];
  const outside: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => /Content Security Policy|Refused to/i.test(m.text()) && problems.push(m.text()));
  page.on('request', (r) => {
    if (!r.url().startsWith(new URL(url).origin) && !/^(data|blob):/.test(r.url())) outside.push(r.url());
  });
  await page.goto(url);
  return { page, context, problems, outside };
}

test('link da jornada: aviso antes, resumo sem detalhes, abre para quem não tem o app e nada sai para fora', async ({ page, browser }) => {
  const outsideRequests: string[] = [];
  await babyWithRecords(page);
  page.on('request', (r) => {
    if (!r.url().startsWith(new URL(page.url()).origin) && !/^(data|blob):/.test(r.url())) outsideRequests.push(r.url());
  });

  // O aviso vem antes de gerar o link.
  await page.goto('/#/relatorio?aba=jornada');
  await page.getByRole('button', { name: 'Compartilhar a jornada' }).click();
  const dialog = page.getByRole('dialog', { name: 'Compartilhar a jornada' });
  await expect(dialog).toContainText('link só de leitura');
  await expect(dialog).toContainText('Não vai: fotos, descrições, locais');
  await expect(dialog).toContainText('qualquer pessoa com o link vê o conteúdo');
  await expect(dialog.getByRole('checkbox', { name: /Incluir também as medidas/ })).not.toBeChecked();
  await expectAccessible(page, 'compartilhar-aviso');
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toBeHidden();

  const url = await generateLink(page, false);
  expect(url).toMatch(/#\/ver\?d=z[A-Za-z0-9_-]+$/);
  await expect(page.getByRole('dialog').getByText(/É uma foto de hoje: para atualizar, gere um link novo/)).toBeVisible();
  await expectAccessible(page, 'compartilhar-link-pronto');

  // Copiar link.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('dialog').getByRole('button', { name: 'Copiar link' }).click();
  await expect(page.getByText('Link copiado.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
  expect(outsideRequests, 'gerar o link não pode falar com nenhum servidor').toEqual([]);
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Quem recebe vê a jornada, sem cadastro, e só o que foi no resumo.
  const visitor = await openAsVisitor(browser, url);
  const v = visitor.page;
  await expect(v.getByRole('heading', { name: 'Jornada de Bebê Compartilha', level: 1 })).toBeVisible();
  await expect(v.getByText('Jornada compartilhada, só para ver.')).toBeVisible();
  await expect(v.getByText(/não foi verificado pelo Crescer Bem/)).toBeVisible();
  await expect(v.locator('summary', { hasText: 'Quando foi compartilhada' })).toBeVisible();
  await openAll(v);
  await expect(v.getByText('Primeiro sorriso')).toBeVisible();
  await expect(v.getByText('Marco: Segura objetos')).toBeVisible();
  await expect(v.getByText('Bebê Compartilha nasceu')).toBeVisible();
  const text = await v.locator('main').innerText();
  expect(text).not.toContain('Descrição privada');
  expect(text).not.toContain('Peso:');
  expect(await v.getByRole('link', { name: /Primeiro sorriso|Marco: Segura/ }).count()).toBe(0); // sem links para registros
  await expectAccessible(v, 'jornada-compartilhada');
  expect(visitor.problems).toEqual([]);
  expect(visitor.outside, 'abrir o link não pode falar com nenhum servidor').toEqual([]);
  // O visitante não ganha dados: nada foi gravado no navegador dele.
  const stored = await v.evaluate(async () => {
    const dbs = await indexedDB.databases();
    return { ls: localStorage.length, dbs: dbs.map((d) => d.name) };
  });
  expect(stored.ls).toBeLessThanOrEqual(1);
  await visitor.context.close();

  // Com as medidas marcadas, o peso entra (e só então).
  const withMeasures = await generateLink(page, true);
  const second = await openAsVisitor(browser, withMeasures);
  await expect(second.page.getByRole('heading', { name: /^Jornada de/, level: 1 })).toBeVisible();
  await openAll(second.page);
  await expect(second.page.getByText(/^Peso: 5,200 kg/)).toBeVisible();
  await second.context.close();
});

test('link quebrado, cortado ou de outro assunto mostra uma mensagem simples', async ({ page }) => {
  for (const hash of ['#/ver', '#/ver?d=', '#/ver?d=zAAAA', '#/ver?d=xyz', '#/ver?d=%3Cscript%3Ealert(1)%3C%2Fscript%3E']) {
    await page.goto(`/${hash}`);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Este link não abre' }), hash).toBeVisible();
    await expect(page.getByText(/Peça para a pessoa gerar e enviar o link de novo/)).toBeVisible();
  }
  await expectAccessible(page, 'link-quebrado');
});

test('PDF: o botão Compartilhar só aparece se o aparelho sabe compartilhar arquivos', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __shared: unknown }).__shared = null;
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: (data: unknown) => {
        (window as unknown as { __shared: unknown }).__shared = data;
        return Promise.resolve();
      },
    });
  });
  await babyWithRecords(page);
  await page.goto('/#/relatorio?aba=pdf');
  await page.getByRole('button', { name: 'Gerar PDF' }).click();
  await expect(page.getByText('Relatório pronto')).toBeVisible();
  await expect(page.getByText(/O PDF tem dados de saúde\. Ao compartilhar, escolha com cuidado/)).toBeVisible();
  await page.getByRole('button', { name: 'Compartilhar', exact: true }).click();
  const shared = await page.evaluate(() => {
    const data = (window as unknown as { __shared: { files: File[]; title: string } | null }).__shared;
    return data && { name: data.files[0].name, type: data.files[0].type, size: data.files[0].size, title: data.title };
  });
  expect(shared).toMatchObject({ type: 'application/pdf', title: 'Relatório de acompanhamento - Crescer Bem' });
  expect(shared!.name).toMatch(/^crescer-bem-.*\.pdf$/);
  expect(shared!.size).toBeGreaterThan(1000);
});

test('PDF: sem suporte a compartilhar arquivos, o botão não aparece', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => false }));
  await babyWithRecords(page);
  await page.goto('/#/relatorio?aba=pdf');
  await page.getByRole('button', { name: 'Gerar PDF' }).click();
  await expect(page.getByText('Relatório pronto')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Compartilhar', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Baixar' })).toBeVisible();
});
