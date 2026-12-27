import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { NOM } from './src/nom.js';
import { LANGUES } from './src/langues.js';

const { description } = LANGUES.en; // langue du partage de lien et de l'installation
const html = (t) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
export const textes = {
  name: 'textes',
  transformIndexHtml: {
    order: 'pre',
    handler: (page) => page
      .replaceAll('%NOM%', () => html(NOM))
      .replaceAll('%DESCRIPTION%', () => html(description)),
  },
};

export default defineConfig({
  base: './', // marche à la racine comme dans un sous-dossier GitHub Pages
  build: { chunkSizeWarningLimit: 900 },
  plugins: [
    textes,
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: ['**/*.{js,css,html,png,woff2}'] },
      manifest: {
        name: NOM,
        short_name: NOM,
        description,
        lang: 'en',
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone'],
        background_color: '#123a5e',
        theme_color: '#123a5e',
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone-masque-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
