import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { clickSave, createBaby, dayOffset, freshStart, goTab } from './helpers';

// Alergias: lista do perfil, aviso ao registrar remédio ou alimento de mesmo nome, e pergunta depois de uma reação. Dados fictícios.

async function addAllergy(page: Page, kind: string, name: string, reaction?: string) {
  await page.getByRole('button', { name: kind, exact: true }).click();
  await page.getByLabel(/^Nome/).fill(name);
  if (reaction) await page.getByLabel(/^Reação/).fill(reaction);
  await page.getByRole('button', { name: 'Adicionar' }).click();
}

async function babyWithAllergies(page: Page) {
  await freshStart(page);
  await createBaby(page, 'Bebê Alergia');
  await goTab(page, 'Saúde');
  await page.getByRole('link', { name: /Alergias/ }).click();
  await expect(page.getByRole('heading', { name: 'Alergias', level: 1 })).toBeVisible();
}

test('Saúde → Alergias: anotar, recusar repetida, editar e apagar com confirmação', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Alergia');
  await goTab(page, 'Saúde');
  await expect(page.getByRole('link', { name: /Alergias/ })).toContainText('Nenhuma anotada');
  await page.getByRole('link', { name: /Alergias/ }).click();
  await expect(page.getByText('Nenhuma alergia anotada.')).toBeVisible();

  await addAllergy(page, 'Remédio', 'Penicilina', 'manchas na pele');
  await expect(page.getByText('Remédio · reação: manchas na pele')).toBeVisible();
  await addAllergy(page, 'Remédio', 'penicilina');
  await expect(page.getByText('Digite o nome de algo que ainda não está na lista.')).toBeVisible();
  await addAllergy(page, 'Alimento', 'Ovo');
  await expect(page.getByRole('list').getByText('Ovo', { exact: true })).toBeVisible();

  // Editar a reação.
  await page.getByRole('button', { name: 'Editar Ovo' }).click();
  await page.getByRole('dialog').getByLabel(/^Reação/).fill('vômito');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Alimento · reação: vômito')).toBeVisible();

  // Apagar pede confirmação.
  await page.getByRole('button', { name: 'Apagar Ovo' }).click();
  await expect(page.getByRole('dialog')).toContainText('sai da lista de alergias');
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar' }).click();
  await expect(page.getByText('Alergia apagada.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Editar Ovo' })).toHaveCount(0);

  // Saúde mostra o resumo.
  await page.goto('/#/saude');
  await expect(page.getByRole('link', { name: /Alergias/ })).toContainText('Penicilina');
});

test('remédio com o nome de uma alergia anotada pede confirmação, sem dizer o que fazer', async ({ page }) => {
  await babyWithAllergies(page);
  await addAllergy(page, 'Remédio', 'Penicilina');

  await page.goto('/#/form/MEDICATION');
  await page.getByLabel('Nome do medicamento').fill('Penicilina V 500');
  await page.getByRole('button', { name: 'Salvar' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Possível alergia' })).toBeVisible();
  await expect(dialog).toContainText('Foi anotada alergia a Penicilina');
  await expect(dialog).toContainText('Confira com o pediatra ou o profissional de saúde antes de usar');
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);

  // Corrigir volta ao formulário sem salvar.
  await dialog.getByRole('button', { name: 'Corrigir' }).click();
  await expect(page.getByRole('heading', { name: 'Novo medicamento' })).toBeVisible();
  await page.getByLabel('Nome do medicamento').fill('Paracetamol');
  await clickSave(page); // outro nome: salva direto, sem aviso
  await expect(page.getByText('Medicamento salvo.')).toBeVisible();

  // "Salvar mesmo assim" salva.
  await page.goto('/#/form/MEDICATION');
  await page.getByLabel('Nome do medicamento').fill('penicilina');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar mesmo assim' }).click();
  await expect(page.getByText('Medicamento salvo.')).toBeVisible();
});

test('alimento com o nome de uma alergia avisa; reação a um alimento novo pergunta se quer anotar', async ({ page }) => {
  await babyWithAllergies(page);
  await addAllergy(page, 'Alimento', 'Ovo');

  await page.goto('/#/form/FEEDING?preset=SOLID_MEAL');
  await page.getByLabel('O que foi oferecido?').fill('Papinha de ovo');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('dialog')).toContainText('antes de oferecer');
  await page.getByRole('dialog').getByRole('button', { name: 'Corrigir' }).click();

  // Um alimento novo com reação: pergunta, sem concluir nada.
  await page.goto('/#/form/FEEDING?preset=FRUIT');
  await page.getByLabel('Qual fruta?').fill('Morango');
  await page.getByLabel(/^Reação observada/).fill('manchas na pele');
  await page.getByRole('button', { name: 'Salvar' }).click();
  const ask = page.getByRole('dialog');
  await expect(ask.getByRole('heading', { name: 'Anotar como alergia?' })).toBeVisible();
  await expect(ask).toContainText('O app não conclui que é alergia');
  await ask.getByRole('button', { name: 'Anotar' }).click();
  await expect(page.getByText('Alimentação salva.')).toBeVisible();

  await page.goto('/#/alergias');
  await expect(page.getByText('Alimento · reação: manchas na pele')).toBeVisible();
  await expect(page.getByRole('list').getByText('Morango', { exact: true })).toBeVisible();

  // "Agora não" só salva a alimentação.
  await page.goto('/#/form/FEEDING?preset=FRUIT');
  await page.getByLabel('Qual fruta?').fill('Manga');
  await page.getByLabel(/^Reação observada/).fill('vermelhidão');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Agora não' }).click();
  await expect(page.getByText('Alimentação salva.')).toBeVisible();
  await page.goto('/#/alergias');
  await expect(page.getByRole('button', { name: 'Editar Manga' })).toHaveCount(0);
});

test('o perfil da mãe tem as próprias alergias e o aviso fala com ela', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await goTab(page, 'Saúde');
  await page.getByRole('link', { name: /Alergias/ }).click();
  await expect(page.getByText(/Anote as alergias de você/)).toBeVisible();
  await addAllergy(page, 'Remédio', 'Dipirona');
  await page.goto('/#/form/MEDICATION');
  await page.getByLabel('Nome do medicamento').fill('Dipirona gotas');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('dialog')).toContainText('Você anotou alergia a Dipirona');
  await expect(page.getByRole('dialog')).toContainText('a sua equipe de saúde');
});

test('a tela passa no axe e cabe em 320 px', async ({ page }) => {
  await babyWithAllergies(page);
  await addAllergy(page, 'Remédio', 'Penicilina', 'manchas na pele');
  await addAllergy(page, 'Alimento', 'Leite de vaca');
  await page.setViewportSize({ width: 320, height: 640 });
  const run = async () => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  };
  await run();
  await page.getByRole('button', { name: 'Editar Penicilina' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await run();
});
