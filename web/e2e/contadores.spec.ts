import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { dayOffset, freshStart, middayToday } from './helpers';

// Contador de contrações e de movimentos do bebê, com o relógio do navegador simulado. Dados fictícios.

async function expectAccessible(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const problems = results.violations.map((v) => `[${where}] ${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(problems, problems.join('\n')).toEqual([]);
}

let base = 0;
let offset = 0;

/** A hora que o app enxerga fica fixa; só anda quando o teste manda (os timers do app seguem rodando). */
async function advance(page: Page, seconds: number) {
  offset += seconds * 1000;
  await page.clock.setFixedTime(new Date(base + offset));
}

/** Grávida de 35 semanas, com a hora do app sob controle do teste. */
async function pregnantWithFrozenClock(page: Page) {
  await page.clock.install({ time: middayToday() });
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-245));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();
  base = middayToday().getTime();
  offset = 0;
  await page.clock.setFixedTime(new Date(base));
}

const begin = (page: Page) => page.getByRole('button', { name: /^Começou uma contração/ });
const stop = (page: Page) => page.getByRole('button', { name: /^Terminou a contração/ });

async function contraction(page: Page, durationSec: number, gapSec: number) {
  await begin(page).click();
  await expect(stop(page)).toBeVisible();
  await advance(page, durationSec);
  await stop(page).click();
  await expect(begin(page)).toBeVisible();
  await advance(page, gapSec);
}

test('contrações: mede duração e intervalo, avisa só depois de mais de 1 hora a cada 5 minutos, sobrevive a recarregar e guarda o histórico', async ({ page }) => {
  await pregnantWithFrozenClock(page);

  // As ferramentas aparecem em Hoje; o atalho abre o contador.
  await page.goto('/#/hoje');
  await page.getByRole('link', { name: /Contador de contrações/ }).click();
  await expect(page.getByRole('heading', { name: 'Contador de contrações', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Quando procurar a maternidade' })).toBeVisible();
  await expect(page.getByText('Perda de líquido pela vagina, mesmo sem contrações')).toBeVisible();
  await expect(page.getByText('antes de 37 semanas', { exact: false })).toBeVisible();
  await expectAccessible(page, 'contracoes-vazio');

  for (let i = 0; i < 3; i++) await contraction(page, 45, 255);
  await expect(page.getByText(/3 contração\(ões\) registrada\(s\)/)).toBeVisible();
  await expect(page.getByText(/Última: duração 0:45, intervalo 5:00/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Procure a maternidade' })).toHaveCount(0);
  await expect(page.getByText('Ainda não há uma sequência')).toHaveCount(0); // 3 seguidas já são uma sequência
  await expect(page.getByRole('progressbar')).toBeVisible();

  // Chega a 13 contrações a cada 5 min: da primeira ao fim da última passam 1 hora e 40 segundos.
  for (let i = 0; i < 10; i++) await contraction(page, 40, 260);
  await expect(page.getByText(/13 contração\(ões\) registrada\(s\)/)).toBeVisible();
  const alert = page.getByRole('heading', { name: 'Procure a maternidade' });
  await expect(alert).toBeVisible();
  await expect(page.getByText(/a cada 5 minutos, por 30 segundos ou mais, por mais de 1 hora\. É o que está acontecendo agora/)).toBeVisible();
  await expectAccessible(page, 'contracoes-padrao-atingido');

  // Um toque sem querer: começa a 14ª contração e desfaz; a sequência segue de pé.
  await begin(page).click();
  await expect(page.getByText(/14 contração\(ões\) registrada\(s\) \(uma em andamento\)/)).toBeVisible();
  await page.getByRole('button', { name: 'Desfazer a última' }).click();
  await expect(page.getByText(/13 contração\(ões\) registrada\(s\)/)).toBeVisible();
  await expect(alert).toBeVisible();

  // A contagem continua depois de recarregar a página.
  await page.reload();
  await expect(page.getByText(/13 contração\(ões\) registrada\(s\)/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Procure a maternidade' })).toBeVisible();

  // Encerrar guarda no histórico e a próxima contagem começa do zero.
  await page.getByRole('button', { name: 'Encerrar e guardar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Encerrar' }).click();
  await expect(page.getByText('Nenhuma contração registrada nesta contagem.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Procure a maternidade' })).toHaveCount(0);
  await page.locator('summary', { hasText: 'Contagens anteriores' }).click();
  await expect(page.getByText(/13 contração\(ões\)/).last()).toBeVisible();
  await expectAccessible(page, 'contracoes-historico');

  // Apagar uma contagem pede confirmação.
  await page.getByRole('button', { name: /^Apagar a contagem de/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar' }).click();
  await expect(page.locator('summary', { hasText: 'Contagens anteriores' })).toHaveCount(0);
});

test('movimentos do bebê: conta, desfaz, avisa depois de mais de 4 horas sem movimento e guarda o histórico', async ({ page }) => {
  await pregnantWithFrozenClock(page);
  await page.goto('/#/gestacao');
  await page.getByRole('link', { name: /Movimentos do bebê/ }).click();
  await expect(page.getByRole('heading', { name: 'Movimentos do bebê', level: 1 })).toBeVisible();
  await expect(page.getByText(/Não existe uma meta única de movimentos/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Quando procurar a maternidade' })).toBeVisible();
  await expectAccessible(page, 'movimentos-vazio');

  await page.getByRole('button', { name: 'Começar a contar' }).click();
  const tap = page.getByRole('button', { name: /^Senti um movimento/ });
  for (let i = 0; i < 3; i++) {
    await tap.click();
    await advance(page, 60);
  }
  await expect(page.getByText(/^3 movimento\(s\) em 3 min\./)).toBeVisible();
  await page.getByRole('button', { name: 'Desfazer o último' }).click();
  await expect(page.getByText(/^2 movimento\(s\) em/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Procure atendimento' })).toHaveCount(0);

  // Mais de 4 horas sem se mexer: o aviso do Ministério da Saúde aparece.
  await advance(page, 4 * 60 * 60 + 5 * 60);
  await expect(page.getByRole('heading', { name: 'Procure atendimento' })).toBeVisible();
  await expect(page.getByText(/mais de 4 horas sem movimentos/)).toBeVisible();
  await expectAccessible(page, 'movimentos-aviso');

  // Um novo movimento tira o aviso. Encerrar guarda no histórico.
  await tap.click();
  await expect(page.getByRole('heading', { name: 'Procure atendimento' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Encerrar e guardar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Encerrar' }).click();
  await page.locator('summary', { hasText: 'Contagens anteriores' }).click();
  await expect(page.getByText(/3 movimento\(s\)/).last()).toBeVisible();
});
