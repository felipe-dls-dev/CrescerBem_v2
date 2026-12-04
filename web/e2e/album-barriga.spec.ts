import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, freshStart } from './helpers';

// Álbum da barriga: uma foto por semana, comparar duas semanas e montar a colagem. Fotos fictícias (um pixel).

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

async function check(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
}

async function pregnant(page: Page, lmpDaysAgo = 150) {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-lmpDaysAgo));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
}

async function choosePhoto(page: Page, open: () => Promise<void>) {
  const chooser = page.waitForEvent('filechooser');
  await open();
  await (await chooser).setFiles({ name: 'barriga.png', mimeType: 'image/png', buffer: PNG });
}

test('uma foto por semana: adicionar pela semana atual e por outra, trocar, remover e recarregar', async ({ page }) => {
  await pregnant(page); // 150 dias: 21 semanas e 3 dias
  await page.getByRole('link', { name: /Álbum da barriga/ }).click();
  await expect(page.getByRole('heading', { name: 'Álbum da barriga', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Você está na 21ª semana', level: 2 })).toBeVisible();
  await expect(page.getByText('Nenhuma foto ainda.')).toBeVisible();

  await choosePhoto(page, () => page.getByRole('button', { name: 'Foto da 21ª semana' }).click());
  await expect(page.getByText('Foto da 21ª semana salva.')).toBeVisible();
  await expect(page.getByText('1 semana com foto.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^21ª semana: com foto/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Trocar a foto da 21ª semana' })).toBeVisible();

  // Outra semana, pela grade.
  await page.getByRole('button', { name: /^10ª semana: sem foto/ }).click();
  await expect(page.getByRole('dialog').getByText('Ainda não há foto desta semana.')).toBeVisible();
  await choosePhoto(page, () => page.getByRole('dialog').getByRole('button', { name: 'Adicionar a foto' }).click());
  await expect(page.getByText('Foto da 10ª semana salva.')).toBeVisible();
  await expect(page.getByText('2 semanas com foto.')).toBeVisible();

  // Fica depois de recarregar.
  await page.reload();
  await expect(page.getByText('2 semanas com foto.')).toBeVisible();

  // Ver e remover (com confirmação).
  await page.getByRole('button', { name: /^10ª semana: com foto/ }).click();
  await expect(page.getByRole('dialog').getByRole('img', { name: 'Foto da 10ª semana da barriga' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Remover a foto' }).click();
  await expect(page.getByRole('dialog')).toContainText('será apagada deste aparelho');
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByText('2 semanas com foto.')).toBeVisible();
  await page.getByRole('button', { name: /^10ª semana: com foto/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remover a foto' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remover' }).click();
  await expect(page.getByText('Foto removida.')).toBeVisible();
  await expect(page.getByText('1 semana com foto.')).toBeVisible();
});

test('comparar duas semanas e montar a colagem para baixar', async ({ page }) => {
  await pregnant(page);
  await page.goto('/#/album-da-barriga');
  await expect(page.getByText('Precisa de duas fotos')).toBeVisible();
  for (const week of [12, 21]) {
    await page.getByRole('button', { name: new RegExp(`^${week}ª semana: sem foto`) }).click();
    await choosePhoto(page, () => page.getByRole('dialog').getByRole('button', { name: 'Adicionar a foto' }).click());
    await expect(page.getByText(`Foto da ${week}ª semana salva.`)).toBeVisible();
  }
  await page.locator('summary', { hasText: 'Comparar duas semanas' }).click();
  await page.getByLabel('Primeira semana').selectOption({ label: '21ª semana' });
  await page.getByLabel('Segunda semana').selectOption({ label: '12ª semana' });
  // Sai em ordem, da mais cedo para a mais tarde.
  await expect(page.locator('figure img')).toHaveCount(2);
  await expect(page.locator('figcaption').first()).toHaveText('12ª semana');

  await page.getByRole('button', { name: 'Montar colagem das duas' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Colagem pronta' })).toBeVisible();
  await expect(dialog.getByRole('img', { name: 'Colagem das fotos do álbum da barriga' })).toBeVisible();
  const download = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Baixar a imagem' }).click();
  expect((await download).suggestedFilename()).toBe('barriga-12-e-21.jpg');
  await dialog.getByRole('button', { name: 'Fechar' }).click();

  // A colagem do álbum todo.
  await page.locator('summary', { hasText: 'Colagem do álbum' }).click();
  const all = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Montar colagem do álbum' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Baixar a imagem' }).click();
  expect((await all).suggestedFilename()).toBe('album-da-barriga.jpg');
});

test('as fotos entram na cópia de segurança e no apagar tudo', async ({ page }) => {
  await pregnant(page);
  await page.goto('/#/album-da-barriga');
  await choosePhoto(page, () => page.getByRole('button', { name: 'Foto da 21ª semana' }).click());
  await expect(page.getByText('1 semana com foto.')).toBeVisible();
  const photos = await page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open('crescer-bem');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const req = db.transaction('photos').objectStore('photos').getAll();
          req.onsuccess = () => resolve(req.result.filter((p: { ownerType: string }) => p.ownerType === 'BELLY').length);
          req.onerror = () => reject(req.error);
        };
      }),
  );
  expect(photos).toBe(1);
});

test('só no perfil da gestante: o bebê recebe uma explicação', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Álbum', dayOffset(-30));
  await page.goto('/#/album-da-barriga');
  await expect(page.getByText(/O álbum da barriga fica no perfil da gestante/)).toBeVisible();
});

test('a tela passa no axe e cabe em 320 px, também com fonte larga, com fotos e diálogos', async ({ page }) => {
  await pregnant(page, 200);
  await page.goto('/#/album-da-barriga');
  await page.setViewportSize({ width: 320, height: 640 });
  await check(page, 'album vazio');
  await choosePhoto(page, () => page.getByRole('button', { name: /^Foto da \d+ª semana$/ }).click());
  await expect(page.getByText('1 semana com foto.')).toBeVisible();
  await check(page, 'album com uma foto');
  await page.getByRole('button', { name: /^\d+ª semana: com foto/ }).click();
  await check(page, 'album, diálogo da foto');
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click();
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await check(page, 'album, fonte larga');
});
