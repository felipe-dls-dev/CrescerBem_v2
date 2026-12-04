import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, freshStart } from './helpers';

// Áudio e vídeo nos momentos: gravar pelo navegador (com câmera e microfone de teste do Chromium), escolher arquivo, limites e
// cópia sem vídeos. Nada aqui usa gravação de verdade: o Chromium gera um som e uma imagem de teste.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

test.use({
  permissions: ['camera', 'microphone'],
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
});

async function check(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => `[${where}] ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: rolagem lateral`).toBe(false);
}

/** Um áudio WAV mínimo válido (cabeçalho de 44 bytes com 0,1 s de silêncio). */
function wav(): Buffer {
  const samples = 800;
  const buf = Buffer.alloc(44 + samples * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + samples * 2, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(8000, 24);
  buf.writeUInt32LE(16000, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(samples * 2, 40);
  return buf;
}

async function newMoment(page: Page, title = 'Momento com mídia') {
  await freshStart(page);
  await createBaby(page, 'Bebê Mídia', dayOffset(-40));
  await page.goto('/#/form/MOMENT');
  await page.getByLabel('Título').fill(title);
}

async function record(page: Page, button: 'Gravar áudio' | 'Gravar vídeo', ms = 1500) {
  await page.getByRole('button', { name: button }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: button })).toBeVisible();
  await expect(dialog.getByText('Pronto para gravar.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Começar a gravar' }).click();
  await expect(dialog.getByText(/^Gravando…/)).toBeVisible();
  await page.waitForTimeout(ms);
  await dialog.getByRole('button', { name: 'Parar' }).click();
  await expect(dialog.getByText(/^Gravação pronta: /)).toBeVisible();
  return dialog;
}

test('gravar áudio, usar, salvar o momento e ouvir de novo ao reabrir', async ({ page }) => {
  await newMoment(page);
  await expect(page.getByText(/Áudio até 2 minutos, vídeo até 30 segundos e arquivo escolhido até 50 MB/)).toBeVisible();
  const dialog = await record(page, 'Gravar áudio');
  await expect(dialog.getByLabel('Ouvir a gravação')).toBeVisible();
  await dialog.getByRole('button', { name: 'Usar esta gravação' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('audio[aria-label="Áudio novo 1"]')).toBeVisible();

  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('Momento salvo.')).toBeVisible();

  // Reabrir o momento: o áudio está lá, toca (tem fonte) e dá para remover.
  await page.goto('/#/form/MOMENT?id=1');
  const audio = page.locator('audio[aria-label="Áudio 1"]');
  await expect(audio).toBeVisible();
  expect(await audio.getAttribute('src')).toMatch(/^blob:/);
  await page.getByRole('button', { name: 'Remover áudio 1' }).click();
  await expect(audio).toHaveCount(0);
});

test('gravar vídeo: prévia da câmera, usar, salvar e ver de novo', async ({ page }) => {
  await newMoment(page, 'Primeiro sorriso em vídeo');
  await page.getByRole('button', { name: 'Gravar vídeo' }).click();
  await expect(page.getByRole('dialog').locator('video[aria-label="Prévia da câmera"]')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
  const dialog = await record(page, 'Gravar vídeo');
  await expect(dialog.getByLabel('Ver a gravação')).toBeVisible();
  await dialog.getByRole('button', { name: 'Usar esta gravação' }).click();
  await expect(page.locator('video[aria-label="Vídeo novo 1"]')).toBeVisible();
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('Momento salvo.')).toBeVisible();
  await page.goto('/#/form/MOMENT?id=1');
  await expect(page.locator('video[aria-label="Vídeo 1"]')).toBeVisible();
});

