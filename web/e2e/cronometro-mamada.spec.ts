import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, freshStart, goTab, middayToday } from './helpers';

// Cronômetro da mamada, com o relógio do navegador sob controle do teste. Dados fictícios.

let base = 0;
let offset = 0;

/** A hora que o app enxerga fica fixa; só anda quando o teste manda (os timers do app seguem rodando). */
async function advance(page: Page, seconds: number) {
  offset += seconds * 1000;
  await page.clock.setFixedTime(new Date(base + offset));
}

async function babyOnFeedingTab(page: Page) {
  await page.clock.install({ time: middayToday() });
  await freshStart(page);
  await createBaby(page, 'Bebê Mamada');
  base = middayToday().getTime();
  offset = 0;
  await page.clock.setFixedTime(new Date(base));
  await goTab(page, 'Rotina');
}

const clock = (page: Page) => page.getByTestId('clock');

test('mamada nos dois peitos: conta o tempo, troca de lado e grava o registro com os minutos de cada peito', async ({ page }) => {
  await babyOnFeedingTab(page);
  await expect(page.getByRole('heading', { name: 'Cronômetro da mamada' })).toBeVisible();
  await expect(page.getByText('Última mamada:')).toHaveCount(0);

  await page.getByRole('button', { name: 'Começar no peito esquerdo' }).click();
  await expect(clock(page)).toContainText('0:00');
  await expect(page.getByText('Peito esquerdo')).toBeVisible();

  await advance(page, 5 * 60);
  await expect(clock(page)).toContainText('5:00');

  await page.getByRole('button', { name: 'Trocar para o peito direito' }).click();
  await expect(page.getByText('Peito direito')).toBeVisible();
  await advance(page, 3 * 60);
  await expect(clock(page)).toContainText('8:00');
  await expect(page.getByText('Esquerdo: 5 min · Direito: 3 min')).toBeVisible();

  await page.getByRole('button', { name: 'Terminar e salvar' }).click();
  await expect(page.getByText('Mamada salva: 8 min (esquerdo 5 min, direito 3 min).')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Cronômetro da mamada' })).toBeVisible();
  await expect(clock(page)).toHaveCount(0);
  await expect(page.getByText('Última mamada:')).toBeVisible();

  // O registro está na lista do dia, com os dois peitos e os minutos de cada um.
  await expect(page.getByText(/lado os dois · 8 min · esquerdo 5 min e direito 3 min/i)).toBeVisible();
});

test('a pausa não conta, e o cronômetro continua certo depois de recarregar a página', async ({ page }) => {
  await babyOnFeedingTab(page);
  await page.getByRole('button', { name: 'Começar no peito direito' }).click();
  await advance(page, 2 * 60);
  await expect(clock(page)).toContainText('2:00');

  await page.getByRole('button', { name: 'Pausar' }).click();
  await expect(page.getByText(/em pausa/)).toBeVisible();
  await advance(page, 30 * 60);
  await expect(clock(page)).toContainText('2:00'); // parado

  await page.reload();
  await expect(clock(page)).toContainText('2:00');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await advance(page, 4 * 60);
  await expect(clock(page)).toContainText('6:00');

  await page.getByRole('button', { name: 'Terminar e salvar' }).click();
  await expect(page.getByText('Mamada salva: 6 min no peito direito.')).toBeVisible();
});

test('"Editar" no aviso abre o registro da mamada', async ({ page }) => {
  await babyOnFeedingTab(page);
  await page.getByRole('button', { name: 'Começar no peito esquerdo' }).click();
  await advance(page, 4 * 60);
  await page.getByRole('button', { name: 'Terminar e salvar' }).click();
  await page.getByRole('button', { name: 'Editar' }).click();
  await expect(page.getByRole('heading', { name: 'Editar alimentação' })).toBeVisible();
  await expect(page.getByLabel(/^Duração em minutos/)).toHaveValue('4');
});

test('descartar pede confirmação e não registra nada', async ({ page }) => {
  await babyOnFeedingTab(page);
  await page.getByRole('button', { name: 'Começar no peito esquerdo' }).click();
  await advance(page, 60);
  await page.getByRole('button', { name: 'Descartar' }).click();
  await expect(page.getByRole('dialog')).toContainText('nada será registrado');
  await page.getByRole('dialog').getByRole('button', { name: 'Descartar' }).click();
  await expect(clock(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Começar no peito esquerdo' })).toBeVisible();
  await expect(page.getByText('Última mamada:')).toHaveCount(0);
});

test('o cronômetro, parado e em andamento, passa no axe e cabe em 320 px', async ({ page }) => {
  await babyOnFeedingTab(page);
  await page.setViewportSize({ width: 320, height: 640 });
  const run = async () => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  };
  await run();
  await page.getByRole('button', { name: 'Começar no peito esquerdo' }).click();
  await advance(page, 75 * 60); // passa de 1 hora: relógio com horas
  await expect(clock(page)).toContainText('1:15:00');
  await run();
});
