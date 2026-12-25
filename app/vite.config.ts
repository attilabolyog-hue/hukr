import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/** A kész fájlok listájával kitölti a service workert: ebből lesz az offline működés. */
function offline(): Plugin {
  return {
    name: 'hukr-offline',
    apply: 'build',
    closeBundle() {
      const root = join(import.meta.dirname, 'dist');
      const files: string[] = [];
      const walk = (d: string) => {
        for (const f of readdirSync(d)) {
          const p = join(d, f);
          if (statSync(p).isDirectory()) walk(p);
          else files.push(relative(root, p).replaceAll('\\', '/'));
        }
      };
      walk(root);
      const keep = files.filter((f) => !f.startsWith('audio/') && !/^(sw\.js|\.nojekyll|404\.html)$/.test(f) && !f.endsWith('.map') && !f.endsWith('.txt'));
      const h = createHash('sha256');
      for (const f of keep.sort()) h.update(f).update(readFileSync(join(root, f)));
      const sw = readFileSync(join(root, 'sw.js'), 'utf8')
        .replace('__VERSION__', h.digest('hex').slice(0, 10))
        .replace('__FILES__', JSON.stringify(keep));
      writeFileSync(join(root, 'sw.js'), sw);
      writeFileSync(join(root, '.nojekyll'), '');
    },
  };
}

export default defineConfig({
  base: '/hukr/',
  plugins: [preact(), offline()],
  server: { port: 5173, host: '127.0.0.1' },
  build: { target: 'safari18', cssTarget: 'safari18', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
});