test('"gravar de novo" descarta a gravação anterior e "cancelar" não deixa nada no momento', async ({ page }) => {
  await newMoment(page);
  const dialog = await record(page, 'Gravar áudio', 800);
  await dialog.getByRole('button', { name: 'Gravar de novo' }).click();
  await expect(dialog.getByText('Pronto para gravar.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.locator('audio')).toHaveCount(0);
});

test('a gravação de vídeo para sozinha no limite de 30 segundos', async ({ page }) => {
  await page.clock.install();
  await newMoment(page);
  await page.getByRole('button', { name: 'Gravar vídeo' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Pronto para gravar.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Começar a gravar' }).click();
  await expect(dialog.getByText(/^Gravando… 0:0\d de 0:30/)).toBeVisible();
  await page.clock.runFor(31_000);
  await expect(dialog.getByText(/^Gravação pronta: /)).toBeVisible();
});

test('escolher um arquivo: áudio entra; outro tipo e arquivo grande demais são recusados com o motivo', async ({ page }) => {
  await newMoment(page);
  const input = page.getByLabel('Escolher áudio ou vídeo neste aparelho');
  await input.setInputFiles({ name: 'cantiga.wav', mimeType: 'audio/wav', buffer: wav() });
  await expect(page.locator('audio[aria-label="Áudio novo 1"]')).toBeVisible();

  await input.setInputFiles({ name: 'texto.txt', mimeType: 'text/plain', buffer: Buffer.from('oi') });
  await expect(page.getByText('Escolha um arquivo de áudio ou de vídeo.')).toBeVisible();

  // O Playwright não aceita buffer acima de 50 MB: o arquivo grande vai por um caminho temporário.
  const big = join(mkdtempSync(join(tmpdir(), 'crescerbem-')), 'enorme.mp4');
  writeFileSync(big, Buffer.alloc(50 * 1024 * 1024 + 1));
  try {
    await input.setInputFiles(big);
  } finally {
    rmSync(big, { force: true });
  }
  await expect(page.getByText(/O arquivo é grande demais: o limite é 50,0 MB\./)).toBeVisible();
  await expect(page.locator('video')).toHaveCount(0);
});

test('sem permissão ou sem aparelho, a tela explica e oferece escolher um arquivo', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('negado', 'NotAllowedError'));
  });
  await newMoment(page);
  await page.getByRole('button', { name: 'Gravar áudio' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('alert')).toContainText('permita o acesso no navegador');
  await expect(dialog.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('button', { name: 'Escolher áudio ou vídeo' })).toBeVisible();
});

test('só os momentos aceitam áudio e vídeo: outros registros com foto não mostram os botões', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Só Momento', dayOffset(-40));
  await page.goto('/#/form/GROWTH?preset=WEIGHT');
  await expect(page.getByRole('button', { name: 'Gravar áudio' })).toHaveCount(0);
  await page.goto('/#/form/MOMENT');
  await expect(page.getByRole('button', { name: 'Gravar áudio' })).toBeVisible();
});

test('a cópia de segurança oferece "sem vídeos" só quando há vídeo, e mostra o tamanho', async ({ page }) => {
  await newMoment(page);
  const input = page.getByLabel('Escolher áudio ou vídeo neste aparelho');
  await page.goto('/#/ajustes');
  await expect(page.getByLabel(/^Não incluir os vídeos/)).toHaveCount(0);

  await page.goto('/#/form/MOMENT');
  await page.getByLabel('Título').fill('Com vídeo');
  await input.setInputFiles({ name: 'clipe.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(300_000, 7) });
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('Momento salvo.')).toBeVisible();

  await page.goto('/#/ajustes');
  await expect(page.getByLabel(/^Não incluir os vídeos/)).toBeVisible();
  await page.getByLabel('Senha da cópia').fill('senha-de-teste');
  await page.getByLabel('Repita a senha').fill('senha-de-teste');
  const full = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Salvar cópia de segurança' }).click();
  const fullFile = await full;
  await expect(page.getByText(/^O arquivo da cópia tem /)).toBeVisible();
  const fullSize = statSync((await fullFile.path())!).size;

  await page.getByLabel('Senha da cópia').fill('senha-de-teste');
  await page.getByLabel('Repita a senha').fill('senha-de-teste');
  await page.getByLabel(/^Não incluir os vídeos/).check();
  const light = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Salvar cópia de segurança' }).click();
  const lightFile = await light;
  const lightSize = statSync((await lightFile.path())!).size;
  expect(lightSize).toBeLessThan(fullSize / 2);
});

test('as telas passam no axe e cabem em 320 px, também com fonte larga, com mídia anexada e com o gravador aberto', async ({ page }) => {
  await newMoment(page, 'Momento com um título bem comprido para testar a quebra de linha em tela estreita');
  await page.setViewportSize({ width: 320, height: 640 });
  await page.getByLabel('Escolher áudio ou vídeo neste aparelho').setInputFiles({ name: 'cantiga.wav', mimeType: 'audio/wav', buffer: wav() });
  await expect(page.locator('audio[aria-label="Áudio novo 1"]')).toBeVisible();
  await check(page, 'momento com áudio');
  await page.getByRole('button', { name: 'Gravar áudio' }).click();
  await expect(page.getByRole('dialog').getByText('Pronto para gravar.')).toBeVisible();
  await check(page, 'gravador pronto');
  await page.getByRole('dialog').getByRole('button', { name: 'Começar a gravar' }).click();
  await expect(page.getByRole('dialog').getByText(/^Gravando…/)).toBeVisible();
  await check(page, 'gravando');
  await page.getByRole('dialog').getByRole('button', { name: 'Parar' }).click();
  await expect(page.getByRole('dialog').getByText(/^Gravação pronta: /)).toBeVisible();
  await check(page, 'gravação pronta');
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await check(page, 'momento, fonte larga');
});
