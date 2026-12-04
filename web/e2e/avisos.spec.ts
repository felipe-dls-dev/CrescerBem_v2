import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, freshStart, middayToday } from './helpers';

// Avisos neste aparelho: remédio na hora e consulta perto, com o app aberto. O navegador de mentira só anota o que seria mostrado.
// Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

type Shown = { title: string; body?: string; tag?: string };

const FAKE_NOTIFICATIONS = (permission: string) => `
  window.__avisos = [];
  const push = (title, options) => window.__avisos.push({ title, body: options && options.body, tag: options && options.tag });
  ServiceWorkerRegistration.prototype.showNotification = function (title, options) { push(title, options); return Promise.resolve(); };
  function FakeNotification(title, options) { push(title, options); this.close = function () {}; }
  FakeNotification.permission = '${permission}';
  FakeNotification.requestPermission = function () { return Promise.resolve('${permission}'); };
  window.Notification = FakeNotification;
`;

const shown = (page: Page) => page.evaluate(() => (window as unknown as { __avisos: Shown[] }).__avisos);

async function check(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
}

/** Grava direto no banco (com o app aberto) uma dose às 12h30 e uma consulta às 13h30 de hoje. */
async function seed(page: Page, day: string) {
  await page.evaluate(
    (today) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('crescer-bem');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(['medications', 'appointments'], 'readwrite');
          tx.objectStore('medications').put({ babyId: 1, name: 'Remédio Secreto', dosage: '5 ml', scheduledAt: `${today}T12:30`, status: 'SCHEDULED' });
          tx.objectStore('appointments').put({ babyId: 1, title: 'Pediatra Secreta', dateTime: `${today}T13:30`, status: 'SCHEDULED', place: 'UBS Secreta' });
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
      }),
    day,
  );
}

test('liga os avisos, avisa a consulta e depois o remédio uma vez só, sem nomes, e desligar para de avisar', async ({ page }) => {
  await page.addInitScript(FAKE_NOTIFICATIONS('granted'));
  await page.clock.install({ time: middayToday() });
  await freshStart(page);
  await createBaby(page, 'Bebê Avisos', dayOffset(-40));
  await page.goto('/#/ajustes');
  const card = page.locator('section.card', { has: page.getByRole('heading', { name: 'Avisos neste aparelho' }) });
  await expect(card).toContainText('com o app aberto ou usado há pouco');
  await expect(card.getByRole('status')).toHaveText('Desligados.');

  await card.getByRole('button', { name: 'Ligar os avisos' }).click();
  await expect(card.getByRole('status')).toHaveText('Ligados.');
  await expect(page.getByText('Avisos ligados neste aparelho.')).toBeVisible();

  const today = dayOffset(0);
  await seed(page, today);

  // 12h00: a consulta das 13h30 está a 90 minutos (dentro das 2 horas): avisa. A dose das 12h30 ainda não.
  await page.clock.runFor(31_000);
  await expect.poll(async () => (await shown(page)).map((a) => a.title)).toEqual(['Consulta']);

  // 12h31: a dose está na hora: avisa. Nenhum dos dois repete.
  await page.clock.runFor(31 * 60_000);
  await expect.poll(async () => (await shown(page)).map((a) => a.title).sort()).toEqual(['Consulta', 'Remédio']);
  await page.clock.runFor(10 * 60_000);
  expect((await shown(page)).length).toBe(2);

  // Discreto: nada de nome, dose, local ou do bebê.
  expect(JSON.stringify(await shown(page))).not.toMatch(/Secret|5 ml|Avisos/);

  // Desligar para de avisar (uma dose nova na hora não gera aviso).
  await card.getByRole('button', { name: 'Desligar os avisos' }).click();
  await expect(card.getByRole('status')).toHaveText('Desligados.');
  await page.evaluate(
    (day) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('crescer-bem');
        open.onsuccess = () => {
          const tx = open.result.transaction('medications', 'readwrite');
          tx.objectStore('medications').put({ babyId: 1, name: 'Outro', scheduledAt: `${day}T12:45`, status: 'SCHEDULED' });
          tx.oncomplete = () => resolve();
        };
      }),
    today,
  );
  await page.clock.runFor(2 * 60_000);
  expect((await shown(page)).length).toBe(2);
});

test('o aviso não repete depois de recarregar o app', async ({ page }) => {
  await page.addInitScript(FAKE_NOTIFICATIONS('granted'));
  await page.clock.install({ time: middayToday() });
  await freshStart(page);
  await createBaby(page, 'Bebê Sem Repetir', dayOffset(-40));
  await page.goto('/#/ajustes');
  await page.getByRole('button', { name: 'Ligar os avisos' }).click();
  await seed(page, dayOffset(0));
  await page.clock.runFor(31_000);
  await expect.poll(async () => (await shown(page)).length).toBe(1);
  // Recarregar zera a lista de avisos mostrados do navegador de mentira, mas o app lembra o que já avisou.
  await page.reload();
  await page.clock.runFor(61_000);
  expect((await shown(page)).length).toBe(0);
});

test('com o navegador bloqueando os avisos, a tela explica e não oferece ligar', async ({ page }) => {
  await page.addInitScript(FAKE_NOTIFICATIONS('denied'));
  await freshStart(page);
  await page.goto('/#/ajustes');
  const card = page.locator('section.card', { has: page.getByRole('heading', { name: 'Avisos neste aparelho' }) });
  await expect(card.getByRole('status')).toContainText('bloqueou os avisos');
  await expect(card.getByRole('button', { name: 'Ligar os avisos' })).toHaveCount(0);
});

test('o cartão passa no axe e cabe em 320 px, também com fonte larga', async ({ page }) => {
  await page.addInitScript(FAKE_NOTIFICATIONS('granted'));
  await freshStart(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/#/ajustes');
  await check(page, 'avisos desligados');
  await page.getByRole('button', { name: 'Ligar os avisos' }).click();
  await expect(page.getByRole('button', { name: 'Desligar os avisos' })).toBeVisible();
  await check(page, 'avisos ligados');
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await check(page, 'avisos, fonte larga');
});
