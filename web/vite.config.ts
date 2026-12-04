/// <reference types="vitest" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Política de segurança: a página só pode se conectar ao Google, e só para o Google Agenda
// (opcional, ligado pela mãe em Ajustes). Qualquer outro destino é bloqueado.
// O script de login do Google só é carregado depois do consentimento (ver src/calendar/auth.ts).
// Ao carregar, ele tenta aplicar um estilo embutido (usado só pelo botão do Google, que o app não usa):
// a CSP bloqueia, o console registra o aviso e o login funciona normalmente (verificado em 01/12/2026).
// Só vale no build (o servidor de desenvolvimento precisa de WebSocket para o HMR).
const GOOGLE_CONNECT = ['https://www.googleapis.com', 'https://oauth2.googleapis.com', 'https://accounts.google.com/gsi/'];
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://accounts.google.com/gsi/client",
  "style-src 'self' https://accounts.google.com/gsi/style",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  `connect-src ${GOOGLE_CONNECT.join(' ')}`,
  'frame-src https://accounts.google.com/gsi/',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "worker-src 'self'",
  "manifest-src 'self'",
].join('; ');

const cspPlugin = (): Plugin => ({
  name: 'crescer-bem-csp',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
  ],
});

export default defineConfig({
  // Caminhos relativos: funciona em qualquer endereço (ex.: usuario.github.io/crescer-bem/).
  base: './',
  plugins: [
    react(),
    cspPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Partes do jsPDF que o app nunca usa (conversão de HTML): não precisam ficar guardadas.
        globIgnores: ['**/html2canvas*', '**/purify*'],
        navigateFallback: 'index.html',
      },
      manifest: {
        name: 'Crescer Bem',
        short_name: 'Crescer Bem',
        description: 'Acompanhe a saúde do seu bebê. Seus registros ficam neste aparelho.',
        lang: 'pt-BR',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#FAF8F4',
        theme_color: '#2F6F6A',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Atalhos ao tocar e segurar o ícone do app instalado. A ordem importa: aparelhos mostram só os primeiros.
        // Cada um abre direto o formulário (a hora e a data já vêm preenchidas); a navegação é por hash.
        shortcuts: [
          { name: 'Registrar mamada', short_name: 'Mamada', url: './#/form/FEEDING?preset=BREAST_MILK', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Cartão de emergência', short_name: 'Emergência', url: './#/emergencia', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Novo medicamento', short_name: 'Remédio', url: './#/form/MEDICATION', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Contador de contrações', short_name: 'Contrações', url: './#/gestacao/contracoes', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Nova medida', short_name: 'Medida', url: './#/form/GROWTH', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Novo momento', short_name: 'Momento', url: './#/form/MOMENT', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] },
        ],
      },
    }),
  ],
  build: { target: 'es2022', sourcemap: false },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    setupFiles: ['src/test-setup.ts'],
  },
});
