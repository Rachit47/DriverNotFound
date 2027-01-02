import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

function dnfCacheVersionPlugin() {
  return {
    name: 'dnf-cache-version',
    apply: 'build' as const,
    writeBundle(options: { dir?: string }, bundle: Record<string, unknown>) {
      const outDir = options.dir ? resolve(options.dir) : resolve(process.cwd(), 'dist');
      const swPath = resolve(outDir, 'sw.js');
      if (!existsSync(swPath)) return;

      const assetNames = Object.keys(bundle).sort().join('|');
      const contentHash = createHash('sha256').update(assetNames).digest('hex').slice(0, 8);
      const stamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
      const buildVersion = `${stamp}-${contentHash}`;

      const swSource = readFileSync(swPath, 'utf8');
      const updated = swSource.replace('__DNF_BUILD_CACHE_VERSION__', buildVersion);
      writeFileSync(swPath, updated, 'utf8');
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), dnfCacheVersionPlugin()],
  worker: {
    format: 'es',
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          icons: ['lucide-react'],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
