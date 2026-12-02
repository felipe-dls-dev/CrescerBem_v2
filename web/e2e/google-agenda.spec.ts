import { expect, test, type Page } from '@playwright/test';
import { createBaby, dayOffset, freshStart, register } from './helpers';

// Google Agenda com o Google simulado: o script de login e a Calendar API são respondidos aqui,
// sem rede e sem conta de verdade. Todos os dados são fictícios.

// O service worker poderia atender pedidos por conta própria e esconder a simulação.
test.use({ serviceWorkers: 'block' });

const FAKE_GIS = `
window.google = { accounts: { oauth2: {
  initTokenClient: function (config) {
    return { requestAccessToken: function () {
      window.__pedidosDeAcesso = (window.__pedidosDeAcesso || 0) + 1;
      setTimeout(function () { config.callback({ access_token: 'token-falso', expires_in: 3600, scope: config.scope }); }, 10);
    } };
  },
  hasGrantedAllScopes: function () { return true; },
  revoke: function (token, done) { window.__acessoDesfeito = token; if (done) done(); }
} } };
`;

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type',
};

interface FakeGoogle {
  calendars: Map<string, Map<string, { summary: string }>>;
  log: string[];
}

async function mockGoogle(page: Page): Promise<FakeGoogle> {
  const google: FakeGoogle = { calendars: new Map(), log: [] };
  let seq = 0;
  await page.route('https://accounts.google.com/gsi/client', (route) => route.fulfill({ contentType: 'text/javascript', body: FAKE_GIS }));
  await page.route('https://www.googleapis.com/calendar/v3/**', async (route) => {
    const request = route.request();
    const method = request.method();
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const json = (status: number, body?: unknown) =>
      route.fulfill({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: body === undefined ? '' : JSON.stringify(body) });
    if (request.headers()['authorization'] !== 'Bearer token-falso') return json(401, { error: 'sem acesso' });

    const [, calendarId, sub, eventId] = new URL(request.url()).pathname.replace('/calendar/v3/', '').split('/').map(decodeURIComponent);
    const body = request.postData() ? JSON.parse(request.postData()!) : undefined;
    if (!calendarId && method === 'POST') {
      const id = `agenda-${++seq}`;
      google.calendars.set(id, new Map());
      google.log.push(`criar agenda ${body.summary}`);
      return json(200, { id });
    }
    const events = google.calendars.get(calendarId);
    if (!events) return json(404, { error: 'agenda não existe' });
    if (!sub && method === 'DELETE') {
      google.calendars.delete(calendarId);
      google.log.push('apagar agenda');
      return route.fulfill({ status: 204, headers: CORS });
    }
    if (sub === 'events' && !eventId && method === 'GET') {
      return json(200, { items: [...events].map(([id, e]) => ({ id, extendedProperties: (e as { extendedProperties?: unknown }).extendedProperties })) });
    }
    if (sub === 'events' && !eventId && method === 'POST') {
      const id = `ev-${++seq}`;
      events.set(id, body);
      google.log.push(`criar evento: ${body.summary}`);
      return json(200, { id });
    }
    if (sub === 'events' && eventId && method === 'PUT') {
      events.set(eventId, body);
      google.log.push(`atualizar evento: ${body.summary}`);
      return json(200, { id: eventId });
    }
    if (sub === 'events' && eventId && method === 'DELETE') {
      events.delete(eventId);
      google.log.push('apagar evento');
      return route.fulfill({ status: 204, headers: CORS });
    }
    return json(400, { error: 'pedido não simulado' });
  });
  return google;
}

async function addAppointment(page: Page, title: string, days: number) {
  await register(page, /^Consulta/);
  await page.getByLabel('Consulta ou especialidade').fill(title);
  await page.getByLabel(/^Data( \*)?$/).fill(dayOffset(days));
  await page.getByRole('button', { name: 'Salvar' }).click();
}

