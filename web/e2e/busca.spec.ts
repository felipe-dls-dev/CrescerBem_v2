import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { clickSave, createBaby, dayOffset, freshStart, goTab } from './helpers';

// Busca nos registros: texto sem acento, várias palavras, vários tipos, lixeira e acessibilidade. Dados fictícios.

const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

async function babyWithRecords(page: Page) {
  await freshStart(page);
  await createBaby(page, 'Bebê Busca', dayOffset(-100));
  // Um remédio, um momento e uma alimentação com reação.
  await page.goto('/#/form/MEDICATION');
  await page.getByLabel('Nome do medicamento').fill('Paracetamol');
  await page.getByLabel(/^Dose/).fill('5 ml');
  await clickSave(page);
  await page.goto('/#/form/MOMENT');
  await page.getByLabel('Título').fill('Primeiro sorriso');
  await page.getByLabel(/^Descrição/).fill('Sorriu para a vovó Zélia');
  await clickSave(page);
  await page.goto('/#/form/FEEDING?preset=FRUIT');
  await page.getByLabel('Qual fruta?').fill('Maçã');
  await page.getByLabel(/^Reação observada/).fill('vermelhidão');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Agora não' }).click(); // não anotar como alergia
  await expect(page).not.toHaveURL(/#\/form\//);
}

const search = (page: Page, text: string) => page.getByLabel('O que você procura?').fill(text);

test('buscar sem acento e sem maiúsculas, em vários tipos, e abrir o registro', async ({ page }) => {
  await babyWithRecords(page);
  await goTab(page, 'Hoje');
  await page.getByRole('link', { name: /Buscar nos registros/ }).click();
  await expect(page.getByRole('heading', { name: 'Buscar nos registros', level: 1 })).toBeVisible();
  await expect(page.getByLabel('O que você procura?')).toBeFocused();

  // Curta demais não procura.
  await search(page, 'p');
  await expect(page.getByText('Nada encontrado.')).toHaveCount(0);
  await expect(page.getByRole('listitem')).toHaveCount(0);

  await search(page, 'PARACETAMOL');
  await expect(page.getByText('1 resultado.')).toBeVisible();
  await expect(page.getByRole('listitem').first()).toContainText('Medicamento');

  await search(page, 'vovo zelia'); // "vovó Zélia" no texto do momento
  await expect(page.getByRole('listitem').first()).toContainText('Primeiro sorriso');
  await search(page, 'maca vermelhidao'); // duas palavras, em campos diferentes da alimentação
  await expect(page.getByRole('listitem').first()).toContainText('Alimentação');
  await search(page, 'sorriso parque'); // todas as palavras precisam aparecer
  await expect(page.getByText('Nada encontrado.')).toBeVisible();
  await expect(page.getByText('Nenhum registro tem esse texto.')).toBeVisible();

  // Tocar no resultado abre o registro.
  await search(page, 'paracetamol');
  await page.getByRole('link', { name: /Medicamento/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Editar medicamento' })).toBeVisible();
  await expect(page.getByLabel('Nome do medicamento')).toHaveValue('Paracetamol');
});

test('acha alergias, contatos, perguntas e hábitos, e cada resultado leva à tela certa', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Busca', dayOffset(-100));
  await page.goto('/#/alergias');
  await page.getByRole('button', { name: 'Remédio', exact: true }).click();
  await page.getByLabel(/^Nome/).fill('Penicilina');
  await page.getByRole('button', { name: 'Adicionar' }).click();
  await page.goto('/#/contatos');
  await page.getByRole('button', { name: 'Pediatra', exact: true }).click();
  await page.getByLabel(/^Nome/).fill('Dra. Bia Álvares');
  await page.getByLabel(/^Telefone/).fill('(11) 91234-5678');
  await page.getByRole('button', { name: 'Adicionar' }).click();
  await page.goto('/#/perguntas');
  await page.getByLabel(/^Pergunta/).first().fill('Posso dar água?');
  await page.getByRole('button', { name: 'Anotar', exact: true }).click();
  await page.goto('/#/rotina-diaria');
  await page.getByLabel(/^Hábito/).fill('Banho de sol');
  await page.getByRole('button', { name: 'Adicionar' }).click();

  const open = async (text: string, link: RegExp, heading: string) => {
    await page.goto('/#/busca');
    await search(page, text);
    await page.getByRole('link', { name: link }).first().click();
    await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
  };
  await open('penicilina', /Alergia/, 'Alergias');
  await open('bia alvares', /Contato/, 'Contatos úteis');
  await open('91234', /Contato/, 'Contatos úteis'); // pelo telefone
  await open('agua', /Pergunta/, 'Perguntas para a consulta');
  await open('sol', /Rotina/, 'Rotina do dia');
});

test('o que foi para a lixeira não aparece, e volta a aparecer quando é restaurado', async ({ page }) => {
  await babyWithRecords(page);
  await page.goto('/#/busca');
  await search(page, 'sorriso');
  await page.getByRole('link', { name: /Momento/ }).first().click();
  await page.getByRole('button', { name: 'Excluir' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click();
  await expect(page.getByText('Momento excluído.')).toBeVisible();
  await expect(page).not.toHaveURL(/#\/form\//);

  await page.goto('/#/busca');
  await search(page, 'sorriso');
  await expect(page.getByText('Nada encontrado.')).toBeVisible();

  await page.goto('/#/lixeira');
  await page.getByRole('button', { name: /^Restaurar/ }).click();
  await expect(page.getByText('Registro restaurado.')).toBeVisible();
  await page.goto('/#/busca');
  await search(page, 'sorriso');
  await expect(page.getByText('1 resultado.')).toBeVisible();
});

test('cada perfil busca só nos seus registros', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await page.goto('/#/form/MOMENT');
  await page.getByLabel('Título').fill('Ultrassom emocionante');
  await clickSave(page);
  await page.goto('/#/busca');
  await expect(page.getByText(/de você\./)).toBeVisible();
  await search(page, 'ultrassom');
  await expect(page.getByText('1 resultado.')).toBeVisible();
});

test('a tela passa no axe e cabe em 320 px, também com fonte larga', async ({ page }) => {
  await babyWithRecords(page);
  await page.goto('/#/busca');
  await search(page, 'a');
  await search(page, 'paracetamol');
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
