import { expect, test, type Page } from '@playwright/test';
import { createBaby, freshStart } from './helpers';

// Transições: a tela nova entra com a direção certa e as seções abrem e fecham com a altura animada. Os testes olham o que o
// navegador decidiu animar (animação CSS e transições), e não o tempo, para não depender da velocidade da máquina.

const screen = (page: Page) => page.locator('main .screen');
const animationName = (page: Page) => screen(page).evaluate((el) => getComputedStyle(el).animationName);

// No Playwright 1.49 a preferência de movimento vai em contextOptions (não existe `reducedMotion` direto em `use`).
test.describe('com animações ligadas', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  test('a tela nova entra pela direção certa: avançar, voltar e trocar de aba', async ({ page }) => {
    await freshStart(page);
    await createBaby(page);
    const nav = page.getByRole('navigation', { name: 'Principal' });

    // Entre abas: só esmaece e sobe um pouco.
    await nav.getByRole('link', { name: 'Calendário' }).click();
    await expect(page).toHaveURL(/#\/calendario$/);
    await expect(screen(page)).toHaveAttribute('data-motion', 'swap');
    expect(await animationName(page)).toContain('screen-rise');

    // De uma aba para uma tela aberta a partir dela: avança.
    await page.goto('/#/sono');
    await expect(page.getByRole('heading', { name: 'Sono', level: 1 })).toBeVisible();
    await expect(screen(page)).toHaveAttribute('data-motion', 'forward');
    expect(await animationName(page)).toContain('screen-from-right');

    // Do botão voltar do aparelho para a aba: volta.
    await page.goBack();
    await expect(page).toHaveURL(/#\/calendario$/);
    await expect(screen(page)).toHaveAttribute('data-motion', 'back');
    expect(await animationName(page)).toContain('screen-from-left');
  });

  test('um formulário avança e, ao voltar, a tela anterior volta', async ({ page }) => {
    await freshStart(page);
    await createBaby(page);
    await page.getByRole('button', { name: 'Registrar', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: /^Momento/ }).click();
    await expect(page).toHaveURL(/#\/form\/MOMENT/);
    await expect(screen(page)).toHaveAttribute('data-motion', 'forward');
    await page.goBack();
    await expect(page).toHaveURL(/#\/hoje$/);
    await expect(screen(page)).toHaveAttribute('data-motion', 'back');
  });

  test('a primeira carga não anima, nem ao atualizar a página', async ({ page }) => {
    await freshStart(page);
    await createBaby(page);
    await page.goto('/#/saude');
    await page.reload();
    await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Saúde' })).toHaveAttribute('aria-current', 'page');
    await expect(screen(page)).toHaveAttribute('data-motion', 'none');
    expect(await animationName(page)).toBe('none');
  });

  test('a seção anima a altura ao abrir e ao fechar, e termina no estado certo', async ({ page }) => {
    await freshStart(page);
    await createBaby(page);
    const details = page.locator('details.section').first();
    const summary = details.locator('summary');
    await expect(details).not.toHaveAttribute('open', '');

    // Só há animação em navegador com `interpolate-size` e `::details-content`; nos outros a seção abre de uma vez (como antes)
    // e o teste só confere o estado final.
    const supported = await page.evaluate(() => CSS.supports('interpolate-size', 'allow-keywords') && CSS.supports('selector(::details-content)'));
    // Lê o estilo na mesma tarefa do clique: uma transição recém-começada ainda está no valor de partida; sem animação, já está no final.
    const toggleAndRead = () =>
      details.evaluate((el) => {
        el.querySelector('summary')!.click();
        const content = getComputedStyle(el, '::details-content');
        return { height: parseFloat(content.blockSize), contentVisibility: content.contentVisibility, natural: el.querySelector('.body')!.getBoundingClientRect().height };
      });

    const opening = await toggleAndRead();
    if (supported) expect(opening.height).toBeLessThan(opening.natural / 2); // começou fechada e vai crescendo
    await expect(details).toHaveAttribute('open', '');
    // Termina aberta, com a altura natural e sem cortar o foco (o overflow volta a "visible").
    await expect.poll(() => details.evaluate((el) => getComputedStyle(el, '::details-content').overflow)).toBe('visible');
    await expect(details.locator('.body')).toBeVisible();

    const closing = await toggleAndRead();
    // Ao fechar, o conteúdo continua à mostra enquanto a altura diminui, e só então some.
    if (supported) expect(closing.contentVisibility).toBe('visible');
    await expect(details).not.toHaveAttribute('open', '');
    await expect(details.locator('.body')).toBeHidden();
    await expect.poll(() => details.evaluate((el) => getComputedStyle(el, '::details-content').contentVisibility)).toBe('hidden');
  });

  test('o teclado abre e fecha a seção como antes (Enter e Espaço)', async ({ page }) => {
    await freshStart(page);
    await createBaby(page);
    const details = page.locator('details.section').first();
    await details.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(details).toHaveAttribute('open', '');
    await expect(details.locator('.body')).toBeVisible();
    await page.keyboard.press('Space');
    await expect(details).not.toHaveAttribute('open', '');
    await expect(details.locator('.body')).toBeHidden();
  });

  test('a folha "Registrar" sobe ao abrir', async ({ page }) => {
    await freshStart(page);
    await createBaby(page);
    await page.getByRole('button', { name: 'Registrar', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((el) => getComputedStyle(el).animationName)).toBe('sheet-in');
  });
});

test.describe('com "reduzir movimento" ligado no aparelho', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('nada anima: a tela aparece direto, a seção abre e fecha de uma vez e a folha não sobe', async ({ page }) => {
    await freshStart(page);
    await createBaby(page);
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Calendário' }).click();
    await expect(page).toHaveURL(/#\/calendario$/);
    expect(await animationName(page)).toBe('none');

    await page.goto('/#/hoje');
    const details = page.locator('details.section').first();
    const toggleAndRead = () =>
      details.evaluate((el) => {
        el.querySelector('summary')!.click();
        const content = getComputedStyle(el, '::details-content');
        return { height: parseFloat(content.blockSize), contentVisibility: content.contentVisibility, natural: el.querySelector('.body')!.getBoundingClientRect().height };
      });
    // Na mesma tarefa do clique a seção já está no estado final: aberta, com a altura inteira; fechada, com o conteúdo oculto.
    const opening = await toggleAndRead();
    expect(opening.height).toBeGreaterThan(0);
    expect(opening.height).toBeCloseTo(opening.natural, 0);
    expect((await toggleAndRead()).contentVisibility).toBe('hidden');

    await page.getByRole('button', { name: 'Registrar', exact: true }).click();
    expect(await page.getByRole('dialog').evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
  });
});
