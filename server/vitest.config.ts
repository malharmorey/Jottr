import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		environment: 'node',
		globals: true,
		globalSetup: './tests/startMongo.ts',
		setupFiles: './tests/setup.ts',
		hookTimeout: 60_000,
		testTimeout: 30_000,
		coverage: {
			provider: 'v8',
			reporter: ['text', 'html'],
			include: ['app.ts', 'lib/**', 'middleware/**', 'models/**', 'routes/**'],
		},
	},
});
