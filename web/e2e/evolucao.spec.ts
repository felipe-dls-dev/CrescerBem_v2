import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { dayOffset, freshStart, clickSave } from './helpers';

// Relatórios de evolução (gráficos). Todos os dados são fictícios.

async function expectAccessible(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const problems = results.violations.map((v) => `[${where}] ${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(problems, problems.join('\n')).toEqual([]);
}

async function weight(page: Page, daysAgo: number, kg: string) {
  await page.goto(`/#/form/GROWTH?preset=WEIGHT&date=${dayOffset(-daysAgo)}`);
  await page.getByLabel(/^(Peso|Valor) \(kg\)/).fill(kg);
  await clickSave(page);
  await expect(page.getByText('Medida salva.')).toBeVisible();
  // O formulário volta à tela anterior depois de salvar; navegar antes disso faria o "voltar" desfazer a navegação do teste.
}

async function doneAppointment(page: Page, daysAgo: number) {
  await page.goto(`/#/form/APPOINTMENT?date=${dayOffset(-daysAgo)}`);
  await page.getByLabel('Consulta ou especialidade').fill('Consulta de rotina');
  await page.getByRole('button', { name: 'Sim, foi realizada' }).click();
  await clickSave(page);
  await expect(page.getByText('Consulta salva.')).toBeVisible();
  // O formulário volta à tela anterior depois de salvar; navegar antes disso faria o "voltar" desfazer a navegação do teste.
}

test('evolução da mãe: peso por semana de gestação, consultas, remédios, sintomas e constância', async ({ page }) => {
  await freshStart(page);
  await page.getByRole('link', { name: 'Estou grávida' }).click();
  await page.getByLabel(/^Primeiro dia da última menstruação/).fill(dayOffset(-120));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /você está com/i })).toBeVisible();

  // Sem registros ainda: a tela explica o que fazer.
  await page.getByRole('link', { name: 'Relatórios' }).click();
  await expect(page.getByRole('heading', { name: 'Relatórios', level: 1 })).toBeVisible();
  await expect(page.getByText('Ainda não há registros.')).toBeVisible();
  await expect(page.getByText(/Registre pelo menos 2 medidas de peso/)).toBeVisible();

  await weight(page, 110, '60,0');
  await weight(page, 60, '62,0');
  await weight(page, 10, '64,5');
  await doneAppointment(page, 100);
  await doneAppointment(page, 30);
  // Remédio já passou da hora e não foi marcado: aparece como "sem registro".
  await page.goto(`/#/form/MEDICATION?date=${dayOffset(-2)}`);
  await page.getByLabel(/^Nome do medicamento/).fill('Ácido fólico');
  await clickSave(page);

  await page.goto('/#/relatorio');
  await expect(page.getByRole('heading', { name: 'Seu peso na gestação' })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Gráfico de linha do seu peso, com 3 medidas, de 60,0 kg a 64,5 kg/ })).toBeVisible();
  await expect(page.getByText(/\+4,5 kg em 14 semanas/)).toBeVisible();
  await expect(page.getByText('2 de 7')).toBeVisible();
  await expect(page.getByRole('progressbar', { name: '2 de 7 consultas realizadas durante a gestação' })).toBeVisible();
  await expect(page.getByText('Quanto ganhar de peso é uma orientação da sua equipe de saúde')).toBeVisible();

  // Os mesmos dados em tabela, para quem não enxerga o gráfico.
  await page.getByText('Ver os dados em tabela').first().click();
  await expect(page.getByRole('table', { name: 'Peso por semana de gestação' })).toContainText('64,5');

  await expect(page.getByRole('heading', { name: 'Remédios' })).toBeVisible();
  await expectAccessible(page, 'evolucao-mae');

  // Período e abas.
  await page.getByRole('button', { name: 'Últimos 7 dias' }).click();
  await expect(page.getByText(`${dayOffset(-6).split('-').reverse().join('/')} a`)).toBeVisible();
  await page.getByRole('tab', { name: 'PDF' }).click();
  await expect(page.getByRole('button', { name: 'Gerar PDF' })).toBeVisible();
  await page.getByRole('tab', { name: 'Evolução' }).click();
  await expect(page.getByRole('heading', { name: 'Seu peso na gestação' })).toBeVisible();
});

