import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './', // marche à la racine comme dans un sous-dossier GitHub Pages
  build: { chunkSizeWarningLimit: 900 },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: ['**/*.{js,css,html,png,woff2}'] },
      manifest: {
        name: "L'île qui renaît",
        short_name: "L'île",
        description: 'Un petit jeu de papier découpé, par 3DNX Studio.',
        lang: 'fr',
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
