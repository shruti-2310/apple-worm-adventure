// Copies the isomorphic game core (client/src/game/core) into server/shared so the server can
// replay and verify every run with the exact same engine the browser uses.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, '../client/src/game/core');
const dst = path.join(here, '../server/shared');
fs.mkdirSync(dst, { recursive: true });
for (const f of fs.readdirSync(src)) if (f.endsWith('.js')) fs.copyFileSync(path.join(src, f), path.join(dst, f));
fs.writeFileSync(path.join(dst, 'package.json'), JSON.stringify({ type: 'module' }, null, 2));
console.log('synced', fs.readdirSync(dst).join(', '));
