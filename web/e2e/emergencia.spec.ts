import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { clickSave, createBaby, dayOffset, freshStart, goTab } from './helpers';

// Cartão de emergência: ficha curta do perfil com o que já foi anotado, PDF para imprimir e telefones. Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

const cardOf = (page: Page, heading: string) => page.locator('section.card', { has: page.getByRole('heading', { name: heading, level: 2 }) });

async function allergy(page: Page, kind: string, name: string, reaction?: string) {
  await page.getByRole('button', { name: kind, exact: true }).click();
  await page.getByLabel(/^Nome/).fill(name);
  if (reaction) await page.getByLabel(/^Reação/).fill(reaction);
  await page.getByRole('button', { name: 'Adicionar' }).click();
}

async function contact(page: Page, kind: string, name: string, phone?: string, notes?: string) {
  await page.getByRole('button', { name: kind, exact: true }).click();
  await page.getByLabel(/^Nome/).fill(name);
  if (phone) await page.getByLabel(/^Telefone/).fill(phone);
  if (notes) await page.getByLabel(/^Observação/).fill(notes);
  await page.getByRole('button', { name: 'Adicionar' }).click();
}

test('abre pela tela Hoje e pela Saúde; vazio, diz que não há nada anotado e já traz o telefone do SAMU', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Emergência', dayOffset(-100));
  await goTab(page, 'Hoje');
  await page.getByRole('link', { name: /Cartão de emergência/ }).click();
  await expect(page.getByRole('heading', { name: 'Cartão de emergência', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Bebê Emergência', level: 2 })).toBeVisible();
  await expect(page.getByText('Tipo sanguíneo: não informado')).toBeVisible();
  await expect(page.getByText('Nenhuma alergia anotada no app.')).toBeVisible(); // não diz "sem alergias"
  await expect(page.getByText('Nenhum remédio com dose agendada por perto.')).toBeVisible();
  await expect(page.getByText('Nenhum contato no cartão ainda.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ligar para o SAMU (192)' })).toHaveAttribute('href', 'tel:192');
  await expect(page.getByText(/O cartão ainda tem pouca informação/)).toBeVisible();

  await page.goto('/#/saude');
  await expect(page.getByRole('link', { name: /Cartão de emergência/ })).toBeVisible();
});

test('junta alergias, remédios agendados, contatos, tipo sanguíneo e a observação do perfil', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Emergência', dayOffset(-100));

  // Tipo sanguíneo pelo formulário do bebê.
  await page.goto('/#/emergencia');
  await page.getByRole('link', { name: 'Editar tipo sanguíneo' }).click();
  await page.getByLabel('Tipo sanguíneo (opcional)').selectOption('O+');
  await clickSave(page);

  // Alergias e contatos.
  await page.goto('/#/alergias');
  await allergy(page, 'Remédio', 'Penicilina', 'manchas na pele');
  await page.goto('/#/contatos');
  await contact(page, 'Pediatra', 'Dra. Bia', '(11) 91234-5678');
  await contact(page, 'Plano de saúde', 'Plano Teste', undefined, 'carteirinha 123');
  await contact(page, 'Obstetra', 'Dr. Caio'); // do perfil da mãe: não entra no cartão do bebê
  await contact(page, 'Maternidade', 'Maternidade A'); // idem

  // Um remédio com dose agendada por perto.
  await page.goto('/#/form/MEDICATION');
  await page.getByLabel('Nome do medicamento').fill('Paracetamol');
  await page.getByLabel(/^Dose/).fill('5 ml');
  await clickSave(page);

  await page.goto('/#/emergencia');
  await expect(page.getByText('Tipo sanguíneo: O+')).toBeVisible();
  await expect(cardOf(page, 'Alergias anotadas')).toContainText('Penicilina: Remédio · reação: manchas na pele');
  await expect(cardOf(page, 'Remédios com doses agendadas')).toContainText('Paracetamol - 5 ml');
  const contacts = cardOf(page, 'Contatos');
  await expect(contacts).toContainText('Pediatra: Dra. Bia');
  await expect(contacts.getByRole('link', { name: /11\) 91234-5678/ })).toHaveAttribute('href', 'tel:11912345678');
  await expect(contacts).toContainText('Plano de saúde: Plano Teste');
  await expect(contacts).toContainText('carteirinha 123');
  await expect(contacts).not.toContainText('Dr. Caio');
  await expect(contacts).not.toContainText('Maternidade A');
  await expect(page.getByText(/O cartão ainda tem pouca informação/)).toHaveCount(0);

  // Observação livre: só salva quando muda, e fica guardada.
  await expect(page.getByRole('button', { name: 'Salvar observação' })).toBeDisabled();
  await page.getByLabel(/^Condições e o que mais/).fill('Asma leve, usa bombinha');
  await page.getByRole('button', { name: 'Salvar observação' }).click();
  await expect(page.getByText('Observação salva.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(/^Condições e o que mais/)).toHaveValue('Asma leve, usa bombinha');
});

test('o PDF do cartão baixa no aparelho, com nome sem acento', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Ana-Júlia', dayOffset(-100));
  await page.goto('/#/emergencia');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar o PDF do cartão' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^cartao-de-emergencia-bebe-ana-julia-\d{4}-\d{2}-\d{2}\.pdf$/);
  const fs = await import('node:fs/promises');
  const bytes = await fs.readFile((await download.path())!);
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
});

test('o cartão da mãe: obstetra, maternidade escolhida e plano de saúde', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-245));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await page.goto('/#/contatos');
  await contact(page, 'Obstetra', 'Dr. Caio', '(11) 95555-0000');
  await contact(page, 'Maternidade', 'Maternidade A');
  await contact(page, 'Maternidade', 'Maternidade B');
  await contact(page, 'Pediatra', 'Dra. Bia');
  await page.getByRole('button', { name: 'Escolher para o parto Maternidade B' }).click();

  await page.goto('/#/emergencia');
  await expect(page.locator('.overline', { hasText: /^Você$/ })).toBeVisible(); // o cartão é do perfil da mãe
  const contacts = cardOf(page, 'Contatos');
  await expect(contacts).toContainText('Obstetra: Dr. Caio');
  await expect(contacts).toContainText('Maternidade: Maternidade B');
  await expect(contacts).not.toContainText('Maternidade A'); // só a escolhida para o parto
  await expect(contacts).not.toContainText('Dra. Bia');
  await expect(page.getByRole('link', { name: 'Editar tipo sanguíneo' })).toHaveCount(0);

  await page.getByLabel(/^Condições e o que mais/).fill('Pressão alta na gestação');
  await page.getByRole('button', { name: 'Salvar observação' }).click();
  await page.reload();
  await expect(page.getByLabel(/^Condições e o que mais/)).toHaveValue('Pressão alta na gestação');
});

test('a tela passa no axe e cabe em 320 px, também com fonte larga', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Emergência com um nome bem comprido para testar', dayOffset(-100));
  await page.goto('/#/alergias');
  await allergy(page, 'Remédio', 'Penicilina V potássica', 'manchas na pele e coceira forte');
  await page.goto('/#/contatos');
  await contact(page, 'Pediatra', 'Dra. Bia de Albuquerque Siqueira', '(11) 91234-5678', 'plantão aos sábados, ligar antes');
  await page.goto('/#/emergencia');
  await page.setViewportSize({ width: 320, height: 640 });
  const run = async () => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  };
  await run();
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await run();
});
