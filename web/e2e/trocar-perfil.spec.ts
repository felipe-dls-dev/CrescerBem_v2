import { expect, test, type Page } from '@playwright/test';
import { dayOffset, freshStart } from './helpers';

// Trocar de perfil (bebê <-> mãe) estando numa aba que só o outro perfil tem não pode deixar a tela sem a barra superior e a inferior.
// Todos os dados são fictícios.

const MAE = 'Mãe Teste (mãe)';
const BEBE = 'Bebê Filho';

const nav = (page: Page) => page.getByRole('navigation', { name: 'Principal' });

/** Cadastra a gestação (cria o perfil da mãe) e um bebê. O bebê fica como perfil ativo. */
async function mãeEBebê(page: Page) {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Como você quer ser chamada/).fill('Mãe Teste');
  await page.getByLabel(/^Nome ou apelido do bebê/).fill('Bebê Futuro');
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-171));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/ })).toBeVisible();
  await page.goto('/#/form/BABY');
  await page.getByLabel(/^Nome ou apelido/).fill(BEBE);
  await page.getByLabel(/^Data de nascimento/).fill(dayOffset(-10));
  await page.getByLabel('Adicionar calendário de vacinas sugerido').uncheck();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(`${BEBE} tem`)).toBeVisible();
}

/** A tela está inteira: com a barra superior (e o seletor de perfil) e a inferior. */
async function expectBars(page: Page, where: string) {
  await expect(page.getByRole('banner'), `${where}: barra superior`).toBeVisible();
  await expect(nav(page), `${where}: barra inferior`).toBeVisible();
  await expect(page.getByLabel('Perfil ativo'), `${where}: seletor de perfil`).toBeVisible();
}

test.describe('trocar de perfil', () => {
  test('do bebê para a mãe, estando em Bebê ou em Rotina, mantém as barras e vai para Hoje', async ({ page }) => {
    await mãeEBebê(page);
    for (const [aba, rota] of [['Bebê', /#\/bebe$/], ['Rotina', /#\/alimentacao$/]] as const) {
      await page.getByLabel('Perfil ativo').selectOption({ label: BEBE });
      await nav(page).getByRole('link', { name: aba }).click();
      await expect(page).toHaveURL(rota);
      await page.getByLabel('Perfil ativo').selectOption({ label: MAE });
      await expectBars(page, `${aba} -> mãe`);
      await expect(page).toHaveURL(/#\/hoje$/); // o endereço também sai da aba que a mãe não tem
      await expect(page.getByRole('heading', { name: 'Hoje', level: 1 })).toBeAttached();
      // E as abas são as da mãe.
      await expect(nav(page).getByRole('link', { name: 'Bebê', exact: true })).toHaveCount(0);
    }
  });

  test('da mãe para o bebê, estando em Gestação, mantém as barras e vai para Hoje', async ({ page }) => {
    await mãeEBebê(page);
    await page.getByLabel('Perfil ativo').selectOption({ label: MAE });
    await nav(page).getByRole('link', { name: 'Gestação' }).click();
    await expect(page).toHaveURL(/#\/gestacao$/);
    await page.getByLabel('Perfil ativo').selectOption({ label: BEBE });
    await expectBars(page, 'Gestação -> bebê');
    await expect(page).toHaveURL(/#\/hoje$/);
    await expect(nav(page).getByRole('link', { name: 'Bebê', exact: true })).toBeVisible();
  });

  test('a troca funciona também quando a página foi aberta direto na aba', async ({ page }) => {
    await mãeEBebê(page);
    await page.getByLabel('Perfil ativo').selectOption({ label: MAE });
    await page.goto('/#/gestacao');
    await page.reload(); // abre já na Gestação: o app ainda não "viu" nenhuma troca de perfil
    await expect(page.getByLabel('Perfil ativo')).toBeVisible();
    await page.getByLabel('Perfil ativo').selectOption({ label: BEBE });
    await expectBars(page, 'Gestação (recarregada) -> bebê');
    await expect(page).toHaveURL(/#\/hoje$/);
  });

  test('as abas que os dois perfis têm continuam onde estavam (Saúde, Calendário, Relatórios)', async ({ page }) => {
    await mãeEBebê(page);
    for (const [aba, rota] of [['Saúde', /#\/saude$/], ['Calendário', /#\/calendario$/], ['Relatórios', /#\/relatorio$/]] as const) {
      await nav(page).getByRole('link', { name: aba }).click();
      await expect(page).toHaveURL(rota);
      await page.getByLabel('Perfil ativo').selectOption({ label: MAE });
      await expectBars(page, `${aba} -> mãe`);
      await expect(page).toHaveURL(rota);
      await page.getByLabel('Perfil ativo').selectOption({ label: BEBE });
      await expectBars(page, `${aba} -> bebê`);
      await expect(page).toHaveURL(rota);
    }
  });

  test('um link antigo para uma tela do bebê, com a mãe ativa, mostra Hoje com as barras (inclusive ao recarregar e no botão voltar)', async ({ page }) => {
    await mãeEBebê(page);
    await page.getByLabel('Perfil ativo').selectOption({ label: MAE });
    for (const rota of ['bebe', 'bebe/marcos', 'alimentacao', 'fraldas']) {
      await page.goto('/#/hoje');
      await page.goto(`/#/${rota}`);
      await expectBars(page, `#/${rota} com a mãe`);
      await expect(page).toHaveURL(/#\/hoje$/);
    }
    // Recarregando direto no endereço antigo.
    await page.goto('/#/bebe');
    await page.reload();
    await expectBars(page, 'recarregar em #/bebe com a mãe');
    await expect(page).toHaveURL(/#\/hoje$/);
  });

  test('Ajustes > Abrir gestação, no perfil do bebê, continua abrindo a tela Gestação (sem troca de perfil, sem redirecionar)', async ({ page }) => {
    await mãeEBebê(page);
    await page.getByLabel('Perfil ativo').selectOption({ label: BEBE });
    await page.goto('/#/ajustes');
    await page.getByRole('link', { name: 'Abrir gestação' }).click();
    await expect(page).toHaveURL(/#\/gestacao$/);
    await expect(page.getByRole('heading', { name: 'Gestação', level: 1 })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Voltar' })).toBeVisible(); // tela própria, com botão voltar
    // Fica ali: nada a redireciona.
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/#\/gestacao$/);
    await expect(page.getByRole('heading', { name: 'Gestação', level: 1 })).toBeVisible();
  });
});
