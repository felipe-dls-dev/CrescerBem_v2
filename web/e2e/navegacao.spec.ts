import { expect, test, type Page } from '@playwright/test';
import { createBaby, freshStart } from './helpers';

// Menu inferior: Relatórios é uma aba (com a pílula de aba atual) e cabe em telas estreitas.

const KNOWN_FONT = 'Arial, "Liberation Sans", Helvetica, sans-serif';
const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

/**
 * Mede com uma fonte conhecida (Arial; no Linux, a Liberation Sans, de mesma medida), porque a fonte padrão do
 * sistema muda de máquina para máquina: o texto precisa caber inteiro. Com uma fonte bem larga (Verdana) o texto
 * da aba pode virar reticências (veja .nav-label), mas nunca invadir a aba vizinha nem criar rolagem horizontal.
 */
async function expectTabsFit(page: Page) {
  const nav = page.getByRole('navigation', { name: 'Principal' });
  for (const [font, strict] of [[KNOWN_FONT, true], [WIDE_FONT, false]] as const) {
    await nav.evaluate((el, f) => el.style.setProperty('font-family', f, 'important'), font);
    const boxes = await nav.getByRole('link').evaluateAll((links) =>
      links.map((a) => {
        const r = a.getBoundingClientRect();
        const label = a.querySelector('.nav-label') as HTMLElement;
        return { name: a.textContent ?? '', left: r.left, right: r.right, clipped: label.scrollWidth > label.clientWidth };
      }),
    );
    if (strict) for (const b of boxes) expect(b.clipped, `texto de "${b.name}" cortado`).toBe(false);
    for (let i = 1; i < boxes.length; i++) expect(boxes[i].left, `"${boxes[i].name}" sobrepõe a aba anterior (${font})`).toBeGreaterThanOrEqual(boxes[i - 1].right - 1);
    const width = await page.evaluate(() => document.documentElement.clientWidth);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), font).toBeLessThanOrEqual(width);
  }
}

test('Relatórios fica no menu inferior, com a pílula, e não sobra ícone no topo', async ({ page }) => {
  await freshStart(page);
  await createBaby(page);
  const nav = page.getByRole('navigation', { name: 'Principal' });
  await expect(nav.getByRole('link')).toHaveText(['Hoje', 'Calendário', 'Bebê', 'Saúde', 'Alimentação', 'Relatórios']);
  // O topo só tem tema e ajustes.
  await expect(page.getByRole('banner').getByRole('link', { name: 'Relatórios' })).toHaveCount(0);

  await nav.getByRole('link', { name: 'Relatórios' }).click();
  await expect(page).toHaveURL(/#\/relatorio$/);
  await expect(page.getByRole('heading', { name: 'Relatórios', level: 1 })).toBeVisible();
  const current = nav.getByRole('link', { name: 'Relatórios' });
  await expect(current).toHaveAttribute('aria-current', 'page');
  await expect(current.locator('.pill')).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Hoje' })).not.toHaveAttribute('aria-current', 'page');
  // A navegação continua na tela de relatórios ao trocar de aba interna.
  await page.getByRole('tab', { name: 'Jornada' }).click();
  await expect(nav).toBeVisible();
});

test('as abas cabem sem cortar o texto em telas de 320, 360 e 412 px (bebê e mãe)', async ({ page }) => {
  await freshStart(page);
  await createBaby(page);
  const nav = page.getByRole('navigation', { name: 'Principal' });
  for (const width of [320, 360, 374, 375, 412]) {
    await page.setViewportSize({ width, height: 740 });
    await page.goto('/#/hoje');
    await expectTabsFit(page);
    // Em telas estreitas o texto curto vira o nome da aba; nas demais, o texto inteiro.
    await expect(nav.getByRole('link', { name: width < 375 ? 'Alimentos' : 'Alimentação' })).toBeVisible();
  }
});

test('mãe: Relatórios também é aba', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(new Date(Date.now() - 100 * 864e5).toISOString().slice(0, 10));
  await page.getByRole('button', { name: 'Salvar' }).click();
  const nav = page.getByRole('navigation', { name: 'Principal' });
  await expect(nav.getByRole('link')).toHaveText(['Hoje', 'Calendário', 'Saúde', 'Gestação', 'Relatórios']);
  await page.setViewportSize({ width: 320, height: 740 });
  await expectTabsFit(page);
  await nav.getByRole('link', { name: 'Relatórios' }).click();
  await expect(nav.getByRole('link', { name: 'Relatórios' })).toHaveAttribute('aria-current', 'page');
});
