import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, freshStart, goTab } from './helpers';

// Contatos úteis e maternidade escolhida: telefones nacionais, lista da família, ligar, mapa e parto. Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function addContact(page: Page, kind: string, name: string, phone?: string, address?: string) {
  await page.getByRole('button', { name: kind, exact: true }).click();
  await page.getByLabel(/^Nome/).fill(name);
  if (phone) await page.getByLabel(/^Telefone/).fill(phone);
  if (address) await page.getByLabel(/^Endereço/).fill(address);
  await page.getByRole('button', { name: 'Adicionar' }).click();
}

async function openContacts(page: Page) {
  await goTab(page, 'Saúde');
  await page.getByRole('link', { name: /Contatos úteis/ }).click();
  await expect(page.getByRole('heading', { name: 'Contatos úteis', level: 1 })).toBeVisible();
}

test('telefones nacionais sempre à mão, com link de ligar, sem nada sair do aparelho', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith('http://localhost')) requests.push(r.url());
  });
  await freshStart(page);
  await createBaby(page, 'Bebê Contato');
  await goTab(page, 'Saúde');
  await expect(page.getByRole('link', { name: /Contatos úteis/ })).toContainText('Telefones de emergência');
  await page.getByRole('link', { name: /Contatos úteis/ }).click();

  for (const [number, name] of [['192', 'SAMU'], ['193', 'Bombeiros'], ['188', 'Apoio emocional'], ['136', 'Disque Saúde']]) {
    const link = page.getByRole('link', { name: new RegExp(`Ligar para ${name}`) });
    await expect(link).toHaveAttribute('href', `tel:${number}`);
    await expect(link).toContainText(number);
  }
  await expect(page.getByText('Em caso de emergência, ligue 192 (SAMU).')).toBeVisible();
  expect(requests).toEqual([]);
});

test('contato com telefone e endereço: ligar e mapa só como link, telefone inválido é recusado', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Contato');
  await openContacts(page);
  await expect(page.getByText('Nenhum contato ainda.')).toBeVisible();

  await addContact(page, 'Pediatra', 'Dra. Bia', 'abc');
  await expect(page.getByText('Telefone: digite só números, com DDD.')).toBeVisible();
  await page.getByLabel(/^Telefone/).fill('(11) 91234-5678');
  await page.getByLabel(/^Endereço/).fill('Rua das Flores, 10 & Cia');
  await page.getByRole('button', { name: 'Adicionar' }).click();
  await expect(page.getByText('Dra. Bia', { exact: true })).toBeVisible();

  const call = page.getByRole('link', { name: /Ligar para Dra\. Bia/ });
  await expect(call).toHaveAttribute('href', 'tel:11912345678');
  const map = page.getByRole('link', { name: /Como chegar a Dra\. Bia/ });
  await expect(map).toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=Rua%20das%20Flores%2C%2010%20%26%20Cia');
  await expect(map).toHaveAttribute('target', '_blank');
  await expect(map).toHaveAttribute('rel', /noopener/);
  await expect(page.getByText(/“Como chegar” abre o mapa do Google com o endereço, só quando você toca/)).toBeVisible();

  // Nome vazio é recusado.
  await page.getByLabel(/^Nome/).fill('');
  await page.getByRole('button', { name: 'Adicionar' }).click();
  await expect(page.getByText('Digite o nome do contato.')).toBeVisible();
});

test('editar e apagar com confirmação', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Contato');
  await openContacts(page);
  await addContact(page, 'Plano de saúde', 'Plano Teste', '0800 722 6001');
  await page.getByRole('button', { name: 'Editar Plano Teste' }).click();
  await page.getByRole('dialog').getByLabel(/^Observação/).fill('carteirinha na gaveta');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('carteirinha na gaveta')).toBeVisible();
  await expect(page.getByRole('link', { name: /Ligar para Plano Teste/ })).toHaveAttribute('href', 'tel:08007226001');

  await page.getByRole('button', { name: 'Apagar Plano Teste' }).click();
  await expect(page.getByRole('dialog')).toContainText('sai da lista de contatos');
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar' }).click();
  await expect(page.getByText('Contato apagado.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Editar Plano Teste' })).toHaveCount(0);
});

test('maternidade escolhida: aparece na Gestação e no contador de contrações, só uma de cada vez', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-245));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();

  await page.goto('/#/gestacao');
  await expect(page.getByRole('heading', { name: 'Maternidade escolhida' })).toHaveCount(0); // ainda não escolheu

  await openContacts(page);
  await addContact(page, 'Maternidade', 'Maternidade A', '(11) 3333-4444', 'Av. Central, 100');
  await addContact(page, 'Maternidade', 'Maternidade B', '(11) 5555-6666');
  await addContact(page, 'Pediatra', 'Dra. Bia');
  // Só maternidade tem "Escolher para o parto".
  await expect(page.getByRole('button', { name: /^Escolher para o parto/ })).toHaveCount(2);

  await page.getByRole('button', { name: 'Escolher para o parto Maternidade A' }).click();
  await expect(page.getByText('Maternidade · escolhida para o parto')).toBeVisible();
  await page.getByRole('button', { name: 'Escolher para o parto Maternidade B' }).click();
  await expect(page.getByText('Maternidade · escolhida para o parto')).toHaveCount(1); // só uma
  await expect(page.getByRole('button', { name: /^Tirar a escolha/ })).toHaveCount(1);

  await page.goto('/#/gestacao');
  const card = page.locator('section.card', { has: page.getByRole('heading', { name: 'Maternidade escolhida' }) });
  await expect(card).toContainText('Maternidade B');
  await expect(card.getByRole('link', { name: /Ligar para Maternidade B/ })).toHaveAttribute('href', 'tel:1155556666');

  await page.goto('/#/gestacao/contracoes');
  const card2 = page.locator('section.card', { has: page.getByRole('heading', { name: 'Maternidade escolhida' }) });
  await expect(card2).toContainText('Maternidade B');

  // Tirar a escolha some dos dois lugares.
  await page.goto('/#/contatos');
  await page.getByRole('button', { name: /^Tirar a escolha/ }).click();
  await page.goto('/#/gestacao');
  await expect(page.getByRole('heading', { name: 'Maternidade escolhida' })).toHaveCount(0);
});

test('a tela e o cartão da maternidade passam no axe e cabem em 320 px, também com fonte larga', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-245));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await openContacts(page);
  await addContact(page, 'Maternidade', 'Maternidade Santa Esperança do Bairro Alto', '(11) 3333-4444', 'Avenida Central, 100, Bairro Alto, São Paulo');
  await page.getByRole('button', { name: /^Escolher para o parto/ }).click();
  await page.setViewportSize({ width: 320, height: 640 });
  const run = async () => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  };
  await run();
  await page.evaluate((f) => document.body.style.setProperty('font-family', f, 'important'), WIDE_FONT);
  await run();
  await page.goto('/#/gestacao');
  await expect(page.getByRole('heading', { name: 'Maternidade escolhida' })).toBeVisible();
  await run();
});
