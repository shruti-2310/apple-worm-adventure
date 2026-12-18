import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// The game name comes ONLY from VITE_GAME_NAME. This plugin also makes the PWA manifest follow it,
// so changing the env var and rebuilding renames the game everywhere (title, SEO, OG, PWA, UI).
function manifestPlugin(name) {
  const manifest = () =>
    JSON.stringify({
      name,
      short_name: name.length > 12 ? name.split(' ').map((w) => w[0]).join('') : name,
      description: `${name} - a cozy grid puzzle. Eat apples, grow your worm, find the portal.`,
      start_url: '/',
      display: 'standalone',
      background_color: '#F6EBD3',
      theme_color: '#7BC043',
      icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
    });
  return {
    name: 'game-name-manifest',
    configureServer(server) {
      server.middlewares.use('/manifest.webmanifest', (req, res) => {
        res.setHeader('Content-Type', 'application/manifest+json');
        res.end(manifest());
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest() });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const name = env.VITE_GAME_NAME || 'APPLE WORM ADVENTURE';
  return { plugins: [react(), manifestPlugin(name)], server: { port: 5173 } };
});