test('Google Agenda: só fala com o Google depois do consentimento, envia títulos discretos, pede um toque quando o acesso vence e apaga a agenda ao desligar', async ({ page }) => {
  const google = await mockGoogle(page);
  const googleRequests: string[] = [];
  page.on('request', (r) => {
    if (/google/.test(new URL(r.url()).hostname)) googleRequests.push(r.url());
  });

  await freshStart(page);
  await createBaby(page, 'Bebê Agenda', dayOffset(-40), { vaccines: false });
  await addAppointment(page, 'Pediatra de rotina', 3);

  await page.goto('/#/ajustes');
  const card = page.locator('section.card', { has: page.getByRole('heading', { name: 'Lembretes no Google Agenda' }) });
  await expect(card).toBeVisible();
  const connect = card.getByRole('button', { name: 'Conectar ao Google Agenda' });
  await expect(connect).toBeDisabled();
  // Antes de a mãe concordar, nada foi pedido ao Google.
  expect(googleRequests).toEqual([]);

  await card.getByLabel('Concordo em enviar esses compromissos para a minha conta Google').check();
  await connect.click();
  await expect(card.getByText(/Ligado\./)).toBeVisible();
  await expect(card.getByRole('status')).toHaveText(/Tudo enviado/);
  expect(google.log).toEqual(['criar agenda Crescer Bem', 'criar evento: Consulta']);
  // Modo discreto: nenhum nome chega ao Google.
  const sent = JSON.stringify([...google.calendars.values()].flatMap((events) => [...events.values()]));
  expect(sent).not.toContain('Bebê Agenda');
  expect(sent).not.toContain('Pediatra');

  // Com os detalhes ligados, o evento é atualizado com os nomes.
  await card.getByLabel(/^Mostrar detalhes nos eventos/).check();
  await expect.poll(() => google.log.at(-1)).toBe('atualizar evento: Consulta de Bebê Agenda: Pediatra de rotina');

  // Ao recarregar, o acesso do Google (que fica só na memória) se perde: a mudança fica pendente.
  await page.goto('/#/hoje');
  await page.reload();
  await addAppointment(page, 'Retorno', 5);
  const banner = page.getByText('Há mudanças para enviar ao Google Agenda.');
  await expect(banner).toBeVisible();
  await page.getByRole('button', { name: 'Enviar agora' }).click();
  await expect(banner).toBeHidden();
  await expect.poll(() => google.log.at(-1)).toBe('criar evento: Consulta de Bebê Agenda: Retorno');
  expect(await page.evaluate(() => (window as unknown as { __pedidosDeAcesso: number }).__pedidosDeAcesso)).toBe(1);

  // Desligar apaga a agenda inteira na conta Google e desfaz a autorização.
  await page.goto('/#/ajustes');
  await card.getByRole('button', { name: 'Desligar e apagar a agenda' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Desligar e apagar' }).click();
  await expect(card.getByRole('button', { name: 'Conectar ao Google Agenda' })).toBeVisible();
  expect(google.calendars.size).toBe(0);
  expect(google.log.at(-1)).toBe('apagar agenda');
  expect(await page.evaluate(() => (window as unknown as { __acessoDesfeito?: string }).__acessoDesfeito)).toBe('token-falso');

  // Nenhum outro endereço do Google além do login e da Calendar API.
  for (const url of googleRequests) expect(url).toMatch(/^https:\/\/(accounts\.google\.com\/gsi\/client|www\.googleapis\.com\/calendar\/v3\/)/);
});

test('apagar todos os dados também apaga a agenda no Google', async ({ page }) => {
  const google = await mockGoogle(page);
  await freshStart(page);
  await createBaby(page, 'Bebê Apagar', dayOffset(-40), { vaccines: false });
  await page.goto('/#/ajustes');
  await page.getByLabel('Concordo em enviar esses compromissos para a minha conta Google').check();
  await page.getByRole('button', { name: 'Conectar ao Google Agenda' }).click();
  await expect(page.getByText(/Ligado\./)).toBeVisible();
  expect(google.calendars.size).toBe(1);

  await page.getByRole('button', { name: 'Apagar todos os dados' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('dialog')).toContainText('A agenda “Crescer Bem” no Google também será apagada.');
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar tudo' }).click();
  await expect(page.getByText('Todos os dados foram apagados deste aparelho.')).toBeVisible();
  expect(google.calendars.size).toBe(0);
});
