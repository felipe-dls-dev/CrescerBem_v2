import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, freshStart } from './helpers';

// Cadastro da mãe e da gestação, e a passagem para o bebê. Todos os dados são fictícios.

async function expectAccessible(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const problems = results.violations.map((v) => `[${where}] ${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(problems, problems.join('\n')).toEqual([]);
}

async function registerPregnancy(page: Page, opts: { lmpDaysAgo: number; twins?: boolean } = { lmpDaysAgo: 171 }) {
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Como você quer ser chamada/).fill('Mãe Teste');
  await page.getByLabel(/^Nome ou apelido do bebê/).fill('Bebê Futuro');
  if (opts.twins) await page.getByRole('button', { name: 'Gêmeos', exact: true }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-opts.lmpDaysAgo));
}

test('da boas-vindas ao nascimento de gêmeos: gestação vira os dois bebês', async ({ page }) => {
  await freshStart(page);
  await expectAccessible(page, 'boas-vindas');
  await registerPregnancy(page, { lmpDaysAgo: 171, twins: true });
  await expect(page.getByRole('status').filter({ hasText: 'Você está com' })).toContainText('24 semanas e 3 dias');
  await expectAccessible(page, 'form-gestacao');
  await page.getByRole('button', { name: 'Salvar' }).click();

  // Hoje mostra a gestação (ainda sem bebê cadastrado).
  await expect(page.getByRole('heading', { name: 'Mãe Teste, você está com 24 semanas e 3 dias' })).toBeVisible();
  await expect(page.getByText('2º trimestre')).toBeVisible();
  await expect(page.getByText(/Faltam 109 dias para a data provável do parto/)).toBeVisible();
  await expectAccessible(page, 'hoje-gestacao');

  // Continua depois de recarregar.
  await page.reload();
  await expect(page.getByRole('heading', { name: /você está com 24 semanas e 3 dias/ })).toBeVisible();

  // Tela Gestação.
  await page.getByRole('link', { name: 'Ver gestação' }).click();
  await expect(page.getByRole('heading', { name: 'Gestação', exact: true })).toBeVisible();
  await expect(page.getByText('2 bebês (gêmeos ou mais)')).toBeVisible();
  await expectAccessible(page, 'gestacao');

  // Editar mantém os dados e recalcula.
  await page.getByRole('link', { name: 'Editar' }).first().click();
  await expect(page.getByLabel(/^Nome ou apelido do bebê/)).toHaveValue('Bebê Futuro');
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-175));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com 25 semanas$/ })).toBeVisible();

  // Os bebês nasceram.
  await page.getByRole('link', { name: 'Os bebês nasceram' }).click();
  await expect(page.getByLabel(/^Nome ou apelido do bebê 1/)).toHaveValue('Bebê Futuro 1');
  await page.getByLabel(/^Nome ou apelido do bebê 1/).fill('Gêmeo A');
  await page.getByLabel(/^Nome ou apelido do bebê 2/).fill('Gêmeo B');
  await expectAccessible(page, 'form-nascimento');
  await page.getByRole('button', { name: 'Cadastrar e começar' }).click();

  await expect(page.getByText('Gêmeo A nasceu hoje')).toBeVisible();
  await expect(page.getByRole('heading', { name: /você está com/ })).toBeHidden(); // a gestação saiu de Hoje
  const select = page.getByLabel('Bebê ativo');
  await expect(select.locator('option')).toHaveText(['Gêmeo A', 'Gêmeo B']);
  // Vacinas sugeridas foram criadas para os bebês.
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Saúde' }).click();
  await expect(page.getByRole('link', { name: /BCG/ }).first()).toBeVisible();
});

test('erros de data, encerrar acompanhamento e apagar gestação e perfil', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-400));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('alert')).toContainText('mais de 43 semanas');

  // Pelo ultrassom: 20 semanas e 3 dias há 14 dias → 22 semanas e 3 dias hoje.
  await page.getByRole('button', { name: 'Ultrassom', exact: true }).click();
  await page.getByLabel(/^Data do ultrassom/).fill(dayOffset(-14));
  await page.getByLabel(/^Semanas no ultrassom/).fill('20');
  await page.getByLabel(/^Dias \(0 a 6\)/).fill('3');
  await expect(page.getByRole('status').filter({ hasText: 'Você está com' })).toContainText('22 semanas e 3 dias');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: 'Você está com 22 semanas e 3 dias' })).toBeVisible();

  // Encerrar: sai de Hoje e volta às boas-vindas.
  await page.goto('/#/gestacao');
  await page.getByRole('button', { name: 'Encerrar acompanhamento' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Encerrar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Boas-vindas ao Crescer Bem' })).toBeVisible();

  // Nova gestação e apagar tudo da gestação e da mãe.
  await registerPregnancy(page, { lmpDaysAgo: 100 });
  await page.getByRole('button', { name: 'Salvar' }).click();
  await page.goto('/#/gestacao');
  await page.getByRole('button', { name: 'Apagar gestação e meus dados' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Boas-vindas ao Crescer Bem' })).toBeVisible();
  await page.goto('/#/gestacao');
  await expect(page.getByText('Nenhuma gestação em andamento.')).toBeVisible();
});

test('quem já tem bebê vê a gestação em Hoje; "o bebê nasceu" sem gestação leva ao cadastro', async ({ page }) => {
  await freshStart(page);
  await createBaby(page, 'Bebê Irmão', dayOffset(-40), { vaccines: false });
  await page.goto('/#/gestacao/nasceu');
  await expect(page.getByText('Não há gestação em andamento.')).toBeVisible();

  await page.goto('/#/gestacao/editar');
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-60));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: 'Você está com 8 semanas e 4 dias' })).toBeVisible();
  await expect(page.getByText('Bebê Irmão tem')).toBeVisible();
});