test('evolução do bebê: seções comuns aparecem e o perfil escolhido muda os gráficos', async ({ page }) => {
  await freshStart(page);
  await page.goto('/#/form/BABY');
  await page.getByLabel(/^Nome ou apelido/).fill('Bebê Teste');
  await page.getByLabel(/^Data de nascimento/).fill(dayOffset(-60));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Bebê Teste tem')).toBeVisible();
  await page.goto('/#/relatorio');
  await expect(page.getByRole('heading', { name: 'Remédios' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Seu peso na gestação' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Seus registros por semana' })).toBeVisible();
  await expectAccessible(page, 'evolucao-bebe');
});

async function babyWithSex(page: Page, name: string, daysOld: number, sex: 'Feminino' | 'Masculino' | null) {
  await page.goto('/#/form/BABY');
  await page.getByLabel(/^Nome ou apelido/).fill(name);
  await page.getByLabel(/^Data de nascimento/).fill(dayOffset(-daysOld));
  if (sex) await page.getByRole('button', { name: sex, exact: true }).click();
  await page.getByLabel('Adicionar calendário de vacinas sugerido').check();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(`${name} tem`)).toBeVisible();
}

test('evolução do bebê: curva da OMS com percentil, alimentação, vacinas e extras de saúde', async ({ page }) => {
  await freshStart(page);
  await babyWithSex(page, 'Bebê Curva', 70, 'Masculino');
  await weight(page, 70, '3,4');
  await weight(page, 40, '4,6');
  await weight(page, 7, '5,9');
  // Alimentação: duas mamadas e uma fórmula hoje, uma fruta ontem.
  for (const [preset, extra] of [['BREAST_MILK', '15'], ['BREAST_MILK', '10'], ['FORMULA', '90']] as const) {
    await page.goto(`/#/form/FEEDING?preset=${preset}`);
    if (preset === 'FORMULA') await page.getByLabel(/^Quantidade em ml/).fill(extra);
    else await page.getByLabel(/^Duração em minutos/).fill(extra);
    await clickSave(page);
    await expect(page.getByText('Alimentação salva.')).toBeVisible();
  }
  await page.goto('/#/form/FEEDING?preset=FRUIT');
  await page.getByLabel(/^Qual fruta/).fill('Banana');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Alimentação salva.')).toBeVisible();
  // Sintoma com febre e atendimento.
  await page.goto('/#/form/HEALTH_EVENT');
  await page.getByRole('button', { name: 'Febre', exact: true }).click();
  await page.getByLabel('Temperatura (opcional)').fill('38,2');
  await page.getByLabel('Procurou atendimento').check();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await page.getByRole('button', { name: /Entendi|Concluir|Fechar|Ok/i }).first().click().catch(() => undefined);

  await page.goto('/#/relatorio');
  await expect(page.getByRole('heading', { name: 'Crescimento' })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Curva de peso do bebê com 3 medida\(s\), de 3,40 a 5,90 kg, sobre as faixas de referência da OMS/ })).toBeVisible();
  await expect(page.getByText(/Na referência da OMS, fica perto do percentil \d+/)).toBeVisible();
  await expect(page.getByText(/o peso variou \+\d+ g por semana/)).toBeVisible();
  await expect(page.getByText('Faixa clara: percentis 3 a 97')).toBeVisible();
  await expect(page.getByText(/Referência educativa dos padrões de crescimento da OMS/)).toBeVisible();

  // Muda para altura: sem medidas, a tela orienta.
  await page.getByRole('button', { name: 'Altura', exact: true }).click();
  await expect(page.getByText(/Nenhuma medida de altura registrada/)).toBeVisible();
  await page.getByRole('button', { name: 'Peso', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Alimentação' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Número de mamadas por dia no período.' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Quantidade de fórmula em ml por dia no período.' })).toBeVisible();
  await expect(page.getByText(/Média nos dias com registro: 2,0 mamada\(s\) por dia \(25 min no total\)/)).toBeVisible();
  await expect(page.getByText('Banana', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Vacinas' })).toBeVisible();
  await expect(page.getByText(/vacinas já aplicadas/)).toBeVisible();
  await expect(page.getByText(/Maior temperatura registrada: 38,2 °C/)).toBeVisible();
  await expect(page.getByText('Procurou atendimento em 1 registro(s).')).toBeVisible();
  await expectAccessible(page, 'evolucao-bebe-completa');
});

async function pdfBytes(page: Page): Promise<Buffer> {
  await page.getByRole('button', { name: 'Gerar PDF' }).click();
  await expect(page.getByText('Relatório pronto')).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar' }).click()]);
  const fs = await import('node:fs/promises');
  return fs.readFile((await download.path())!);
}

test('PDF leva o gráfico de crescimento com as medidas de sempre, não só as do período', async ({ page }) => {
  await freshStart(page);
  await babyWithSex(page, 'Bebê PDF', 70, 'Feminino');
  await weight(page, 70, '3,3');
  await weight(page, 40, '4,5');
  await weight(page, 3, '5,8');
  await page.goto('/#/relatorio?aba=pdf');
  await page.getByRole('button', { name: 'Últimos 7 dias' }).click();
  await expect(page.getByText(/O PDF inclui os gráficos de crescimento com todas as medidas, não só as do período/)).toBeVisible();

  const withChart = await pdfBytes(page);
  expect(withChart.subarray(0, 5).toString()).toBe('%PDF-');

  // Sem "Crescimento" marcado, o PDF fica sem tabela e sem gráfico: bem menor.
  await page.getByRole('checkbox', { name: /^Crescimento/ }).uncheck();
  const without = await pdfBytes(page);
  expect(withChart.length).toBeGreaterThan(without.length + 1500);
});

test('sem o sexo do bebê a tela pede a informação; prematuro vê o aviso de idade corrigida', async ({ page }) => {
  await freshStart(page);
  await babyWithSex(page, 'Bebê Sem Sexo', 30, null);
  await page.goto('/#/relatorio');
  await expect(page.getByText(/curvas de referência da OMS são diferentes para meninos e meninas/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Informar o sexo do bebê' })).toBeVisible();
  await expectAccessible(page, 'evolucao-sem-sexo');

  // Gestação de 36 semanas e nascimento hoje: o bebê é prematuro.
  await page.goto('/#/gestacao/editar');
  await page.getByRole('button', { name: 'Data provável do parto', exact: true }).click();
  await page.getByLabel(/^Data provável do parto/).fill(dayOffset(28));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page).not.toHaveURL(/gestacao\/editar/);
  await page.goto('/#/gestacao/nasceu');
  await page.getByLabel(/^Nome ou apelido do bebê/).fill('Bebê Prematuro');
  await page.getByRole('button', { name: 'Cadastrar e começar' }).click();
  await expect(page.getByText('Bebê Prematuro nasceu hoje')).toBeVisible();
  await page.getByRole('link', { name: 'Ajustes' }).click();
  await page.getByRole('link', { name: 'Editar dados de Bebê Prematuro' }).click();
  await page.getByRole('button', { name: 'Feminino', exact: true }).click();
  await clickSave(page);
  await weight(page, 0, '2,6');
  await page.goto('/#/relatorio');
  await expect(page.getByText('Como o bebê nasceu com menos de 37 semanas (36), a curva usa a idade corrigida.')).toBeVisible();
  await expect(page.getByText(/Eixo horizontal: idade em meses \(idade corrigida\)/)).toBeVisible();
});

test('evolução do bebê: sono e fraldas por dia, só com o que foi anotado e sem metas', async ({ page }) => {
  await freshStart(page);
  await page.goto('/#/form/BABY');
  await page.getByLabel(/^Nome ou apelido/).fill('Bebê Rotina');
  await page.getByLabel(/^Data de nascimento/).fill(dayOffset(-30));
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Bebê Rotina tem')).toBeVisible();

  // Sem registro: a seção explica.
  await page.goto('/#/relatorio');
  await expect(page.getByRole('heading', { name: 'Sono e fraldas' })).toBeVisible();
  await expect(page.getByText('Nada de sono nem de fraldas registrado.')).toBeVisible();

  // Um sono de 1 h 30 e duas trocas de fralda de ontem (gravados direto no banco com o app aberto).
  const day = dayOffset(-1);
  await page.evaluate(
    (d) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('crescer-bem');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(['sleeps', 'diapers'], 'readwrite');
          tx.objectStore('sleeps').put({ babyId: 1, start: `${d}T13:00`, end: `${d}T14:30` });
          tx.objectStore('diapers').put({ babyId: 1, dateTime: `${d}T09:00`, pee: true, poop: false });
          tx.objectStore('diapers').put({ babyId: 1, dateTime: `${d}T15:00`, pee: true, poop: true });
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
      }),
    day,
  );
  await page.reload();
  await expect(page.getByRole('img', { name: 'Horas de sono registradas por dia no período.' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Número de trocas de fralda por dia no período.' })).toBeVisible();
  await expect(page.getByText(/1 h 30 min de sono por dia/)).toBeVisible();
  await expect(page.getByText(/2,0 troca\(s\) de fralda por dia/)).toBeVisible();
  await expect(page.getByText(/não tem meta de horas de sono nem de trocas/)).toBeVisible();
  await expectAccessible(page, 'evolucao-sono-fraldas');
});
