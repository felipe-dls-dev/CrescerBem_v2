import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { freshStart } from './helpers';

// Política de privacidade e termos de uso: páginas públicas exigidas pelo Google para publicar o app.

async function expectAccessible(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const problems = results.violations.map((v) => `[${where}] ${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(problems, problems.join('\n')).toEqual([]);
}

for (const theme of ['light', 'dark'] as const) {
  test(`páginas públicas abrem, trazem o contato e são acessíveis (tema ${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('/privacidade.html');
    await expect(page.getByRole('heading', { level: 1, name: 'Política de privacidade' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '4. Google Agenda (opcional)' })).toBeVisible();
    await expect(page.getByText('Uso Limitado')).toBeVisible();
    await expect(page.getByRole('link', { name: 'bangusaoo@gmail.com' }).first()).toHaveAttribute('href', 'mailto:bangusaoo@gmail.com');
    await expectAccessible(page, `privacidade-${theme}`);

    await page.getByRole('link', { name: 'Termos de uso' }).first().click();
    await expect(page).toHaveURL(/termos\.html$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Termos de uso' })).toBeVisible();
    await expect(page.getByText('Não é atendimento médico')).toBeVisible();
    await expectAccessible(page, `termos-${theme}`);

    await page.getByRole('link', { name: 'Voltar ao Crescer Bem' }).click();
    await expect(page.getByRole('heading', { name: 'Boas-vindas ao Crescer Bem' })).toBeVisible();
  });
}

test('as páginas continuam abrindo com o service worker ativo (não caem no app)', async ({ page }) => {
  await freshStart(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.goto('/privacidade.html');
  await expect(page.getByRole('heading', { level: 1, name: 'Política de privacidade' })).toBeVisible();
  await page.goto('/termos.html');
  await expect(page.getByRole('heading', { level: 1, name: 'Termos de uso' })).toBeVisible();
});

test('os links aparecem na boas-vindas (página inicial), em Ajustes e em Privacidade e ajuda', async ({ page }) => {
  await freshStart(page);
  const links = (where: string) => ({
    privacy: page.locator(where).getByRole('link', { name: 'Política de privacidade' }),
    terms: page.locator(where).getByRole('link', { name: 'Termos de uso' }),
  });
  await expect(links('#conteudo').privacy).toHaveAttribute('href', './privacidade.html');
  await expect(links('#conteudo').terms).toHaveAttribute('href', './termos.html');
  await page.goto('/#/ajustes');
  await expect(links('#conteudo').privacy).toBeVisible();
  await page.goto('/#/sobre');
  await expect(links('#conteudo').terms).toBeVisible();
});
