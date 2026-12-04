import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, freshStart } from './helpers';

// Boas-vindas, tour guiado e "Primeiros passos", vistos como uma pessoa que acabou de chegar.
// Todos os dados são fictícios.

async function expectAccessible(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const problems = results.violations.map((v) => `[${where}] ${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(problems, problems.join('\n')).toEqual([]);
}

const tourDialog = (page: Page, title: string) => page.getByRole('dialog', { name: title, exact: true });
/** Botões do tour (Calendário também tem "Próximo mês"). */
const tourButton = (page: Page, name: string) => page.locator('dialog.tour').getByRole('button', { name, exact: true });

test('boas-vindas, cadastro do primeiro bebê e tour guiado por todas as telas', async ({ page }) => {
  await freshStart(page, { tour: true });
  await expect(page.getByRole('heading', { name: 'O que você pode fazer' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Como começar' })).toBeVisible();

  await page.getByRole('link', { name: 'Cadastrar bebê' }).first().click();
  await page.getByLabel(/^Nome ou apelido/).fill('Bebê Tour');
  await page.getByLabel(/^Data de nascimento/).fill(dayOffset(-20));
  await page.getByRole('button', { name: 'Salvar' }).click();

  // O tour começa sozinho, com o foco no botão principal.
  await expect(tourDialog(page, 'Vamos conhecer o Crescer Bem?')).toBeVisible();
  await expect(tourButton(page, 'Próximo')).toBeFocused();
  await expect(page.getByText('Passo 1 de 15')).toBeVisible();
  await expectAccessible(page, 'tour-inicio');

  const steps: [title: string, screen: RegExp][] = [
    ['Hoje', /#\/hoje$/],
    ['Registro rápido', /#\/hoje$/],
    ['Rotina do dia', /#\/hoje$/],
    ['Mais ferramentas', /#\/hoje$/],
    ['Registrar', /#\/hoje$/],
    ['Calendário', /#\/calendario$/],
    ['Bebê', /#\/bebe$/],
    ['Medidas de uma vez', /#\/bebe$/],
    ['Marcos do desenvolvimento', /#\/bebe$/],
    ['Saúde', /#\/saude$/],
    ['Rotina', /#\/alimentacao$/],
    ['Relatórios', /#\/relatorio$/],
    ['Ajustes', /#\/relatorio$/],
    ['Primeiros passos', /#\/hoje$/],
  ];
  for (const [title, screen] of steps) {
    await tourButton(page, 'Próximo').click();
    await expect(tourDialog(page, title)).toBeVisible();
    await expect(page).toHaveURL(screen);
    // Cada passo destaca o elemento de verdade na tela.
    await expect(page.locator('.tour-spot')).toBeVisible();
    if (title === 'Registrar') await expectAccessible(page, 'tour-registrar');
  }

  // Voltar funciona e não perde o lugar.
  await tourButton(page, 'Voltar').click();
  await expect(tourDialog(page, 'Ajustes')).toBeVisible();
  await tourButton(page, 'Próximo').click();
  await expect(tourDialog(page, 'Primeiros passos')).toBeVisible();

  await tourButton(page, 'Concluir').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/#\/hoje$/);
  const tourItem = page.locator('section.first-steps').getByRole('listitem').filter({ hasText: 'Conhecer as telas' });
  await expect(tourItem).toContainText('Feito');

  // Visto uma vez, o tour não volta sozinho.
  await page.reload();
  await expect(page.getByText('Bebê Tour tem')).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('Esc fecha o tour, ele não volta sozinho e pode ser refeito em Ajustes', async ({ page }) => {
  await freshStart(page, { tour: true });
  await createBaby(page, 'Bebê Esc', dayOffset(-20), { vaccines: false });
  await expect(tourDialog(page, 'Vamos conhecer o Crescer Bem?')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.reload();
  await expect(page.getByText('Bebê Esc tem')).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.goto('/#/ajustes');
  await page.getByRole('button', { name: 'Ver o tour de novo' }).click();
  await expect(tourDialog(page, 'Vamos conhecer o Crescer Bem?')).toBeVisible();
  await expect(page).toHaveURL(/#\/hoje$/);
  await tourButton(page, 'Pular tour').click();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('primeiros passos se marcam sozinhos e podem ser ocultados e mostrados de novo', async ({ page }) => {
  await freshStart(page); // tour já visto
  await createBaby(page, 'Bebê Passos', dayOffset(-20));
  const card = page.locator('section.first-steps');
  await expect(card.getByRole('heading', { name: 'Primeiros passos' })).toBeVisible();
  await expect(card).toContainText('2 de 8 feitos');

  // Atalho da lista leva direto ao formulário certo.
  await card.getByRole('link', { name: /Registrar peso e altura/ }).click();
  await page.getByLabel('Peso (kg)').fill('3,900');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(card).toContainText('3 de 8 feitos');
  await expect(card.getByRole('listitem').filter({ hasText: 'Registrar peso e altura' })).toContainText('Feito');

  // "Primeiro registro do dia" abre a folha Registrar.
  await card.getByRole('button', { name: /Fazer o primeiro registro do dia/ }).click();
  await expect(page.getByRole('dialog', { name: 'O que você quer registrar?' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: /^Momento/ }).click();
  await page.getByLabel('Título').fill('Primeiro banho');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(card).toContainText('4 de 8 feitos');

  await card.getByRole('button', { name: 'Ocultar primeiros passos' }).click();
  await expect(card).toBeHidden();
  await page.goto('/#/ajustes');
  await page.getByRole('button', { name: 'Mostrar primeiros passos' }).click();
  await expect(page).toHaveURL(/#\/hoje$/);
  await expect(page.locator('section.first-steps')).toBeVisible();
});

// ---------------------------------------------------------------------------
// Tour da gestação (perfil da mãe)
// ---------------------------------------------------------------------------

async function registerPregnancyWithTour(page: Page) {
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-120));
  await page.getByRole('button', { name: 'Salvar' }).click();
}

test('tour da gestação: começa ao cadastrar, passa pelas telas da mãe e não atrapalha o tour do bebê', async ({ page }) => {
  await freshStart(page, { tour: true });
  await registerPregnancyWithTour(page);

  // Começa sozinho, em Hoje, com o foco no botão principal.
  await expect(tourDialog(page, 'Vamos conhecer a gestação no Crescer Bem?')).toBeVisible();
  await expect(tourButton(page, 'Próximo')).toBeFocused();
  await expect(page.getByText('Passo 1 de 9')).toBeVisible();
  await expectAccessible(page, 'tour-gestacao-inicio');

  const steps: [title: string, screen: RegExp][] = [
    ['Sua gestação', /#\/hoje$/],
    ['Ferramentas da gestação', /#\/hoje$/],
    ['Registrar', /#\/hoje$/],
    ['Calendário', /#\/calendario$/],
    ['Saúde', /#\/saude$/],
    ['Gestação', /#\/gestacao$/],
    ['Relatórios', /#\/relatorio$/],
    ['Ajustes', /#\/relatorio$/],
  ];
  for (const [title, screen] of steps) {
    await tourButton(page, 'Próximo').click();
    await expect(tourDialog(page, title)).toBeVisible();
    await expect(page).toHaveURL(screen);
    // Cada passo destaca o elemento de verdade na tela.
    await expect(page.locator('.tour-spot')).toBeVisible();
    if (title === 'Ferramentas da gestação') await expectAccessible(page, 'tour-gestacao-ferramentas');
  }

  await tourButton(page, 'Concluir').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/#\/hoje$/);

  // Visto uma vez, não volta sozinho.
  await page.reload();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();

  // Ter visto o tour da gestação não gasta o do bebê: ele começa quando o bebê nasce.
  await page.getByRole('link', { name: 'O bebê nasceu' }).click();
  await page.getByLabel(/^Nome ou apelido do bebê/).fill('Bebê Depois');
  await page.getByRole('button', { name: 'Cadastrar e começar' }).click();
  await expect(tourDialog(page, 'Vamos conhecer o Crescer Bem?')).toBeVisible();
  await expect(page.getByText('Passo 1 de 15')).toBeVisible();
});

test('tour da gestação: Esc fecha, não volta sozinho e pode ser refeito em Ajustes (sem os primeiros passos do bebê)', async ({ page }) => {
  await freshStart(page, { tour: true });
  await registerPregnancyWithTour(page);
  await expect(tourDialog(page, 'Vamos conhecer a gestação no Crescer Bem?')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.reload();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.goto('/#/ajustes');
  await expect(page.getByRole('heading', { name: 'Tour da gestação' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mostrar primeiros passos' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Ver o tour de novo' }).click();
  await expect(tourDialog(page, 'Vamos conhecer a gestação no Crescer Bem?')).toBeVisible();
  await expect(page).toHaveURL(/#\/hoje$/);
  await tourButton(page, 'Pular tour').click();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('quem já tem bebê e cadastra uma gestação vê o tour da gestação ao passar para o perfil da mãe', async ({ page }) => {
  await freshStart(page, { tour: true });
  await createBaby(page, 'Bebê Primeiro', dayOffset(-20), { vaccines: false });
  await expect(tourDialog(page, 'Vamos conhecer o Crescer Bem?')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  // O perfil ativo continua sendo o do bebê: o tour da gestação espera.
  await page.goto('/#/gestacao/editar');
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-100));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Gestação cadastrada.')).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();

  // Ao abrir o perfil da mãe em Hoje, o tour da gestação começa.
  await page.getByLabel('Perfil ativo').selectOption({ label: 'Você (mãe)' });
  await expect(tourDialog(page, 'Vamos conhecer a gestação no Crescer Bem?')).toBeVisible();
});
