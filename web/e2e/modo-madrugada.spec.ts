import { expect, test, type Page } from '@playwright/test';
import { createBaby, freshStart } from './helpers';

// Modo madrugada: tema escolhido, horário automático, saída pelo botão do topo, botões maiores e sem animações.

/**
 * Um instante cuja hora em São Paulo (o fuso fixado no playwright.config para o navegador) é [hour]:[minute] de hoje.
 * Não pode usar `setHours` do Node: o CI roda em UTC e o computador de quem desenvolve, não.
 */
function at(hour: number, minute = 0): Date {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()); // AAAA-MM-DD
  return new Date(`${today}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00-03:00`); // sem horário de verão desde 2019
}

const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme);
const css = (page: Page, selector: string, property: string) =>
  page.evaluate(([s, p]) => getComputedStyle(document.querySelector(s as string)!).getPropertyValue(p as string), [selector, property]);

async function openAppearance(page: Page) {
  await page.goto('/#/ajustes');
  await expect(page.getByRole('heading', { name: 'Aparência' })).toBeVisible();
}

test('escolher Madrugada em Ajustes deixa a tela preta com texto âmbar, e o botão do topo sai dela', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Madrugada');
  await openAppearance(page);
  await page.getByLabel('Tema').selectOption('NIGHT');

  expect(await theme(page)).toBe('night');
  expect(await css(page, 'body', 'background-color')).toBe('rgb(0, 0, 0)');
  expect(await css(page, 'body', 'color')).toBe('rgb(255, 183, 77)'); // #ffb74d
  expect(await page.evaluate(() => document.querySelector('meta[name="theme-color"]')?.getAttribute('content'))).toBe('#000000');

  // Sem animações e com botões maiores (56 px).
  expect(await css(page, '.btn, .icon-btn', 'transition-duration')).toBe('0s');
  await page.goto('/#/rotina-diaria');
  const box = await page.getByRole('button', { name: 'Adicionar' }).boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(56);

  // O botão do topo (nas telas com menu) sai da madrugada.
  await page.goto('/#/hoje');
  await page.getByRole('button', { name: 'Sair do modo madrugada' }).click();
  expect(['light', 'dark']).toContain(await theme(page));
  await expect(page.getByRole('button', { name: /^Usar tema/ })).toBeVisible();
});

test('a escolha de Madrugada continua depois de recarregar a página', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Madrugada');
  await openAppearance(page);
  await page.getByLabel('Tema').selectOption('NIGHT');
  await page.reload();
  expect(await theme(page)).toBe('night');
});

test('horário automático: liga na janela, desliga fora dela, e sair da madrugada desliga o horário', async ({ page }) => {
  await page.clock.install({ time: at(12) });
  await page.clock.setFixedTime(at(12));
  await freshStart(page);
  await createBaby(page, 'Bebê Madrugada');
  await openAppearance(page);
  expect(['light', 'dark']).toContain(await theme(page));

  // Ligar o horário: das 22:00 às 06:00 (padrão). Ao meio-dia continua o tema de sempre.
  await page.getByLabel('Ligar o modo madrugada sozinho').check();
  await expect(page.getByLabel('Das')).toHaveValue('22:00');
  await expect(page.getByLabel('Até')).toHaveValue('06:00');
  expect(['light', 'dark']).toContain(await theme(page));

  // Às 23:30 entra na janela (o app reavalia o horário a cada poucos segundos).
  await page.clock.setFixedTime(at(23, 30));
  await expect.poll(() => theme(page), { timeout: 20_000 }).toBe('night');
  // Às 06:00 sai da janela.
  await page.clock.setFixedTime(at(6, 0));
  await expect.poll(() => theme(page), { timeout: 20_000 }).not.toBe('night');
  // De volta à madrugada e sair pelo botão do topo: o horário é desligado, com aviso.
  await page.clock.setFixedTime(at(2, 0));
  await expect.poll(() => theme(page), { timeout: 20_000 }).toBe('night');
  await page.goto('/#/hoje');
  await page.getByRole('button', { name: 'Sair do modo madrugada' }).click();
  await expect(page.getByText('Horário automático do modo madrugada desligado.')).toBeVisible();
  expect(['light', 'dark']).toContain(await theme(page));
  await openAppearance(page);
  await expect(page.getByLabel('Ligar o modo madrugada sozinho')).not.toBeChecked();
});

test('mudar o horário em Ajustes vale na hora', async ({ page }) => {
  await page.clock.install({ time: at(15) });
  await page.clock.setFixedTime(at(15));
  await freshStart(page);
  await createBaby(page, 'Bebê Madrugada');
  await openAppearance(page);
  await page.getByLabel('Ligar o modo madrugada sozinho').check();
  expect(['light', 'dark']).toContain(await theme(page));
  // Janela das 14:00 às 16:00: às 15:00 já vale.
  await page.getByLabel('Das').fill('14:00');
  await page.getByLabel('Até').fill('16:00');
  await expect.poll(() => theme(page), { timeout: 20_000 }).toBe('night');
});
