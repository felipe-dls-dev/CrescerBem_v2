import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { clickSave, createBaby, dayOffset, freshStart, goTab, register } from './helpers';

// Curva de temperatura: registro, sinais de atenção, gráfico do dia com doses já dadas, lixeira e acessibilidade. Dados fictícios.

async function addTemperature(page: Page, value: string, time: string, notes?: string) {
  await register(page, /^Temperatura/);
  await expect(page.getByRole('heading', { name: 'Registrar temperatura' })).toBeVisible();
  await page.getByLabel(/^Hora/).fill(time);
  await page.getByLabel(/^Temperatura \(°C\)/).fill(value);
  if (notes) await page.getByLabel(/^Observação/).fill(notes);
}

test('registrar temperatura normal: salva direto, sem aviso, e aparece na curva do dia', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Febre', dayOffset(-300));
  await addTemperature(page, '36,8', '08:30');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Temperatura salva: 36,8 °C.')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.goto('/#/temperatura');
  await expect(page.getByRole('heading', { name: 'Curva de temperatura', level: 1 })).toBeVisible();
  await expect(page.getByText('1 medida: menor 36,8 °C, maior 36,8 °C.')).toBeVisible();
  await expect(page.getByRole('img', { name: /Temperaturas de Bebê Febre/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Abrir registro de temperatura/ })).toContainText('36,8 °C');
});

test('temperatura de 38 °C ou mais mostra os sinais de atenção, com o aviso educativo', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Febre', dayOffset(-300));
  await addTemperature(page, '38,4', '14:00');
  await page.getByRole('button', { name: 'Salvar' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Sinais que merecem atenção' })).toBeVisible();
  await expect(dialog).toContainText('Temperatura de 38 °C ou mais.');
  await expect(dialog).toContainText('Registro salvo.');
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  await dialog.getByRole('button', { name: 'Entendi' }).click();
  await expect(page).not.toHaveURL(/#\/form\//);
});

test('bebê com menos de 3 meses: 37,9 °C já mostra o sinal de atenção; valor digitado errado é recusado', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Pequeno', dayOffset(-30));
  await register(page, /^Temperatura/);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('alert').first()).toContainText('Digite a temperatura');
  await page.getByLabel(/^Temperatura \(°C\)/).fill('quente');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('alert').first()).toContainText('Digite só números');
  await page.getByLabel(/^Temperatura \(°C\)/).fill('37,9');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('dialog')).toContainText('Febre em bebê com menos de 3 meses.');
});

test('valor fora do comum pede confirmação antes de salvar', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Febre', dayOffset(-300));
  await addTemperature(page, '47', '10:00');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('dialog')).toContainText('Temperatura incomum');
  await page.getByRole('dialog').getByRole('button', { name: 'Corrigir' }).click();
  await expect(page.getByRole('heading', { name: 'Registrar temperatura' })).toBeVisible();
});

test('a curva junta as medidas, a temperatura de um sintoma e as doses já dadas, e não calcula dose', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Febre', dayOffset(-300));

  // Uma medida, um sintoma com temperatura e um remédio dado.
  await addTemperature(page, '36,9', '08:00');
  await clickSave(page);
  await register(page, /^Sintoma/);
  await page.getByRole('button', { name: 'Febre', exact: true }).click();
  await page.getByLabel(/^Hora/).fill('11:00');
  await page.getByLabel(/^Temperatura \(opcional\)/).fill('37,6');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Registro salvo.').first()).toBeVisible();
  await expect(page).not.toHaveURL(/#\/form\//);

  await register(page, /^Dose de medicamento dada/);
  await page.getByLabel('Nome do medicamento').fill('Remédio Teste');
  await page.getByLabel('Horário em que foi dada').fill('11:30');
  await clickSave(page);

  await page.goto('/#/temperatura');
  await expect(page.getByText('2 medidas: menor 36,9 °C, maior 37,6 °C.')).toBeVisible();
  await expect(page.getByText('Remédios já registrados como dados neste dia: Remédio Teste às 11:30.')).toBeVisible();
  await expect(page.getByRole('img', { name: /08:00 36,9 °C, 11:00 37,6 °C\. Remédios dados às 11:30/ })).toBeVisible();
  await expect(page.getByText('Registrada num sintoma')).toBeVisible();
  await expect(page.getByText(/não calcula dose de remédio nem o intervalo entre as doses/)).toBeVisible();
});

test('editar, excluir com desfazer, dia anterior e acessibilidade em 320 px', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Febre', dayOffset(-300));
  await addTemperature(page, '36,6', '09:00', 'acordou bem');
  await clickSave(page);

  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/#/temperatura');
  const run = async () => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  };
  await run();

  // Editar o valor.
  await page.getByRole('link', { name: /Abrir registro de temperatura/ }).click();
  await expect(page.getByRole('heading', { name: 'Editar temperatura' })).toBeVisible();
  await expect(page.getByLabel(/^Observação/)).toHaveValue('acordou bem');
  await page.getByLabel(/^Temperatura \(°C\)/).fill('36,9');
  await clickSave(page);
  await page.goto('/#/temperatura');
  await expect(page.getByText('1 medida: menor 36,9 °C, maior 36,9 °C.')).toBeVisible();

  // Excluir manda para a lixeira, com "Desfazer".
  await page.getByRole('link', { name: /Abrir registro de temperatura/ }).click();
  await page.getByRole('button', { name: 'Excluir' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click();
  await expect(page.getByText('Temperatura excluída.')).toBeVisible();
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByText('Registro de volta.')).toBeVisible();

  // Dia anterior vazio.
  await page.goto('/#/temperatura');
  await page.getByRole('button', { name: 'Dia anterior' }).click();
  await expect(page.getByText('Nenhuma temperatura registrada neste dia.')).toBeVisible();
  await run();
});

test('Saúde → Sintomas leva à curva, e o perfil da mãe também registra temperatura', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await goTab(page, 'Saúde');
  await page.getByRole('tab', { name: 'Sintomas' }).click();
  await page.getByRole('link', { name: 'Curva de temperatura' }).click();
  await expect(page.getByRole('heading', { name: 'Curva de temperatura', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Registrar temperatura' }).click();
  await page.getByLabel(/^Temperatura \(°C\)/).fill('36,7');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Temperatura salva: 36,7 °C.')).toBeVisible();
});
