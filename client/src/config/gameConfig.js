// Single source of truth for the game's identity. Change VITE_GAME_NAME in .env and rebuild:
// every screen, the browser title, SEO/OG tags and the PWA manifest follow automatically.
export const GAME_NAME = import.meta.env.VITE_GAME_NAME || 'APPLE WORM ADVENTURE';
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const AD_PROVIDER = import.meta.env.VITE_AD_PROVIDER || 'mock';

// localStorage keys derive from the name so two differently-named builds never share saved data.
const slug = GAME_NAME.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const storageKey = (k) => `${slug}:${k}`;
