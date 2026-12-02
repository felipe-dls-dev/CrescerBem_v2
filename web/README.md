# Crescer Bem — versão web (PWA)

Versão web do app Crescer Bem. **Os registros ficam no navegador** (IndexedDB), sem conta e sem servidor próprio.
Não sincroniza com o app Android. Lembretes: opcionais, pelo Google Agenda da mãe (veja abaixo).

## Comandos

```bash
npm install
npm run dev        # desenvolvimento
npm test           # testes unitários (domínio, dados, backup, PDF, Google Agenda)
npm run build      # compila para dist/ (com a CSP que só libera o Google)
npm run e2e        # testes de fluxo, privacidade, offline, acessibilidade e Google Agenda (usa o build)
```

## Privacidade (garantias verificadas por teste)

- Com o Google Agenda desligado (o padrão), o app não faz nenhuma requisição para fora.
- CSP: `connect-src` só aceita `www.googleapis.com`, `oauth2.googleapis.com` e `accounts.google.com/gsi/`; qualquer outro destino é bloqueado.
- Sem CDN, fontes externas ou analytics; jsPDF e tudo mais vão empacotados.
- Cópia de segurança: JSON criptografado por senha (PBKDF2-SHA256 + AES-GCM), gerado no aparelho.
- Funciona offline (service worker) depois da primeira visita.

## Google Agenda (opcional)

Decisão de produto de 01/12/2026: nesta fase o app não precisa ser 100% offline. A mãe pode ligar, em Ajustes,
o envio de consultas, vacinas e horários de remédios para uma agenda “Crescer Bem” na conta Google dela.

- Só depois do consentimento o app carrega o script de login do Google (Google Identity Services, modelo de token).
- Escopo `calendar.app.created`: o app cria a própria agenda e só mexe nela; não lê os outros compromissos.
- Sincronia de mão única (app → agenda), feita direto do navegador; não há servidor no meio.
- O acesso do Google dura cerca de 1 hora e fica só na memória. Depois disso, as mudanças ficam pendentes e
  um aviso pede um toque em “Enviar agora”. Os avisos dos compromissos são do próprio Google Agenda.
- Títulos discretos por padrão (“Consulta”, “Vacina”, “Remédio”). Fotos, sintomas, medidas e alimentação nunca são enviados.
- Desligar (ou “Apagar todos os dados”) apaga a agenda “Crescer Bem” da conta e desfaz a autorização.

Código em `src/calendar/` (`events.ts` regras puras, `googleApi.ts` chamadas, `auth.ts` login, `sync.ts` controle)
e `src/ui/agenda.tsx`.

Configuração: o ID do cliente OAuth fica em `.env` (`VITE_GOOGLE_CLIENT_ID`). Ele não é segredo; o Google só aceita
pedidos das origens autorizadas no projeto do Google Cloud (`https://felipe-dls-dev.github.io`, `http://localhost:5173`
e `http://localhost:4173`). A chave secreta do cliente não é usada e nunca deve entrar no repositório. Com o valor
vazio, o recurso some da tela. Para usar outro ID só na sua máquina, crie `.env.local` (ignorado pelo git).

O projeto do Google Cloud está em **modo de teste**: só as contas cadastradas como usuários de teste (até 100)
conseguem ligar o recurso. Para abrir a todos, é preciso pedir a verificação do app ao Google.

## Publicar no GitHub Pages

1. Crie o repositório no GitHub e envie o código (`git remote add origin ...; git push -u origin main`).
2. Em *Settings > Pages*, escolha **Source: GitHub Actions**.
3. O fluxo `.github/workflows/web-pages.yml` testa, compila e publica. O link fica em `https://<usuario>.github.io/<repositorio>/`.

Obs.: os dados de cada pessoa ficam no navegador dela, separados por endereço. O repositório pode ser público sem expor dados.

## Estrutura

- `src/domain/` regras portadas do Kotlin (idade, vacinas, relatório...), com testes equivalentes.
- `src/data/` IndexedDB (Dexie), repositórios e preferências.
- `src/backup/` cópia de segurança criptografada. `src/report/` PDF.
- `src/calendar/` integração opcional com o Google Agenda.
- `src/ui/` telas e componentes. `src/content/` textos de privacidade e ajuda.
- `e2e/` testes Playwright.
