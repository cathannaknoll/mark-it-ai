import { defineConfig } from 'vitest/config';
import { loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** Fails the build if a secret key ends up in a browser-exposed VITE_ variable. */
function noSecretsInBrowser(): Plugin {
  return {
    name: 'markit-no-secrets-in-browser',
    config(_, { mode }) {
      const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('VITE_'))) };
      for (const [k, v] of Object.entries(env)) {
        if (!v) continue;
        const parts = v.split('.');
        let role = '';
        if (parts.length === 3) { try { role = JSON.parse(Buffer.from(parts[1], 'base64url').toString()).role ?? ''; } catch { role = ''; } }
        if (v.startsWith('sb_secret_') || role === 'service_role' || /^sk-[A-Za-z0-9_-]{20,}/.test(v)) {
          throw new Error(`${k} contains a secret key. Browser variables are public. Remove it and rotate the key.`);
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), noSecretsInBrowser()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.ts', 'shared/**/*.test.ts'],
  },
});
