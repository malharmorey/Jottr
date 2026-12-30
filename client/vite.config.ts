import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { publicPages } from './publicPages.ts';

export default defineConfig({
	plugins: [react(), tailwindcss(), publicPages()],
	server: {
		// one address for the page and the API, as on the live site
		proxy: { '/api': 'http://localhost:8080' },
	},
	build: {
		sourcemap: false,
	},
	test: {
		environment: 'jsdom',
		globals: true,
		setupFiles: './src/tests/setup.ts',
		css: false,
		coverage: {
			provider: 'v8',
			reporter: ['text', 'html'],
			include: ['src/**/*.{ts,tsx}'],
			exclude: ['src/tests/**', 'src/main.tsx', 'src/env.d.ts'],
		},
	},
});
